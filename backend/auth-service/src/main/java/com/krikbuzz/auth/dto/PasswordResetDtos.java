package com.krikbuzz.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request DTOs for forgot-password and reset-password flows.
 */
public final class PasswordResetDtos {
    private PasswordResetDtos() {}

    public record ForgotPasswordRequest(@NotBlank @Email String email) {}

    public record ResetPasswordRequest(
            @NotBlank @Email String email,
            @NotBlank String resetToken,
            @NotBlank @Size(min = 6, max = 128) String newPassword
    ) {}
}
