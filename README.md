# PlateShare — Surplus Food Sharing & Rescue Platform

> **Connecting surplus food from restaurants, caterers, and events to nearby people and verified NGOs in real time — before it goes to waste.**

PlateShare is a full-stack web application built to reduce urban food waste and fight hunger. It matches extra, safe-to-eat meals with nearby consumers and non-profit organizations using **live GPS/map discovery**, **urgency-based ranking**, **race-condition-free reservations**, and **6-digit pickup verification**.

---

## Why PlateShare? (The Problem & Our Solution)

- **The Problem**: Every day, restaurants, hostels, bakeries, and event venues throw away fresh surplus food because there is no fast, trustworthy way to distribute it before it spoils. Meanwhile, nearby residents and community shelters need affordable or free meals.
- **The Solution**: PlateShare provides a unified 4-role platform where:
  1. **Providers** post surplus food in seconds with quantity, dietary type, price (Free or Discounted), and expiry time.
  2. **Consumers & NGOs** see nearby food on an interactive map, automatically ranked so food expiring soonest is rescued first.
  3. **Reservations** lock portions safely with a **6-digit pickup code** and a **45-minute hold timer** (unused holds auto-release so food is never stuck).
  4. **Verified Pickups** automatically record meals saved and CO₂ emissions avoided.

---

## How It Works (User Roles)

| Role | Who They Are | What They Do on PlateShare |
|---|---|---|
| **Provider** | Restaurants, bakeries, hostels, caterers | Post surplus food listings, upload photos, set expiry deadlines, and verify the buyer's 6-digit code at pickup. |
| **Consumer** | Everyday citizens / students | Auto-detect GPS location (or click anywhere on the map), filter by diet/price/radius, reserve portions, and rate pickups. |
| **NGO** | Verified non-profit organizations | Access bulk food batches (`10+` portions) for community kitchens and shelters. |
| **Admin** | Platform moderators | Verify Provider FSSAI licenses and NGO registration IDs (`80G`/`12A`/`NGO Darpan`), moderate listings, and resolve reported issues. |

---

## Key Features

- **Live GPS & Interactive Map Discovery**: Automatically detects your current location (with a **Use My Location** button and **click-anywhere-on-map** support) to find food within 5–50 km using OpenStreetMap + Leaflet and PostGIS spatial queries (`ST_DWithin` + GiST indexes).
- **Urgency Priority Ranking**: Listings expiring within 2 hours are automatically prioritized and badged as **Urgent** so perishable food is rescued first.
- **Zero Overbooking (`SELECT FOR UPDATE`)**: Database row-level locking inside ACID transactions ensures two users can never claim the same last portion at the same time.
- **Privacy by Design**: Exact pickup addresses stay hidden during browsing and are only unlocked after a reservation is confirmed.
- **Automated Background Housekeeper (`node-cron`)**: Runs every minute to expire past-due food listings and release unclaimed reservations after 45 minutes.
- **Environmental Impact Ledger**: Every verified pickup logs `meals_rescued`, `food_weight_kg`, and `co2_diverted_kg` (`~2.5 kg CO₂` avoided per meal).
- **Offline / No-DB Demo Resilience**: If PostgreSQL is not running locally, the backend automatically uses an in-memory demo store with pre-seeded accounts and listings so the app still runs cleanly.

---

## System Architecture

```
┌──────────────────────────────────────────────────────────┐
│  Frontend: React 18 + Vite + Tailwind CSS + Leaflet Maps │
└───────────────────────────┬──────────────────────────────┘
                            │ REST API (JSON / FormData)
                            ▼
┌──────────────────────────────────────────────────────────┐
│  API Gateway: Express + Helmet + CORS + JWT + Zod/Multer │
└───────────────────────────┬──────────────────────────────┘
                            │
          ┌─────────────────┴─────────────────┐
          ▼                                   ▼
   [ Controllers ] ──▶ [ Services ] ──▶ [ Repositories ]
   (HTTP & Status)     (Rules & Locks)   (SQL / Fallback)
                                              │
                                              ▼
                                 [ PostgreSQL 16 + PostGIS ]
```

---

## Project Structure

```text
PlateShare/
├── client/                  # React + Vite frontend
│   └── src/
│       ├── api/             # REST API client wrappers
│       ├── components/      # RescueMap, ListingCard, ListingModal, ReservationModal, FeedbackModal
│       ├── context/         # AuthContext (JWT session & role routing)
│       └── pages/           # Home, Login, Register, Consumer/Provider/NGO/Admin Dashboards
├── server/                  # Node.js + Express backend
│   ├── src/
│   │   ├── config/          # Environment & PostgreSQL pool setup
│   │   ├── cron/            # node-cron background rescue worker
│   │   ├── db/              # SQL migrations (001–003) & seed script
│   │   ├── middlewares/     # JWT auth, RBAC, verification, Zod validation, Multer uploads
│   │   ├── modules/         # auth, listings, reservations, notifications, feedbacks, admin
│   │   └── utils/           # Geo helpers, Nodemailer retry mailer, logger, error/response classes
│   └── tests/               # Jest + Supertest integration test suites
├── docker-compose.yml       # PostgreSQL 16 + PostGIS & backend container setup
├── package.json             # Root build & start scripts for production
└── render.yaml              # 1-click Render deployment Blueprint
```

---

## Database Schema (8 Tables)

Defined in [`server/src/db/migrations/`](server/src/db/migrations/):

| Table | Purpose |
|---|---|
| `users` | Login credentials (`bcrypt` hash), roles (`PROVIDER`, `CONSUMER`, `NGO`, `ADMIN`), and active status |
| `provider_profiles` | Business name, FSSAI/license number, verification status, and GiST-indexed GPS `location` |
| `ngo_profiles` | NGO registration number, rescue capacity, verification status, and GiST-indexed `location` |
| `food_listings` | Surplus meal details, quantity, `available_quantity`, pricing (`FREE`/`DISCOUNTED`), expiry, `priority_score`, and GiST-indexed `location` |
| `reservations` | Locked portion claims, 6-digit `pickup_code`, `held_until` timeout, and status |
| `impact_records` | Environmental ledger (`meals_rescued`, `food_weight_kg`, `co2_diverted_kg`) |
| `feedbacks` | Post-pickup 1–5 star ratings, comments, and reported quality/safety issues |
| `notifications` | In-app alerts and transactional event metadata (`JSONB`) |

---

## API Endpoints Overview

| Route Prefix | Description |
|---|---|
| `GET /health` & `GET /api/v1/health` | Server and database health check |
| `/api/v1/auth` | User registration, login, and session profile (`/me`) |
| `/api/v1/listings` | Create listing (with photo upload), update, withdraw, and nearby search (`/search/nearby`) |
| `/api/v1/reservations` | Reserve portions, view my reservations, cancel, and verify 6-digit pickup code |
| `/api/v1/notifications` | View notifications and mark as read |
| `/api/v1/feedbacks` | Submit ratings and report issues on completed pickups |
| `/api/v1/admin` | Pending org verifications, approve/reject decisions, listing moderation, and issue resolution |

---

## Tech Stack

- **Frontend**: React 18, Vite 6, Tailwind CSS, React Router v6, Leaflet & React-Leaflet, Lucide Icons
- **Backend**: Node.js, Express 4, PostgreSQL 16 + PostGIS (`pg`), JWT, Bcrypt, Zod, Multer, `node-cron`, Nodemailer
- **Testing**: Jest, Supertest
- **Deployment**: Docker Compose, Render (`render.yaml`)

---

## Demo Accounts (Quick Testing)

All pre-seeded demo accounts use the password **`PlateShare@123`**:

| Role | Email | Purpose |
|---|---|---|
| **Admin** | `admin@plateshare.org` | Approve pending providers/NGOs & moderate listings |
| **Provider (Verified)** | `provider@greenbites.com` | Create food listings & verify 6-digit pickup codes |
| **Provider (Pending)** | `pending@freshcrust.com` | Test the admin verification approval flow |
| **NGO (Verified)** | `ngo@feedinghope.org` | Claim bulk food batches (`10+` portions) |

*(You can also register a brand-new **Consumer** or **Provider** directly from `/register`, or use the 1-click **Viva Quick-Switch** buttons on `/login`.)*

---

## Quick Start (Run Locally)

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/shriprakash980/PlateShare.git
cd PlateShare
npm --prefix server install
npm --prefix client install
```

### 2. Configure Environment
Copy `server/.env.example` to `server/.env` (default settings work out of the box for local development).

### 3. Start PostgreSQL + PostGIS *(Optional)*
If you have Docker installed and want persistent database storage:
```bash
docker compose up -d postgres
npm --prefix server run migrate
npm --prefix server run seed
```
*(If you skip this step, the backend automatically runs in in-memory demo mode.)*

### 4. Start the App
Open two terminals:
```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm --prefix server start

# Terminal 2 — Frontend UI (http://localhost:5173)
npm --prefix client run dev -- --host
```

### 5. Run Automated Tests
```bash
npm --prefix server test
```

---

## Cloud Deployment (Render)

This repository is ready for 1-click deployment using [`render.yaml`](render.yaml) and the root [`package.json`](package.json):
- **Build Command**: `npm run build`
- **Start Command**: `npm start`
- **Health Check**: `/health`

In production, Express serves both the `/api/v1/*` REST API and the compiled React app (`client/dist`) over HTTPS.
