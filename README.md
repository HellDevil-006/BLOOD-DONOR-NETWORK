# Blood Donor Network

Ek location-based emergency platform jo **blood donors**, **patients/requesters**, **hospitals**, aur **blood banks** ko ek jagah connect karta hai — taaki emergency mein nearby compatible donor jaldi mil sake.

## Monorepo Architecture

```text
blood-donor-network/
├── apps/
│   ├── web/              # Next.js 14+ (App Router) + Tailwind CSS + TanStack Query + Leaflet
│   └── api/              # NestJS + Prisma + PostgreSQL/PostGIS + Redis + BullMQ
├── packages/
│   └── shared/           # Shared TypeScript types, Zod schemas, blood compatibility & eligibility utils
├── docker-compose.yml    # PostGIS + Redis containers
└── turbo.json
```

## Quick Start

### 1. Environment Setup

```bash
cp .env.example .env
cp .env.example apps/api/.env
```

> **Database & Redis options:**
> - **Option A (Docker):** Install Docker Desktop, then run `docker compose up -d` to start PostgreSQL (PostGIS) and Redis locally.
> - **Option B (Cloud Free Tier):** Use Neon / Supabase (with PostGIS enabled) for `DATABASE_URL` and Upstash for `REDIS_URL` in `.env` and `apps/api/.env`.

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Push Database Schema

```bash
pnpm db:generate
pnpm db:push
```

### 4. Start Development Servers

```bash
pnpm dev
```

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:4000/api/v1
- **Health Check:** http://localhost:4000/api/v1/health

## MVP Features Implemented (Phase 1)

- **Phone + CAPTCHA + JWT Auth:** Server-verified one-time SVG CAPTCHA challenge (HMAC-SHA256 hashed in Redis), JWT access + refresh tokens, DPDP account deletion (`DELETE /api/v1/auth/me`).
- **Donor Profile & Eligibility:** Blood group, location (PostGIS `Point`), availability toggle, automatic 90-day post-donation eligibility calculation.
- **Blood Requests & Matching:** Compatible blood group lookup (`O-` universal donor, etc.), PostGIS spatial search (`ST_DWithin` / `ST_Distance`), BullMQ notification dispatch + radius escalation.
- **Privacy First:** Exact donor coordinates and phone numbers stay hidden until the donor explicitly accepts a request.
