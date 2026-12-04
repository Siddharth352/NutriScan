package com.nutriscan.model;

public record Nutrient(
        String key,
        String label,
        double amount,
        String unit,
        Double dailyValuePercent
) {
}
