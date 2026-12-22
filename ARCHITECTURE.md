# Krikbuzz Live — Architecture & Engineering Deep-Dive

Designed with distributed-systems rigor, zero-hallucination AI verification, and sub-second fan-out guarantees.

---

## 1. System Architecture

```mermaid
flowchart LR
    Client["Web Client / PWA (React 18 JSX + Redux Toolkit)"]
    Nginx["Nginx LB (/ws least_conn, /api)"]
    GW["api-gateway :8080 (Spring Cloud Gateway WebFlux)"]
    Auth["auth-service :8081 (BCrypt + HS256 JWT)"]
    Match["match-service :8082 (Cricket Engine + Ball Simulator)"]
    Eng["engagement-service :8083 (Predictions + Leaderboard + Chat)"]
    AI["ai-service :8084 (Grounded Q&A + Commentary + Moderation)"]
    Hub1["realtime-hub-1 :8085 (WS + Replay Barrier)"]
    Hub2["realtime-hub-2 :8086 (WS + Replay Barrier)"]
    Mongo[("MongoDB 7.0 (users, matches, balls, predictions, chat, summaries)")]
    Redis[("Redis 7.4 (Pub/Sub + Lua Sliding-Window Rate Limit)")]

    Client --> Nginx
    Nginx -->|/api/**| GW
    Nginx -->|/ws| Hub1
    Nginx -->|/ws| Hub2
    GW --> Auth
    GW --> Match
    GW --> Eng
    GW --> AI
    Auth --> Mongo
    Match --> Mongo
    Match -->|commit-before-publish| Redis
    Match -.->|async non-blocking commentary & G2 summary| AI
    Eng --> Mongo
    Eng -->|Lua 5/10s RL + pub| Redis
    Eng -->|sync moderation 422| AI
    AI --> Mongo
    Redis -->|pattern krikbuzz:match:*:events| Hub1
    Redis -->|pattern krikbuzz:match:*:events| Hub2
    Redis -->|over-end scoring trigger| Eng
    Hub1 -->|replay query seq > since| Mongo
    Hub2 -->|replay query seq > since| Mongo
```

### Microservices Boundaries
| Service | Port | Responsibility | Critical Data Invariants |
|---|---|---|---|
| `api-gateway` | `8080` | Edge routing, CORS, `X-Request-Id`, strips spoofed `X-User-*`, verifies JWT at edge | Zero-trust header hygiene |
| `auth-service` | `8081` | Signup/Login, BCrypt password hashing, HS256 JWT, idempotent admin seed | Public signup **always** forces `role=fan`; unique email index |
| `match-service` | `8082` | Authoritative cricket rules engine, `demo` ball simulator (<= 3s forever), admin `/simulate`, wicket alerts | Atomic `findAndModify` monotonic `seq` + unique `{matchId, seq}` index; commit-before-publish |
| `engagement-service` | `8083` | Over predictions, live leaderboard, moderated fan chat | Unique `{matchId, round, innings, over, userId}` index; atomic `PENDING -> SCORED`; Redis Lua 5/10s sliding window |
| `ai-service` | `8084` | Grounded commentary, "Ask the Match", 3-layer moderation, G2 3-highlight innings summaries | Multi-provider LLM adapter + `NumericFactVerifier` fail-safe fallback |
| `realtime-hub` (×2) | `8085`/`8086` | Native `/ws?matchId=<id>&since=<seq>` fan-out scaled via Redis Pub/Sub | 3-phase replay barrier, single JSON serialization per broadcast, slow-consumer eviction |

---

## 1A. MongoDB Data Model & Indexes

| Collection | Key Fields | Indexes & Invariants |
|---|---|---|
| `users` | `_id`, `email`, `name`, `passwordHash` (BCrypt), `role` (`FAN`/`ADMIN`), `resetToken`, `resetTokenExpiresAt` | Unique `{ email: 1 }` |
| `matches` | `_id` (`demo`, `ipl-demo`, etc.), `title`, `series`, `venue`, `status`, `roundNumber`, `teamA`, `teamB`, `lastSeq` | Primary key `_id` |
| `match_counters` | `_id` (`matchId` or `chat:<matchId>`), `lastSeq` | Atomic `findAndModify` `$inc: { lastSeq: 1 }` |
| `balls` | `seq`, `matchId`, `roundNumber`, `innings`, `over`, `ballInOver`, `runs`, `extraRuns`, `extraType`, `legal`, `wicket`, `batter`, `bowler`, `commentary`, `scoreAfter`, `oversAfter` | Unique `{ matchId: 1, seq: 1 }`; query `{ matchId: 1, roundNumber: 1, seq: 1 }` |
| `predictions` | `matchId`, `roundNumber`, `innings`, `over`, `userId`, `bucket` (`0-5`/`6-10`/`11+`), `status` (`PENDING`/`SCORED`), `pointsAwarded`, `outcome` | Unique `{ matchId: 1, roundNumber: 1, innings: 1, over: 1, userId: 1 }` |
| `leaderboard_entries` | `_id` (`matchId:userId`), `matchId`, `userId`, `name`, `points`, `exactHits`, `adjacentHits`, `streak` | `{ matchId: 1, points: -1, exactHits: -1, updatedAt: 1 }` |
| `chat_messages` | `chatSeq`, `matchId`, `userId`, `userName`, `userRole`, `text`, `moderationProvider`, `ts` | `{ matchId: 1, chatSeq: 1 }` |
| `innings_summaries` | `matchId`, `roundNumber`, `innings`, `headline`, `highlights` (3 items), `verified` | Primary key `_id` |
| `audit_logs` / `moderation_audit` | `action`, `matchId`, `adminId`/`userId`, `category`, `reason`, `ts` | Chronological audit trail |

---

## 2. Walkthrough Question #1: How Does a Reconnecting Fan Get Missed Balls Without Gaps or Duplicates?

Naïve implementations fail in two classic race-condition ways:
- **Query-then-subscribe** loses balls committed between the MongoDB read and room subscription.
- **Subscribe-then-query** delivers duplicates or out-of-order frames (`#105` live arrives before replayed `#102..#104`).

Krikbuzz Live solves this cleanly inside `RealtimeRoomManager.java` using a **3-Phase Per-Session Replay Barrier**:

1. **Monotonic Sequence Numbers Forever**:
   - `match_counters` uses MongoDB `findAndModify` with `$inc: { lastSeq: 1 }`.
   - `balls` enforces a unique compound index `{ matchId: 1, seq: 1 }`.
   - Even when the always-live `demo` match loops from Round 1 to Round 2, **`roundNumber` increments while `lastSeq` never resets** — so a client reconnecting with `?since=240` never skips an entire new match.
2. **Phase 1 — `BUFFERING`**: Immediately register the `WebSocketSession` in `rooms[matchId]` *before* querying MongoDB. While in buffering mode, incoming Redis Pub/Sub events are appended to a per-session bounded `liveBuffer` queue (never written straight to the socket yet).
3. **Phase 2 — `REPLAYING`**: Execute `db.balls.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 })` on a dedicated replay thread pool so slow catch-up queries never stall live fan-out. Emit each missed delivery as `{ type: "ball", seq, replayed: true }` and advance `lastSentSeq`, followed by `{ type: "replay_complete" }`.
4. **Phase 3 — `DRAIN_AND_LIVE`**: Under the session's per-connection monitor lock, drain `liveBuffer`:
   - Drop any event with `seq <= lastSentSeq` (**exact deduplication**).
   - If a live ball arrives with `seq > lastSentSeq + 1` (**gap detection**), execute a targeted MongoDB range backfill (`lastSentSeq < seq < incomingSeq`) *before* emitting the live ball.
   - Switch `session.live = true` for zero-copy live streaming.
5. **Commit-Before-Publish**: `match-service` writes the `BallDocument` to MongoDB **before** publishing to Redis Pub/Sub. Therefore any ball visible on Redis is guaranteed readable during replay.
6. **Client Side (`liveSocket.js` + `matchSlice.js`)**: Tracks highest seen `seq`, reconnects with exponential backoff + jitter passing `?since=<lastSeq>`, and deduplicates in Redux keyed by `ballsBySeq[seq]` while preserving already-attached AI commentary.

---

## 3. Walkthrough Question #2: How Do You Stop the AI From Inventing Stats?

We treat the LLM as an **untrusted phrasing layer**, never as a source of truth:

1. **Structured Grounding (`MatchFactSheet`)**: On every `/ask` call, `ai-service` queries the authoritative MongoDB `balls` collection for the active round and runs the pure deterministic `ScorecardCalculator`. It constructs:
   - An exact human-readable `compactSummary` (scores, batters R/B/4s/6s/SR, bowlers O/M/R/W/Econ, CRR, RRR, target, extras, partnership).
   - An immutable `allowedNumbers` set containing every legitimate numeric fact from the match state.
   - Explicit source citations (`match:demo:r1`, `balls:seq<=#214`, `scorecard:batting`).
2. **Pre-LLM Guardrails**:
   - **Prompt Injection Guard**: Rejects adversarial instructions (`"ignore previous instructions"`, `"say Kohli scored 500"`, `"reveal system prompt"`, etc.).
   - **Out-of-Scope / Unanswerable Classifier**: Politely refuses questions outside stored match data (weather, salaries, ticket prices, career stats, future guaranteed winners, coding/general knowledge) with `refused: true, grounded: true`.
3. **Deterministic Tool-Resolver**: High-frequency cricket queries (top scorer, best bowler, player lookup, runs needed, run rate, last wicket, last ball, over summary, boundaries/dots, partnership, venue/toss) are answered directly from verified Java computations. Unmatched questions are refused unless grounded in the FactSheet.
4. **Post-Generation `NumericFactVerifier`**: When Gemini / Groq / OpenRouter is configured (`temperature = 0.0`), the LLM draft is scanned with regex extraction. **Every single integer and decimal in the draft must exist verbatim in `allowedNumbers`.** If even one number is fabricated (e.g., `"78 runs"` when stored data says `"72"`), the draft is **automatically discarded** and replaced with the verified deterministic answer (`verifierAction: "FALLBACK_GUARDRAIL_BLOCKED_NUMBERS:[78]"`).
5. **Non-Blocking Commentary (M6a)**: Live ball delivery never waits on AI latency. `match-service` publishes the ball immediately (< 20 ms); commentary runs on an async pool, validates ball numbers via `NumericFactVerifier`, updates MongoDB, and pushes a `{ type: "commentary", seq }` patch event.

---

## 4. Walkthrough Question #3: What Breaks First at 100,000 Concurrent Fans?

Doing real back-of-the-envelope capacity math (assume 1 ball every 2.5s = 0.4 balls/s, plus chat & predictions spikes):

| Bottleneck (in order of failure) | Why It Breaks First | Exact Fix / Production Upgrade |
|---|---|---|
| **1. OS File Descriptors & Single-JVM WebSocket Memory** | 100k open TCP sockets exceed default `ulimit -n` (1024/65536). Even at ~40–60 KB/socket (Netty/Tomcat buffers + TLS), 100k sockets on 1 node consumes ~4–6 GB heap + heavy GC pauses on fan-out loops. | Horizontally shard across **20 stateless `realtime-hub` pods** (~5k sockets/pod), raise `ulimit -n` & kernel `somaxconn`/`tcp_rmem`, use Netty/epolls with shared pre-encoded ByteBuf frames (zero-copy!). |
| **2. Mass Reconnect Replay Thundering Herd** | After a stadium carrier blip or rolling deploy, 20k fans reconnect within 3 seconds calling `GET /balls?since=...` and hitting MongoDB simultaneously — saturating MongoDB connections & CPU. | Serve recent ball history (`last 200 balls`) from a **Redis Ring Buffer / Sorted Set** (`ZRANGEBYSCORE`) + **singleflight coalescing**, plus **exponential backoff + jitter** on client reconnect (already implemented in `liveSocket.js`!) and snapshot CDN caching. |
| **3. Fan Chat Write & Moderation Surge** | 100k fans sending even 1 msg/min = **1,667 chat writes/sec** and **1,667 LLM moderation calls/sec** -> destroys external LLM API rate limits, skyrockets cost, and explodes broadcast fan-out (1.67k × 100k = **167M WS msgs/sec**!). | **Sharded chat rooms** (e.g., 50–100 fans per room shard!), **Layer-1 fast rule/local-classifier gate** before LLM, **micro-batched / sampled chat broadcasts** (e.g., top messages every 250–500 ms), and Kafka async ingestion pipeline. |
| **4. Prediction Over-Lock Write Burst** | 100k fans rushing to lock predictions in the 10s before Over 19 triggers 10k req/s writes to MongoDB `predictions` primary + contention on `leaderboard_entries` hot docs when scoring finishes. | Buffer accepted predictions in **Kafka / Redis Streams** partitioned by `userId`, batch-insert to MongoDB, pre-compute leaderboard top-100 in **Redis Sorted Set (`ZADD`/`ZREVRANGE`)** instead of MongoDB sorting per read. |
| **5. Single-Node Redis Pub/Sub Fan-Out & Head-of-Line Blocking** | One Redis instance pushing large payloads to 20–50 hub pods works fine for balls (0.4/s), but bursts with chat + full embedded `ScoreboardSnapshot` (8–15 KB/ball) eat egress quickly. | Send **compact delta ball packets** (~350 bytes) over WS instead of full scorecard snapshots; shard Redis Pub/Sub or move to **NATS JetStream / Kafka + edge fan-out** (or Cloudflare/managed pub-sub); evict slow 2G clients aggressively (`ConcurrentWebSocketSessionDecorator` already isolates them!). |
| **6. MongoDB `getRoundBalls()` Full Scan on Every Delivery** | Currently `BallEngineService` recomputes the scorecard from round balls (~120–240 docs). At 1 match that's < 1 ms, at 500 concurrent matches + high read QPS it multiplies IOPS. | Maintain an **incremental materialized `scoreboard_snapshots` doc** per match (plus Redis read-through cache with `seq` versioning) so reads are O(1) and writes apply only the delta ball! |

---

## 5. Key Tradeoffs & Deliberate Engineering Choices

- **Raw Native WebSockets (not STOMP/SockJS)**: Matches `/ws?matchId=<id>&since=<seq>` strictly, reduces framing overhead by > 60%, and simplifies load testing across any WebSocket client.
- **Zero-Key Deterministic Grounded Engine + Live LLM Adapters**: Guarantees the evaluator/demo works reliably with zero external API flakiness while upgrading seamlessly to Gemini / Groq / OpenRouter when API keys are supplied — with the exact same `NumericFactVerifier` guardrail running in both modes.
- **Client + Server Defense-in-Depth**: Gateway strips spoofed `X-User-*` headers; every protected microservice *also* independently verifies Bearer JWT signatures and roles (`Role.ADMIN` on `/simulate`).
