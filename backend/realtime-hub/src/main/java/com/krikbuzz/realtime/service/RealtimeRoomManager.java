package com.krikbuzz.realtime.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.common.cricket.ScorecardCalculator;
import com.krikbuzz.common.model.BallEvent;
import com.krikbuzz.common.model.RealtimeEnvelope;
import com.krikbuzz.common.model.ScoreboardSnapshot;
import com.krikbuzz.common.model.TeamInfo;
import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;

import java.io.IOException;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

/**
 * High-throughput native WebSocket fan-out hub with:
 *  - 3-phase Replay-Before-Live barrier (BUFFERING -> REPLAYING -> DRAIN_AND_LIVE -> LIVE)
 *    guaranteeing ZERO missed balls, ZERO duplicates, STRICTLY increasing seq order.
 *  - Gap detection & automatic MongoDB backfill if a live seq skips ahead.
 *  - Single-serialization broadcast (serializes once per event, not once per client).
 *  - ConcurrentWebSocketSessionDecorator slow-consumer isolation (5s send timeout / 256KB buffer).
 *  - Rolling fan-out latency telemetry (avg / max / p99).
 */
@Service
public class RealtimeRoomManager {
    private static final Logger log = LoggerFactory.getLogger(RealtimeRoomManager.class);
    private static final int MAX_LIVE_BUFFER = 1024;
    private static final int SEND_TIME_LIMIT_MS = 5000;
    private static final int SEND_BUFFER_LIMIT_BYTES = 256 * 1024;

    private final MongoTemplate mongoTemplate;
    private final ObjectMapper objectMapper;
    private final String instanceId;
    private final ExecutorService replayExecutor = Executors.newFixedThreadPool(32);

    // matchId -> sessionId -> ClientState
    private final ConcurrentHashMap<String, ConcurrentHashMap<String, ClientState>> rooms = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, String> sessionToMatch = new ConcurrentHashMap<>();
    // Short-TTL snapshot cache preventing thundering-herd MongoDB scans when 50-1000 fans join simultaneously
    private final ConcurrentHashMap<String, CachedSnapshot> snapshotCache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Object> snapshotLocks = new ConcurrentHashMap<>();

    // Telemetry
    private final AtomicLong totalConnections = new AtomicLong();
    private final AtomicInteger activeConnections = new AtomicInteger();
    private final AtomicLong messagesSent = new AtomicLong();
    private final AtomicLong replaysCompleted = new AtomicLong();
    private final AtomicLong gapBackfills = new AtomicLong();
    private final AtomicLong sendErrors = new AtomicLong();
    private final AtomicLong maxFanoutMs = new AtomicLong();
    private final ConcurrentLinkedDeque<Long> recentFanoutMs = new ConcurrentLinkedDeque<>();

    public RealtimeRoomManager(
            MongoTemplate mongoTemplate,
            ObjectMapper objectMapper,
            @Value("${krikbuzz.instance-id:hub-1}") String instanceId
    ) {
        this.mongoTemplate = mongoTemplate;
        this.objectMapper = objectMapper;
        this.instanceId = instanceId;
    }

    public String getInstanceId() {
        return instanceId;
    }

    public void register(WebSocketSession rawSession, String matchId, Long sinceSeq) {
        WebSocketSession safeSession = new ConcurrentWebSocketSessionDecorator(
                rawSession, SEND_TIME_LIMIT_MS, SEND_BUFFER_LIMIT_BYTES
        );
        ClientState state = new ClientState(safeSession, matchId, sinceSeq);
        // PHASE 1: Register in room BEFORE reading MongoDB so ZERO live balls can fall between query & subscribe!
        rooms.computeIfAbsent(matchId, k -> new ConcurrentHashMap<>()).put(rawSession.getId(), state);
        sessionToMatch.put(rawSession.getId(), matchId);
        totalConnections.incrementAndGet();
        activeConnections.incrementAndGet();

        replayExecutor.submit(() -> runReplayBarrier(state));
    }

    public void unregister(WebSocketSession session) {
        String matchId = sessionToMatch.remove(session.getId());
        if (matchId != null) {
            ConcurrentHashMap<String, ClientState> room = rooms.get(matchId);
            if (room != null && room.remove(session.getId()) != null) {
                activeConnections.decrementAndGet();
            }
        }
    }

    private void runReplayBarrier(ClientState state) {
        try {
            if (!state.session.isOpen()) return;

            if (state.requestedSince != null) {
                // Explicit ?since=<seq>: stream EVERY missed ball in strictly ascending seq order before live ones!
                long cursor = Math.max(0, state.requestedSince);
                int totalReplayed = 0;
                List<BallEvent> missed = queryBallsSince(state.matchId, cursor);
                for (BallEvent b : missed) {
                    if (!state.session.isOpen()) return;
                    RealtimeEnvelope env = RealtimeEnvelope.ofBall(b, null, true, instanceId);
                    sendJson(state, objectMapper.writeValueAsString(env));
                    state.lastSentSeq = b.seq();
                    totalReplayed++;
                }
                sendJson(state, objectMapper.writeValueAsString(
                        RealtimeEnvelope.ofReplayComplete(state.matchId, state.lastSentSeq, totalReplayed, instanceId)
                ));
                replaysCompleted.incrementAndGet();
            } else {
                // Brand new client without ?since: serve singleflight-cached snapshot + recent 12 balls
                CachedSnapshot cached = getCachedSnapshot(state.matchId);
                if (cached != null) {
                    sendJson(state, cached.json());
                    state.lastSentSeq = cached.lastSeq();
                }
            }

            // PHASE 3: Drain buffered live events under per-session lock with strict deduplication & gap recovery
            synchronized (state.lock) {
                BufferedEvent item;
                while ((item = state.liveBuffer.poll()) != null) {
                    deliverLiveUnderLock(state, item.type(), item.seq(), item.json());
                }
                state.live = true;
            }
        } catch (Exception ex) {
            log.debug("Replay barrier ended for session {} match={}: {}", state.session.getId(), state.matchId, ex.getMessage());
            closeQuietly(state.session);
        }
    }

    /**
     * Fans out a raw Redis Pub/Sub JSON event to every local client subscribed to matchId.
     */
    public void broadcastFromRedis(String matchId, String rawJson) {
        ConcurrentHashMap<String, ClientState> room = rooms.get(matchId);
        if (room == null || room.isEmpty()) return;

        long startNs = System.nanoTime();
        String enrichedJson = rawJson;
        String type = "";
        Long seq = null;
        try {
            com.fasterxml.jackson.databind.JsonNode node = objectMapper.readTree(rawJson);
            type = node.path("type").asText("");
            if (node.hasNonNull("seq")) {
                seq = node.get("seq").asLong();
            }
            if (node instanceof com.fasterxml.jackson.databind.node.ObjectNode obj) {
                obj.put("instanceId", instanceId);
                if ("ball".equals(type)) {
                    obj.put("replayed", false);
                    snapshotCache.remove(matchId); // invalidate snapshot cache on new delivery
                }
                // Serialize ONCE for all connected clients in this hub instance!
                enrichedJson = objectMapper.writeValueAsString(obj);
            }
        } catch (Exception ex) {
            log.debug("Could not enrich broadcast JSON: {}", ex.getMessage());
        }

        final String finalJson = enrichedJson;
        final String finalType = type;
        final Long finalSeq = seq;

        for (ClientState state : room.values()) {
            if (!state.session.isOpen()) {
                unregister(state.session);
                continue;
            }
            if (state.live) {
                synchronized (state.lock) {
                    if (state.live) {
                        deliverLiveUnderLock(state, finalType, finalSeq, finalJson);
                    } else {
                        enqueueBuffered(state, finalType, finalSeq, finalJson);
                    }
                }
            } else {
                enqueueBuffered(state, finalType, finalSeq, finalJson);
            }
        }

        long elapsedMs = (System.nanoTime() - startNs) / 1_000_000L;
        maxFanoutMs.accumulateAndGet(elapsedMs, Math::max);
        recentFanoutMs.addLast(elapsedMs);
        while (recentFanoutMs.size() > 200) {
            recentFanoutMs.pollFirst();
        }
    }

    private void enqueueBuffered(ClientState state, String type, Long seq, String json) {
        if (state.liveBuffer.size() >= MAX_LIVE_BUFFER) {
            state.liveBuffer.poll(); // drop oldest buffered only under extreme overload; gap recovery restores it
        }
        state.liveBuffer.offer(new BufferedEvent(type, seq, json));
    }

    private void deliverLiveUnderLock(ClientState state, String type, Long seq, String json) {
        try {
            if ("ball".equals(type) && seq != null) {
                // Deduplicate: already sent during replay
                if (state.lastSentSeq >= 0 && seq <= state.lastSentSeq) {
                    return;
                }
                // Gap detection: backfill missed sequence numbers from MongoDB BEFORE forwarding this live ball!
                if (state.lastSentSeq > 0 && seq > state.lastSentSeq + 1) {
                    gapBackfills.incrementAndGet();
                    List<BallEvent> gap = queryBallsRange(state.matchId, state.lastSentSeq, seq - 1);
                    for (BallEvent b : gap) {
                        sendJson(state, objectMapper.writeValueAsString(
                                RealtimeEnvelope.ofBall(b, null, true, instanceId)
                        ));
                        state.lastSentSeq = b.seq();
                    }
                }
                sendJson(state, json);
                state.lastSentSeq = seq;
                return;
            }
            sendJson(state, json);
        } catch (Exception ex) {
            sendErrors.incrementAndGet();
            closeQuietly(state.session);
        }
    }

    private void sendJson(ClientState state, String json) throws IOException {
        if (!state.session.isOpen()) return;
        state.session.sendMessage(new TextMessage(json));
        messagesSent.incrementAndGet();
    }

    private void closeQuietly(WebSocketSession session) {
        try {
            session.close();
        } catch (Exception ignored) {}
        unregister(session);
    }

    private List<BallEvent> queryBallsSince(String matchId, long sinceSeq) {
        Query q = new Query(Criteria.where("matchId").is(matchId).and("seq").gt(sinceSeq))
                .with(Sort.by(Sort.Direction.ASC, "seq"))
                .limit(5000);
        return mongoTemplate.find(q, Document.class, "balls").stream().map(this::mapBall).toList();
    }

    private List<BallEvent> queryBallsRange(String matchId, long afterSeq, long throughSeq) {
        Query q = new Query(Criteria.where("matchId").is(matchId).and("seq").gt(afterSeq).lte(throughSeq))
                .with(Sort.by(Sort.Direction.ASC, "seq"));
        return mongoTemplate.find(q, Document.class, "balls").stream().map(this::mapBall).toList();
    }

    private CachedSnapshot getCachedSnapshot(String matchId) throws IOException {
        long now = System.currentTimeMillis();
        CachedSnapshot existing = snapshotCache.get(matchId);
        if (existing != null && now - existing.createdAt() < 800L) {
            return existing;
        }
        Object lock = snapshotLocks.computeIfAbsent(matchId, k -> new Object());
        synchronized (lock) {
            existing = snapshotCache.get(matchId);
            if (existing != null && System.currentTimeMillis() - existing.createdAt() < 800L) {
                return existing;
            }
            SnapshotBundle bundle = buildSnapshot(matchId);
            if (bundle == null) return null;
            RealtimeEnvelope snap = RealtimeEnvelope.ofSnapshot(
                    matchId, bundle.lastSeq(), bundle.scoreboard(), bundle.recentBalls(), instanceId
            );
            CachedSnapshot fresh = new CachedSnapshot(bundle.lastSeq(), objectMapper.writeValueAsString(snap), System.currentTimeMillis());
            snapshotCache.put(matchId, fresh);
            return fresh;
        }
    }

    private SnapshotBundle buildSnapshot(String matchId) {
        Document match = mongoTemplate.findById(matchId, Document.class, "matches");
        if (match == null) return null;
        int round = match.getInteger("roundNumber", 1);
        int maxOvers = match.getInteger("maxOvers", 20);
        long lastSeq = match.get("lastSeq") instanceof Number n ? n.longValue() : 0L;
        TeamInfo teamA = mapTeam((Document) match.get("teamA"));
        TeamInfo teamB = mapTeam((Document) match.get("teamB"));
        Query q = new Query(Criteria.where("matchId").is(matchId).and("roundNumber").is(round))
                .with(Sort.by(Sort.Direction.ASC, "seq"));
        List<BallEvent> balls = mongoTemplate.find(q, Document.class, "balls").stream().map(this::mapBall).toList();
        ScoreboardSnapshot sb = ScorecardCalculator.calculate(matchId, round, maxOvers, teamA, teamB, balls, lastSeq);
        List<BallEvent> recent = balls.size() > 18 ? balls.subList(balls.size() - 18, balls.size()) : balls;
        return new SnapshotBundle(lastSeq, sb, recent);
    }

    public Map<String, Object> stats() {
        List<Long> samples = new ArrayList<>(recentFanoutMs);
        Collections.sort(samples);
        long p99 = samples.isEmpty() ? 0 : samples.get(Math.min(samples.size() - 1, (int) (samples.size() * 0.99)));
        Map<String, Integer> perMatch = new LinkedHashMap<>();
        rooms.forEach((m, map) -> perMatch.put(m, map.size()));
        return Map.of(
                "instanceId", instanceId,
                "activeConnections", activeConnections.get(),
                "totalConnections", totalConnections.get(),
                "messagesSent", messagesSent.get(),
                "replaysCompleted", replaysCompleted.get(),
                "gapBackfills", gapBackfills.get(),
                "sendErrors", sendErrors.get(),
                "maxFanoutMs", maxFanoutMs.get(),
                "p99FanoutMs", p99,
                "rooms", perMatch
        );
    }

    @SuppressWarnings("unchecked")
    private TeamInfo mapTeam(Document d) {
        if (d == null) return new TeamInfo("TBD", "TBD", "🏏", "#059669", List.of("P1", "P2"));
        return new TeamInfo(d.getString("code"), d.getString("name"), d.getString("flag"),
                d.getString("color"), (List<String>) d.getOrDefault("playingXI", List.of()));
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

    private static final class ClientState {
        final WebSocketSession session;
        final String matchId;
        final Long requestedSince;
        final Object lock = new Object();
        final ConcurrentLinkedQueue<BufferedEvent> liveBuffer = new ConcurrentLinkedQueue<>();
        volatile boolean live = false;
        volatile long lastSentSeq = -1;

        ClientState(WebSocketSession session, String matchId, Long requestedSince) {
            this.session = session;
            this.matchId = matchId;
            this.requestedSince = requestedSince;
        }
    }

    private record BufferedEvent(String type, Long seq, String json) {}
    private record SnapshotBundle(long lastSeq, ScoreboardSnapshot scoreboard, List<BallEvent> recentBalls) {}
    private record CachedSnapshot(long lastSeq, String json, long createdAt) {}
}
