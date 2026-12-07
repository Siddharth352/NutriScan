package com.nutriscan.controller;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ScanControllerTest {

    @Test
    void cleanFoodName_stripsQuotesAndExtraSpaces() {
        assertEquals("grated coconut", ScanController.cleanFoodName("  grated \"coconut\"\n "));
    }

    @Test
    void cleanFoodName_blankOrTooLong_isRejected() {
        assertThrows(IllegalArgumentException.class, () -> ScanController.cleanFoodName("   "));
        assertThrows(IllegalArgumentException.class, () -> ScanController.cleanFoodName("x".repeat(61)));
    }
}
