package com.krikbuzz.engagement.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

/**
 * Request body for POST /api/matches/{id}/predictions.
 */
public record PredictionRequest(
        @Min(1) int innings,
        @Min(1) int over,
        @NotBlank String bucket
) {}
