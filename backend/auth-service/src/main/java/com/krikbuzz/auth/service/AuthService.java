package com.krikbuzz.auth.service;

import com.krikbuzz.auth.dto.AuthResponse;
import com.krikbuzz.auth.dto.LoginRequest;
import com.krikbuzz.auth.dto.SignupRequest;
import com.krikbuzz.auth.model.UserDocument;
import com.krikbuzz.auth.repository.UserRepository;
import com.krikbuzz.common.error.ApiException;
import com.krikbuzz.common.model.Role;
import com.krikbuzz.common.model.UserProfile;
import com.krikbuzz.common.security.JwtUtil;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Locale;

/**
 * Business logic for user signup, login, and token lookup.
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    // Used so login takes roughly the same time even when email does not exist
    private final String dummyHash;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtUtil jwtUtil) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.dummyHash = passwordEncoder.encode("timing-equalization-dummy-secret");
    }

    public AuthResponse signup(SignupRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase(Locale.ROOT);
        String cleanName = req.name().trim();
        if (cleanName.isBlank()) {
            throw new ApiException(400, "INVALID_NAME", "Name is required");
        }
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new ApiException(409, "EMAIL_EXISTS", "An account with this email already exists");
        }

        // Security rule: public signup ALWAYS creates a "fan" account
        UserDocument doc = new UserDocument(
                normalizedEmail,
                cleanName,
                passwordEncoder.encode(req.password()),
                Role.FAN
        );
        try {
            doc = userRepository.save(doc);
        } catch (DuplicateKeyException ex) {
            throw new ApiException(409, "EMAIL_EXISTS", "An account with this email already exists");
        }

        UserProfile profile = doc.toProfile();
        String token = jwtUtil.generateToken(profile);
        return new AuthResponse(token, profile);
    }

    public AuthResponse login(LoginRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase(Locale.ROOT);
        UserDocument doc = userRepository.findByEmail(normalizedEmail).orElse(null);

        String hashToCheck = doc != null ? doc.getPasswordHash() : dummyHash;
        boolean passwordMatches = passwordEncoder.matches(req.password(), hashToCheck);
        if (doc == null || !passwordMatches) {
            throw new ApiException(401, "INVALID_CREDENTIALS", "Invalid email or password");
        }

        UserProfile profile = doc.toProfile();
        String token = jwtUtil.generateToken(profile);
        return new AuthResponse(token, profile);
    }

    public UserProfile getCurrentUser(String authorizationHeader) {
        String token = JwtUtil.extractBearer(authorizationHeader);
        UserProfile tokenUser = jwtUtil.verify(token)
                .orElseThrow(() -> new ApiException(401, "UNAUTHORIZED", "Valid Bearer token required"));

        return userRepository.findById(tokenUser.id())
                .map(UserDocument::toProfile)
                .orElse(tokenUser);
    }

    public String createPasswordResetToken(String email) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        UserDocument doc = userRepository.findByEmail(normalizedEmail).orElse(null);
        if (doc == null) {
            return null;
        }
        String token = java.util.UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
        doc.setResetToken(token);
        doc.setResetTokenExpiresAt(System.currentTimeMillis() + 15 * 60 * 1000L);
        doc.setUpdatedAt(System.currentTimeMillis());
        userRepository.save(doc);
        return token;
    }

    public void resetPassword(String email, String resetToken, String newPassword) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        UserDocument doc = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new ApiException(400, "INVALID_RESET", "Invalid email or reset token"));
        if (doc.getResetToken() == null
                || !doc.getResetToken().equalsIgnoreCase(resetToken.trim())
                || doc.getResetTokenExpiresAt() == null
                || doc.getResetTokenExpiresAt() < System.currentTimeMillis()) {
            throw new ApiException(400, "INVALID_RESET", "Reset token is invalid or expired");
        }
        doc.setPasswordHash(passwordEncoder.encode(newPassword));
        doc.setResetToken(null);
        doc.setResetTokenExpiresAt(null);
        doc.setUpdatedAt(System.currentTimeMillis());
        userRepository.save(doc);
    }
}
