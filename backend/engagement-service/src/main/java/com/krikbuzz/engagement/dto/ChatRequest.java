package com.krikbuzz.engagement.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request body for POST /api/matches/{id}/chat.
 */
public record ChatRequest(
        @NotBlank @Size(max = 400) String text
) {}
