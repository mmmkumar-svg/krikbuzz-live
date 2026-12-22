package com.krikbuzz.auth.config;

import com.krikbuzz.auth.model.UserDocument;
import com.krikbuzz.auth.repository.UserRepository;
import com.krikbuzz.common.model.Role;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Locale;

/**
 * Creates the default admin account on startup using environment variables.
 * This is the only way an admin role is assigned — never via public signup.
 */
@Component
public class AdminSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminSeeder.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String adminEmail;
    private final String adminPassword;
    private final String adminName;

    public AdminSeeder(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${krikbuzz.admin.email:admin@krikbuzz.live}") String adminEmail,
            @Value("${krikbuzz.admin.password:Admin@Krikbuzz2026!}") String adminPassword,
            @Value("${krikbuzz.admin.name:Match Admin}") String adminName
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.adminEmail = adminEmail.trim().toLowerCase(Locale.ROOT);
        this.adminPassword = adminPassword;
        this.adminName = adminName;
    }

    @Override
    public void run(String... args) {
        userRepository.findByEmail(adminEmail).ifPresentOrElse(
                existing -> {
                    if (existing.getRole() != Role.ADMIN) {
                        existing.setRole(Role.ADMIN);
                        existing.setUpdatedAt(System.currentTimeMillis());
                        userRepository.save(existing);
                        log.info("Promoted seeded admin account {}", adminEmail);
                    }
                },
                () -> {
                    UserDocument admin = new UserDocument(
                            adminEmail,
                            adminName,
                            passwordEncoder.encode(adminPassword),
                            Role.ADMIN
                    );
                    userRepository.save(admin);
                    log.info("Seeded admin account {}", adminEmail);
                }
        );
    }
}
