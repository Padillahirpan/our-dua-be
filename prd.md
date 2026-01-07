# Project Specification: Doa Harian API (Backend Service)

## 1. Project Overview
We are building a robust backend API for "Doa Harian" (Daily Muslim Prayers).
The frontend is a PWA (React), but this specific scope covers the **Backend API** and **Database**.
The goal is to serve prayer data, categories, and manage user bookmarks via a REST API.

## 2. Tech Stack Requirements (Strict)
- **Runtime:** Bun (latest)
- **Framework:** Hono.js (for high-performance API)
- **Database:** PostgreSQL (v16+)
- **ORM/Query Builder:** Drizzle ORM (preferred for Bun) or native `postgres.js`
- **Containerization:** Docker & Docker Compose
- **Language:** TypeScript

## 3. Database Schema (PostgreSQL)

We need the following tables. Use snake_case for columns.

### Table: `categories`
- `id` (SERIAL, PK)
- `slug` (VARCHAR, unique) - e.g., 'pagi', 'malam'
- `name` (VARCHAR) - e.g., 'Pagi & Sore'
- `icon` (VARCHAR) - Emoji or icon code
- `created_at` (TIMESTAMP)

### Table: `prayers` (doa)
- `id` (SERIAL, PK)
- `category_id` (FK -> categories.id)
- `title` (VARCHAR) - Nama Doa
- `arabic` (TEXT) - Teks Arab
- `latin` (TEXT) - Transliterasi
- `translation` (TEXT) - Arti Bahasa Indonesia
- `source` (VARCHAR) - e.g., "HR. Bukhari"
- `benefit` (TEXT, nullable) - Keutamaan doa
- `created_at` (TIMESTAMP)

### Table: `users` (For future auth, minimal for now)
- `id` (UUID, PK)
- `device_id` (VARCHAR, unique) - To identify guest users/pwa installs
- `created_at` (TIMESTAMP)

### Table: `bookmarks`
- `user_id` (FK -> users.id)
- `prayer_id` (FK -> prayers.id)
- `created_at` (TIMESTAMP)
- PK: (user_id, prayer_id)

## 4. API Endpoints Specification (REST)

### Public Routes
- `GET /health` -> Check API & DB status.
- `GET /api/categories` -> List all categories.
- `GET /api/prayers` -> List all prayers (support query params: `?category_id=`, `?search=`).
- `GET /api/prayers/:id` -> Detail of a prayer.
- `GET /api/prayers/random` -> Get 1 random prayer (for "Doa of the day").

### User/Bookmark Routes (Simple identification via Header `x-device-id`)
- `GET /api/bookmarks` -> Get list of bookmarked prayers for the device.
- `POST /api/bookmarks/:prayer_id` -> Add bookmark.
- `DELETE /api/bookmarks/:prayer_id` -> Remove bookmark.

## 5. Docker Compose Architecture
The `docker-compose.yml` must include:
1.  **app**: The Bun + Hono service.
    -   Ports: 3000:3000
    -   Depends on: db
    -   Env: DATABASE_URL
2.  **db**: PostgreSQL service.
    -   Image: postgres:16-alpine
    -   Ports: 5432:5432
    -   Volume: local persistence

## 6. Seed Data Requirements
The application MUST include a seeding script (`seed.ts`) to populate the DB with initial data based on the existing frontend data:
- **Categories:** Pagi, Malam, Harian, Ibadah, Perjalanan, Lainnya.
- **Prayers:** Insert at least 5 sample prayers (Doa Bangun Tidur, Doa Makan, etc.) with correct Arabic/Latin/Translation.

## 7. Implementation Steps for Agent
1.  Initialize Bun project.
2.  Setup Docker Compose for Postgres.
3.  Setup Drizzle ORM & Schema.
4.  Create Database connection & Migration scripts.
5.  Implement Hono Routes (CRUD).
6.  Implement Seeding.
7.  Final verification (curl requests).
