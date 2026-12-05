package com.nutriscan.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "nutriscan")
public record NutriScanProperties(
        boolean demoMode,
        String corsAllowedOrigins,
        AzureOpenAi azureOpenai,
        Usda usda
) {
    public record AzureOpenAi(String endpoint, String apiKey, String deployment, String reasoningEffort) {
        public boolean isConfigured() {
            return endpoint != null && !endpoint.isBlank() && apiKey != null && !apiKey.isBlank();
        }
    }

    public record Usda(String apiKey, String baseUrl) {
        public boolean isConfigured() {
            return apiKey != null && !apiKey.isBlank();
        }
    }
}
