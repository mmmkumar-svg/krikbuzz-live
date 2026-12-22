# Krikbuzz Live — Real-Time AI Cricket Match Centre

Full-stack cricket match centre organized strictly into **`backend/`** (Spring Boot microservices + MongoDB + Redis Pub/Sub + WebSockets) and **`frontend/`** (React Vite `.jsx` + Tailwind CSS + Redux Toolkit + Axios).

## Project Structure

```text
Krikbuzz Live/
├── backend/
│   ├── pom.xml
│   ├── common-lib/          (Shared models, ScorecardCalculator, PredictionScorer, JwtUtil, NumericFactVerifier)
│   ├── api-gateway/         (controller, filter)
│   ├── auth-service/        (controller, service, model, repository, dto, config, exception)
│   ├── match-service/       (controller, service, scheduler, model, dto, config, exception)
│   ├── engagement-service/  (controller, service, model, dto, config, exception)
│   ├── ai-service/          (controller, service, model, dto, exception)
│   └── realtime-hub/        (controller, websocket, service, config)
└── frontend/
    ├── public/              (manifest.webmanifest, sw.js, icon.svg)
    └── src/
        ├── controller/      (axiosClient.js, apiController.js, socketController.js, pwaController.js, helpers.js)
        ├── context/         (store.js, authSlice.js, matchSlice.js, predictionsSlice.js, chatSlice.js, askSlice.js, uiSlice.js, AppContext.jsx)
        ├── component/       (Flat reusable UI, layout, and match components — no nested folders)
        ├── pages/           (HomePage, LiveMatchPage, ScorecardPage, PredictionsPage, LeaderboardPage, ChatPage, AskMatchPage, ProfilePage)
        ├── App.jsx
        ├── main.jsx
        └── index.css
```

## Quick Start

### Option 1: Docker Compose (MongoDB + Redis + 2 WS Hubs + Frontend)
```bash
cp .env.example .env
docker compose up --build
```
- Frontend: http://localhost:3000
- API Gateway: http://localhost:8080/api/health

### Option 2: Run Locally
```bash
# Build all backend microservices & run unit tests
mvn -f backend/pom.xml package

# Start MongoDB (27017), optional Redis (6379), then start each JAR:
# auth-service (8081), ai-service (8084), match-service (8082),
# engagement-service (8083), realtime-hub (8085), api-gateway (8080)

# Start frontend dev server
cd frontend
npm install
npm run dev
```
- Frontend: http://localhost:5173 (proxies `/api` and `/ws` to `:8080`)
- Default seeded admin: `admin@krikbuzz.live` / `Admin@Krikbuzz2026!`

## Test Logins & Seeded Demo Accounts
- **Admin (seeded server-side from env vars)**: `admin@krikbuzz.live` / `Admin@Krikbuzz2026!`
- **Fan account**: Sign up with any email on the UI (`Log in` → `Sign Up`) or via `POST /api/auth/signup` (always assigned `fan` role).

## Feature Status
| Requirement | Status | Notes |
|---|---|---|
| M1 Auth & Roles (`fan` / `admin`) | Complete | BCrypt + HS256 JWT, forgot/reset password, server-enforced RBAC |
| M2 Live Feed & Scorecard | Complete | Atomic `seq`, legal-ball overs, exact CRR/RRR/extras, `2.5s` `demo` simulator |
| M3 Realtime WS & Replay | Complete | 50-client `< 1s` (`641ms` max verified), 3-phase `?since=<seq>` gapless replay |
| M4 Predictions & Leaderboard | Complete | Server over-lock, unique index no-double, `+10`/`+3` scoring, live leaderboard |
| M5 Fan Chat & Moderation | Complete | WS chat, 5/10s rate limit (`429`), 3-layer AI moderation (`422`) |
| M6 AI Commentary & Ask the Match | Complete | Non-blocking commentary, `MatchFactSheet` + `NumericFactVerifier`, refusals |
| M7 Product Quality | Complete | Light stadium responsive UI, loading/empty/error states, ARIA & focus |
| G1 Multi-Instance WS (Redis Pub/Sub) | Complete | `realtime-hub-1` & `realtime-hub-2` + Nginx `least_conn` in `docker-compose.yml` |
| G2 AI Innings Summary (3 highlights) | Complete | Async summary persisted & broadcast at innings end |
| Bonus: Wicket Push, Offline PWA, Voice Ask | Complete | Service Worker `sw.js`, `manifest.webmanifest`, Web Speech API + TTS |

## AI Usage Log
- **Architecture & Code Generation**: Used AI coding assistance for scaffolding Spring Boot microservices, React JSX components, Tailwind light-theme polish, and drafting documentation/tests.
- **Verification & Hardening**: All code was compiled (`mvn -o clean package`, `vite build`), unit-tested (`7/7` JUnit 5), and live end-to-end verified against MongoDB 7.0 + all 6 microservices. Bugs caught and fixed during testing include ternary `Double` unboxing NPE in `BallEngineService`, spaced-obfuscation detection in `ModerationService`, circular `ObjectMapper` bean in `WebSocketConfig`, and singleflight snapshot caching in `RealtimeRoomManager`.

## Required API Contract
| Endpoint | Auth | Response |
|---|---|---|
| `GET /api/health` | Public | `{ "status": "ok" }` |
| `POST /api/auth/signup` | Public | `{ "token", "user" }` (always `fan` role) |
| `POST /api/auth/login` | Public | `{ "token", "user" }` |
| `GET /api/matches` | Public | `{ "matches": [...] }` including live `demo` |
| `GET /api/matches/:id/balls?since=<seq>` | Public | `{ "balls": [...] }` strictly after `seq` |
| `WS /ws?matchId=<id>&since=<seq>` | Public | JSON `"type": "ball"` with increasing `"seq"` |
| `POST /api/matches/:id/predictions` | Bearer | `{ innings, over, bucket: "0-5"|"6-10"|"11+" }` |
| `GET /api/matches/:id/leaderboard` | Public | Ranked leaderboard |
| `POST /api/matches/:id/chat` | Bearer | `429` over 5/10s, `422` on abusive message |
| `POST /api/matches/:id/ask` | Public | `{ "answer", "grounded", "refused", "verified" }` |
| `POST /api/matches/:id/simulate` | Admin | `401` anon, `403` fan, `201` admin |

For deep-dive engineering walkthrough notes (reconnect replay, anti-hallucination guardrails, and 100k-fan bottlenecks), see [ARCHITECTURE.md](./ARCHITECTURE.md).

## Production Deployment (GitHub + Render + Vercel)

### 1. Push to GitHub
```bash
git remote add origin https://github.com/<your-username>/krikbuzz-live.git
git push -u origin main
```

### 2. Deploy Backend on Render
1. Create a free **MongoDB Atlas** cluster and copy your `MONGODB_URI`.
2. In Render Dashboard → **New +** → **Blueprint** → select your GitHub repo (uses `render.yaml`).
3. Fill in the prompted secrets (`MONGODB_URI`, identical `JWT_SECRET` across services, `ADMIN_PASSWORD`, and optional `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY`).
4. Note your deployed `krikbuzz-api-gateway` URL (e.g., `https://krikbuzz-api-gateway.onrender.com`) and verify `GET /api/health` returns `{ "status": "ok" }`.
   - Note: In `render.yaml`, `REALTIME_HUB_WS_URL` defaults to `wss://krikbuzz-realtime-hub.onrender.com` — update it if Render assigns a suffixed hostname.
   - To enable Redis Pub/Sub on Render, attach a Redis / Upstash instance and set `REDIS_ENABLED=true`, `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_SSL=true`.

### 3. Deploy Frontend on Vercel
1. In Vercel Dashboard → **Add New Project** → import your GitHub repo.
2. Set **Root Directory** to `frontend` (uses `frontend/vercel.json` for SPA rewrites & PWA headers).
3. Add Environment Variables:
   - `VITE_API_BASE_URL=https://<your-krikbuzz-api-gateway>.onrender.com`
   - `VITE_WS_BASE_URL=wss://<your-krikbuzz-api-gateway>.onrender.com` *(optional — auto-derived from `VITE_API_BASE_URL` if omitted)*
4. Deploy and open the Vercel URL in an **incognito window** to verify!
