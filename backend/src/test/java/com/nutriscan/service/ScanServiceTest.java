package com.nutriscan.service;

import com.nutriscan.config.NutriScanProperties;
import com.nutriscan.model.FoodIdentification;
import com.nutriscan.model.MealComponent;
import com.nutriscan.model.NutrientType;
import com.nutriscan.model.ScanResult;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ScanServiceTest {

    private final FoodVisionService vision = mock(FoodVisionService.class);
    private final UsdaNutritionService usda = mock(UsdaNutritionService.class);
    private final ScanService service = new ScanService(vision, usda, new NutritionCalculator(),
            new NutriScanProperties(false, null, 0, 0, 0, null, null));

    @Test
    void scan_mixedPlate_usesAiEstimateInsteadOfUsda() {
        when(vision.identify(new byte[0], "image/jpeg")).thenReturn(food(List.of(
                new MealComponent("Rice", 150), new MealComponent("Dal", 120))));

        ScanResult result = service.scan(new byte[0], "image/jpeg");

        verify(usda, never()).lookup(anyString());
        assertEquals("AI estimate", result.nutritionSource());
        assertEquals(2, result.components().size());
    }

    @Test
    void scan_singleFood_usesUsda() {
        when(vision.identify(new byte[0], "image/jpeg")).thenReturn(food(List.of(new MealComponent("Rice", 150))));
        when(usda.lookup("test")).thenReturn(Optional.of(Map.of(NutrientType.PROTEIN, 2.7)));

        assertEquals("USDA FoodData Central", service.scan(new byte[0], "image/jpeg").nutritionSource());
    }

    @Test
    void scan_sameFoodRepeated_mergesIntoOneCountedComponentAndUsesUsda() {
        when(vision.identify(new byte[0], "image/jpeg")).thenReturn(food(List.of(
                new MealComponent("Apple", 180), new MealComponent("apple ", 170), new MealComponent("Apple", 190))));
        when(usda.lookup("test")).thenReturn(Optional.of(Map.of(NutrientType.PROTEIN, 0.3)));

        ScanResult result = service.scan(new byte[0], "image/jpeg");

        assertEquals("USDA FoodData Central", result.nutritionSource());
        assertEquals(List.of(new MealComponent("Apple", 540, 3)), result.components());
    }

    private static FoodIdentification food(List<MealComponent> components) {
        return new FoodIdentification(true, "Test", "test", 1, "", "1 plate", 270,
                Map.of("protein", 5.0), List.of(), "", null, null, null, components);
    }
}
