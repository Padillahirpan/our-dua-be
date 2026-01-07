import { Context, Next } from "hono";
import { extractUserIdFromHeader } from "./auth";
import { db } from "../db";
import { users } from "../db/schema";
import { eq } from "drizzle-orm";

/**
 * Authentication middleware
 * Verifies JWT token and sets userId in context
 */
export async function authMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header("authorization");
  const userId = extractUserIdFromHeader(authHeader);

  if (!userId) {
    return c.json(
      {
        success: false,
        error: "Unauthorized - valid token required",
      },
      401
    );
  }

  // Set userId in context for use in route handlers
  c.set("userId", userId);

  await next();
}

/**
 * Admin middleware
 * Verifies JWT token and checks if user has admin role
 */
export async function adminMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header("authorization");
  const userId = extractUserIdFromHeader(authHeader);

  if (!userId) {
    return c.json(
      {
        success: false,
        error: "Unauthorized - valid token required",
      },
      401
    );
  }

  // Get user from database
  const user = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (user.length === 0) {
    return c.json(
      {
        success: false,
        error: "User not found",
      },
      404
    );
  }

  // Check if user has admin role
  if (user[0].role !== "admin") {
    return c.json(
      {
        success: false,
        error: "Forbidden - admin access required",
      },
      403
    );
  }

  // Set userId and isAdmin in context
  c.set("userId", userId);
  c.set("isAdmin", true);

  await next();
}

/**
 * Optional authentication middleware
 * Tries to authenticate but doesn't fail if no token is provided
 * Sets userId in context if valid token found
 */
export async function optionalAuthMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header("authorization");
  const userId = extractUserIdFromHeader(authHeader);

  if (userId) {
    c.set("userId", userId);
    c.set("isAuthenticated", true);
  } else {
    c.set("isAuthenticated", false);
  }

  await next();
}

/**
 * Get user ID from context (for authenticated routes)
 */
export function getUserIdFromContext(c: Context): string {
  return c.get("userId") as string;
}

/**
 * Check if request is authenticated (for optional auth routes)
 */
export function isAuthenticated(c: Context): boolean {
  return c.get("isAuthenticated") === true;
}

/**
 * Check if user is admin
 */
export function isAdmin(c: Context): boolean {
  return c.get("isAdmin") === true;
}
