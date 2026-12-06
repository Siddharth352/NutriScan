package com.nutriscan.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class FoodVisionServiceTest {

    @Test
    void resourceBaseUrl_foundryProjectEndpoint_usesHostRoot() {
        assertEquals("https://res.services.ai.azure.com",
                FoodVisionService.resourceBaseUrl("https://res.services.ai.azure.com/api/projects/my-proj"));
        assertEquals("https://res.openai.azure.com",
                FoodVisionService.resourceBaseUrl("https://res.openai.azure.com/"));
    }
}
