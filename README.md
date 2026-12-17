# RideMate — Ride-Split MVP (React Native + NestJS)

RideMate lets riders heading from the same pickup area to the same destination at about the same time find each other, chat or call, agree to share a ride-hailing trip, and split the fare transparently. One rider books the ride in their external ride-hailing app and others pay their share directly (cash or mobile money outside the app).

---

## Project Structure

```text
e:\Guzo\
├── docker-compose.yml            # PostgreSQL 16 + PostGIS 3.4 container
├── render.yaml                   # Render Blueprint (ridemate-backend + ridemate-db)
├── README.md
├── backend/                      # NestJS + TypeScript strict + Prisma + Socket.IO
│   ├── Dockerfile
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/0001_init/migration.sql
│   ├── src/
│   │   ├── admin/                # RBAC Admin JWT/API-key endpoints, analytics, audit logs
│   │   ├── auth/                 # Phone OTP, JWT access (15m) & hashed refresh (30d)
│   │   ├── chat/                 # Socket.IO /chat gateway + cursor-paginated history
│   │   ├── common/               # Global exception filter, structured logger, utils
│   │   ├── fare/                 # Booker intent, fare split calc, confirmations, paid/complete
│   │   ├── members/              # Join requests, accept/reject, leave/remove
│   │   ├── notifications/        # In-app notification rows + Expo Push delivery
│   │   ├── prisma/               # PrismaService
│   │   ├── ratings/              # Post-trip 1–5 star ratings + avg recalculation
│   │   ├── reports/              # Abuse reporting
│   │   ├── sms/                  # SmsProvider interface (Console & AfroMessage drivers)
│   │   ├── trips/                # PostGIS search/ranking, state machine, cron reminders
│   │   └── users/                # Profile, blocks, phone masking, auto-flagging
│   └── test/                     # E2E API test suite
├── backoffice/                   # Super Admin web portal (React + Vite + Tailwind + Leaflet)
└── mobile/                       # Expo React Native (TypeScript strict)
    ├── app.json
    ├── eas.json
    └── src/
        ├── api/                  # Axios client (auto refresh) + TanStack Query hooks
        ├── components/           # Button, Input, Avatar, RatingStars, TripCard, OfflineBanner
        ├── features/             # auth, search, trips, chat, fare, profile, notifications
        ├── i18n/                 # en.json, am.json (English & Amharic)
        ├── navigation/           # AuthStack, MainTabs, RootStack
        ├── store/                # Zustand authStore (SecureStore) & locationDraftStore
        ├── theme/                # Accessible colors, spacing, >=44px touch targets
        └── utils/                # Formatting, offline cache/outbox, push, Sentry
```

---

## Prerequisites

- **Node.js** 20+ (tested with Node 24) and **npm**
- **Docker** (for PostgreSQL + PostGIS) or local PostgreSQL 16+ with the `postgis` extension
- **Expo Go** or Android Emulator / physical Android device for mobile testing
- **EAS CLI** (`npm install -g eas-cli`) for building Android APKs

---

## Run All Services (Single Command)

From the repository root (`d:\Guzo`), once dependencies and `.env` files are configured in `backend/`, `backoffice/`, and `mobile/`:

```bash
npm run dev
```

This runs `backend` (`start:dev`), `backoffice` (`dev`), and `mobile` (`start`) concurrently with prefixed logs and shuts down all three on `Ctrl+C`.

Optional mobile targets:

```bash
npm run dev -- --android
npm run dev -- --web
```

---

## Backend Setup & Run

1. **Start PostgreSQL with PostGIS**:
   ```bash
   docker compose up -d
   ```

2. **Configure environment variables**:
   ```bash
   cd backend
   cp .env.example .env
   ```
   Edit `backend/.env` as needed (defaults match `docker-compose.yml`).

3. **Install dependencies, generate Prisma client, and run migrations**:
   ```bash
   npm install
   npx prisma generate
   npx prisma migrate deploy
   ```

4. **Start the API server**:
   ```bash
   npm run start:dev
   ```
   API base URL: `http://localhost:3000/api/v1`  
   WebSocket namespace: `http://localhost:3000/chat`  
   Health check: `GET http://localhost:3000/api/v1/health`

5. **Run unit tests, typecheck, and lint**:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   ```

6. **Run API E2E tests** (requires running PostGIS DB configured in `.env`):
   ```bash
   npm run test:e2e
   ```

---

## Mobile App Setup & Run

1. **Configure environment variables**:
   ```bash
   cd mobile
   cp .env.example .env
   ```
   - For Android Emulator pointing to local backend: `EXPO_PUBLIC_API_URL=http://10.0.2.2:3000/api/v1`
   - For physical Android device on the same Wi-Fi: use your machine's LAN IP, e.g. `http://192.168.1.10:3000/api/v1`
   - Maps and place search use OpenStreetMap (`OsmMapView` with Leaflet + OSM tiles and Nominatim search) — no Google Maps API key is required. You can optionally override the tile server via `EXPO_PUBLIC_OSM_TILE_URL`.

2. **Install dependencies and run**:
   ```bash
   npm install
   npx expo start
   ```

3. **Typecheck & lint**:
   ```bash
   npm run typecheck
   npm run lint
   ```

4. **Build Android APK with EAS**:
   ```bash
   eas build --platform android --profile preview
   ```

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP & WebSocket server port |
| `DATABASE_URL` | `postgresql://ridemate:ridemate_dev@localhost:5432/ridemate?schema=public` | PostgreSQL + PostGIS connection string |
| `JWT_ACCESS_SECRET` | — | Secret signing 15-min access JWTs & OTP hashes |
| `JWT_REFRESH_SECRET` | — | Secret hashing 30-day refresh tokens |
| `JWT_ACCESS_TTL_SECONDS` | `900` | Access token TTL (15 minutes) |
| `JWT_REFRESH_TTL_DAYS` | `30` | Refresh token TTL (30 days) |
| `SMS_PROVIDER` | `console` | `console` (dev logs OTP) or `afromessage` |
| `OTP_TTL_SECONDS` | `300` | OTP expiration (5 minutes) |
| `OTP_MAX_ATTEMPTS` | `5` | Max verification tries per OTP |
| `OTP_RATE_LIMIT_PER_HOUR` | `3` | Max OTP requests per phone per hour |
| `AFROMESSAGE_API_KEY` | `""` | API key when `SMS_PROVIDER=afromessage` |
| `AFROMESSAGE_SENDER_ID` | `RideMate` | Sender ID for AfroMessage |
| `MATCH_PICKUP_RADIUS_M` | `1000` | Default pickup search radius in meters |
| `MATCH_DEST_RADIUS_M` | `1500` | Default destination search radius in meters |
| `MATCH_TIME_WINDOW_MINUTES` | `30` | Default departure window (`±minutes`) |
| `MAX_SEATS_PER_TRIP` | `4` | Max total seats per trip |
| `TRIP_DAILY_CREATE_LIMIT` | `10` | Max trips created per user per 24h |
| `AUTO_COMPLETE_HOURS_AFTER_DEPART` | `6` | Hours after `depart_at` to auto-complete booked trips |
| `ADMIN_API_KEY` | — | Shared key for `X-Admin-Key` header on `/api/v1/admin/*` |
| `ADMIN_JWT_SECRET` | — | Secret signing Admin Backoffice JWT access tokens |
| `ADMIN_SEED_EMAIL` | `admin@ridemate.et` | Seeded initial `super_admin` email created on startup |
| `ADMIN_SEED_PASSWORD` | `ChangeMe123!` | Seeded initial `super_admin` password (change in production) |
| `EXPO_ACCESS_TOKEN` | `""` | Optional Expo push access token |
| `CORS_ORIGIN` | `*` | Allowed origins (comma-separated or `*`) |

### Mobile (`mobile/.env`)

| Variable | Description |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | Backend REST base URL (including `/api/v1`) |
| `EXPO_PUBLIC_SOCKET_URL` | Backend root URL for Socket.IO `/chat` |
| `EXPO_PUBLIC_OSM_TILE_URL` | Optional OpenStreetMap tile URL template (defaults to `https://tile.openstreetmap.org/{z}/{x}/{y}.png`) |
| `EXPO_PUBLIC_SENTRY_DSN` | Optional Sentry DSN for crash reporting |

---

## Decisions

1. **ORM & Spatial Indexing (Prisma + `earthdistance`/`cube`)**: Selected Prisma with an explicit SQL migration (`0001_init`) using PostgreSQL's built-in `cube` and `earthdistance` extensions with GiST indexes on `ll_to_earth(lat, lng)` so great-circle radius filtering (`<@ earth_box(...)` + `earth_distance(...)`) works out of the box on both standard PostgreSQL 16/17 (without requiring a separate PostGIS OS install on Windows) and Docker Postgres.
2. **OpenStreetMap instead of Google Maps**: `OsmMapView` renders OpenStreetMap tiles via Leaflet inside `react-native-webview` and uses OpenStreetMap Nominatim (`countrycodes=et`) plus manual pin drop and editable label in `LocationPickerScreen`, requiring zero Google Maps SDK keys.
3. **Auth token storage & rotation**: Refresh tokens are 48-byte random tokens stored as HMAC/SHA-256 hashes in `refresh_tokens` and rotated on every `/auth/refresh` call. Mobile stores tokens in `expo-secure-store`.
4. **Booker departure / member change handling**: If the current booker leaves or is removed before completion, `booker_id` and `final_fare_etb` are cleared so another rider can volunteer. If a non-booker joins or leaves after a fare was set, shares are recalculated and all `share_confirmed` flags reset to `false`.
5. **Fare rounding edge case**: Each non-booker's share is `ceil(final_fare_etb / joined_count)` rounded up to the next multiple of 5 ETB; the booker's share is `max(0, final_fare_etb - sum(other_shares))` so the collected total is never under the fare and never negative.
6. **Phone masking & visibility**: Phone numbers are masked in all trip and profile endpoints unless the viewer is an accepted (`joined`) member on the same trip as the target user.
7. **Super Admin Backoffice (`backoffice/`)**: Standalone React + Vite + Tailwind web dashboard communicating with `/api/v1/admin/*`, secured by role-based Admin JWT (`super_admin`, `moderator`, `support`, `analyst`) plus optional `X-Admin-Key` machine fallback, with immutable `admin_audit_logs` and runtime `system_settings`.

---

## Super Admin Backoffice Setup & Run

1. **Ensure backend migrations (`0003_admin_backoffice`) are applied and backend is running**:
   On startup, `AdminService` seeds the initial `super_admin` account using `ADMIN_SEED_EMAIL` (default `admin@ridemate.et`) and `ADMIN_SEED_PASSWORD` (default `ChangeMe123!`) from `backend/.env`.

2. **Configure environment variables & install**:
   ```bash
   cd backoffice
   cp .env.example .env
   npm install
   ```
   Edit `VITE_API_URL` in `backoffice/.env` to match your backend port (e.g., `http://localhost:8000/api/v1`).

3. **Run the dashboard**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` and sign in with your seeded `super_admin` credentials.

---

## Deploying the Backend to Render

The repository includes a root [render.yaml](render.yaml) Blueprint configured for `backend/` (`ridemate-backend` Node web service + `ridemate-db` managed PostgreSQL database).

1. **Push your changes to GitHub** (`origin` remote).
2. In the [Render Dashboard](https://dashboard.render.com/), click **New +** → **Blueprint** and connect your GitHub repository.
3. Render reads `render.yaml`, prompts for `ADMIN_SEED_PASSWORD`, auto-generates `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `ADMIN_JWT_SECRET`, and `ADMIN_API_KEY`, provisions `ridemate-db`, runs `npx prisma migrate deploy`, and starts the server (`healthCheckPath: /api/v1/health`).
   - **Optional — Using external Neon Postgres instead of Render Postgres**: Replace `DATABASE_URL` in the Render service's **Environment** tab with your direct/pooled Neon connection string (`sslmode=require`).
4. Once deployed (e.g., `https://ridemate-backend.onrender.com`), point your clients at it:
   - `backoffice/.env`: `VITE_API_URL=https://ridemate-backend.onrender.com/api/v1`
   - `mobile/.env`: `EXPO_PUBLIC_API_URL=https://ridemate-backend.onrender.com/api/v1` and `EXPO_PUBLIC_SOCKET_URL=https://ridemate-backend.onrender.com`

---

## Deploying the Backoffice to Vercel

`backoffice/` includes [backoffice/vercel.json](backoffice/vercel.json) with React Router SPA rewrites (`/(.*) -> /index.html`), Vite build configuration, and security headers.

1. In the [Vercel Dashboard](https://vercel.com/new), import your GitHub repository (`Mubarek26/ridemate`).
2. Set **Root Directory** to `backoffice` (Framework Preset: **Vite**).
3. Under **Environment Variables**, add:
   - `VITE_API_URL` = `https://<your-render-service>.onrender.com/api/v1`
4. Click **Deploy**.
5. *(Recommended for production)* In your Render backend service's **Environment** tab, set `CORS_ORIGIN` to your Vercel URL (e.g., `https://ridemate-backoffice.vercel.app`) instead of `*`.
