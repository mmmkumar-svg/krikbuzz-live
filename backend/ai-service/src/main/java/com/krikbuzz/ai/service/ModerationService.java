package com.krikbuzz.ai.service;

import com.krikbuzz.common.ai.NumericFactVerifier;
import org.springframework.stereotype.Service;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Multi-layer AI chat moderation pipeline:
 *  Layer 1: Unicode NFKC normalization, zero-width stripping, leetspeak decoding, de-spacing.
 *  Layer 2: High-precision English + Hinglish abuse, slur, threat, harassment & spam rules.
 *  Layer 3: Optional LLM safety classifier (Gemini/Groq/OpenRouter) when API key is configured.
 * Fails closed on detected abuse -> engagement-service returns HTTP 422.
 */
@Service
public class ModerationService {

    private static final Pattern ZERO_WIDTH = Pattern.compile("[\\u200B-\\u200F\\u202A-\\u202E\\uFEFF]");
    private static final Pattern SPAM_URL = Pattern.compile("(https?://|www\\.|bit\\.ly|tinyurl|t\\.me/|discord\\.gg)", Pattern.CASE_INSENSITIVE);
    private static final Pattern REPEATED_CHARS = Pattern.compile("(.)\\1{2,}");

    private static final List<String> SEVERE_TERMS = List.of(
            "kill yourself", "kys", "go die", "hope you die", "i will kill", "shoot you", "rape",
            "nigger", "faggot", "retard", "bastard", "motherfucker", "fucker", "fucking",
            "fuck", "bitch", "asshole", "shithead", "dickhead", "cunt", "whore", "slut",
            "madarchod", "bhenchod", "behenchod", "chutiya", "chutiye", "bhosdike", "bsdk",
            "gandu", "harami", "randi", "lodu", "laudu", "mc ", "bc "
    );

    private static final List<String> ABUSE_WORDS = List.of(
            "idiot", "idiots", "moron", "stupid", "dumb", "dumbass", "loser", "trash",
            "scum", "clown", "pathetic", "hate", "abuse", "shut up", "stfu", "kamina",
            "kutte", "kutta", "saale", "suar", "ullu", "shit", "damn you", "ass"
    );

    private final LlmAdapterService llmAdapter;

    public ModerationService(LlmAdapterService llmAdapter) {
        this.llmAdapter = llmAdapter;
    }

    public ModerationResult moderate(String rawText) {
        if (rawText == null || rawText.isBlank()) {
            return new ModerationResult(false, "EMPTY", 1.0, "Empty message is not allowed", "rule-guard");
        }
        String normalized = normalizeForModeration(rawText);
        String despaced = normalized.replaceAll("\\s+", "");
        String padded = " " + normalized + " ";

        if (SPAM_URL.matcher(rawText).find()) {
            return new ModerationResult(false, "SPAM_LINK", 0.96, "External links are blocked to prevent spam", "rule-guard");
        }

        for (String term : SEVERE_TERMS) {
            String compact = term.replaceAll("\\s+", "");
            if (padded.contains(term) || (compact.length() >= 4 && despaced.contains(compact))) {
                return new ModerationResult(false, "ABUSE_OR_HARASSMENT", 0.99,
                        "Abusive, hateful, or threatening language is not allowed in fan chat", "rule-guard");
            }
        }

        String[] tokens = normalized.split("\\s+");
        // Also collapse isolated single-letter obfuscation sequences like "i d i o t" -> "idiot"
        java.util.regex.Matcher spaced = Pattern.compile("\\b(?:[a-z]\\s+){2,}[a-z]\\b").matcher(normalized);
        StringBuilder collapsedBuilder = new StringBuilder();
        while (spaced.find()) {
            collapsedBuilder.append(" ").append(spaced.group().replaceAll("\\s+", "")).append(" ");
        }
        String collapsedObfuscations = collapsedBuilder.toString();

        for (String word : ABUSE_WORDS) {
            if (word.contains(" ")) {
                if (normalized.contains(word)) {
                    return new ModerationResult(false, "INSULT_OR_HARASSMENT", 0.92,
                            "Please keep the fan chat respectful — personal insults are blocked", "rule-guard");
                }
            } else {
                if (collapsedObfuscations.contains(" " + word + " ")) {
                    return new ModerationResult(false, "INSULT_OR_HARASSMENT", 0.93,
                            "Please keep the fan chat respectful — obfuscated abusive wording is blocked", "rule-guard");
                }
                for (String t : tokens) {
                    if (t.equals(word)) {
                        return new ModerationResult(false, "INSULT_OR_HARASSMENT", 0.91,
                                "Please keep the fan chat respectful — abusive wording is blocked", "rule-guard");
                    }
                }
            }
        }

        // Layer 3: Optional LLM toxicity check for nuanced harassment/dogwhistles
        if (!"deterministic".equals(llmAdapter.getActiveProvider())) {
            String system = """
                    You are a strict live-sports chat safety classifier.
                    Decide if the fan message contains abuse, harassment, slurs, profanity, threats, hate speech, sexual content, or spam.
                    Friendly cricket banter, cheering, and normal disagreement about players/tactics ARE allowed.
                    Reply with ONLY one token: ALLOW or BLOCK|<short reason>.
                    """;
            Optional<String> verdict = llmAdapter.complete(system, "Message: " + rawText, 40);
            if (verdict.isPresent()) {
                String v = verdict.get().trim();
                if (v.toUpperCase(Locale.ROOT).startsWith("BLOCK")) {
                    String reason = v.contains("|") ? v.substring(v.indexOf('|') + 1).trim()
                            : "Blocked by AI safety moderation";
                    return new ModerationResult(false, "AI_SAFETY_BLOCK", 0.88, reason, llmAdapter.getActiveProvider());
                }
                return new ModerationResult(true, "SAFE", 0.95, "ok", llmAdapter.getActiveProvider());
            }
        }

        return new ModerationResult(true, "SAFE", 0.98, "ok", "rule-guard");
    }

    static String normalizeForModeration(String input) {
        String s = Normalizer.normalize(input, Normalizer.Form.NFKC);
        s = ZERO_WIDTH.matcher(s).replaceAll("");
        s = s.toLowerCase(Locale.ROOT);
        // Leetspeak canonicalization
        s = s.replace('@', 'a')
                .replace('4', 'a')
                .replace('3', 'e')
                .replace('1', 'i')
                .replace('!', 'i')
                .replace('0', 'o')
                .replace('$', 's')
                .replace('5', 's')
                .replace('7', 't')
                .replace('*', 'u');
        s = s.replaceAll("[^a-z0-9\\s]", " ");
        s = REPEATED_CHARS.matcher(s).replaceAll("$1$1");
        s = s.replaceAll("\\s+", " ").trim();
        return s;
    }

    public record ModerationResult(boolean allowed, String category, double confidence, String reason, String provider) {}
}
