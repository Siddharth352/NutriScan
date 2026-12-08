package com.nutriscan.service;

import com.nutriscan.model.FoodIdentification;
import com.nutriscan.model.MealComponent;
import com.nutriscan.model.Nutrient;
import com.nutriscan.model.NutrientType;
import com.nutriscan.model.ScanResult;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/** Turns per-100 g nutrient values into the per-serving breakdown and insights shown to the user. */
@Component
public class NutritionCalculator {

    private static final int RICHEST_IN_COUNT = 3;

    public ScanResult build(FoodIdentification food, Map<NutrientType, Double> per100g, String source) {
        double servingGrams = food.servingGrams() > 0 ? food.servingGrams() : 100;
        double factor = servingGrams / 100.0;

        List<Nutrient> per100 = new ArrayList<>();
        List<Nutrient> perServing = new ArrayList<>();
        for (NutrientType type : NutrientType.values()) {
            double value = Math.max(0, per100g.getOrDefault(type, 0.0));
            per100.add(toNutrient(type, value));
            perServing.add(toNutrient(type, value * factor));
        }

        double protein = per100g.getOrDefault(NutrientType.PROTEIN, 0.0);
        double carbs = per100g.getOrDefault(NutrientType.CARBOHYDRATES, 0.0);
        double fat = per100g.getOrDefault(NutrientType.FAT, 0.0);

        return new ScanResult(
                true,
                food.foodName(),
                food.confidence(),
                food.description(),
                food.servingDescription(),
                round(servingGrams),
                per100,
                perServing,
                macroSplit(protein, carbs, fat),
                dominantMacro(protein, carbs, fat),
                richestIn(perServing),
                food.highlights() == null ? List.of() : food.highlights(),
                food.healthTip(),
                food.dailyIntake(),
                food.dailyIntakeNote(),
                food.healthierSwaps(),
                source,
                MealComponent.mergeDuplicates(food.components())
        );
    }

    static ScanResult.MacroSplit macroSplit(double protein, double carbs, double fat) {
        double pCal = protein * 4;
        double cCal = carbs * 4;
        double fCal = fat * 9;
        double total = pCal + cCal + fCal;
        if (total <= 0) {
            return new ScanResult.MacroSplit(0, 0, 0);
        }
        return new ScanResult.MacroSplit(round(pCal / total * 100), round(cCal / total * 100), round(fCal / total * 100));
    }

    static String dominantMacro(double protein, double carbs, double fat) {
        if (protein <= 0 && carbs <= 0 && fat <= 0) {
            return null;
        }
        if (protein >= carbs && protein >= fat) {
            return NutrientType.PROTEIN.label();
        }
        return carbs >= fat ? NutrientType.CARBOHYDRATES.label() : NutrientType.FAT.label();
    }

    /** Beneficial nutrients with the highest % Daily Value per serving. */
    static List<Nutrient> richestIn(List<Nutrient> perServing) {
        return perServing.stream()
                .filter(n -> {
                    NutrientType type = typeOf(n.key());
                    return type != NutrientType.CALORIES && !type.limitNutrient();
                })
                .filter(n -> n.dailyValuePercent() != null && n.dailyValuePercent() >= 1)
                .sorted(Comparator.comparingDouble(Nutrient::dailyValuePercent).reversed())
                .limit(RICHEST_IN_COUNT)
                .toList();
    }

    private static Nutrient toNutrient(NutrientType type, double amount) {
        double dv = type.dailyValue() > 0 ? round(amount / type.dailyValue() * 100) : 0;
        return new Nutrient(type.key(), type.label(), round(amount), type.unit(), dv);
    }

    private static NutrientType typeOf(String key) {
        for (NutrientType type : NutrientType.values()) {
            if (type.key().equals(key)) {
                return type;
            }
        }
        throw new IllegalArgumentException("Unknown nutrient " + key);
    }

    private static double round(double value) {
        return Math.round(value * 10) / 10.0;
    }
}
