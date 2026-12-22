package com.krikbuzz.ai.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request body for POST /api/matches/{id}/ask.
 */
public record AskRequest(
        @NotBlank @Size(max = 400) String question
) {}
