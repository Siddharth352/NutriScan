package com.nutriscan.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.nutriscan.config.NutriScanProperties;
import com.nutriscan.model.NutrientType;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.EnumMap;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

/** Looks up verified per-100 g nutrient values from USDA FoodData Central. */
@Service
public class UsdaNutritionService {

    private static final Logger log = LoggerFactory.getLogger(UsdaNutritionService.class);

    private final RestClient restClient;
    private final NutriScanProperties.Usda config;

    public UsdaNutritionService(RestClient.Builder builder, NutriScanProperties properties) {
        this.restClient = builder.build();
        this.config = properties.usda();
    }

    public boolean isConfigured() {
        return config != null && config.isConfigured();
    }

    /** Returns per-100 g values for the best match, or empty if not configured / no match / on error. */
    public Optional<Map<NutrientType, Double>> lookup(String query) {
        if (!isConfigured() || query == null || query.isBlank()) {
            return Optional.empty();
        }
        try {
            String url = UriComponentsBuilder.fromHttpUrl(config.baseUrl() + "/foods/search")
                    .queryParam("query", query)
                    .queryParam("dataType", "Foundation,SR Legacy")
                    .queryParam("pageSize", 5)
                    .queryParam("api_key", config.apiKey())
                    .encode()
                    .toUriString();

            JsonNode response = restClient.get().uri(url).retrieve().body(JsonNode.class);
            JsonNode foods = response == null ? null : response.path("foods");
            if (foods == null || !foods.isArray()) {
                return Optional.empty();
            }
            for (JsonNode food : foods) {
                Map<NutrientType, Double> values = extract(food.path("foodNutrients"));
                if (values.containsKey(NutrientType.CALORIES) && values.containsKey(NutrientType.PROTEIN)) {
                    return Optional.of(values);
                }
            }
        } catch (Exception e) {
            log.warn("USDA lookup failed, falling back to AI estimates: {}", e.getMessage());
        }
        return Optional.empty();
    }

    private static Map<NutrientType, Double> extract(JsonNode foodNutrients) {
        Map<String, Double> byNumber = new HashMap<>();
        for (JsonNode n : foodNutrients) {
            String number = n.path("nutrientNumber").asText("");
            if (!number.isEmpty() && n.has("value")) {
                byNumber.putIfAbsent(number, n.path("value").asDouble());
            }
        }
        Map<NutrientType, Double> result = new EnumMap<>(NutrientType.class);
        for (NutrientType type : NutrientType.values()) {
            type.usdaNumbers().stream()
                    .filter(byNumber::containsKey)
                    .findFirst()
                    .ifPresent(num -> result.put(type, byNumber.get(num)));
        }
        return result;
    }
}
