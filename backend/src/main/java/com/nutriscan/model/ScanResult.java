package com.nutriscan.model;

import java.util.List;

public record ScanResult(
        boolean isFood,
        String foodName,
        double confidence,
        String description,
        String servingDescription,
        double servingGrams,
        List<Nutrient> per100g,
        List<Nutrient> perServing,
        MacroSplit macroSplit,
        String dominantMacro,
        List<Nutrient> richestIn,
        List<String> highlights,
        String healthTip,
        String dailyIntake,
        String dailyIntakeNote,
        HealthierSwaps healthierSwaps,
        String nutritionSource,
        List<MealComponent> components
) {
    /** Share of calories coming from each macronutrient, in percent. */
    public record MacroSplit(double proteinPercent, double carbsPercent, double fatPercent) {
    }

    public static ScanResult notFood(String description) {
        return new ScanResult(false, null, 0, description, null, 0, List.of(), List.of(),
                null, null, List.of(), List.of(), null, null, null, null, null, List.of());
    }
}
