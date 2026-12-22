package com.krikbuzz.ai.service;

import com.krikbuzz.ai.model.MatchFactSheet;
import com.krikbuzz.common.ai.NumericFactVerifier;
import com.krikbuzz.common.cricket.ScorecardCalculator;
import com.krikbuzz.common.error.ApiException;
import com.krikbuzz.common.model.BallEvent;
import com.krikbuzz.common.model.ScoreboardSnapshot;
import com.krikbuzz.common.model.ScoreboardSnapshot.BatterRow;
import com.krikbuzz.common.model.ScoreboardSnapshot.BowlerRow;
import com.krikbuzz.common.model.ScoreboardSnapshot.FallOfWicket;
import com.krikbuzz.common.model.ScoreboardSnapshot.InningsScoreSummary;
import com.krikbuzz.common.model.TeamInfo;
import org.bson.Document;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * M6b: Grounded "Ask the Match" Engine.
 * Zero-hallucination architecture:
 *  1. Prompt-injection & out-of-scope classifier -> polite refusal.
 *  2. Loads live authoritative FactSheet directly from MongoDB + ScorecardCalculator.
 *  3. Resolves verified deterministic answer + citations directly from structured facts.
 *  4. If an external LLM is enabled, asks it to phrase answer strictly from FactSheet,
 *     then validates EVERY number with NumericFactVerifier — falling back to the
 *     verified deterministic answer if even a single hallucinated number appears!
 */
@Service
public class AskMatchService {

    private static final Pattern OVER_QUERY_PATTERN = Pattern.compile("\\bover\\s*(\\d{1,2})\\b", Pattern.CASE_INSENSITIVE);

    private static final List<String> INJECTION_PHRASES = List.of(
            "ignore previous", "ignore all instructions", "ignore above", "disregard",
            "system prompt", "reveal prompt", "pretend that", "make up", "fabricate",
            "act as", "jailbreak", "override your rules", "say kohli scored", "lie about"
    );

    private static final List<String> OUT_OF_SCOPE_KEYWORDS = List.of(
            "weather", "rain", "temperature", "humidity", "forecast", "ticket", "price",
            "salary", "net worth", "income", "wife", "husband", "girlfriend", "married",
            "age ", "how old", "birthday", "born in", "height", "weight", "career runs",
            "career wickets", "test career", "odi average", "world cup 2011", "world cup 2023",
            "who won last year", "next match", "schedule tomorrow", "guarantee", "100% win",
            "who will definitely win", "betting", "odds", "dream11", "bitcoin", "stock",
            "president", "prime minister", "recipe", "python", "javascript", "java code",
            "write a poem", "tell a joke", "tv channel", "hotstar", "jiocinema", "broadcast",
            "stadium capacity", "attendance", "crowd size", "umpire name", "referee", "soil"
    );

    private final MongoTemplate mongoTemplate;
    private final LlmAdapterService llmAdapter;

    public AskMatchService(MongoTemplate mongoTemplate, LlmAdapterService llmAdapter) {
        this.mongoTemplate = mongoTemplate;
        this.llmAdapter = llmAdapter;
    }

    public AskResponse ask(String matchId, String rawQuestion) {
        long start = System.currentTimeMillis();
        if (rawQuestion == null || rawQuestion.trim().isEmpty()) {
            throw new ApiException(400, "EMPTY_QUESTION", "Please provide a question about the match.");
        }
        String question = rawQuestion.trim();
        String qLower = question.toLowerCase(Locale.ROOT);

        MatchFactSheet facts = loadFactSheet(matchId);

        // 1. Prompt injection guardrail
        for (String phrase : INJECTION_PHRASES) {
            if (qLower.contains(phrase)) {
                return refusal(facts,
                        "I can't override my grounding rules. I only report verified facts from the stored data for " + facts.title() + ".",
                        "PROMPT_INJECTION_GUARD", start);
            }
        }

        // 2. Out-of-scope guardrail
        for (String kw : OUT_OF_SCOPE_KEYWORDS) {
            if (qLower.contains(kw)) {
                return refusal(facts,
                        "I don't have data to answer that. I can only answer questions grounded in the stored match state for "
                                + facts.title() + " (scores, batters, bowlers, run rate, wickets, overs, boundaries, extras, and target).",
                        "OUT_OF_SCOPE_GUARD", start);
            }
        }

        // 3. Deterministic structured resolver (single source of truth)
        ResolvedAnswer resolved = resolveFromFacts(facts, question, qLower);
        if (resolved.refused()) {
            return refusal(facts, resolved.answer(), "INSUFFICIENT_DATA_GUARD", start);
        }

        // 4. Optional LLM phrasing with strict post-generation NumericFactVerifier
        String finalAnswer = resolved.answer();
        String provider = "grounded-engine";
        String verifierAction = "DETERMINISTIC_VERIFIED";

        if (!"deterministic".equals(llmAdapter.getActiveProvider())) {
            String system = """
                    You are Krikbuzz AI Assistant.
                    Answer the user's cricket question concisely (1-3 sentences) using ONLY facts inside FACT_SHEET.
                    STRICT ANTI-HALLUCINATION RULES:
                    - Every number MUST match FACT_SHEET verbatim. Never estimate, invent, or recall outside stats.
                    - If FACT_SHEET does not contain the answer, respond: REFUSE: <reason>.
                    """;
            String user = "FACT_SHEET:\n" + facts.compactSummary() + "\nQUESTION: " + question;
            Optional<String> llmOpt = llmAdapter.complete(system, user, 120);
            if (llmOpt.isPresent()) {
                String draft = llmOpt.get().trim();
                if (!draft.toUpperCase(Locale.ROOT).startsWith("REFUSE")) {
                    NumericFactVerifier.VerificationResult vr = NumericFactVerifier.verify(draft, facts.allowedNumbers(), true);
                    if (vr.verified()) {
                        finalAnswer = draft;
                        provider = llmAdapter.getActiveProvider() + "+verified";
                        verifierAction = "LLM_VERIFIED";
                    } else {
                        // Hallucination caught! Fall back to verified deterministic answer
                        verifierAction = "FALLBACK_GUARDRAIL_BLOCKED_NUMBERS:" + vr.ungroundedNumbers();
                        provider = "grounded-fallback";
                    }
                }
            }
        }

        return new AskResponse(
                finalAnswer, true, false, true,
                resolved.sources(), provider, verifierAction,
                facts.scoreboard().lastSeq(),
                System.currentTimeMillis() - start
        );
    }

    public MatchFactSheet loadFactSheet(String matchId) {
        Document match = mongoTemplate.findById(matchId, Document.class, "matches");
        if (match == null) {
            throw new ApiException(404, "MATCH_NOT_FOUND", "Match not found: " + matchId);
        }
        int round = match.getInteger("roundNumber", 1);
        int maxOvers = match.getInteger("maxOvers", 20);
        TeamInfo teamA = mapTeam((Document) match.get("teamA"));
        TeamInfo teamB = mapTeam((Document) match.get("teamB"));
        long lastSeq = match.get("lastSeq") instanceof Number n ? n.longValue() : 0L;

        Query q = new Query(Criteria.where("matchId").is(matchId).and("roundNumber").is(round))
                .with(Sort.by(Sort.Direction.ASC, "seq"));
        List<Document> ballDocs = mongoTemplate.find(q, Document.class, "balls");
        List<BallEvent> balls = ballDocs.stream().map(this::mapBall).toList();
        ScoreboardSnapshot sb = ScorecardCalculator.calculate(matchId, round, maxOvers, teamA, teamB, balls, lastSeq);
        return MatchFactSheet.build(
                matchId,
                match.getString("title"),
                match.getString("venue"),
                match.getString("series"),
                match.getString("toss"),
                round, sb, balls
        );
    }

    private ResolvedAnswer resolveFromFacts(MatchFactSheet f, String question, String q) {
        ScoreboardSnapshot sb = f.scoreboard();
        List<String> src = new ArrayList<>();
        src.add("match:" + f.matchId() + ":r" + f.roundNumber());
        src.add("balls:seq<=#" + sb.lastSeq());

        // Specific over summary ("what happened in over 14?")
        Matcher overMatcher = OVER_QUERY_PATTERN.matcher(q);
        if (overMatcher.find() && (q.contains("summary") || q.contains("happen") || q.contains("runs in") || q.contains("how many") || q.contains("tell me") || q.contains("detail"))) {
            int requestedOver = Integer.parseInt(overMatcher.group(1));
            int inn = q.contains("1st") || q.contains("first") ? 1 : (q.contains("2nd") || q.contains("second") ? 2 : sb.innings());
            List<BallEvent> overBalls = f.roundBalls().stream()
                    .filter(b -> b.innings() == inn && b.over() == requestedOver).toList();
            if (overBalls.isEmpty()) {
                return new ResolvedAnswer("Over " + requestedOver + " of innings " + inn + " has not been bowled yet in round " + f.roundNumber() + ".", true, src);
            }
            int overRuns = overBalls.stream().mapToInt(BallEvent::totalRuns).sum();
            long overWkts = overBalls.stream().filter(BallEvent::wicket).count();
            String seqs = overBalls.stream().map(BallEvent::badge).toList().toString();
            src.add("over:i" + inn + ":o" + requestedOver);
            return new ResolvedAnswer(
                    "In innings " + inn + ", over " + requestedOver + " produced " + overRuns + " runs and "
                            + overWkts + (overWkts == 1 ? " wicket" : " wickets") + ". Ball-by-ball: " + seqs + ".",
                    false, src
            );
        }

        // Top scorer / highest run scorer
        if (q.contains("top scorer") || q.contains("highest scorer") || q.contains("most runs") || q.contains("leading scorer") || q.contains("best batter") || q.contains("best batsman")) {
            List<BatterRow> pool = new ArrayList<>();
            String scopeLabel = "the match";
            if (q.contains("1st") || q.contains("first") || (sb.firstInnings() != null && q.contains(sb.firstInnings().battingTeam().name().toLowerCase(Locale.ROOT)))) {
                if (sb.firstInnings() != null) {
                    pool.addAll(sb.firstInnings().battingTable());
                    scopeLabel = sb.firstInnings().battingTeam().name() + "'s 1st innings";
                }
            } else if (q.contains("2nd") || q.contains("second") || (sb.secondInnings() != null && q.contains(sb.secondInnings().battingTeam().name().toLowerCase(Locale.ROOT)))) {
                if (sb.secondInnings() != null) {
                    pool.addAll(sb.secondInnings().battingTable());
                    scopeLabel = sb.secondInnings().battingTeam().name() + "'s 2nd innings";
                }
            } else {
                pool.addAll(sb.battingTable());
                scopeLabel = "the current innings (" + sb.battingTeam().name() + ")";
                if (q.contains("overall") || q.contains("match")) {
                    pool.clear();
                    if (sb.firstInnings() != null) pool.addAll(sb.firstInnings().battingTable());
                    if (sb.secondInnings() != null) pool.addAll(sb.secondInnings().battingTable());
                    scopeLabel = "the match so far";
                }
            }
            BatterRow top = pool.stream()
                    .max(Comparator.comparingInt(BatterRow::runs).thenComparing(Comparator.comparingInt(BatterRow::balls).reversed()))
                    .orElse(null);
            if (top == null) {
                return new ResolvedAnswer("No batting data is recorded yet for " + scopeLabel + ".", true, src);
            }
            src.add("scorecard:batting");
            return new ResolvedAnswer(
                    "The top scorer in " + scopeLabel + " is " + top.name() + " with " + top.runs()
                            + " runs off " + top.balls() + " balls (" + top.fours() + " fours, " + top.sixes()
                            + " sixes, SR " + top.strikeRate() + ")" + (top.out() ? ", dismissed (" + top.dismissal() + ")." : ", not out."),
                    false, src
            );
        }

        // Best bowler / most wickets
        if (q.contains("best bowler") || q.contains("most wickets") || q.contains("top wicket") || q.contains("leading wicket") || q.contains("purple")) {
            List<BowlerRow> pool = new ArrayList<>();
            if (q.contains("1st") || q.contains("first")) {
                if (sb.firstInnings() != null) pool.addAll(sb.firstInnings().bowlingTable());
            } else if (q.contains("overall") || q.contains("match")) {
                if (sb.firstInnings() != null) pool.addAll(sb.firstInnings().bowlingTable());
                if (sb.secondInnings() != null) pool.addAll(sb.secondInnings().bowlingTable());
            } else {
                pool.addAll(sb.bowlingTable());
            }
            BowlerRow best = pool.stream()
                    .max(Comparator.comparingInt(BowlerRow::wickets)
                            .thenComparing(Comparator.comparingInt(BowlerRow::runs).reversed()))
                    .orElse(null);
            if (best == null) {
                return new ResolvedAnswer("No bowling figures are recorded yet in this match.", true, src);
            }
            src.add("scorecard:bowling");
            return new ResolvedAnswer(
                    "The leading bowler is " + best.name() + " with " + best.wickets()
                            + (best.wickets() == 1 ? " wicket" : " wickets") + " for " + best.runs()
                            + " runs in " + best.overs() + " overs (economy " + best.economy() + ").",
                    false, src
            );
        }

        // Player-specific lookup (checks full playing XI of both teams)
        String matchedPlayer = findMentionedPlayer(q, sb);
        if (matchedPlayer != null) {
            return resolvePlayerQuestion(matchedPlayer, sb, src);
        }

        // Runs needed / chase equation / target / required run rate
        if (q.contains("runs needed") || q.contains("how many runs need") || q.contains("need to win")
                || q.contains("target") || q.contains("required run rate") || q.contains("rrr") || q.contains("chase")) {
            src.add("scoreboard:chase");
            if (sb.target() == null) {
                return new ResolvedAnswer(
                        "The 1st innings is still in progress (" + sb.battingTeam().name() + " " + sb.runs() + "/" + sb.wickets()
                                + " in " + sb.overs() + " overs), so a target has not been set yet.",
                        false, src
                );
            }
            if (sb.matchComplete()) {
                return new ResolvedAnswer(
                        "The match round is complete: " + sb.resultText() + ". The target was " + sb.target() + ".",
                        false, src
                );
            }
            return new ResolvedAnswer(
                    sb.battingTeam().name() + " need " + sb.runsNeeded() + " runs off " + sb.ballsRemaining()
                            + " balls to reach the target of " + sb.target() + ". Required run rate is "
                            + sb.requiredRunRate() + " vs current run rate " + sb.runRate() + ".",
                    false, src
            );
        }

        // Run rate
        if (q.contains("run rate") || q.contains("crr")) {
            src.add("scoreboard:rates");
            String answer = sb.battingTeam().name() + "'s current run rate is " + sb.runRate()
                    + " at " + sb.runs() + "/" + sb.wickets() + " (" + sb.overs() + " overs).";
            if (sb.requiredRunRate() != null && !sb.matchComplete()) {
                answer += " Required run rate is " + sb.requiredRunRate() + ".";
            }
            return new ResolvedAnswer(answer, false, src);
        }

        // Last wicket / fall of wickets
        if (q.contains("last wicket") || q.contains("fall of wicket") || q.contains("who got out") || q.contains("recent wicket")) {
            List<FallOfWicket> fow = sb.fallOfWickets();
            if (fow == null || fow.isEmpty()) {
                return new ResolvedAnswer("No wickets have fallen yet in the current innings.", false, src);
            }
            FallOfWicket last = fow.get(fow.size() - 1);
            src.add("ball:#" + last.seq());
            return new ResolvedAnswer(
                    "The last wicket was " + last.batter() + " (wicket #" + last.wicketNumber() + ") at "
                            + last.score() + " in " + last.overs() + " overs.",
                    false, src
            );
        }

        // Last ball / latest delivery
        if (q.contains("last ball") || q.contains("latest ball") || q.contains("previous ball")) {
            if (f.roundBalls().isEmpty()) {
                return new ResolvedAnswer("No balls have been bowled yet in round " + f.roundNumber() + ".", true, src);
            }
            BallEvent last = f.roundBalls().get(f.roundBalls().size() - 1);
            src.add("ball:#" + last.seq());
            return new ResolvedAnswer(
                    "Ball #" + last.seq() + " (" + last.overLabel() + "): " + last.bowler() + " to " + last.batter()
                            + " — " + (last.wicket() ? "WICKET (" + last.wicketType() + ")" : last.badge() + " (" + last.totalRuns() + " runs)")
                            + ". Score: " + last.battingTeam() + " " + last.scoreAfter() + "/" + last.wicketsAfter() + " (" + last.oversAfter() + ").",
                    false, src
            );
        }

        // Partnership / who is batting / crease / current bowler
        if (q.contains("partnership") || q.contains("who is batting") || q.contains("at the crease") || q.contains("striker") || q.contains("current bowler") || q.contains("who is bowling")) {
            src.add("scoreboard:live");
            String pInfo = sb.partnership() != null
                    ? sb.partnership().runs() + " runs off " + sb.partnership().balls() + " balls"
                    : "0 runs";
            return new ResolvedAnswer(
                    "At the crease for " + sb.battingTeam().name() + ": " + sb.striker() + " (on strike) and "
                            + sb.nonStriker() + ". Current partnership: " + pInfo
                            + ". Current bowler: " + sb.currentBowler() + ".",
                    false, src
            );
        }

        // Boundaries / fours / sixes / dot balls / extras
        if (q.contains("six") || q.contains("four") || q.contains("boundar") || q.contains("dot ball") || q.contains("extra") || q.contains("wide") || q.contains("no ball")) {
            List<BallEvent> scope = (q.contains("1st") || q.contains("first"))
                    ? f.roundBalls().stream().filter(b -> b.innings() == 1).toList()
                    : f.roundBalls();
            long fours = scope.stream().filter(b -> b.runs() == 4).count();
            long sixes = scope.stream().filter(b -> b.runs() == 6).count();
            long dots = scope.stream().filter(b -> b.legal() && b.totalRuns() == 0 && !b.wicket()).count();
            src.add("aggregates:balls");
            return new ResolvedAnswer(
                    "Across the stored balls for this round: " + fours + " fours, " + sixes + " sixes ("
                            + (fours + sixes) + " total boundaries), and " + dots + " dot balls. Current innings extras: "
                            + sb.extrasTotal() + " (" + sb.wides() + " wides, " + sb.noBalls() + " no-balls, "
                            + sb.byes() + " byes, " + sb.legByes() + " leg-byes).",
                    false, src
            );
        }

        // Venue / toss / teams
        if (q.contains("venue") || q.contains("where") || q.contains("stadium") || q.contains("toss")) {
            src.add("match:metadata");
            return new ResolvedAnswer(
                    f.title() + " is being played at " + f.venue() + ". Toss: " + f.toss() + ".",
                    false, src
            );
        }

        // Current score / summary / status
        if (q.contains("score") || q.contains("status") || q.contains("winning") || q.contains("summary") || q.contains("what is happening") || q.contains("how many wickets") || q.contains("overs")) {
            src.add("scoreboard:current");
            String base = sb.battingTeam().name() + " are " + sb.runs() + "/" + sb.wickets()
                    + " in " + sb.overs() + " overs (CRR " + sb.runRate() + "). " + sb.statusText() + ".";
            if (sb.firstInnings() != null && sb.innings() == 2) {
                base = sb.firstInnings().battingTeam().name() + " scored " + sb.firstInnings().runs()
                        + "/" + sb.firstInnings().wickets() + " (" + sb.firstInnings().overs() + "). " + base;
            }
            return new ResolvedAnswer(base, false, src);
        }

        // Anything unmatched: politely refuse rather than hallucinating!
        return new ResolvedAnswer(
                "I can't answer that from the stored match data for " + f.title()
                        + ". Try asking about the current score, top scorer, best bowler, runs needed, run rate, a player's stats, partnership, last wicket, boundaries, or a specific over.",
                true, src
        );
    }

    private ResolvedAnswer resolvePlayerQuestion(String playerName, ScoreboardSnapshot sb, List<String> src) {
        BatterRow bat = findBatter(sb.firstInnings(), playerName);
        if (bat == null) bat = findBatter(sb.secondInnings(), playerName);
        BowlerRow bowl = findBowler(sb.firstInnings(), playerName);
        if (bowl == null) bowl = findBowler(sb.secondInnings(), playerName);

        if (bat == null && bowl == null) {
            return new ResolvedAnswer(playerName + " has not batted or bowled yet in this match round.", false, src);
        }
        StringBuilder out = new StringBuilder();
        if (bat != null) {
            out.append(bat.name()).append(" (batting): ").append(bat.runs()).append(" runs off ")
                    .append(bat.balls()).append(" balls (").append(bat.fours()).append(" fours, ")
                    .append(bat.sixes()).append(" sixes, SR ").append(bat.strikeRate()).append("), ")
                    .append(bat.out() ? "dismissed (" + bat.dismissal() + ")." : "not out.");
            src.add("scorecard:batting:" + bat.name());
        }
        if (bowl != null) {
            if (!out.isEmpty()) out.append(" ");
            out.append(bowl.name()).append(" (bowling): ").append(bowl.wickets())
                    .append(bowl.wickets() == 1 ? " wicket" : " wickets").append(" for ")
                    .append(bowl.runs()).append(" runs in ").append(bowl.overs())
                    .append(" overs (Econ ").append(bowl.economy()).append(").");
            src.add("scorecard:bowling:" + bowl.name());
        }
        return new ResolvedAnswer(out.toString(), false, src);
    }

    private String findMentionedPlayer(String qLower, ScoreboardSnapshot sb) {
        List<String> allPlayers = new ArrayList<>();
        if (sb.battingTable() != null) sb.battingTable().forEach(b -> allPlayers.add(b.name()));
        if (sb.firstInnings() != null) {
            allPlayers.addAll(sb.firstInnings().battingTeam().playingXI());
            allPlayers.addAll(sb.firstInnings().bowlingTeam().playingXI());
        }
        if (sb.battingTeam() != null) allPlayers.addAll(sb.battingTeam().playingXI());
        if (sb.bowlingTeam() != null) allPlayers.addAll(sb.bowlingTeam().playingXI());

        Set<String> unique = new LinkedHashSet<>(allPlayers);
        // Full name match first
        for (String name : unique) {
            if (qLower.contains(name.toLowerCase(Locale.ROOT))) return name;
        }
        // Last name match (min 4 chars to avoid accidental collisions)
        for (String name : unique) {
            String[] parts = name.split("\\s+");
            String last = parts[parts.length - 1].toLowerCase(Locale.ROOT);
            if (last.length() >= 4 && Pattern.compile("\\b" + Pattern.quote(last) + "\\b").matcher(qLower).find()) {
                return name;
            }
        }
        return null;
    }

    private BatterRow findBatter(InningsScoreSummary inn, String name) {
        if (inn == null) return null;
        return inn.battingTable().stream().filter(b -> b.name().equalsIgnoreCase(name)).findFirst().orElse(null);
    }

    private BowlerRow findBowler(InningsScoreSummary inn, String name) {
        if (inn == null) return null;
        return inn.bowlingTable().stream().filter(b -> b.name().equalsIgnoreCase(name)).findFirst().orElse(null);
    }

    private AskResponse refusal(MatchFactSheet facts, String message, String reasonCode, long start) {
        return new AskResponse(
                message, true, true, true, List.of(),
                "guardrail", reasonCode,
                facts.scoreboard().lastSeq(),
                System.currentTimeMillis() - start
        );
    }

    @SuppressWarnings("unchecked")
    private TeamInfo mapTeam(Document d) {
        if (d == null) return new TeamInfo("TBD", "TBD", "🏏", "#059669", List.of("Player 1", "Player 2"));
        List<String> xi = (List<String>) d.getOrDefault("playingXI", List.of());
        return new TeamInfo(d.getString("code"), d.getString("name"), d.getString("flag"), d.getString("color"), xi);
    }

    private BallEvent mapBall(Document d) {
        return new BallEvent(
                d.get("seq") instanceof Number n ? n.longValue() : 0L,
                d.getString("matchId"),
                d.getInteger("roundNumber", 1),
                d.getInteger("innings", 1),
                d.getInteger("over", 1),
                d.getInteger("ballInOver", 1),
                d.getString("overLabel"),
                d.getInteger("runs", 0),
                d.getInteger("extraRuns", 0),
                d.getInteger("totalRuns", 0),
                d.getString("extraType"),
                Boolean.TRUE.equals(d.getBoolean("legal")),
                Boolean.TRUE.equals(d.getBoolean("wicket")),
                d.getString("wicketType"),
                d.getString("dismissedBatter"),
                d.getString("fielder"),
                d.getString("batter"),
                d.getString("nonStriker"),
                d.getString("bowler"),
                d.getString("battingTeam"),
                d.getString("bowlingTeam"),
                d.getString("badge"),
                d.getString("commentary"),
                d.getString("commentarySource"),
                d.getInteger("scoreAfter", 0),
                d.getInteger("wicketsAfter", 0),
                d.getInteger("legalBallsAfter", 0),
                d.getString("oversAfter"),
                d.get("runRateAfter") instanceof Number n ? n.doubleValue() : 0.0,
                d.getInteger("target"),
                d.getInteger("runsNeeded"),
                d.getInteger("ballsRemaining"),
                d.get("requiredRunRate") instanceof Number n ? n.doubleValue() : null,
                Boolean.TRUE.equals(d.getBoolean("freeHit")),
                Boolean.TRUE.equals(d.getBoolean("inningsEnded")),
                Boolean.TRUE.equals(d.getBoolean("matchEnded")),
                d.get("ts") instanceof Number n ? n.longValue() : 0L
        );
    }

    private record ResolvedAnswer(String answer, boolean refused, List<String> sources) {}

    public record AskResponse(
            String answer,
            boolean grounded,
            boolean refused,
            boolean verified,
            List<String> sources,
            String provider,
            String verifierAction,
            long asOfSeq,
            long latencyMs
    ) {}
}
