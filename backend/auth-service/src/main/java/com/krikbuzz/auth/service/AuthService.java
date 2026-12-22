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
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * Business logic for user signup, login, password reset, and brute-force protection.
 */
@Service
public class AuthService {

    private static final Pattern HAS_LETTER = Pattern.compile(".*[A-Za-z].*");
    private static final Pattern HAS_DIGIT = Pattern.compile(".*\\d.*");
    private static final Set<String> WEAK_PASSWORDS = Set.of(
            "123456", "12345678", "123456789", "password", "password1", "qwerty123", "admin123", "000000"
    );
    private static final int MAX_FAILED_LOGINS = 5;
    private static final long LOCKOUT_MS = 60_000L;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final EmailValidatorService emailValidator;
    private final String dummyHash;
    private final ConcurrentHashMap<String, FailedLoginTracker> failedLogins = new ConcurrentHashMap<>();

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil,
            EmailValidatorService emailValidator
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.emailValidator = emailValidator;
        this.dummyHash = passwordEncoder.encode("timing-equalization-dummy-secret");
    }

    public AuthResponse signup(SignupRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase(Locale.ROOT);
        EmailValidatorService.ValidationOutcome emailCheck = emailValidator.validate(normalizedEmail);
        if (!emailCheck.valid()) {
            throw new ApiException(400, "INVALID_EMAIL", emailCheck.message());
        }

        String cleanName = req.name().trim();
        if (cleanName.length() < 2 || !HAS_LETTER.matcher(cleanName).matches()) {
            throw new ApiException(400, "INVALID_NAME", "Display name must be at least 2 characters and contain letters");
        }

        validatePasswordStrength(req.password());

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
        EmailValidatorService.ValidationOutcome emailCheck = emailValidator.validate(normalizedEmail);
        if (!emailCheck.valid()) {
            throw new ApiException(400, "INVALID_EMAIL", emailCheck.message());
        }

        FailedLoginTracker tracker = failedLogins.get(normalizedEmail);
        if (tracker != null && tracker.lockedUntil() > System.currentTimeMillis()) {
            long secLeft = Math.max(1L, (tracker.lockedUntil() - System.currentTimeMillis()) / 1000L);
            throw new ApiException(429, "ACCOUNT_TEMP_LOCKED",
                    "Too many failed login attempts. Try again in " + secLeft + "s.");
        }

        UserDocument doc = userRepository.findByEmail(normalizedEmail).orElse(null);
        String hashToCheck = doc != null ? doc.getPasswordHash() : dummyHash;
        boolean passwordMatches = passwordEncoder.matches(req.password(), hashToCheck);

        if (doc == null || !passwordMatches) {
            recordFailedLogin(normalizedEmail);
            throw new ApiException(401, "INVALID_CREDENTIALS", "Invalid email or password");
        }

        failedLogins.remove(normalizedEmail);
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
        validatePasswordStrength(newPassword);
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

    private void validatePasswordStrength(String password) {
        if (password == null || password.length() < 6) {
            throw new ApiException(400, "WEAK_PASSWORD", "Password must be at least 6 characters long");
        }
        if (WEAK_PASSWORDS.contains(password.toLowerCase(Locale.ROOT))) {
            throw new ApiException(400, "WEAK_PASSWORD", "That password is too common. Choose a stronger password.");
        }
        if (!HAS_LETTER.matcher(password).matches() || !HAS_DIGIT.matcher(password).matches()) {
            throw new ApiException(400, "WEAK_PASSWORD", "Password must contain at least one letter and one number");
        }
    }

    private void recordFailedLogin(String email) {
        failedLogins.compute(email, (k, existing) -> {
            long now = System.currentTimeMillis();
            if (existing == null || now - existing.windowStart() > LOCKOUT_MS) {
                return new FailedLoginTracker(1, now, 0L);
            }
            int count = existing.count() + 1;
            long lock = count >= MAX_FAILED_LOGINS ? now + LOCKOUT_MS : 0L;
            return new FailedLoginTracker(count, existing.windowStart(), lock);
        });
    }

    private record FailedLoginTracker(int count, long windowStart, long lockedUntil) {}
}
