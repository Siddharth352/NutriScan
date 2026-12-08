package com.nutriscan.model;

/** One visible food in a mixed meal, e.g. the dal on a thali, with its estimated weight. */
public record MealComponent(String name, double grams) {
}
