package com.nutriscan.model;

import java.util.List;

/**
 * Nutrients tracked by the app, with FDA daily values and USDA FoodData Central nutrient numbers.
 */
public enum NutrientType {
    CALORIES("calories", "Calories", "kcal", 2000, false, List.of("208", "958", "957")),
    PROTEIN("protein", "Protein", "g", 50, false, List.of("203")),
    CARBOHYDRATES("carbohydrates", "Carbohydrates", "g", 275, false, List.of("205")),
    FIBER("fiber", "Fiber", "g", 28, false, List.of("291")),
    SUGARS("sugars", "Sugars", "g", 50, true, List.of("269")),
    FAT("fat", "Total Fat", "g", 78, false, List.of("204")),
    SATURATED_FAT("saturatedFat", "Saturated Fat", "g", 20, true, List.of("606")),
    CHOLESTEROL("cholesterol", "Cholesterol", "mg", 300, true, List.of("601")),
    SODIUM("sodium", "Sodium", "mg", 2300, true, List.of("307")),
    POTASSIUM("potassium", "Potassium", "mg", 4700, false, List.of("306")),
    CALCIUM("calcium", "Calcium", "mg", 1300, false, List.of("301")),
    IRON("iron", "Iron", "mg", 18, false, List.of("303")),
    MAGNESIUM("magnesium", "Magnesium", "mg", 420, false, List.of("304")),
    VITAMIN_C("vitaminC", "Vitamin C", "mg", 90, false, List.of("401")),
    VITAMIN_A("vitaminA", "Vitamin A", "µg", 900, false, List.of("320"));

    private final String key;
    private final String label;
    private final String unit;
    private final double dailyValue;
    private final boolean limitNutrient;
    private final List<String> usdaNumbers;

    NutrientType(String key, String label, String unit, double dailyValue, boolean limitNutrient,
                 List<String> usdaNumbers) {
        this.key = key;
        this.label = label;
        this.unit = unit;
        this.dailyValue = dailyValue;
        this.limitNutrient = limitNutrient;
        this.usdaNumbers = usdaNumbers;
    }

    public String key() { return key; }
    public String label() { return label; }
    public String unit() { return unit; }
    public double dailyValue() { return dailyValue; }

    /** True for nutrients you generally want to limit, so they never count as a "highlight". */
    public boolean limitNutrient() { return limitNutrient; }

    /** USDA nutrient numbers in priority order. */
    public List<String> usdaNumbers() { return usdaNumbers; }

    public boolean isMacro() {
        return this == PROTEIN || this == CARBOHYDRATES || this == FAT;
    }
}
