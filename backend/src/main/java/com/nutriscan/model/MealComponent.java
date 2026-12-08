package com.nutriscan.model;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * One visible food in a meal, e.g. the dal on a thali, with its estimated total weight.
 * {@code count} is how many identical pieces it covers, so three apples are one component with count 3.
 */
public record MealComponent(String name, double grams, int count) {

    public MealComponent {
        // The model may omit count, which Jackson reads as 0.
        count = Math.max(1, count);
    }

    public MealComponent(String name, double grams) {
        this(name, grams, 1);
    }

    /** Folds repeated entries of the same food into one, summing weight and count. */
    public static List<MealComponent> mergeDuplicates(List<MealComponent> components) {
        if (components == null) {
            return List.of();
        }
        Map<String, MealComponent> byName = new LinkedHashMap<>();
        for (MealComponent c : components) {
            if (c == null || c.name() == null || c.name().isBlank()) {
                continue;
            }
            byName.merge(c.name().trim().toLowerCase(Locale.ROOT), c,
                    (a, b) -> new MealComponent(a.name(), a.grams() + b.grams(), a.count() + b.count()));
        }
        return new ArrayList<>(byName.values());
    }
}
