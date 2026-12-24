package com.inventariotm.backend.shared.http;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class StaticUploadsConfiguration implements WebMvcConfigurer {
    private final String storageDir;

    public StaticUploadsConfiguration(@Value("${app.storage-dir}") String storageDir) {
        this.storageDir = storageDir;
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String path = java.nio.file.Path.of(storageDir).toAbsolutePath().normalize().toUri().toString();
        String legacyPath = java.nio.file.Path.of("..", "backend", "uploads").toAbsolutePath().normalize().toUri().toString();
        registry.addResourceHandler("/uploads/**").addResourceLocations(path, legacyPath);
    }
}
