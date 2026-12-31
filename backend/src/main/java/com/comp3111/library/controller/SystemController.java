package com.comp3111.library.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/system")
public class SystemController {

    private final com.comp3111.library.service.QwenService qwenService;

    @Autowired
    public SystemController(com.comp3111.library.service.QwenService qwenService) {
        this.qwenService = qwenService;
    }

    @GetMapping("/ai-status")
    public ResponseEntity<Map<String, Object>> aiStatus() {
        boolean enabled = qwenService.enabled();

        Map<String, Object> features = new LinkedHashMap<>();
        features.put("summary", enabled);
        features.put("sentiment", enabled);
        features.put("agent", enabled);
        features.put("textAnalysis", enabled);
        features.put("recommendation", enabled);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("aiEnabled", enabled);
        body.put("features", features);

        return ResponseEntity.ok(body);
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", "UP");
        return ResponseEntity.ok(body);
    }
}
