package com.krikbuzz.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Gemini LLM adapter with deterministic grounded fallback.
 * Falls back cleanly to Optional.empty() when no Gemini API key is set or upstream times out,
 * so the deterministic grounded engine keeps every feature 100% live and accurate.
 */
@Service
public class LlmAdapterService {
    private static final Logger log = LoggerFactory.getLogger(LlmAdapterService.class);

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final RestClient restClient;
    private final String activeProvider;
    private final String geminiKey;
    private final String geminiModel;

    public LlmAdapterService(
            @Value("${krikbuzz.llm.provider:auto}") String provider,
            @Value("${krikbuzz.llm.gemini.api-key:}") String geminiKey,
            @Value("${krikbuzz.llm.gemini.model:gemini-2.0-flash}") String geminiModel
    ) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2000);
        factory.setReadTimeout(4500);
        this.restClient = RestClient.builder().requestFactory(factory).build();

        this.geminiKey = geminiKey == null ? "" : geminiKey.trim();
        this.geminiModel = geminiModel;

        String p = provider == null ? "auto" : provider.trim().toLowerCase();
        if ("auto".equals(p)) {
            this.activeProvider = !this.geminiKey.isBlank() ? "gemini" : "deterministic";
        } else if ("gemini".equals(p) && !this.geminiKey.isBlank()) {
            this.activeProvider = "gemini";
        } else {
            this.activeProvider = "deterministic";
        }
        log.info("AI Service initialized with active LLM provider: {}", this.activeProvider);
    }

    public String getActiveProvider() {
        return activeProvider;
    }

    public Optional<String> complete(String systemPrompt, String userPrompt, int maxTokens) {
        try {
            if ("gemini".equals(activeProvider) && !geminiKey.isBlank()) {
                return callGemini(systemPrompt, userPrompt, maxTokens);
            }
            return Optional.empty();
        } catch (Exception ex) {
            log.debug("LLM provider '{}' call failed, using deterministic grounded engine: {}", activeProvider, ex.getMessage());
            return Optional.empty();
        }
    }

    private Optional<String> callGemini(String systemPrompt, String userPrompt, int maxTokens) throws Exception {
        String url = "https://generativelanguage.googleapis.com/v1beta/models/" + geminiModel + ":generateContent?key=" + geminiKey;
        Map<String, Object> body = Map.of(
                "system_instruction", Map.of("parts", List.of(Map.of("text", systemPrompt))),
                "contents", List.of(Map.of("parts", List.of(Map.of("text", userPrompt)))),
                "generationConfig", Map.of("temperature", 0.0, "maxOutputTokens", maxTokens)
        );
        String raw = restClient.post().uri(url)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(String.class);
        JsonNode root = objectMapper.readTree(raw);
        String text = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
        return text.isBlank() ? Optional.empty() : Optional.of(text.trim());
    }
}
