package com.nutriscan;

import com.microsoft.applicationinsights.attach.ApplicationInsights;
import com.nutriscan.config.NutriScanProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableConfigurationProperties(NutriScanProperties.class)
@EnableScheduling
public class NutriScanApplication {

    public static void main(String[] args) {
        // Must run before Spring starts so requests, dependencies and logs are captured
        String insights = System.getenv("APPLICATIONINSIGHTS_CONNECTION_STRING");
        if (insights != null && !insights.isBlank()) {
            ApplicationInsights.attach();
        }
        SpringApplication.run(NutriScanApplication.class, args);
    }
}
