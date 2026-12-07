package com.nutriscan.web;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.assertEquals;

class RateLimitFilterTest {

    private static final Instant START = Instant.parse("2025-01-01T00:00:00Z");

    @Test
    void scan_overLimit_returns429UntilWindowResets() throws Exception {
        var filter = new RateLimitFilter(2, 0, 0, Clock.fixed(START, ZoneOffset.UTC));
        assertEquals(200, scan(filter, "1.1.1.1:5000"));
        assertEquals(200, scan(filter, "1.1.1.1:6000"));
        assertEquals(429, scan(filter, "1.1.1.1:7000"));
        assertEquals(200, scan(filter, "2.2.2.2"));

        var later = new RateLimitFilter(2, 0, 0, Clock.offset(Clock.fixed(START, ZoneOffset.UTC), Duration.ofMinutes(1)));
        assertEquals(200, scan(later, "1.1.1.1"));
    }

    @Test
    void scan_spoofedForwardedFor_limitsByAppendedClientIp() throws Exception {
        var filter = new RateLimitFilter(1, 0, 0, Clock.fixed(START, ZoneOffset.UTC));
        assertEquals(200, scan(filter, "9.9.9.1, 3.3.3.3:1234"));
        assertEquals(429, scan(filter, "9.9.9.2, 3.3.3.3:5678"));
    }

    @Test
    void scan_overDailyLimit_returns429UntilNextDay() throws Exception {
        var clock = Clock.fixed(START, ZoneOffset.UTC);
        var filter = new RateLimitFilter(0, 2, 0, clock);
        assertEquals(200, scan(filter, "1.1.1.1"));
        assertEquals(200, scan(filter, "1.1.1.1"));
        var response = scanResponse(filter, "1.1.1.1");
        assertEquals(429, response.getStatus());
        assertEquals("86400", response.getHeader("Retry-After"));
        assertEquals(200, scan(filter, "2.2.2.2"));

        var nextDay = new RateLimitFilter(0, 2, 0, Clock.offset(clock, Duration.ofDays(1)));
        assertEquals(200, scan(nextDay, "1.1.1.1"));
    }

    @Test
    void scan_overGlobalDailyLimit_returns503ForEveryClient() throws Exception {
        var filter = new RateLimitFilter(0, 0, 2, Clock.fixed(START, ZoneOffset.UTC));
        assertEquals(200, scan(filter, "1.1.1.1"));
        assertEquals(200, scan(filter, "2.2.2.2"));
        assertEquals(503, scan(filter, "3.3.3.3"));
    }

    @Test
    void lookup_sharesScanBudget() throws Exception {
        var filter = new RateLimitFilter(1, 0, 0, Clock.fixed(START, ZoneOffset.UTC));
        assertEquals(200, scan(filter, "1.1.1.1"));
        var request = new MockHttpServletRequest("POST", "/api/lookup");
        request.addHeader("X-Forwarded-For", "1.1.1.1");
        var response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        assertEquals(429, response.getStatus());
    }

    @Test
    void formatWait_picksReadableUnit() {
        assertEquals("45s", RateLimitFilter.formatWait(45));
        assertEquals("30 min", RateLimitFilter.formatWait(1800));
        assertEquals("5 h", RateLimitFilter.formatWait(4 * 3600 + 1));
    }

    @Test
    void health_isNeverLimited() throws Exception {
        var filter = new RateLimitFilter(1, 0, 0, Clock.fixed(START, ZoneOffset.UTC));
        for (int i = 0; i < 3; i++) {
            var request = new MockHttpServletRequest("GET", "/api/health");
            var response = new MockHttpServletResponse();
            filter.doFilter(request, response, new MockFilterChain());
            assertEquals(200, response.getStatus());
        }
    }

    private static int scan(RateLimitFilter filter, String forwardedFor) throws Exception {
        return scanResponse(filter, forwardedFor).getStatus();
    }

    private static MockHttpServletResponse scanResponse(RateLimitFilter filter, String forwardedFor) throws Exception {
        var request = new MockHttpServletRequest("POST", "/api/scan");
        request.addHeader("X-Forwarded-For", forwardedFor);
        var response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        return response;
    }
}
