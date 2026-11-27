# PlateShare: Surplus Food Sharing & Rescue Platform

PlateShare connects surplus food providers (restaurants, caterers, grocery stores, hostels, event venues) with nearby consumers and registered NGOs. The platform optimizes food rescue through geospatial proximity, urgency-based priority ranking, concurrency-safe reservations, and pickup verification.

---

## High-Level Architecture

PlateShare uses a decoupled, layered client-server architecture:

```
[ React Client + Leaflet Maps ]
               │
               ▼  REST API (JSON over HTTPS)
[ Express API Gateway / Middlewares (CORS, Helmet, JWT, Zod Validator) ]
               │
               ▼
   [ Controller Layer ] (Request parsing, HTTP status orchestration)
               │
               ▼
    [ Service Layer ]  (State Machine, Business Rules, Concurrency Row-Locks)
               │
               ▼
[ Repository / Data Layer ] (PostGIS Spatial Queries, Raw SQL Transactions)
               │
               ▼
  [ PostgreSQL 16 + PostGIS ] (GiST Indexes, Spatial Functions ST_DWithin)
```

## System Entities & Role Access Control (RBAC)

- **Roles**:
  - `PROVIDER`: Lists surplus food, manages inventory, verifies pickup via secure codes.
  - `CONSUMER`: Discovers nearby surplus food, makes partial/single reservations, picks up food.
  - `NGO`: Verified non-profit organizations eligible for bulk reservations and community distribution.
  - `ADMIN`: Verifies provider licenses & NGO credentials, moderates listings, reviews audit metrics.

---

## Development Phases

- **Phase 1**: Database Design (PostgreSQL + PostGIS), Docker Containerization, Foundation Server & Error Architecture.
- **Phase 2**: Authentication (JWT + Bcrypt), Role-Based Access Control (RBAC), and Admin Verification Workflow.
- **Phase 3**: Food Listings Engine, PostGIS Geospatial Discovery & Urgency Ranking, Central State Machine.
- **Phase 4**: Concurrency-Safe Reservations (`SELECT FOR UPDATE`), Secure Pickup Verification Code, and Automated Background Jobs (`node-cron`).
- **Phase 5**: In-App & Email Notifications, Community Feedback, and Impact Tracking Dashboard.
- **Phase 6**: Responsive Frontend (React + Vite + Tailwind CSS + OpenStreetMap Leaflet).
- **Phase 7**: Comprehensive Automated Testing (Jest + Supertest).
