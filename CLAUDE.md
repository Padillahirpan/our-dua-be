# Doa Harian API - Backend Service

## Project Overview
Backend REST API for "Doa Harian" (Daily Muslim Prayers) application. Serves prayer data, categories, and manages user bookmarks via a high-performance API built with Bun and Hono.js.

## Tech Stack
- **Runtime:** Bun (latest)
- **Framework:** Hono.js
- **Database:** PostgreSQL v16+
- **ORM:** Drizzle ORM
- **Language:** TypeScript
- **Containerization:** Docker & Docker Compose
- **Authentication:** JWT (jsonwebtoken) + bcrypt
- **API Documentation:** Scalar + OpenAPI (@hono/zod-openapi)

## Database Schema

### categories
- `id` (SERIAL, PK)
- `slug` (VARCHAR, unique) - e.g., 'pagi', 'malam'
- `name` (VARCHAR) - e.g., 'Pagi & Sore'
- `icon` (VARCHAR) - Emoji or icon code
- `created_at` (TIMESTAMP)

### prayers
- `id` (SERIAL, PK)
- `category_id` (FK -> categories.id)
- `title` (VARCHAR) - Nama Doa
- `arabic` (TEXT) - Teks Arab
- `latin` (TEXT) - Transliterasi
- `translation` (TEXT) - Arti Bahasa Indonesia
- `source` (VARCHAR) - e.g., "HR. Bukhari"
- `benefit` (TEXT, nullable) - Keutamaan doa
- `created_at` (TIMESTAMP)

### users
- `id` (UUID, PK)
- `device_id` (VARCHAR, unique) - Guest user identification
- `email` (VARCHAR, unique, nullable)
- `fullname` (VARCHAR, nullable)
- `username` (VARCHAR, unique, nullable)
- `password_hash` (VARCHAR, nullable)
- `created_at` (TIMESTAMP)

### bookmarks
- `user_id` (FK -> users.id)
- `prayer_id` (FK -> prayers.id)
- `created_at` (TIMESTAMP)
- PK: (user_id, prayer_id)

## API Endpoints

### Public Routes
- `GET /health` - Check API & DB status
- `GET /api/categories` - List all categories
- `GET /api/prayers` - List all prayers (supports `?category_id=` and `?search=` query params)
- `GET /api/prayers/:id` - Get prayer detail
- `GET /api/prayers/random` - Get random prayer ("Doa of the day")

### Authentication Routes
- `POST /api/auth/register` - Register new user (email, fullname, username, password)
- `POST /api/auth/login` - Login and get JWT token (username/email + password)
- `GET /api/auth/me` - Get current user profile (requires JWT)

### Bookmark Routes
Two authentication methods supported:
1. **JWT Authenticated:** Send `Authorization: Bearer <token>` header
2. **Guest Users:** Send `x-device-id` header

- `GET /api/bookmarks` - Get user's bookmarked prayers
- `POST /api/bookmarks/:prayer_id` - Add bookmark
- `DELETE /api/bookmarks/:prayer_id` - Remove bookmark

### Documentation
- `GET /scalar` - Interactive API documentation (Scalar UI)
- `GET /llms.txt` - LLM-friendly Markdown documentation

## Authentication Flow

### Guest Users (Device ID)
1. Frontend generates/stores a unique device ID
2. Send `x-device-id` header with bookmark requests
3. Server creates/links user by device_id automatically

### Registered Users (JWT)
1. Register via `POST /api/auth/register`
2. Login via `POST /api/auth/login` to receive JWT token
3. Send `Authorization: Bearer <token>` header for authenticated requests
4. JWT expires in 7 days

## Docker Setup

### Start Services
```bash
docker-compose up -d
```

### Services
- **app**: Bun + Hono on port 3000
- **db**: PostgreSQL on port 5432

### Database Connection
- URL: `postgresql://postgres:postgres@localhost:5432/doa_harian`
- Migrations run automatically on startup

## Development Guidelines

### Running Locally
1. Ensure Docker Desktop is running
2. Start services: `docker-compose up -d`
3. View logs: `docker-compose logs -f app`
4. Stop services: `docker-compose down`

### Database Migrations
```bash
# Generate migration from schema changes
bunx drizzle-kit generate

# Push schema changes (development only)
bunx drizzle-kit push

# Run seeding script
bun run seed
```

### API Testing
Use curl or any HTTP client:
```bash
# Health check
curl http://localhost:3000/health

# Register user
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","fullname":"Test User","username":"testuser","password":"password123"}'

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"password123"}'

# Get bookmarks (JWT)
curl http://localhost:3000/api/bookmarks \
  -H "Authorization: Bearer <token>"

# Get bookmarks (guest)
curl http://localhost:3000/api/bookmarks \
  -H "x-device-id: unique-device-id"
```

## Code Architecture

### Key Files
- `src/db/schema.ts` - Database schema definitions (Drizzle)
- `src/db/index.ts` - Database connection
- `src/index.ts` - Main application entry point
- `src/routes/*` - API route handlers
- `src/lib/auth.ts` - Authentication utilities (JWT, password hashing)
- `src/middleware/auth.ts` - Authentication middleware
- `src/utils/openapi.ts` - OpenAPI specification

### Adding New Endpoints
1. Define route in appropriate `src/routes/*.ts` file
2. Add OpenAPI schema for documentation
3. Register route in `src/index.ts`
4. Test with Scalar UI at http://localhost:3000/scalar

## Important Notes
- All passwords are hashed using bcrypt before storage
- JWT tokens expire after 7 days
- Device IDs are case-sensitive strings for guest users
- Database migrations use Drizzle Kit
- All endpoints return JSON responses
- CORS is enabled for cross-origin requests
- API documentation auto-updates with OpenAPI spec

## Next Steps (Current Focus)
- Test authentication flow thoroughly
- Verify JWT token expiration behavior
- Test bookmark operations for both authenticated and guest users
- Add more prayer data to the database via seed script
