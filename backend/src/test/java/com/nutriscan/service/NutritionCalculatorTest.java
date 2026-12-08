package com.nutriscan.service;

import com.nutriscan.model.FoodIdentification;
import com.nutriscan.model.Nutrient;
import com.nutriscan.model.NutrientType;
import com.nutriscan.model.ScanResult;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class NutritionCalculatorTest {

    private final NutritionCalculator calculator = new NutritionCalculator();

    @Test
    void build_scalesPer100gToServingSize() {
        ScanResult result = calculator.build(food(200), Map.of(NutrientType.PROTEIN, 10.0), "test");

        Nutrient protein = result.perServing().stream().filter(n -> n.key().equals("protein")).findFirst().orElseThrow();
        assertEquals(20.0, protein.amount());
        assertEquals(40.0, protein.dailyValuePercent());
    }

    @Test
    void build_chickenBreast_dominantMacroIsProtein() {
        ScanResult result = calculator.build(food(100),
                Map.of(NutrientType.PROTEIN, 31.0, NutrientType.FAT, 3.6, NutrientType.CARBOHYDRATES, 0.0), "test");

        assertEquals("Protein", result.dominantMacro());
        assertTrue(result.macroSplit().proteinPercent() > 75);
    }

    @Test
    void richestIn_excludesCaloriesAndLimitNutrients() {
        ScanResult result = calculator.build(food(100), Map.of(
                NutrientType.CALORIES, 1000.0,
                NutrientType.SODIUM, 2000.0,
                NutrientType.FIBER, 7.0,
                NutrientType.VITAMIN_C, 45.0), "test");

        List<String> keys = result.richestIn().stream().map(Nutrient::key).toList();
        assertEquals(List.of("vitaminC", "fiber"), keys);
    }

    private static FoodIdentification food(double grams) {
        return new FoodIdentification(true, "Test", "test", 1, "", "1 serving", grams, Map.of(), List.of(), "", null, null, null, null);
    }
}
