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
        var filter = new RateLimitFilter(2, Clock.fixed(START, ZoneOffset.UTC));
        assertEquals(200, scan(filter, "1.1.1.1:5000"));
        assertEquals(200, scan(filter, "1.1.1.1:6000"));
        assertEquals(429, scan(filter, "1.1.1.1:7000"));
        assertEquals(200, scan(filter, "2.2.2.2"));

        var later = new RateLimitFilter(2, Clock.offset(Clock.fixed(START, ZoneOffset.UTC), Duration.ofMinutes(1)));
        assertEquals(200, scan(later, "1.1.1.1"));
    }

    @Test
    void scan_spoofedForwardedFor_limitsByAppendedClientIp() throws Exception {
        var filter = new RateLimitFilter(1, Clock.fixed(START, ZoneOffset.UTC));
        assertEquals(200, scan(filter, "9.9.9.1, 3.3.3.3:1234"));
        assertEquals(429, scan(filter, "9.9.9.2, 3.3.3.3:5678"));
    }

    @Test
    void health_isNeverLimited() throws Exception {
        var filter = new RateLimitFilter(1, Clock.fixed(START, ZoneOffset.UTC));
        for (int i = 0; i < 3; i++) {
            var request = new MockHttpServletRequest("GET", "/api/health");
            var response = new MockHttpServletResponse();
            filter.doFilter(request, response, new MockFilterChain());
            assertEquals(200, response.getStatus());
        }
    }

    private static int scan(RateLimitFilter filter, String forwardedFor) throws Exception {
        var request = new MockHttpServletRequest("POST", "/api/scan");
        request.addHeader("X-Forwarded-For", forwardedFor);
        var response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        return response.getStatus();
    }
}
