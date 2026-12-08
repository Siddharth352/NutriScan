package com.nutriscan.service;

import com.nutriscan.config.NutriScanProperties;
import com.nutriscan.model.FoodIdentification;
import com.nutriscan.model.HealthierSwaps;
import com.nutriscan.model.MealComponent;
import com.nutriscan.model.NutrientType;
import com.nutriscan.model.ScanResult;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class ScanService {

    private static final Logger log = LoggerFactory.getLogger(ScanService.class);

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
        return buildResult(demoMode ? demoApple() : visionService.identify(image, mimeType), "Scan");
    }

    /** Looks up a food the user typed in after a wrong guess. */
    public ScanResult lookup(String foodName) {
        return buildResult(demoMode ? demoApple() : visionService.identifyByName(foodName), "Lookup");
    }

    private ScanResult buildResult(FoodIdentification food, String kind) {
        if (!food.isFood()) {
            log.info("{}: not food", kind);
            return ScanResult.notFood(food.description());
        }

        // USDA has one entry per food, so a mixed plate would be priced as just one of its items.
        // Several of the same food (e.g. 3 apples) still counts as one.
        boolean mixed = MealComponent.mergeDuplicates(food.components()).size() > 1;
        String searchTerm = food.usdaSearchTerm() != null ? food.usdaSearchTerm() : food.foodName();
        Optional<Map<NutrientType, Double>> usda = mixed ? Optional.empty() : usdaService.lookup(searchTerm);
        String source = usda.isPresent() ? "USDA FoodData Central" : demoMode ? "Demo data" : "AI estimate";
        log.info("{}: food=\"{}\" confidence={} source={}", kind, food.foodName(), food.confidence(), source);
        return calculator.build(food, usda.orElseGet(() -> fromAi(food.per100g())), source);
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
                List.of("Keeps you full", "Low calorie", "Pre-workout fuel"),
                "Eat the skin — that's where the fiber is.",
                "1-2 medium apples (180-360 g)",
                "Natural sugars add up; mix with other fruits",
                new HealthierSwaps("Greek yogurt with apple: 10x protein", "Pear: 2x the fibre", "Kiwi: 20x vitamin C"),
                List.of(new MealComponent("Apple", 182))
        );
    }
}
