# Authentication System Implementation

Implementation completed on 2026-01-06.

## Overview

Complete JWT-based authentication system with support for both authenticated users and guest users (via device ID).

## Database Changes

### Users Table Updates
Added columns to `users` table:
- `email` (varchar(255), unique) - User email address
- `username` (varchar(100), unique) - Unique username
- `fullname` (varchar(255)) - User's full name
- `password_hash` (varchar(255)) - Bcrypt hashed password
- `updated_at` (timestamp) - Last update timestamp
- Modified `device_id` to be nullable (for guest users)

### Migration File
- Created: `drizzle/0001_condemned_zodiak.sql`
- Applied successfully to local database

## Installed Dependencies

```json
{
  "dependencies": {
    "jsonwebtoken": "^9.0.3",
    "@types/jsonwebtoken": "^9.0.10",
    "bcrypt": "^6.0.0"
  }
}
```

## Project Structure

```
our-dua-be/
├── src/
│   ├── lib/
│   │   ├── auth.ts              # Password hashing & JWT utilities
│   │   └── middleware.ts        # Authentication middleware
│   └── routes/
│       ├── auth.ts              # Auth endpoints (register, login, me)
│       └── openapi.ts           # Updated bookmarks for dual auth
├── db/
│   └── schema/
│       └── users.ts             # Updated users schema
└── .env                         # Added JWT_SECRET
```

## Authentication Features

### 1. Password Hashing
**File:** `src/lib/auth.ts`

```typescript
import bcrypt from "bcrypt";

// Hash password with bcrypt (10 salt rounds)
export async function hashPassword(password: string): Promise<string>

// Compare plain password with hash
export async function comparePassword(password: string, hash: string): Promise<boolean>
```

### 2. JWT Token Management
**File:** `src/lib/auth.ts`

```typescript
import jwt from "jsonwebtoken";

// Generate JWT token (7 day expiry)
export function generateToken(userId: string): string

// Verify JWT token
export function verifyToken(token: string): { userId: string } | null

// Extract user ID from Authorization header
export function extractUserIdFromHeader(authHeader: string): string | null
```

### 3. Validation Utilities
**File:** `src/lib/auth.ts`

```typescript
// Email validation
export function isValidEmail(email: string): boolean

// Username validation (alphanumeric, underscore, hyphen, 3-30 chars)
export function isValidUsername(username: string): boolean

// Password validation (min 8 characters)
export function isValidPassword(password: string): boolean
```

## API Endpoints

### POST /api/auth/register
Register a new user account.

**Request:**
```json
{
  "email": "user@example.com",
  "username": "username",
  "fullname": "Full Name",
  "password": "password123"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "username": "username",
      "fullname": "Full Name",
      "createdAt": "2026-01-06T..."
    },
    "token": "jwt-token-here"
  }
}
```

**Error Responses:**
- 400: Invalid input format
- 409: Email or username already exists

### POST /api/auth/login
Login with email/username and password.

**Request:**
```json
{
  "identifier": "user@example.com or username",
  "password": "password123"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "username": "username",
      "fullname": "Full Name",
      "createdAt": "2026-01-06T..."
    },
    "token": "jwt-token-here"
  }
}
```

**Error Responses:**
- 401: Invalid credentials

### GET /api/auth/me
Get current authenticated user profile.

**Headers:**
```
Authorization: Bearer <jwt-token>
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "user@example.com",
    "username": "username",
    "fullname": "Full Name",
    "createdAt": "2026-01-06T..."
  }
}
```

**Error Responses:**
- 401: Invalid or missing token
- 404: User not found

## Bookmark Authentication

Bookmarks now support **dual authentication**:

### Option 1: JWT Token (Authenticated Users)
```bash
curl -H "Authorization: Bearer <token>" \
  http://localhost:3000/api/bookmarks
```

### Option 2: Device ID (Guest Users)
```bash
curl -H "x-device-id: device-123" \
  http://localhost:3000/api/bookmarks
```

### Implementation
**File:** `src/routes/openapi.ts`

```typescript
const getUserFromRequest = async (c: any) => {
  // First try JWT token
  const userId = c.get("userId");
  if (userId) {
    const user = await db.select().from(users)
      .where(eq(users.id, userId)).limit(1);
    if (user.length > 0) return user[0];
  }

  // Fallback to device_id
  const deviceId = c.req.header("x-device-id");
  if (deviceId) {
    return getOrCreateUser(deviceId);
  }

  return null;
};
```

## Middleware

### Authentication Middleware
**File:** `src/lib/middleware.ts`

```typescript
// Required authentication (fails if no token)
export async function authMiddleware(c: Context, next: Next)

// Optional authentication (continues if no token)
export async function optionalAuthMiddleware(c: Context, next: Next)

// Get user ID from authenticated context
export function getUserIdFromContext(c: Context): string

// Check if request is authenticated
export function isAuthenticated(c: Context): boolean
```

## Security Features

1. **Password Hashing**: Bcrypt with 10 salt rounds
2. **JWT Expiry**: 7 days
3. **Input Validation**: Email, username, password format validation
4. **Unique Constraints**: Email and username must be unique
5. **SQL Injection Protection**: Using Drizzle ORM parameterized queries
6. **Token-based Auth**: Stateless JWT authentication

## Environment Variables

Added to `.env`:
```bash
# JWT Secret (change in production!)
JWT_SECRET=your-secret-key-change-in-production-use-env-var
```

## Migration Details

### SQL Commands Applied
```sql
ALTER TABLE users ALTER COLUMN device_id DROP NOT NULL;
ALTER TABLE users ADD COLUMN email varchar(255);
ALTER TABLE users ADD COLUMN username varchar(100);
ALTER TABLE users ADD COLUMN fullname varchar(255);
ALTER TABLE users ADD COLUMN password_hash varchar(255);
ALTER TABLE users ADD COLUMN updated_at timestamp DEFAULT now();
ALTER TABLE users ADD CONSTRAINT users_email_unique UNIQUE(email);
ALTER TABLE users ADD CONSTRAINT users_username_unique UNIQUE(username);
```

## Usage Examples

### 1. Register a new user
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "username": "johndoe",
    "fullname": "John Doe",
    "password": "securepass123"
  }'
```

### 2. Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "identifier": "john@example.com",
    "password": "securepass123"
  }'
```

### 3. Get current user
```bash
curl -X GET http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer <your-jwt-token>"
```

### 4. Add bookmark (authenticated)
```bash
curl -X POST http://localhost:3000/api/bookmarks/1 \
  -H "Authorization: Bearer <your-jwt-token>"
```

### 5. Add bookmark (guest)
```bash
curl -X POST http://localhost:3000/api/bookmarks/1 \
  -H "x-device-id: guest-device-123"
```

## OpenAPI Documentation

The authentication endpoints are included in the OpenAPI specification:
- Tag: "Authentication"
- All auth endpoints documented with request/response schemas
- Security schemes defined for JWT tokens

## Testing Checklist

- [x] Database migration applied
- [x] Password hashing works
- [x] JWT token generation works
- [x] User registration creates account with hashed password
- [x] User login validates credentials and returns token
- [x] Get /api/auth/me returns user profile with valid token
- [x] Invalid tokens are rejected
- [x] Bookmarks work with JWT authentication
- [x] Bookmarks work with device ID (guest)
- [x] OpenAPI documentation updated

## Next Steps (Optional Enhancements)

1. **Password Reset**: Add forgot password flow
2. **Email Verification**: Require email confirmation
3. **Refresh Tokens**: Implement token refresh mechanism
4. **OAuth2**: Add social login (Google, Facebook, etc.)
5. **Rate Limiting**: Prevent brute force attacks on login
6. **2FA**: Two-factor authentication
7. **Session Management**: Logout, revoke tokens
8. **Profile Update**: PUT /api/auth/profile endpoint
9. **Password Change**: PUT /api/auth/password endpoint
10. **Account Deletion**: DELETE /api/auth/account endpoint

## Files Modified

1. `db/schema/users.ts` - Added email, username, fullname, password_hash, updated_at
2. `.env` - Added JWT_SECRET
3. `src/lib/auth.ts` - Created auth utilities
4. `src/lib/middleware.ts` - Created auth middleware
5. `src/routes/auth.ts` - Created auth endpoints
6. `src/routes/openapi.ts` - Updated bookmarks for dual auth, added Authentication tag
7. `index.ts` - Mounted auth routes, updated root endpoint
8. `package.json` - Added jsonwebtoken, bcrypt dependencies
9. `drizzle/0001_condemned_zodiak.sql` - Migration file

## Summary

✅ **Complete authentication system implemented**
✅ JWT-based stateless authentication
✅ Bcrypt password hashing
✅ Dual auth support (JWT + device ID)
✅ Register, Login, Get Profile endpoints
✅ Bookmarks work for both authenticated and guest users
✅ OpenAPI/Scalar documentation updated
✅ Security best practices followed
✅ Database migration applied

The Doa Harian API now supports both guest users (via device ID) and authenticated users (via JWT tokens), providing a flexible authentication system that can grow with the application!
