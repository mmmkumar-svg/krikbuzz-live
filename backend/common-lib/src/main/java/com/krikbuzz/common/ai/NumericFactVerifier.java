package com.krikbuzz.common.ai;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Post-generation anti-hallucination guardrail.
 * Extracts every numeric token (integers, decimals, scores like 156/3, overs like 16.2)
 * from an LLM-generated response and ensures EVERY number is strictly present
 * in the authoritative grounded fact ledger built from MongoDB match state.
 */
public final class NumericFactVerifier {
    private static final Pattern NUMBER_PATTERN = Pattern.compile("(?<![A-Za-z_])\\d+(?:\\.\\d+)?(?![A-Za-z_])");
    // Neutral structural ordinals/small formatting tokens that are not fabricated stats
    private static final Set<String> ALWAYS_ALLOWED = Set.of("1st", "2nd", "3rd", "1", "2", "3", "4", "6", "0", "10", "20");

    private NumericFactVerifier() {}

    public static VerificationResult verify(String generatedText, Set<String> allowedNumbers, boolean strictSmallNumbers) {
        if (generatedText == null || generatedText.isBlank()) {
            return new VerificationResult(false, List.of("EMPTY_RESPONSE"));
        }
        Set<String> normalizedAllowed = new HashSet<>();
        if (allowedNumbers != null) {
            for (String n : allowedNumbers) {
                normalizedAllowed.add(normalizeNumber(n));
            }
        }
        List<String> ungrounded = new java.util.ArrayList<>();
        Matcher matcher = NUMBER_PATTERN.matcher(generatedText);
        while (matcher.find()) {
            String raw = matcher.group();
            String norm = normalizeNumber(raw);
            if (normalizedAllowed.contains(norm)) {
                continue;
            }
            if (!strictSmallNumbers && ALWAYS_ALLOWED.contains(norm)) {
                continue;
            }
            // Allow matching rounded integer portion only if exact decimal exists? NO — strict!
            ungrounded.add(raw);
        }
        return new VerificationResult(ungrounded.isEmpty(), ungrounded);
    }

    public static Set<String> extractNumbers(String text) {
        Set<String> nums = new HashSet<>();
        if (text == null) return nums;
        Matcher m = NUMBER_PATTERN.matcher(text);
        while (m.find()) {
            nums.add(normalizeNumber(m.group()));
        }
        return nums;
    }

    public static String normalizeNumber(String raw) {
        if (raw == null) return "";
        String s = raw.trim();
        if (s.contains(".")) {
            // Strip trailing zeros after decimal if exact zero (e.g., 8.00 -> 8) while keeping 16.2 as 16.2
            s = s.replaceAll("(\\.\\d*?[1-9])0+$", "$1").replaceAll("\\.0+$", "");
        }
        return s;
    }

    public record VerificationResult(boolean verified, List<String> ungroundedNumbers) {}
}
