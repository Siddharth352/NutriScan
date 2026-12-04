package com.nutriscan.service;

import com.nutriscan.config.NutriScanProperties;
import com.nutriscan.model.FoodIdentification;
import com.nutriscan.model.NutrientType;
import com.nutriscan.model.ScanResult;
import org.springframework.stereotype.Service;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class ScanService {

    private final FoodVisionService visionService;
    private final UsdaNutritionService usdaService;
    private final NutritionCalculator calculator;
    private final boolean demoMode;

    public ScanService(FoodVisionService visionService, UsdaNutritionService usdaService,
                       NutritionCalculator calculator, NutriScanProperties properties) {
        this.visionService = visionService;
        this.usdaService = usdaService;
        this.calculator = calculator;
        this.demoMode = properties.demoMode();
    }

    public ScanResult scan(byte[] image, String mimeType) {
        FoodIdentification food = demoMode ? demoApple() : visionService.identify(image, mimeType);
        if (!food.isFood()) {
            return ScanResult.notFood(food.description());
        }

        String searchTerm = food.usdaSearchTerm() != null ? food.usdaSearchTerm() : food.foodName();
        Optional<Map<NutrientType, Double>> usda = usdaService.lookup(searchTerm);
        if (usda.isPresent()) {
            return calculator.build(food, usda.get(), "USDA FoodData Central");
        }
        return calculator.build(food, fromAi(food.per100g()), demoMode ? "Demo data" : "AI estimate");
    }

    public boolean isDemoMode() {
        return demoMode;
    }

    private static Map<NutrientType, Double> fromAi(Map<String, Double> raw) {
        Map<NutrientType, Double> values = new EnumMap<>(NutrientType.class);
        if (raw != null) {
            for (NutrientType type : NutrientType.values()) {
                Double v = raw.get(type.key());
                if (v != null) {
                    values.put(type, v);
                }
            }
        }
        return values;
    }

    private static FoodIdentification demoApple() {
        return new FoodIdentification(
                true,
                "Apple (red, raw)",
                "apple raw with skin",
                0.97,
                "A whole red apple with skin.",
                "1 medium apple",
                182,
                Map.ofEntries(
                        Map.entry("calories", 52.0), Map.entry("protein", 0.3), Map.entry("carbohydrates", 13.8),
                        Map.entry("fiber", 2.4), Map.entry("sugars", 10.4), Map.entry("fat", 0.2),
                        Map.entry("saturatedFat", 0.0), Map.entry("cholesterol", 0.0), Map.entry("sodium", 1.0),
                        Map.entry("potassium", 107.0), Map.entry("calcium", 6.0), Map.entry("iron", 0.1),
                        Map.entry("magnesium", 5.0), Map.entry("vitaminC", 4.6), Map.entry("vitaminA", 3.0)
                ),
                List.of("Good source of soluble fiber (pectin) that keeps you full",
                        "Low calorie, high water content snack",
                        "Natural sugars make it a quick pre-workout energy source"),
                "Eat it with the skin on — most of the fiber and antioxidants are there."
        );
    }
}
