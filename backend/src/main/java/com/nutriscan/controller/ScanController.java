package com.nutriscan.controller;

import com.nutriscan.model.ScanResult;
import com.nutriscan.service.FoodVisionService;
import com.nutriscan.service.ScanService;
import com.nutriscan.service.UsdaNutritionService;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api")
public class ScanController {

    private static final Set<String> ALLOWED_TYPES = Set.of("image/jpeg", "image/png", "image/webp");
    static final int MAX_FOOD_NAME_LENGTH = 60;

    private final ScanService scanService;
    private final FoodVisionService visionService;
    private final UsdaNutritionService usdaService;

    public ScanController(ScanService scanService, FoodVisionService visionService, UsdaNutritionService usdaService) {
        this.scanService = scanService;
        this.visionService = visionService;
        this.usdaService = usdaService;
    }

    @PostMapping(value = "/scan", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ScanResult scan(@RequestParam("image") MultipartFile image) throws IOException {
        if (image.isEmpty()) {
            throw new IllegalArgumentException("Image is empty.");
        }
        String type = image.getContentType();
        if (type == null || !ALLOWED_TYPES.contains(type)) {
            throw new IllegalArgumentException("Unsupported image type. Use JPEG, PNG or WebP.");
        }
        return scanService.scan(image.getBytes(), type);
    }

    @PostMapping(value = "/lookup", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ScanResult lookup(@RequestBody LookupRequest request) {
        return scanService.lookup(cleanFoodName(request.foodName()));
    }

    static String cleanFoodName(String name) {
        String cleaned = name == null ? "" : name.replaceAll("[\\p{Cntrl}\"]", " ").replaceAll("\\s+", " ").trim();
        if (cleaned.isEmpty()) {
            throw new IllegalArgumentException("Type the name of the food.");
        }
        if (cleaned.length() > MAX_FOOD_NAME_LENGTH) {
            throw new IllegalArgumentException("Keep the food name under " + MAX_FOOD_NAME_LENGTH + " characters.");
        }
        return cleaned;
    }

    public record LookupRequest(String foodName) {
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "status", "ok",
                "demoMode", scanService.isDemoMode(),
                "azureOpenAiConfigured", visionService.isConfigured(),
                "azureOpenAiAuth", visionService.authMode(),
                "usdaConfigured", usdaService.isConfigured()
        );
    }
}
