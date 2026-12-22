package com.krikbuzz.match.service;

import com.krikbuzz.common.cricket.ScorecardCalculator;
import com.krikbuzz.match.model.BallDocument;
import com.krikbuzz.match.model.MatchCounterDocument;
import com.krikbuzz.match.model.MatchDocument;
import com.krikbuzz.common.error.ApiException;
import com.krikbuzz.common.model.BallEvent;
import com.krikbuzz.common.model.InningsAiSummary;
import com.krikbuzz.common.model.MatchInfo;
import com.krikbuzz.common.model.RealtimeEnvelope;
import com.krikbuzz.common.model.ScoreboardSnapshot;
import com.krikbuzz.common.model.TeamInfo;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;

@Service
public class BallEngineService {
    private static final Logger log = LoggerFactory.getLogger(BallEngineService.class);
    private static final String[] WICKET_TYPES = {"CAUGHT", "CAUGHT", "BOWLED", "LBW", "RUN OUT", "STUMPED"};

    private final MongoTemplate mongoTemplate;
    private final MatchEventPublisher eventPublisher;
    private final RestClient aiRestClient;
    private final ExecutorService aiExecutor;
    private final ConcurrentHashMap<String, Object> matchLocks = new ConcurrentHashMap<>();
    private final Random random = new SecureRandom();

    public BallEngineService(
            MongoTemplate mongoTemplate,
            MatchEventPublisher eventPublisher,
            RestClient aiRestClient,
            @Qualifier("aiAsyncExecutor") ExecutorService aiExecutor
    ) {
        this.mongoTemplate = mongoTemplate;
        this.eventPublisher = eventPublisher;
        this.aiRestClient = aiRestClient;
        this.aiExecutor = aiExecutor;
    }

    public List<MatchInfo> listMatches() {
        List<MatchDocument> docs = mongoTemplate.findAll(MatchDocument.class);
        docs.sort((a, b) -> {
            if ("demo".equals(a.getId())) return -1;
            if ("demo".equals(b.getId())) return 1;
            return a.getId().compareTo(b.getId());
        });
        return docs.stream().map(this::toMatchInfo).toList();
    }

    public MatchInfo getMatch(String matchId) {
        MatchDocument doc = mongoTemplate.findById(matchId, MatchDocument.class);
        if (doc == null) {
            throw new ApiException(404, "MATCH_NOT_FOUND", "Match not found: " + matchId);
        }
        return toMatchInfo(doc);
    }

    public List<BallEvent> getBallsSince(String matchId, long sinceSeq, int limit) {
        MatchDocument doc = mongoTemplate.findById(matchId, MatchDocument.class);
        if (doc == null) {
            throw new ApiException(404, "MATCH_NOT_FOUND", "Match not found: " + matchId);
        }
        Query q = new Query(Criteria.where("matchId").is(matchId).and("seq").gt(sinceSeq))
                .with(Sort.by(Sort.Direction.ASC, "seq"));
        if (limit > 0) {
            q.limit(Math.min(limit, 5000));
        }
        return mongoTemplate.find(q, BallDocument.class).stream().map(BallDocument::toEvent).toList();
    }

    public List<BallEvent> getRoundBalls(String matchId, int roundNumber) {
        Query q = new Query(Criteria.where("matchId").is(matchId).and("roundNumber").is(roundNumber))
                .with(Sort.by(Sort.Direction.ASC, "seq"));
        return mongoTemplate.find(q, BallDocument.class).stream().map(BallDocument::toEvent).toList();
    }

    public List<Map> getInningsSummaries(String matchId) {
        Query q = new Query(Criteria.where("matchId").is(matchId))
                .with(Sort.by(Sort.Direction.DESC, "ts"))
                .limit(10);
        return mongoTemplate.find(q, Map.class, "innings_summaries");
    }

    public long nextSeq(String matchId) {
        Query q = new Query(Criteria.where("_id").is(matchId));
        Update u = new Update().inc("lastSeq", 1L);
        MatchCounterDocument counter = mongoTemplate.findAndModify(
                q, u, FindAndModifyOptions.options().returnNew(true).upsert(true),
                MatchCounterDocument.class
        );
        return counter != null ? counter.getLastSeq() : 1L;
    }

    /**
     * Generates, persists (commit-before-publish), and fans out the next delivery.
     * AI commentary and innings summaries run STRICTLY asynchronously so they NEVER block the live feed.
     */
    public DeliveryResult deliverNextBall(String matchId, String forcedOutcome, boolean loopIfComplete) {
        Object lock = matchLocks.computeIfAbsent(matchId, k -> new Object());
        synchronized (lock) {
            MatchDocument match = mongoTemplate.findById(matchId, MatchDocument.class);
            if (match == null) {
                throw new ApiException(404, "MATCH_NOT_FOUND", "Match not found: " + matchId);
            }

            List<BallEvent> roundBalls = getRoundBalls(matchId, match.getRoundNumber());
            ScoreboardSnapshot current = ScorecardCalculator.calculate(
                    matchId, match.getRoundNumber(), match.getMaxOvers(),
                    match.getTeamA(), match.getTeamB(), roundBalls, match.getLastSeq()
            );

            // Handle seamless infinite loop for always-live match
            if (current.matchComplete()) {
                if (!loopIfComplete && forcedOutcome == null) {
                    return new DeliveryResult(null, current, false);
                }
                if (forcedOutcome == null && match.getMatchCompleteTicks() < 2) {
                    match.setMatchCompleteTicks(match.getMatchCompleteTicks() + 1);
                    match.setUpdatedAt(System.currentTimeMillis());
                    mongoTemplate.save(match);
                    return new DeliveryResult(null, current, false);
                }
                int newRound = match.getRoundNumber() + 1;
                match.setRoundNumber(newRound);
                match.setMatchCompleteTicks(0);
                match.setStatus("LIVE");
                match.setUpdatedAt(System.currentTimeMillis());
                mongoTemplate.save(match);
                // Keep old rounds bounded in demo match (keep last 3 rounds) while lastSeq NEVER resets!
                if (newRound > 3) {
                    Query pruneQ = new Query(Criteria.where("matchId").is(matchId).and("roundNumber").lt(newRound - 2));
                    mongoTemplate.remove(pruneQ, BallDocument.class);
                }
                roundBalls = new ArrayList<>();
                current = ScorecardCalculator.calculate(
                        matchId, newRound, match.getMaxOvers(),
                        match.getTeamA(), match.getTeamB(), roundBalls, match.getLastSeq()
                );
                eventPublisher.publish(RealtimeEnvelope.ofMatchEvent(
                        "match_reset", matchId,
                        Map.of("roundNumber", newRound, "lastSeq", match.getLastSeq(), "message", "New match round started — live ball sequence continues seamlessly."),
                        "match-service"
                ));
            }

            // Pick outcome & build ball
            BallEvent prevBall = roundBalls.isEmpty() ? null : roundBalls.get(roundBalls.size() - 1);
            boolean wasFreeHit = prevBall != null && prevBall.innings() == current.innings()
                    && "NO_BALL".equals(prevBall.extraType());
            int innings = current.innings();
            TeamInfo batTeam = current.battingTeam();
            TeamInfo bowlTeam = current.bowlingTeam();
            int overNumber = (current.legalBalls() / 6) + 1;
            int ballInOverBefore = current.legalBalls() % 6;
            String bowler = selectBowlerForOver(bowlTeam, overNumber, current.currentBowler(), ballInOverBefore == 0);
            String batter = current.striker();
            String nonStriker = current.nonStriker();

            DeliveryOutcome outcome = forcedOutcome != null && !forcedOutcome.isBlank()
                    ? parseForcedOutcome(forcedOutcome)
                    : sampleOutcome(overNumber, match.getMaxOvers(), innings, wasFreeHit, current);

            // Enforce free-hit rule: only run-out allowed on free hit
            boolean isWicket = outcome.wicket();
            String wicketType = outcome.wicketType();
            String dismissedBatter = null;
            String fielder = null;
            if (isWicket) {
                if (wasFreeHit && !"RUN OUT".equals(wicketType)) {
                    isWicket = false;
                    wicketType = null;
                } else {
                    dismissedBatter = batter;
                    if ("CAUGHT".equals(wicketType) || "RUN OUT".equals(wicketType) || "STUMPED".equals(wicketType)) {
                        fielder = bowlTeam.playingXI().get(random.nextInt(Math.min(7, bowlTeam.playingXI().size())));
                    }
                }
            }

            int nextLegalBalls = current.legalBalls() + (outcome.legal() ? 1 : 0);
            int totalRuns = outcome.runs() + outcome.extraRuns();
            int scoreAfter = current.runs() + totalRuns;
            int wicketsAfter = current.wickets() + (isWicket ? 1 : 0);
            String oversAfter = ScorecardCalculator.formatOvers(nextLegalBalls);
            double runRateAfter = ScorecardCalculator.runRate(scoreAfter, nextLegalBalls);

            int maxBalls = match.getMaxOvers() * 6;
            boolean targetReached = current.target() != null && scoreAfter >= current.target();
            boolean inningsEnded = wicketsAfter >= 10 || nextLegalBalls >= maxBalls || targetReached;
            boolean matchEnded = innings == 2 && inningsEnded;

            Integer runsNeeded = current.target() != null ? Math.max(0, current.target() - scoreAfter) : null;
            Integer ballsRemaining = current.target() != null ? Math.max(0, maxBalls - nextLegalBalls) : null;
            Double reqRate = null;
            if (current.target() != null) {
                reqRate = (ballsRemaining != null && ballsRemaining > 0)
                        ? ScorecardCalculator.round2((runsNeeded * 6.0) / ballsRemaining)
                        : 0.0;
            }

            String overLabel = outcome.legal()
                    ? ((nextLegalBalls - 1) / 6) + "." + (((nextLegalBalls - 1) % 6) + 1)
                    : (current.legalBalls() / 6) + "." + (current.legalBalls() % 6 + 1);

            long seq = nextSeq(matchId);
            BallEvent tempForBadge = new BallEvent(
                    seq, matchId, match.getRoundNumber(), innings, overNumber,
                    outcome.legal() ? ((nextLegalBalls - 1) % 6) + 1 : (ballInOverBefore + 1),
                    overLabel, outcome.runs(), outcome.extraRuns(), totalRuns, outcome.extraType(),
                    outcome.legal(), isWicket, wicketType, dismissedBatter, fielder,
                    batter, nonStriker, bowler, batTeam.code(), bowlTeam.code(),
                    null, null, "pending", scoreAfter, wicketsAfter, nextLegalBalls, oversAfter,
                    runRateAfter, current.target(), runsNeeded, ballsRemaining, reqRate,
                    wasFreeHit, inningsEnded, matchEnded, System.currentTimeMillis()
            );
            String badge = ScorecardCalculator.deriveBadge(tempForBadge);
            BallEvent ball = new BallEvent(
                    seq, matchId, match.getRoundNumber(), innings, overNumber,
                    tempForBadge.ballInOver(), overLabel, outcome.runs(), outcome.extraRuns(), totalRuns,
                    outcome.extraType(), outcome.legal(), isWicket, wicketType, dismissedBatter, fielder,
                    batter, nonStriker, bowler, batTeam.code(), bowlTeam.code(),
                    badge, null, "pending", scoreAfter, wicketsAfter, nextLegalBalls, oversAfter,
                    runRateAfter, current.target(), runsNeeded, ballsRemaining, reqRate,
                    wasFreeHit, inningsEnded, matchEnded, System.currentTimeMillis()
            );

            // COMMIT TO MONGODB FIRST (before publishing to Redis/WS)
            mongoTemplate.insert(BallDocument.fromEvent(ball));

            List<BallEvent> updatedRoundBalls = new ArrayList<>(roundBalls);
            updatedRoundBalls.add(ball);
            ScoreboardSnapshot updatedSnapshot = ScorecardCalculator.calculate(
                    matchId, match.getRoundNumber(), match.getMaxOvers(),
                    match.getTeamA(), match.getTeamB(), updatedRoundBalls, seq
            );

            match.setLastSeq(seq);
            match.setStatus(matchEnded ? "RESULT" : "LIVE");
            match.setUpdatedAt(System.currentTimeMillis());
            mongoTemplate.save(match);

            // PUBLISH IMMEDIATELY TO REDIS PUB/SUB (sub-50ms fan-out path!)
            eventPublisher.publish(RealtimeEnvelope.ofBall(ball, updatedSnapshot, false, "match-service"));

            if (isWicket) {
                eventPublisher.publish(RealtimeEnvelope.ofWicketAlert(
                        matchId, seq,
                        Map.of(
                                "title", "WICKET! " + dismissedBatter + " OUT",
                                "body", batTeam.code() + " " + scoreAfter + "/" + wicketsAfter + " (" + oversAfter + ") · "
                                        + wicketType + " b " + bowler,
                                "batter", dismissedBatter,
                                "bowler", bowler,
                                "score", scoreAfter + "/" + wicketsAfter,
                                "overs", oversAfter,
                                "seq", seq
                        ),
                        "match-service"
                ));
            }

            // ASYNC AI COMMENTARY (never blocks live feed!)
            final BallEvent ballForAi = ball;
            aiExecutor.submit(() -> generateAndPublishCommentaryAsync(ballForAi));

            // ASYNC G2 INNINGS SUMMARY (3 grounded highlights when innings ends)
            if (inningsEnded) {
                final int roundNum = match.getRoundNumber();
                final int endedInnings = innings;
                aiExecutor.submit(() -> generateInningsSummaryAsync(matchId, roundNum, endedInnings));
            }

            return new DeliveryResult(ball, updatedSnapshot, true);
        }
    }

    public BallEvent deliverDeterministicBallForSeed(
            MatchDocument match, List<BallEvent> roundBalls, long seq, int forcedRuns, boolean wicket, String extraType
    ) {
        ScoreboardSnapshot current = ScorecardCalculator.calculate(
                match.getId(), match.getRoundNumber(), match.getMaxOvers(),
                match.getTeamA(), match.getTeamB(), roundBalls, seq - 1
        );
        int innings = current.innings();
        TeamInfo batTeam = current.battingTeam();
        TeamInfo bowlTeam = current.bowlingTeam();
        int overNumber = (current.legalBalls() / 6) + 1;
        int ballInOverBefore = current.legalBalls() % 6;
        String bowler = selectBowlerForOver(bowlTeam, overNumber, current.currentBowler(), ballInOverBefore == 0);
        String batter = current.striker();
        String nonStriker = current.nonStriker();

        boolean legal = !"WIDE".equals(extraType) && !"NO_BALL".equals(extraType);
        int extraRuns = legal ? 0 : 1;
        int totalRuns = forcedRuns + extraRuns;
        int nextLegalBalls = current.legalBalls() + (legal ? 1 : 0);
        int scoreAfter = current.runs() + totalRuns;
        int wicketsAfter = current.wickets() + (wicket ? 1 : 0);
        String oversAfter = ScorecardCalculator.formatOvers(nextLegalBalls);
        double rr = ScorecardCalculator.runRate(scoreAfter, nextLegalBalls);
        int maxBalls = match.getMaxOvers() * 6;
        boolean targetReached = current.target() != null && scoreAfter >= current.target();
        boolean inningsEnded = wicketsAfter >= 10 || nextLegalBalls >= maxBalls || targetReached;
        boolean matchEnded = innings == 2 && inningsEnded;

        Integer runsNeeded = current.target() != null ? Math.max(0, current.target() - scoreAfter) : null;
        Integer ballsRemaining = current.target() != null ? Math.max(0, maxBalls - nextLegalBalls) : null;
        Double reqRate = null;
        if (current.target() != null) {
            reqRate = (ballsRemaining != null && ballsRemaining > 0)
                    ? ScorecardCalculator.round2((runsNeeded * 6.0) / ballsRemaining)
                    : 0.0;
        }
        String overLabel = legal
                ? ((nextLegalBalls - 1) / 6) + "." + (((nextLegalBalls - 1) % 6) + 1)
                : (current.legalBalls() / 6) + "." + (ballInOverBefore + 1);
        String wicketType = wicket ? WICKET_TYPES[random.nextInt(3)] : null;
        String fielder = wicket && "CAUGHT".equals(wicketType) ? bowlTeam.playingXI().get(1) : null;

        String comment = buildQuickSeedCommentary(batter, bowler, forcedRuns, extraType, wicket, wicketType, scoreAfter, wicketsAfter, oversAfter);
        BallEvent tmp = new BallEvent(
                seq, match.getId(), match.getRoundNumber(), innings, overNumber,
                legal ? ((nextLegalBalls - 1) % 6) + 1 : (ballInOverBefore + 1),
                overLabel, forcedRuns, extraRuns, totalRuns, extraType, legal, wicket, wicketType,
                wicket ? batter : null, fielder, batter, nonStriker, bowler, batTeam.code(), bowlTeam.code(),
                null, comment, "grounded-seed", scoreAfter, wicketsAfter, nextLegalBalls, oversAfter,
                rr, current.target(), runsNeeded, ballsRemaining, reqRate, false, inningsEnded, matchEnded,
                System.currentTimeMillis() - (220 - seq) * 1000L
        );
        return new BallEvent(
                tmp.seq(), tmp.matchId(), tmp.roundNumber(), tmp.innings(), tmp.over(), tmp.ballInOver(),
                tmp.overLabel(), tmp.runs(), tmp.extraRuns(), tmp.totalRuns(), tmp.extraType(), tmp.legal(),
                tmp.wicket(), tmp.wicketType(), tmp.dismissedBatter(), tmp.fielder(), tmp.batter(),
                tmp.nonStriker(), tmp.bowler(), tmp.battingTeam(), tmp.bowlingTeam(),
                ScorecardCalculator.deriveBadge(tmp), comment, "grounded-seed", tmp.scoreAfter(),
                tmp.wicketsAfter(), tmp.legalBallsAfter(), tmp.oversAfter(), tmp.runRateAfter(),
                tmp.target(), tmp.runsNeeded(), tmp.ballsRemaining(), tmp.requiredRunRate(),
                false, inningsEnded, matchEnded, tmp.ts()
        );
    }

    private void generateAndPublishCommentaryAsync(BallEvent ball) {
        String commentary;
        String source = "grounded-fallback";
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> response = aiRestClient.post()
                    .uri("/internal/ai/commentary")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(ball)
                    .retrieve()
                    .body(Map.class);
            if (response != null && response.get("commentary") != null) {
                commentary = String.valueOf(response.get("commentary"));
                source = String.valueOf(response.getOrDefault("source", "ai-service"));
            } else {
                commentary = buildQuickSeedCommentary(ball.batter(), ball.bowler(), ball.runs(),
                        ball.extraType(), ball.wicket(), ball.wicketType(), ball.scoreAfter(),
                        ball.wicketsAfter(), ball.oversAfter());
            }
        } catch (Exception ex) {
            log.debug("AI commentary fallback for seq={}: {}", ball.seq(), ex.getMessage());
            commentary = buildQuickSeedCommentary(ball.batter(), ball.bowler(), ball.runs(),
                    ball.extraType(), ball.wicket(), ball.wicketType(), ball.scoreAfter(),
                    ball.wicketsAfter(), ball.oversAfter());
        }

        // Persist commentary back onto ball doc
        Query q = new Query(Criteria.where("matchId").is(ball.matchId()).and("seq").is(ball.seq()));
        Update u = new Update().set("commentary", commentary).set("commentarySource", source);
        mongoTemplate.updateFirst(q, u, BallDocument.class);

        // Fan out commentary patch event keyed by seq
        eventPublisher.publish(RealtimeEnvelope.ofCommentary(
                ball.matchId(), ball.seq(), commentary, source, "match-service"
        ));
    }

    private void generateInningsSummaryAsync(String matchId, int roundNumber, int innings) {
        try {
            InningsAiSummary summary = aiRestClient.post()
                    .uri("/internal/ai/innings-summary")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("matchId", matchId, "roundNumber", roundNumber, "innings", innings))
                    .retrieve()
                    .body(InningsAiSummary.class);
            if (summary != null) {
                eventPublisher.publish(RealtimeEnvelope.ofSummary(summary, "match-service"));
            }
        } catch (Exception ex) {
            log.warn("AI innings summary unavailable for match={} round={} inn={}: {}",
                    matchId, roundNumber, innings, ex.getMessage());
        }
    }

    private MatchInfo toMatchInfo(MatchDocument doc) {
        List<BallEvent> roundBalls = getRoundBalls(doc.getId(), doc.getRoundNumber());
        ScoreboardSnapshot snapshot = ScorecardCalculator.calculate(
                doc.getId(), doc.getRoundNumber(), doc.getMaxOvers(),
                doc.getTeamA(), doc.getTeamB(), roundBalls, doc.getLastSeq()
        );
        return new MatchInfo(
                doc.getId(), doc.getTitle(), doc.getShortTitle(), doc.getSeries(),
                doc.getVenue(), doc.getFormat(), doc.getMaxOvers(), doc.getStatus(),
                doc.getToss(), doc.getRoundNumber(), doc.getTeamA(), doc.getTeamB(),
                doc.getLastSeq(), snapshot, doc.getUpdatedAt()
        );
    }

    private String selectBowlerForOver(TeamInfo bowlTeam, int overNumber, String currentBowler, boolean newOver) {
        if (!newOver && currentBowler != null && !currentBowler.isBlank()) {
            return currentBowler;
        }
        List<String> xi = bowlTeam.playingXI();
        // Rotate among specialist bowlers (last 5 players in playing XI)
        int poolStart = Math.max(0, xi.size() - 5);
        int poolSize = xi.size() - poolStart;
        return xi.get(poolStart + ((overNumber - 1) % poolSize));
    }

    private DeliveryOutcome sampleOutcome(int over, int maxOvers, int innings, boolean freeHit, ScoreboardSnapshot current) {
        boolean deathOvers = over > maxOvers - 4;
        boolean powerplay = over <= 6;
        int roll = random.nextInt(100);
        if (roll < 3) return new DeliveryOutcome(0, 1, "WIDE", false, false, null);
        if (roll < 5) return new DeliveryOutcome(random.nextBoolean() ? 0 : 1, 1, "NO_BALL", false, false, null);
        if (roll < 7) return new DeliveryOutcome(0, 1, "LEG_BYE", true, false, null);

        int wicketChance = freeHit ? 1 : (deathOvers ? 9 : 6);
        if (roll < 7 + wicketChance) {
            String wt = WICKET_TYPES[random.nextInt(WICKET_TYPES.length)];
            return new DeliveryOutcome(0, 0, "NONE", true, true, wt);
        }
        int r = random.nextInt(100);
        if (deathOvers || powerplay) {
            if (r < 24) return new DeliveryOutcome(0, 0, "NONE", true, false, null);
            if (r < 54) return new DeliveryOutcome(1, 0, "NONE", true, false, null);
            if (r < 66) return new DeliveryOutcome(2, 0, "NONE", true, false, null);
            if (r < 85) return new DeliveryOutcome(4, 0, "NONE", true, false, null);
            return new DeliveryOutcome(6, 0, "NONE", true, false, null);
        } else {
            if (r < 30) return new DeliveryOutcome(0, 0, "NONE", true, false, null);
            if (r < 68) return new DeliveryOutcome(1, 0, "NONE", true, false, null);
            if (r < 80) return new DeliveryOutcome(2, 0, "NONE", true, false, null);
            if (r < 83) return new DeliveryOutcome(3, 0, "NONE", true, false, null);
            if (r < 93) return new DeliveryOutcome(4, 0, "NONE", true, false, null);
            return new DeliveryOutcome(6, 0, "NONE", true, false, null);
        }
    }

    private DeliveryOutcome parseForcedOutcome(String raw) {
        return switch (raw.trim().toUpperCase()) {
            case "DOT", "0" -> new DeliveryOutcome(0, 0, "NONE", true, false, null);
            case "ONE", "1" -> new DeliveryOutcome(1, 0, "NONE", true, false, null);
            case "TWO", "2" -> new DeliveryOutcome(2, 0, "NONE", true, false, null);
            case "THREE", "3" -> new DeliveryOutcome(3, 0, "NONE", true, false, null);
            case "FOUR", "4" -> new DeliveryOutcome(4, 0, "NONE", true, false, null);
            case "SIX", "6" -> new DeliveryOutcome(6, 0, "NONE", true, false, null);
            case "WIDE", "WD" -> new DeliveryOutcome(0, 1, "WIDE", false, false, null);
            case "NO_BALL", "NB" -> new DeliveryOutcome(0, 1, "NO_BALL", false, false, null);
            case "WICKET", "W" -> new DeliveryOutcome(0, 0, "NONE", true, true, "CAUGHT");
            default -> throw new ApiException(400, "INVALID_OUTCOME", "Unsupported simulated outcome: " + raw);
        };
    }

    private String buildQuickSeedCommentary(String batter, String bowler, int runs, String extraType,
                                            boolean wicket, String wicketType, int score, int wickets, String overs) {
        if (wicket) {
            return "OUT! " + batter + " dismissed (" + (wicketType == null ? "BOWLED" : wicketType) + ") by " + bowler
                    + ". Score moves to " + score + "/" + wickets + " after " + overs + " overs.";
        }
        if ("WIDE".equals(extraType)) {
            return bowler + " slips one down the leg side for a wide. Total now " + score + "/" + wickets + " (" + overs + ").";
        }
        if ("NO_BALL".equals(extraType)) {
            return "No ball called against " + bowler + "! Free hit coming up. Score " + score + "/" + wickets + " (" + overs + ").";
        }
        if ("LEG_BYE".equals(extraType)) {
            return "Deflected off the pads for a leg bye by " + batter + ". Score " + score + "/" + wickets + " (" + overs + ").";
        }
        return switch (runs) {
            case 6 -> "SIX! " + batter + " launches " + bowler + " into the stands! Now " + score + "/" + wickets + " (" + overs + ").";
            case 4 -> "FOUR! Crisp drive by " + batter + " off " + bowler + " races to the fence. " + score + "/" + wickets + " (" + overs + ").";
            case 3 -> batter + " finds the gap against " + bowler + " and sprints three. " + score + "/" + wickets + " (" + overs + ").";
            case 2 -> batter + " places " + bowler + " into deep space for a couple. " + score + "/" + wickets + " (" + overs + ").";
            case 1 -> batter + " rotates strike with a single off " + bowler + ". " + score + "/" + wickets + " (" + overs + ").";
            default -> "Dot ball! Tight line from " + bowler + " keeps " + batter + " quiet. " + score + "/" + wickets + " (" + overs + ").";
        };
    }

    private record DeliveryOutcome(int runs, int extraRuns, String extraType, boolean legal, boolean wicket, String wicketType) {}
    public record DeliveryResult(BallEvent ball, ScoreboardSnapshot scoreboard, boolean created) {}
}
