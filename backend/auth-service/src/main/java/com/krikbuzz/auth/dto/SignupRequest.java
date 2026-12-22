package com.krikbuzz.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request body for POST /api/auth/signup.
 * Note: Role is intentionally omitted — public signup always assigns "fan".
 */
public record SignupRequest(
        @NotBlank @Email String email,
        @NotBlank @Size(min = 6, max = 128) String password,
        @NotBlank @Size(min = 2, max = 60) String name
) {}
