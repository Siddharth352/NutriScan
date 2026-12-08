package com.nutriscan.service;

import com.azure.core.credential.AccessToken;
import com.azure.core.credential.SimpleTokenCache;
import com.azure.core.credential.TokenRequestContext;
import com.azure.core.credential.TokenCredential;
import com.azure.identity.DefaultAzureCredentialBuilder;
import com.azure.identity.ManagedIdentityCredentialBuilder;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nutriscan.config.NutriScanProperties;
import com.nutriscan.model.FoodIdentification;
import com.nutriscan.model.NutrientType;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.net.URI;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** Identifies food in an image and estimates its nutrition using an Azure OpenAI vision model. */
@Service
public class FoodVisionService {

    private static final Logger log = LoggerFactory.getLogger(FoodVisionService.class);

    private static final String SYSTEM_PROMPT = """
            You are a nutrition expert. Identify the food in the photo and estimate its nutrition.
            If it shows several different foods eaten together (a fruit bowl, salad, thali, plate, a bowl with
            toppings), treat them as one meal. Scan the whole photo, edges included, and list every distinct
            food as its own component, with grams from its visible amount: each fruit in a fruit bowl, each
            vegetable in a salad, each dish on a thali, plus toppings, nuts, seeds, sauces and drizzles.
            Never merge them into a generic entry like 'Mixed fruit'. Name a meal of up to 3 items after them
            (e.g. 'Rice, dal and curd'), otherwise after the dish (e.g. 'Fruit bowl'), and give servingGrams
            and per100g for the whole meal combined.
            Before naming it, check texture and surface, not just colour: lookalike foods are easy to confuse,
            e.g. dry shreds or flakes (grated coconut, grated cheese) vs smooth and creamy (curd, yogurt),
            loose grains (rice, semolina) vs paste or batter, crumbly (paneer, feta) vs firm (tofu).
            If it could still be more than one food, pick the likeliest and lower confidence.
            Respond ONLY with a JSON object of this exact shape:
            {
              "isFood": boolean,
              "foodName": "short common name, e.g. 'Apple (red, raw)'",
              "usdaSearchTerm": "generic search term for the USDA FoodData Central database, e.g. 'apple raw with skin'",
              "confidence": number between 0 and 1,
              "description": "max 8 words describing what you see",
              "servingDescription": "typical serving visible in the photo, e.g. '1 medium apple'",
              "servingGrams": number,
              "components": [{ "name": "short name of one visible food", "grams": number, "count": number }],
              "per100g": { %s },
              "highlights": ["1-3 fitness tags, max 3 words each, e.g. 'Low calorie', 'Pre-workout fuel'"],
              "healthTip": "one fitness tip, max 10 words",
              "dailyIntake": "recommended amount per day for a healthy adult in everyday units with grams, e.g. '1-2 medium apples (180-360 g)'",
              "dailyIntakeNote": "why that limit, max 10 words, e.g. 'High in natural sugar; balance with other fruits'",
              "healthierSwaps": {
                "protein": "similar food with more protein and the gain, max 8 words, e.g. 'Greek yogurt: 3x the protein'",
                "fiber": "similar food with more fibre and the gain, max 8 words, e.g. 'Pear: 2x the fibre'",
                "vitamins": "similar food richer in vitamins/minerals, name them, max 8 words, e.g. 'Kiwi: 10x vitamin C'"
              }
            }
            All per100g values are numbers per 100 g of edible portion, using these units: %s.
            components has one entry for a single food; for a meal its grams add up to servingGrams.
            Identical pieces are ONE component: 3 apples is {"name": "Apple", "grams": 546, "count": 3}
            with grams as their total; count is 1 for foods that aren't countable pieces (rice, dal, salad).
            For each healthierSwaps goal use an empty string if this food is already one of the best choices for it.
            If the image is not food, set isFood=false, explain in description, and use 0 / empty values elsewhere.
            For packaged foods, identify the product type generically. Never include markdown.
            """;

    private static final String TOKEN_SCOPE = "https://cognitiveservices.azure.com/.default";

    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final NutriScanProperties.AzureOpenAi config;
    private volatile SimpleTokenCache tokenCache;

    public FoodVisionService(RestClient.Builder builder, ObjectMapper objectMapper, NutriScanProperties properties) {
        this.restClient = builder.build();
        this.objectMapper = objectMapper;
        this.config = properties.azureOpenai();
    }

    public boolean isConfigured() {
        return config != null && config.isConfigured();
    }

    public FoodIdentification identify(byte[] image, String mimeType) {
        String dataUrl = "data:" + mimeType + ";base64," + Base64.getEncoder().encodeToString(image);
        return complete(List.of(
                Map.of("type", "text", "text", "What food is this and what is its nutrition?"),
                // low detail is a 512 px thumbnail, too coarse to tell apart small items in a bowl or plate
                Map.of("type", "image_url", "image_url", Map.of("url", dataUrl, "detail", "high"))
        ));
    }

    /** Used when the user corrects a wrong guess: no photo, so a typical single serving is assumed. */
    public FoodIdentification identifyByName(String foodName) {
        return complete(List.of(Map.of("type", "text", "text", """
                There is no photo. The user says the food is: "%s".
                Treat that as the food (set isFood=false only if it is not a food). Use the amount the user
                gave (e.g. '1 scoop', '2 tbsp') as the serving, otherwise assume one typical serving,
                and estimate its nutrition.""".formatted(foodName))));
    }

    private FoodIdentification complete(List<Map<String, Object>> userContent) {
        if (!isConfigured()) {
            throw new IllegalStateException(
                    "Azure OpenAI is not configured. Set AZURE_OPENAI_ENDPOINT, or DEMO_MODE=true.");
        }

        Map<String, Object> body = Map.of(
                "model", config.deployment(),
                "messages", List.of(
                        Map.of("role", "system", "content", buildSystemPrompt()),
                        Map.of("role", "user", "content", userContent)
                ),
                "response_format", Map.of("type", "json_object"),
                "reasoning_effort", config.reasoningEffort(),
                // Reasoning models count hidden reasoning tokens against this limit, so leave headroom
                "max_completion_tokens", 4000
        );

        String url = resourceBaseUrl(config.endpoint()) + "/openai/v1/chat/completions";

        try {
            JsonNode response = restClient.post()
                    .uri(url)
                    .headers(this::addAuth)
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

    public String authMode() {
        return config != null && config.usesApiKey() ? "api-key" : "entra-id";
    }

    private void addAuth(HttpHeaders headers) {
        if (config.usesApiKey()) {
            headers.set("api-key", config.apiKey());
        } else {
            try {
                headers.setBearerAuth(token().getToken());
            } catch (RuntimeException e) {
                throw new ExternalServiceException("Could not get an Entra ID token for Azure OpenAI: " + e.getMessage(), e);
            }
        }
    }

    /**
     * Fetches the token at startup and keeps it fresh in the background, so scans never wait for
     * Managed Identity. The cache only renews within a few minutes of expiry, so frequent calls are cheap.
     */
    @EventListener(ApplicationReadyEvent.class)
    @Scheduled(initialDelay = 120_000, fixedDelay = 120_000)
    public void prefetchToken() {
        if (!isConfigured() || config.usesApiKey()) {
            return;
        }
        try {
            token();
        } catch (RuntimeException e) {
            log.warn("Could not prefetch Azure OpenAI token: {}", e.getMessage());
        }
    }

    /** Managed Identity on Azure, az login locally; tokens are cached until shortly before expiry. */
    private AccessToken token() {
        if (tokenCache == null) {
            synchronized (this) {
                if (tokenCache == null) {
                    // App Service sets IDENTITY_ENDPOINT; skip DefaultAzureCredential's slower probing there
                    TokenCredential credential = System.getenv("IDENTITY_ENDPOINT") != null
                            ? new ManagedIdentityCredentialBuilder().build()
                            : new DefaultAzureCredentialBuilder().build();
                    var context = new TokenRequestContext().addScopes(TOKEN_SCOPE);
                    tokenCache = new SimpleTokenCache(() -> credential.getToken(context));
                }
            }
        }
        return tokenCache.getToken().block();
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

    /** Foundry shows project URLs like https://x.services.ai.azure.com/api/projects/p; the v1 API lives at the host root. */
    static String resourceBaseUrl(String endpoint) {
        URI uri = URI.create(endpoint.trim());
        return uri.getScheme() + "://" + uri.getAuthority();
    }
}
