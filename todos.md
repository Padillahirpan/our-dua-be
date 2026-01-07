# Project Todos

## Active
All tasks completed! 🎉

## Completed
- [x] Initialize Bun project | Done: 01-06-2026
- [x] Setup Docker Compose for Postgres | Done: 01-06-2026
- [x] Setup Drizzle ORM & Schema (categories, prayers, users, bookmarks) | Done: 01-06-2026
- [x] Create Database connection & Migration scripts | Done: 01-06-2026
- [x] Generate and apply database migration | Done: 01-06-2026
- [x] Implement Hono API - Public routes (/health, /api/categories, /api/prayers) | Done: 01-06-2026
- [x] Implement Hono API - User/Bookmark routes with x-device-id header | Done: 01-06-2026
- [x] Create seeding script (seed.ts) with categories and sample prayers | Done: 01-06-2026
- [x] Test API endpoints with curl requests | Done: 01-06-2026
- [x] Verify Docker Compose full stack (app + db) | Done: 01-06-2026
- [x] Add Scalar API documentation | Done: 01-06-2026
  - [x] Install @scalar/hono-api-reference
  - [x] Set up OpenAPI documentation (@hono/zod-openapi)
  - [x] Add Scalar route at /scalar with theme configuration
  - [x] Generate OpenAPI spec for all endpoints
  - [x] Add /llms.txt route for LLM-friendly Markdown documentation
  - [x] Test Scalar UI and verify all endpoints are documented
- [x] Add User Authentication System | Done: 01-06-2026
  - [x] Update users table schema (add email, fullname, username, password_hash)
  - [x] Create and run database migration for new user fields
  - [x] Install password hashing and JWT libraries
  - [x] Create password hashing and JWT utilities
  - [x] Implement auth endpoints (register, login, me)
  - [x] Create authentication middleware
  - [x] Update bookmarks for authenticated users
  - [x] Update OpenAPI/Scalar documentation
  - [x] Fix auth routes not loading (killed stale processes on port 3000) | Done: 01-07-2026
- [x] Test Authentication Flow | Done: 01-07-2026
  - [x] Start Docker and verify services are running
  - [x] Fix DATABASE_URL for Docker (change localhost to db)
  - [x] Fix JWT authentication in bookmarks (update getUserFromRequest to extract userId from Authorization header)
  - [x] Test POST /api/auth/register - Created testuser successfully
  - [x] Test POST /api/auth/login - Login and received JWT token
  - [x] Test GET /api/auth/me - Retrieved user profile with token
  - [x] Test bookmarks with JWT authentication (add, get, remove)
  - [x] Test bookmarks with device ID for guest users (add, get, remove)
  - [x] Verify data isolation between different auth methods

## Next Steps
All core features implemented and tested! 🎉

Potential enhancements:
- Add more prayers to the database via seed script
- Implement refresh token mechanism for JWT
- Add password reset functionality
- Add rate limiting for API endpoints
- Add pagination for prayers and bookmarks lists
- Implement search functionality with better indexing
- Add user profile update endpoints

