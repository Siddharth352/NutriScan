package com.nutriscan.web;

import com.nutriscan.config.NutriScanProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Clock;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Protects the Azure OpenAI bill without sign-in: caps scans and lookups per client IP per minute and per day,
 * plus a global daily cap across all clients. Counters are in memory, so they reset on restart.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(RateLimitFilter.class);

    private static final long MINUTE_MS = 60_000;
    private static final long DAY_MS = 24 * 60 * MINUTE_MS;
    private static final int MAX_TRACKED_CLIENTS = 10_000;
    // Both call Azure OpenAI, so they share one budget
    private static final Set<String> LIMITED_PATHS = Set.of("/api/scan", "/api/lookup");

    private final int perMinute;
    private final int perDay;
    private final int globalPerDay;
    private final Clock clock;
    private final Map<String, Window> minuteWindows = new ConcurrentHashMap<>();
    private final Map<String, Window> dayWindows = new ConcurrentHashMap<>();
    private Window globalWindow;

    @Autowired
    public RateLimitFilter(NutriScanProperties properties) {
        this(properties.rateLimitPerMinute(), properties.rateLimitPerDay(), properties.globalDailyScanLimit(),
                Clock.systemUTC());
    }

    RateLimitFilter(int perMinute, int perDay, int globalPerDay, Clock clock) {
        this.perMinute = perMinute;
        this.perDay = perDay;
        this.globalPerDay = globalPerDay;
        this.clock = clock;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        boolean noLimits = perMinute <= 0 && perDay <= 0 && globalPerDay <= 0;
        return noLimits || !"POST".equals(request.getMethod()) || !LIMITED_PATHS.contains(request.getRequestURI());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        long now = clock.millis();
        String ip = clientIp(request);

        if (perMinute > 0) {
            Window w = hit(minuteWindows, ip, MINUTE_MS, now);
            if (w.count > perMinute) {
                reject(response, HttpStatus.TOO_MANY_REQUESTS, w.secondsLeft(MINUTE_MS, now), "Too many scans");
                return;
            }
        }
        if (perDay > 0) {
            Window w = hit(dayWindows, ip, DAY_MS, now);
            if (w.count > perDay) {
                reject(response, HttpStatus.TOO_MANY_REQUESTS, w.secondsLeft(DAY_MS, now),
                        "You've reached today's scan limit");
                return;
            }
        }
        if (globalPerDay > 0) {
            Window w = hitGlobal(now);
            if (w.count > globalPerDay) {
                if (w.count == globalPerDay + 1) {
                    log.warn("Global daily scan limit of {} reached; rejecting scans until the window resets",
                            globalPerDay);
                }
                reject(response, HttpStatus.SERVICE_UNAVAILABLE, w.secondsLeft(DAY_MS, now),
                        "NutriScan is very busy today");
                return;
            }
        }
        chain.doFilter(request, response);
    }

    private static Window hit(Map<String, Window> windows, String ip, long length, long now) {
        if (windows.size() > MAX_TRACKED_CLIENTS) {
            windows.values().removeIf(w -> now - w.start >= length);
        }
        return windows.compute(ip, (k, w) -> w == null || now - w.start >= length
                ? new Window(now, 1) : new Window(w.start, w.count + 1));
    }

    private synchronized Window hitGlobal(long now) {
        globalWindow = globalWindow == null || now - globalWindow.start >= DAY_MS
                ? new Window(now, 1) : new Window(globalWindow.start, globalWindow.count + 1);
        return globalWindow;
    }

    private static void reject(HttpServletResponse response, HttpStatus status, long retryAfterSec, String reason)
            throws IOException {
        response.setStatus(status.value());
        response.setHeader("Retry-After", String.valueOf(retryAfterSec));
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write("{\"error\":\"" + reason + ". Try again in " + formatWait(retryAfterSec) + ".\"}");
    }

    static String formatWait(long seconds) {
        if (seconds < 120) {
            return seconds + "s";
        }
        if (seconds < 2 * 3600) {
            return (seconds + 59) / 60 + " min";
        }
        return (seconds + 3599) / 3600 + " h";
    }

    /**
     * Uses the last X-Forwarded-For entry: Azure App Service's front end appends the real client IP
     * (as ip:port), while earlier entries can be spoofed by the client.
     */
    static String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded == null || forwarded.isBlank()) {
            return request.getRemoteAddr();
        }
        String[] parts = forwarded.split(",");
        return stripPort(parts[parts.length - 1].trim());
    }

    private static String stripPort(String address) {
        if (address.startsWith("[")) {
            int end = address.indexOf(']');
            return end > 0 ? address.substring(1, end) : address;
        }
        int colon = address.indexOf(':');
        return colon > 0 && colon == address.lastIndexOf(':') ? address.substring(0, colon) : address;
    }

    private record Window(long start, int count) {
        long secondsLeft(long length, long now) {
            return Math.max(1, (start + length - now + 999) / 1000);
        }
    }
}
