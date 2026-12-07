package com.nutriscan.web;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class AnonymousUserFilterTest {

    @Test
    void clientId_uuid_isNormalisedToLowerCase() {
        assertEquals("3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b",
                AnonymousUserFilter.clientId(request("3F2B8C1E-9A4D-4E6F-8B7A-1C2D3E4F5A6B")));
    }

    @Test
    void clientId_nonUuid_isIgnored() {
        assertNull(AnonymousUserFilter.clientId(request("someone@example.com")));
        assertNull(AnonymousUserFilter.clientId(new MockHttpServletRequest()));
    }

    private static MockHttpServletRequest request(String id) {
        var request = new MockHttpServletRequest();
        request.addHeader(AnonymousUserFilter.HEADER, id);
        return request;
    }
}
