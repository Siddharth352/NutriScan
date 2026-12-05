package com.nutriscan.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nutriscan.config.NutriScanProperties;
import com.nutriscan.model.FoodIdentification;
import com.nutriscan.model.NutrientType;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** Identifies food in an image and estimates its nutrition using an Azure OpenAI vision model. */
@Service
public class FoodVisionService {

    private static final String SYSTEM_PROMPT = """
            You are a nutrition expert. Identify the main food item in the photo and estimate its nutrition.
            Respond ONLY with a JSON object of this exact shape:
            {
              "isFood": boolean,
              "foodName": "short common name, e.g. 'Apple (red, raw)'",
              "usdaSearchTerm": "generic search term for the USDA FoodData Central database, e.g. 'apple raw with skin'",
              "confidence": number between 0 and 1,
              "description": "one sentence describing what you see",
              "servingDescription": "typical serving visible in the photo, e.g. '1 medium apple'",
              "servingGrams": number,
              "per100g": { %s },
              "highlights": ["2-4 short fitness-relevant facts about this food"],
              "healthTip": "one short practical tip for someone tracking fitness/diet"
            }
            All per100g values are numbers per 100 g of edible portion, using these units: %s.
            If the image is not food, set isFood=false, explain in description, and use 0 / empty values elsewhere.
            For packaged foods, identify the product type generically. Never include markdown.
            """;

    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final NutriScanProperties.AzureOpenAi config;

    public FoodVisionService(RestClient.Builder builder, ObjectMapper objectMapper, NutriScanProperties properties) {
        this.restClient = builder.build();
        this.objectMapper = objectMapper;
        this.config = properties.azureOpenai();
    }

    public boolean isConfigured() {
        return config != null && config.isConfigured();
    }

    public FoodIdentification identify(byte[] image, String mimeType) {
        if (!isConfigured()) {
            throw new IllegalStateException(
                    "Azure OpenAI is not configured. Set AZURE_OPENAI_ENDPOINT and AZURE_OPENAI_API_KEY, or DEMO_MODE=true.");
        }

        String dataUrl = "data:" + mimeType + ";base64," + Base64.getEncoder().encodeToString(image);
        Map<String, Object> body = Map.of(
                "model", config.deployment(),
                "messages", List.of(
                        Map.of("role", "system", "content", buildSystemPrompt()),
                        Map.of("role", "user", "content", List.of(
                                Map.of("type", "text", "text", "What food is this and what is its nutrition?"),
                                Map.of("type", "image_url", "image_url", Map.of("url", dataUrl, "detail", "low"))
                        ))
                ),
                "response_format", Map.of("type", "json_object"),
                "reasoning_effort", config.reasoningEffort(),
                // Reasoning models count hidden reasoning tokens against this limit, so leave headroom
                "max_completion_tokens", 4000
        );

        String url = trimTrailingSlash(config.endpoint()) + "/openai/v1/chat/completions";

        try {
            JsonNode response = restClient.post()
                    .uri(url)
                    .header("api-key", config.apiKey())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);

            String content = response.path("choices").path(0).path("message").path("content").asText();
            return objectMapper.readValue(content, FoodIdentification.class);
        } catch (RestClientResponseException e) {
            throw new ExternalServiceException("Azure OpenAI request failed (" + e.getStatusCode().value() + "): "
                    + e.getResponseBodyAsString(), e);
        } catch (ExternalServiceException e) {
            throw e;
        } catch (Exception e) {
            throw new ExternalServiceException("Could not read the AI response: " + e.getMessage(), e);
        }
    }

    private static String buildSystemPrompt() {
        String keys = Arrays.stream(NutrientType.values())
                .map(n -> "\"" + n.key() + "\": number")
                .collect(Collectors.joining(", "));
        String units = Arrays.stream(NutrientType.values())
                .map(n -> n.key() + " in " + n.unit())
                .collect(Collectors.joining(", "));
        return SYSTEM_PROMPT.formatted(keys, units);
    }

    private static String trimTrailingSlash(String value) {
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }
}
