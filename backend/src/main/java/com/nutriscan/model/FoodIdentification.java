package com.nutriscan.model;

import java.util.List;
import java.util.Map;

/** Structured output requested from the vision model. Nutrient values are per 100 g. */
public record FoodIdentification(
        boolean isFood,
        String foodName,
        String usdaSearchTerm,
        double confidence,
        String description,
        String servingDescription,
        double servingGrams,
        Map<String, Double> per100g,
        List<String> highlights,
        String healthTip,
        String dailyIntake,
        String dailyIntakeNote,
        HealthierSwaps healthierSwaps,
        List<MealComponent> components
) {
}
