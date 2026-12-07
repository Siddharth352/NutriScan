package com.nutriscan.web;

import com.microsoft.applicationinsights.telemetry.RequestTelemetry;
import com.microsoft.applicationinsights.web.internal.ThreadContext;
import com.microsoft.applicationinsights.web.internal.RequestTelemetryContext;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.regex.Pattern;

/**
 * Records the browser's random anonymous ID as the App Insights user_Id so unique visitors can be
 * counted without sign-in. Only UUIDs are accepted, so nothing personal can be smuggled in.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class AnonymousUserFilter extends OncePerRequestFilter {

    static final String HEADER = "X-Client-Id";

    private static final Pattern UUID = Pattern.compile(
            "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$");

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String id = clientId(request);
        if (id != null) {
            // Null when the App Insights agent isn't attached (local runs, tests)
            RequestTelemetryContext context = ThreadContext.getRequestTelemetryContext();
            RequestTelemetry telemetry = context != null ? context.getHttpRequestTelemetry() : null;
            if (telemetry != null) {
                telemetry.getContext().getUser().setId(id);
            }
        }
        chain.doFilter(request, response);
    }

    static String clientId(HttpServletRequest request) {
        String id = request.getHeader(HEADER);
        return id != null && UUID.matcher(id).matches() ? id.toLowerCase() : null;
    }
}
