# PlateShare — Surplus Food Sharing & Rescue Platform

PlateShare connects surplus food providers (restaurants, caterers, bakeries, hostels, and event venues) with nearby consumers and registered NGOs. The platform optimizes food rescue through **PostGIS geospatial proximity**, **urgency-based priority ranking**, **concurrency-safe reservations**, **6-digit pickup verification**, and **environmental impact tracking**.

---

## Live Demo & Screenshots

> **Live Deployment**: Ready for 1-click deployment via [`render.yaml`](render.yaml) *(add your live Render URL here once deployed)*.

### Application Walkthrough

| Login & Quick-Switch Demo | Provider — Create Surplus Listing |
| :---: | :---: |
| ![Login Page](screenshots/01_login_page.png) | ![Provider Create Listing](screenshots/02_provider_create_listing.png) |

| Consumer / NGO Nearby Food Map | Reservation & 6-Digit Pickup Code |
| :---: | :---: |
| ![Consumer Nearby Food Map](screenshots/03_consumer_nearby_food_map.png) | ![Reservation & Pickup Code](screenshots/04_reservation_pickup_code.png) |

| Admin Governance & Verification Console |
| :---: |
| ![Admin Panel Verification](screenshots/05_admin_panel_verification.png) |

---

## High-Level Architecture

PlateShare uses a decoupled, layered client-server architecture:

```
[ React 18 + Vite + Tailwind CSS + Leaflet Maps ]
                       │
                       ▼  REST API (JSON / Multipart over HTTPS)
[ Express API Gateway & Middlewares (Helmet, CORS, Morgan, JWT, Zod, Multer) ]
                       │
                       ▼
           [ Controller Layer ]  (Request parsing, HTTP status orchestration)
                       │
                       ▼
            [ Service Layer ]    (State machine, business rules, row-locks)
                       │
                       ▼
          [ Repository Layer ]   (PostGIS spatial queries, raw SQL transactions)
                       │
                       ▼
      [ PostgreSQL 16 + PostGIS ] (GiST indexes, ST_DWithin, SELECT FOR UPDATE)
```

> **In-Memory Fallback Mode**: If PostgreSQL is unavailable locally, repositories automatically fall back to an in-memory demo store with pre-seeded users and listings so the UI and API remain testable out of the box.

---

## Key Features

- **Geospatial Discovery & GPS Auto-Detection**:
  - Uses PostGIS `ST_DWithin` + `ST_Distance` with `GEOMETRY(Point, 4326)` and **GiST** spatial indexes.
  - Automatically detects the user's current browser GPS location (with an interactive **Use My Location** button and **click-anywhere-on-map** fallback) to fetch nearby food within a configurable radius (5–50 km).
- **Urgency-Based Priority Ranking**:
  - Scores listings dynamically using remaining shelf life and available quantity (`priority_score`), highlighting urgent batches (`< 2h` left) on both the map and feed.
- **Concurrency-Safe Reservations (`SELECT FOR UPDATE`)**:
  - Uses PostgreSQL row-level locking inside ACID transactions to prevent race conditions and overbooking.
  - Generates a **6-digit pickup verification code** and enforces a **45-minute hold window** (`held_until`).
  - **Rule 4 Privacy Protection**: Exact pickup addresses remain hidden during discovery and are revealed only after a reservation is confirmed.
- **Automated Background Rescue Worker (`node-cron`)**:
  - Runs every minute to release expired/no-show reservation holds back to available stock and automatically mark past-due listings as `EXPIRED`.
- **Trust, Verification & Impact Ledger**:
  - Admins verify provider FSSAI/business licenses and NGO registration numbers (`80G`/`12A`/`NGO Darpan`) before they can publish or bulk-claim.
  - Verified pickups automatically write `impact_records` tracking **meals rescued**, **food weight (kg)**, and **CO₂ diverted (kg)**.
  - Post-pickup star ratings, comments, and issue moderation workflows.

---

## User Roles (RBAC)

| Role | Capabilities |
|---|---|
| `PROVIDER` | List surplus food (Free or Discounted) with photos and expiry times, manage inventory, verify 6-digit pickup codes at handover. |
| `CONSUMER` | Auto-detect location, browse nearby food on Leaflet map/list, filter by diet/pricing/radius, reserve portions, rate pickups. |
| `NGO` | Verified non-profits eligible for bulk surplus batches (`10+` portions) for community distribution. |
| `ADMIN` | Approve/reject provider & NGO verifications, moderate listings, and resolve reported issues. |

---

## Tech Stack

- **Frontend (`client/`)**: React 18, Vite 6, Tailwind CSS, React Router v6, Leaflet & React-Leaflet, Lucide React
- **Backend (`server/`)**: Node.js, Express 4, PostgreSQL 16 + PostGIS (`pg`), JSON Web Tokens (`jsonwebtoken`), Bcrypt, Zod, Multer, `node-cron`, Nodemailer
- **Testing (`server/tests/`)**: Jest, Supertest (5 integration suites: `health`, `auth`, `listings`, `reservations`, `trust-admin`)
- **DevOps & Deployment**: Docker Compose, `server/Dockerfile`, Render Blueprint (`render.yaml`)

---

## Database Schema (8 Tables)

Defined in [`server/src/db/migrations/`](server/src/db/migrations/):

1. `users` — Accounts, bcrypt password hashes, and `user_role` (`PROVIDER`, `CONSUMER`, `NGO`, `ADMIN`)
2. `provider_profiles` — Organization details, FSSAI license, verification status, and GiST-indexed `location`
3. `ngo_profiles` — Registration ID, rescue capacity, verification status, and GiST-indexed `location`
4. `food_listings` — Surplus food inventory, dietary/pricing modes, expiry timestamps, `priority_score`, and GiST-indexed `location`
5. `reservations` — Locked quantity holds, 6-digit `pickup_code`, `held_until`, and lifecycle status
6. `impact_records` — Meals rescued, food weight (kg), and CO₂ emissions avoided
7. `feedbacks` — 1–5 star ratings, comments, and reported issue details
8. `notifications` — In-app transactional alerts with JSONB metadata

---

## API Endpoints Overview

| Prefix | Purpose |
|---|---|
| `GET /health` & `GET /api/v1/health` | Service & database connectivity health probes |
| `/api/v1/auth` | Register, login, and current session profile (`/me`) |
| `/api/v1/listings` | Create (with image upload), update, withdraw, and spatial search (`/search/nearby`) |
| `/api/v1/reservations` | Place reservation, list user reservations, cancel, and confirm pickup code |
| `/api/v1/notifications` | Fetch user notifications and mark as read |
| `/api/v1/feedbacks` | Submit post-pickup ratings and report issues |
| `/api/v1/admin` | Pending verifications, approve/reject organizations, listing moderation, issue resolution |

---

## Demo Accounts

All pre-seeded demo accounts use the password **`PlateShare@123`**:

| Role | Email | Notes |
|---|---|---|
| **Admin** | `admin@plateshare.org` | Full governance & verification console |
| **Provider (Verified)** | `provider@greenbites.com` | Ready to publish listings & verify codes |
| **Provider (Pending)** | `pending@freshcrust.com` | For testing admin verification workflow |
| **NGO (Verified)** | `ngo@feedinghope.org` | Bulk surplus rescue portal |

*(You can also register a new Consumer or Provider account directly from `/register`.)*

---

## Local Setup & Running

### 1. Clone & Install
```bash
git clone https://github.com/shriprakash980/PlateShare.git
cd PlateShare
npm --prefix server install
npm --prefix client install
```

### 2. Environment Configuration
Copy `server/.env.example` to `server/.env` and adjust values as needed (`DB_*`, `JWT_SECRET`, `SMTP_*`).

### 3. Database Setup (Optional — uses in-memory fallback if skipped)
Start PostgreSQL 16 + PostGIS with Docker:
```bash
docker compose up -d postgres
npm --prefix server run migrate
npm --prefix server run seed
```

### 4. Run Development Servers
In two separate terminals:
```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm --prefix server start

# Terminal 2 — Frontend Client (http://localhost:5173)
npm --prefix client run dev -- --host
```

### 5. Run Automated Tests
```bash
npm --prefix server test
```

---

## Production Deployment (Render)

The repository includes a root [`package.json`](package.json) and [`render.yaml`](render.yaml) Blueprint:
- **Build Command**: `npm run build` (installs server + client dependencies and builds `client/dist`)
- **Start Command**: `npm start` (Express serves both `/api/v1/*` and the built React SPA from `client/dist`)
- **Health Check**: `/health`
