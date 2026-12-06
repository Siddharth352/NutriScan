package com.nutriscan.model;

/** A similar food that is better for each fitness goal; an empty value means this food is already a top pick. */
public record HealthierSwaps(String protein, String fiber, String vitamins) {
}
