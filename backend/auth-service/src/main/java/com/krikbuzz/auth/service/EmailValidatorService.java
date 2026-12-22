package com.krikbuzz.auth.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.naming.CommunicationException;
import javax.naming.NameNotFoundException;
import javax.naming.NamingException;
import javax.naming.directory.Attribute;
import javax.naming.directory.Attributes;
import javax.naming.directory.DirContext;
import javax.naming.directory.InitialDirContext;
import java.util.Hashtable;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * Validates that signup emails have:
 * 1. Valid RFC-style syntax (no double dots, valid TLD >= 2 chars).
 * 2. Non-disposable / non-fake domain.
 * 3. Real DNS MX (or A) record so completely non-existent domains are rejected.
 *    (Gracefully skips DNS failure only when network/DNS itself is unreachable.)
 */
@Service
public class EmailValidatorService {
    private static final Logger log = LoggerFactory.getLogger(EmailValidatorService.class);

    private static final Pattern EMAIL_REGEX = Pattern.compile(
            "^[A-Za-z0-9](?:[A-Za-z0-9._%+-]{0,62}[A-Za-z0-9])?@[A-Za-z0-9.-]+\\.[A-Za-z]{2,12}$"
    );

    private static final Set<String> DISPOSABLE_DOMAINS = Set.of(
            "mailinator.com", "tempmail.com", "temp-mail.org", "10minutemail.com",
            "guerrillamail.com", "yopmail.com", "throwawaymail.com", "fakeinbox.com",
            "trashmail.com", "getnada.com", "dispostable.com", "sharklasers.com",
            "example.com", "example.org", "example.net", "invalid.com", "test.com",
            "fake.com", "asdf.com", "xyz.xyz"
    );

    private static final Set<String> TRUSTED_DOMAINS = Set.of(
            "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com",
            "yahoo.com", "icloud.com", "proton.me", "protonmail.com", "krikbuzz.live"
    );

    private final boolean verifyDns;
    private final ConcurrentHashMap<String, Boolean> dnsCache = new ConcurrentHashMap<>();

    public EmailValidatorService(
            @Value("${krikbuzz.auth.verify-email-dns:true}") boolean verifyDns
    ) {
        this.verifyDns = verifyDns;
    }

    public ValidationOutcome validate(String rawEmail) {
        if (rawEmail == null || rawEmail.isBlank()) {
            return ValidationOutcome.invalid("Email address is required.");
        }
        String email = rawEmail.trim().toLowerCase(Locale.ROOT);
        if (email.contains("..") || !EMAIL_REGEX.matcher(email).matches()) {
            return ValidationOutcome.invalid("Please enter a valid email address (e.g. name@gmail.com).");
        }
        String domain = email.substring(email.indexOf('@') + 1);
        if (domain.startsWith("-") || domain.endsWith("-") || !domain.contains(".")) {
            return ValidationOutcome.invalid("Email domain format is invalid.");
        }
        if (DISPOSABLE_DOMAINS.contains(domain)) {
            return ValidationOutcome.invalid("Temporary or fake email domains are not allowed.");
        }
        if (!verifyDns || TRUSTED_DOMAINS.contains(domain)) {
            return ValidationOutcome.ok();
        }
        Boolean cached = dnsCache.get(domain);
        if (cached != null) {
            return cached
                    ? ValidationOutcome.ok()
                    : ValidationOutcome.invalid("This email domain does not exist or cannot receive mail.");
        }
        boolean domainExists = checkDomainDns(domain);
        dnsCache.put(domain, domainExists);
        return domainExists
                ? ValidationOutcome.ok()
                : ValidationOutcome.invalid("This email domain does not exist or cannot receive mail.");
    }

    private boolean checkDomainDns(String domain) {
        try {
            Hashtable<String, String> env = new Hashtable<>();
            env.put("java.naming.factory.initial", "com.sun.jndi.dns.DnsContextFactory");
            env.put("com.sun.jndi.dns.timeout.initial", "1500");
            env.put("com.sun.jndi.dns.timeout.retries", "1");
            DirContext ctx = new InitialDirContext(env);
            try {
                Attributes attrs = ctx.getAttributes(domain, new String[]{"MX", "A"});
                Attribute mx = attrs.get("MX");
                Attribute a = attrs.get("A");
                return (mx != null && mx.size() > 0) || (a != null && a.size() > 0);
            } finally {
                ctx.close();
            }
        } catch (NameNotFoundException ex) {
            // Domain genuinely does not exist in DNS!
            return false;
        } catch (CommunicationException ex) {
            // Offline/sandboxed environment without DNS access — do not false-fail
            log.debug("DNS unreachable for domain {}: {}", domain, ex.getMessage());
            return true;
        } catch (NamingException ex) {
            log.debug("DNS lookup issue for domain {}: {}", domain, ex.getMessage());
            return false;
        }
    }

    public record ValidationOutcome(boolean valid, String message) {
        static ValidationOutcome ok() { return new ValidationOutcome(true, null); }
        static ValidationOutcome invalid(String msg) { return new ValidationOutcome(false, msg); }
    }
}
