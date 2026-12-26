package com.krikbuzz.engagement.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.engagement.model.LeaderboardDocument;
import com.krikbuzz.engagement.model.PredictionDocument;
import com.krikbuzz.common.cricket.PredictionScorer;
import com.krikbuzz.common.model.RealtimeEnvelope;
import com.krikbuzz.common.redis.RedisChannels;
import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class PredictionScoringService {
    private static final Logger log = LoggerFactory.getLogger(PredictionScoringService.class);

    private final MongoTemplate mongoTemplate;
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final boolean redisEnabled;
    private final List<org.springframework.web.client.RestClient> hubRestClients;

    public PredictionScoringService(
            MongoTemplate mongoTemplate,
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            @Value("${krikbuzz.redis.enabled:true}") boolean redisEnabled,
            @Value("${krikbuzz.services.realtime-http-urls:${REALTIME_HUB_HTTP_URLS:${krikbuzz.services.realtime-http:http://localhost:8085}}}") String hubUrls
    ) {
        this.mongoTemplate = mongoTemplate;
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.redisEnabled = redisEnabled;
        this.hubRestClients = Arrays.stream(hubUrls.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .distinct()
                .map(u -> org.springframework.web.client.RestClient.builder().baseUrl(u).build())
                .toList();
    }

    /**
     * Reads authoritative current match state directly from MongoDB to enforce zero-stale-cache locking.
     */
    public MatchState readMatchState(String matchId) {
        Document match = mongoTemplate.findById(matchId, Document.class, "matches");
        if (match == null) return null;
        int round = match.getInteger("roundNumber", 1);
        int maxOvers = match.getInteger("maxOvers", 20);

        Query latestQ = new Query(Criteria.where("matchId").is(matchId).and("roundNumber").is(round))
                .with(Sort.by(Sort.Direction.DESC, "seq"))
                .limit(1);
        Document latestBall = mongoTemplate.findOne(latestQ, Document.class, "balls");
        if (latestBall == null) {
            return new MatchState(matchId, round, maxOvers, 1, 0, false, false, 1, 1);
        }

        int innings = latestBall.getInteger("innings", 1);
        int legalBalls = latestBall.getInteger("legalBallsAfter", 0);
        boolean inningsEnded = Boolean.TRUE.equals(latestBall.getBoolean("inningsEnded"));
        boolean matchEnded = Boolean.TRUE.equals(latestBall.getBoolean("matchEnded"));

        if (matchEnded) {
            return new MatchState(matchId, round, maxOvers, innings, legalBalls, true, true, maxOvers + 1, maxOvers + 1);
        }
        if (inningsEnded && innings == 1) {
            // Innings 2 hasn't started yet: Over 1 of innings 2 is open!
            return new MatchState(matchId, round, maxOvers, 2, 0, false, false, 0, 1);
        }
        int completedOvers = legalBalls / 6;
        boolean midOver = (legalBalls % 6) > 0;
        // Also lock if an illegal ball (wide/no-ball) was already bowled in this over!
        int ballOver = latestBall.getInteger("over", completedOvers + 1);
        boolean overStarted = midOver || (!Boolean.TRUE.equals(latestBall.getBoolean("legal")) && ballOver == completedOvers + 1);
        int currentStartedOver = overStarted ? (completedOvers + 1) : completedOvers;
        int nextOpenOver = Math.min(maxOvers + 1, currentStartedOver + 1);
        return new MatchState(matchId, round, maxOvers, innings, legalBalls, false, false, currentStartedOver, nextOpenOver);
    }

    /**
     * Scores all pending predictions for any completed over (idempotent atomic status transition PENDING -> SCORED).
     * Returns number of predictions scored.
     */
    public int scoreCompletedOvers(String matchId) {
        Query pendingQ = new Query(Criteria.where("matchId").is(matchId).and("status").is("PENDING"));
        List<PredictionDocument> pending = mongoTemplate.find(pendingQ, PredictionDocument.class);
        if (pending.isEmpty()) return 0;

        Set<String> checkedOvers = new HashSet<>();
        int scoredCount = 0;
        for (PredictionDocument pred : pending) {
            String key = pred.getRoundNumber() + ":" + pred.getInnings() + ":" + pred.getOver();
            if (!checkedOvers.add(key)) continue;

            Query overBallsQ = new Query(Criteria.where("matchId").is(matchId)
                    .and("roundNumber").is(pred.getRoundNumber())
                    .and("innings").is(pred.getInnings())
                    .and("over").is(pred.getOver()))
                    .with(Sort.by(Sort.Direction.ASC, "seq"));
            List<Document> overBalls = mongoTemplate.find(overBallsQ, Document.class, "balls");
            if (overBalls.isEmpty()) continue;

            long legalCount = overBalls.stream().filter(b -> Boolean.TRUE.equals(b.getBoolean("legal"))).count();
            boolean inningsEndedInOver = overBalls.stream().anyMatch(b -> Boolean.TRUE.equals(b.getBoolean("inningsEnded")));
            if (legalCount < 6 && !inningsEndedInOver) {
                continue; // Over still in progress
            }

            int totalRuns = overBalls.stream().mapToInt(b -> b.getInteger("totalRuns", 0)).sum();
            scoredCount += scoreSingleOver(matchId, pred.getRoundNumber(), pred.getInnings(), pred.getOver(), totalRuns);
        }

        if (scoredCount > 0) {
            publishLeaderboardUpdate(matchId);
        }
        return scoredCount;
    }

    public int scoreSingleOver(String matchId, int roundNumber, int innings, int over, int totalRuns) {
        Query q = new Query(Criteria.where("matchId").is(matchId)
                .and("roundNumber").is(roundNumber)
                .and("innings").is(innings)
                .and("over").is(over)
                .and("status").is("PENDING"));
        List<PredictionDocument> candidates = mongoTemplate.find(q, PredictionDocument.class);
        int scored = 0;
        for (PredictionDocument c : candidates) {
            PredictionScorer.ScoreResult result = PredictionScorer.score(c.getBucket(), totalRuns);
            Query atomicQ = new Query(Criteria.where("_id").is(c.getId()).and("status").is("PENDING"));
            Update atomicU = new Update()
                    .set("status", "SCORED")
                    .set("actualRuns", totalRuns)
                    .set("actualBucket", result.actualBucket())
                    .set("pointsAwarded", result.points())
                    .set("outcome", result.outcome())
                    .set("scoredAt", System.currentTimeMillis());
            PredictionDocument transitioned = mongoTemplate.findAndModify(
                    atomicQ, atomicU, FindAndModifyOptions.options().returnNew(true),
                    PredictionDocument.class
            );
            if (transitioned == null) {
                continue; // Already scored by another replica
            }
            applyLeaderboardIncrement(matchId, c.getUserId(), c.getUserName(), result);
            scored++;
        }
        if (scored > 0) {
            log.info("Scored {} predictions for match={} round={} inn={} over={} actualRuns={}",
                    scored, matchId, roundNumber, innings, over, totalRuns);
        }
        return scored;
    }

    private void applyLeaderboardIncrement(String matchId, String userId, String userName, PredictionScorer.ScoreResult res) {
        String id = matchId + ":" + userId;
        Query q = new Query(Criteria.where("_id").is(id));
        Update u = new Update()
                .setOnInsert("matchId", matchId)
                .setOnInsert("userId", userId)
                .set("name", userName)
                .set("updatedAt", System.currentTimeMillis())
                .inc("points", res.points())
                .inc("totalPredictions", 1)
                .inc("exactHits", "EXACT".equals(res.outcome()) ? 1 : 0)
                .inc("adjacentHits", "ADJACENT".equals(res.outcome()) ? 1 : 0);
        if ("EXACT".equals(res.outcome()) || "ADJACENT".equals(res.outcome())) {
            u.inc("streak", 1);
        } else {
            u.set("streak", 0);
        }
        mongoTemplate.upsert(q, u, LeaderboardDocument.class);
    }

    public List<Map<String, Object>> getLeaderboard(String matchId) {
        Query q = new Query(Criteria.where("matchId").is(matchId))
                .with(Sort.by(
                        Sort.Order.desc("points"),
                        Sort.Order.desc("exactHits"),
                        Sort.Order.asc("updatedAt")
                ))
                .limit(100);
        List<LeaderboardDocument> docs = mongoTemplate.find(q, LeaderboardDocument.class);
        List<Map<String, Object>> entries = new ArrayList<>();
        int rank = 1;
        for (LeaderboardDocument d : docs) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("rank", rank++);
            row.put("userId", d.getUserId());
            row.put("name", d.getName());
            row.put("points", d.getPoints());
            row.put("wins", d.getExactHits());
            row.put("exactHits", d.getExactHits());
            row.put("adjacentHits", d.getAdjacentHits());
            row.put("totalPredictions", d.getTotalPredictions());
            row.put("streak", d.getStreak());
            entries.add(row);
        }
        return entries;
    }

    public void publishLeaderboardUpdate(String matchId) {
        try {
            List<Map<String, Object>> board = getLeaderboard(matchId);
            String json = objectMapper.writeValueAsString(
                    RealtimeEnvelope.ofLeaderboard(matchId, board, "engagement-service")
            );
            dispatchEvent(matchId, json);
        } catch (Exception ex) {
            log.debug("Failed to publish leaderboard update: {}", ex.getMessage());
        }
    }

    public void publishChatEvent(String matchId, com.krikbuzz.common.model.ChatMessageDto dto) {
        try {
            String json = objectMapper.writeValueAsString(
                    RealtimeEnvelope.ofChat(dto, "engagement-service")
            );
            dispatchEvent(matchId, json);
        } catch (Exception ex) {
            log.warn("Failed to publish chat event: {}", ex.getMessage());
        }
    }

    private void dispatchEvent(String matchId, String json) {
        if (redisEnabled) {
            try {
                redisTemplate.convertAndSend(RedisChannels.matchEventsChannel(matchId), json);
                return;
            } catch (Exception ex) {
                log.debug("Redis publish fallback to HTTP bridge: {}", ex.getMessage());
            }
        }
        for (var client : hubRestClients) {
            try {
                client.post()
                        .uri("/internal/realtime/publish")
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .body(json)
                        .retrieve()
                        .toBodilessEntity();
            } catch (Exception ex) {
                log.debug("Direct realtime-hub bridge unavailable: {}", ex.getMessage());
            }
        }
    }

    public record MatchState(
            String matchId,
            int roundNumber,
            int maxOvers,
            int activeInnings,
            int legalBalls,
            boolean inningsEnded,
            boolean matchEnded,
            int lockedThroughOver,
            int nextOpenOver
    ) {}
}
