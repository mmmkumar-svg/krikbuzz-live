package com.krikbuzz.auth;

import com.krikbuzz.auth.service.EmailValidatorService;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class EmailValidatorServiceTest {

    private final EmailValidatorService validator = new EmailValidatorService(false);

    @Test
    void rejectsMalformedAndDisposableEmails() {
        assertFalse(validator.validate("").valid());
        assertFalse(validator.validate("notanemail").valid());
        assertFalse(validator.validate("a..b@gmail.com").valid());
        assertFalse(validator.validate("user@mailinator.com").valid());
        assertFalse(validator.validate("user@example.com").valid());
        assertFalse(validator.validate("user@yopmail.com").valid());
    }

    @Test
    void acceptsValidRealEmailDomains() {
        assertTrue(validator.validate("rohit@gmail.com").valid());
        assertTrue(validator.validate("admin@krikbuzz.live").valid());
    }
}
