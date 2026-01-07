import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { db } from "../../db";
import { users } from "../../db/schema";
import { eq, or } from "drizzle-orm";
import {
  hashPassword,
  comparePassword,
  generateToken,
  extractUserIdFromHeader,
  isValidEmail,
  isValidUsername,
  isValidPassword,
} from "../lib/auth";

const app = new OpenAPIHono();

// Request Schemas
const RegisterRequestSchema = z.object({
  email: z.string().email().describe("User email address"),
  username: z.string().min(3).max(30).describe("Username (3-30 characters)"),
  fullname: z.string().min(1).max(255).describe("Full name"),
  password: z.string().min(8).describe("Password (min 8 characters)"),
});

const LoginRequestSchema = z.object({
  identifier: z.string().describe("Email or username"),
  password: z.string().describe("Password"),
});

// Response Schemas
const RegisterResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.object({
    user: z.object({
      id: z.string().uuid(),
      email: z.string(),
      username: z.string(),
      fullname: z.string(),
      createdAt: z.string().datetime(),
    }),
    token: z.string().describe("JWT authentication token"),
  }),
});

const LoginResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.object({
    user: z.object({
      id: z.string().uuid(),
      email: z.string(),
      username: z.string(),
      fullname: z.string(),
      createdAt: z.string().datetime(),
    }),
    token: z.string().describe("JWT authentication token"),
  }),
});

const MeResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    id: z.string().uuid(),
    email: z.string().nullable(),
    username: z.string().nullable(),
    fullname: z.string().nullable(),
    createdAt: z.string().datetime(),
  }),
});

// ============================================================
// Register
// ============================================================
const registerRoute = createRoute({
  method: "post",
  path: "/api/auth/register",
  tags: ["Authentication"],
  summary: "Register a new user",
  description: "Create a new user account with email, username, and password",
  request: {
    body: {
      content: {
        "application/json": {
          schema: RegisterRequestSchema,
        },
      },
    },
  },
  responses: {
    200: {
      content: {
        "application/json": {
          schema: RegisterResponseSchema,
        },
      },
      description: "User registered successfully",
    },
    400: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(false),
            error: z.string(),
          }),
        },
      },
      description: "Invalid request or validation error",
    },
    409: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(false),
            error: z.string(),
          }),
        },
      },
      description: "Email or username already exists",
    },
    500: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(false),
            error: z.string(),
          }),
        },
      },
      description: "Internal server error",
    },
  },
});

app.openapi(registerRoute, async (c) => {
  try {
    const body = c.req.valid("json");
    const { email, username, fullname, password } = body;

    // Validate input
    if (!isValidEmail(email)) {
      return c.json(
        {
          success: false,
          error: "Invalid email format",
        },
        400
      );
    }

    if (!isValidUsername(username)) {
      return c.json(
        {
          success: false,
          error: "Username must be 3-30 characters and contain only letters, numbers, underscores, and hyphens",
        },
        400
      );
    }

    if (!isValidPassword(password)) {
      return c.json(
        {
          success: false,
          error: "Password must be at least 8 characters",
        },
        400
      );
    }

    // Check if email or username already exists
    const existingUser = await db
      .select()
      .from(users)
      .where(or(eq(users.email, email), eq(users.username, username)))
      .limit(1);

    if (existingUser.length > 0) {
      if (existingUser[0].email === email) {
        return c.json(
          {
            success: false,
            error: "Email already exists",
          },
          409
        );
      }
      if (existingUser[0].username === username) {
        return c.json(
          {
            success: false,
            error: "Username already exists",
          },
          409
        );
      }
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create user
    const newUsers = await db
      .insert(users)
      .values({
        email,
        username,
        fullname,
        passwordHash,
      })
      .returning();

    const newUser = newUsers[0];

    // Generate token
    const token = generateToken(newUser.id);

    return c.json({
      success: true,
      message: "User registered successfully",
      data: {
        user: {
          id: newUser.id,
          email: newUser.email!,
          username: newUser.username!,
          fullname: newUser.fullname!,
          createdAt: newUser.createdAt.toISOString(),
        },
        token,
      },
    });
  } catch (error) {
    console.error("Registration error:", error);
    return c.json(
      {
        success: false,
        error: "Failed to register user",
      },
      500
    );
  }
});

// ============================================================
// Login
// ============================================================
const loginRoute = createRoute({
  method: "post",
  path: "/api/auth/login",
  tags: ["Authentication"],
  summary: "Login user",
  description: "Authenticate user with email/username and password",
  request: {
    body: {
      content: {
        "application/json": {
          schema: LoginRequestSchema,
        },
      },
    },
  },
  responses: {
    200: {
      content: {
        "application/json": {
          schema: LoginResponseSchema,
        },
      },
      description: "Login successful",
    },
    401: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(false),
            error: z.string(),
          }),
        },
      },
      description: "Invalid credentials",
    },
    500: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(false),
            error: z.string(),
          }),
        },
      },
      description: "Internal server error",
    },
  },
});

app.openapi(loginRoute, async (c) => {
  try {
    const body = c.req.valid("json");
    const { identifier, password } = body;

    // Find user by email or username
    const foundUsers = await db
      .select()
      .from(users)
      .where(
        or(eq(users.email, identifier), eq(users.username, identifier))
      )
      .limit(1);

    if (foundUsers.length === 0) {
      return c.json(
        {
          success: false,
          error: "Invalid credentials",
        },
        401
      );
    }

    const user = foundUsers[0];

    if (!user.passwordHash) {
      return c.json(
        {
          success: false,
          error: "This account uses device ID authentication. Please register a password.",
        },
        401
      );
    }

    // Verify password
    const isValid = await comparePassword(password, user.passwordHash);

    if (!isValid) {
      return c.json(
        {
          success: false,
          error: "Invalid credentials",
        },
        401
      );
    }

    // Generate token
    const token = generateToken(user.id);

    return c.json({
      success: true,
      message: "Login successful",
      data: {
        user: {
          id: user.id,
          email: user.email!,
          username: user.username!,
          fullname: user.fullname!,
          createdAt: user.createdAt.toISOString(),
        },
        token,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return c.json(
      {
        success: false,
        error: "Failed to login",
      },
      500
    );
  }
});

// ============================================================
// Get Current User
// ============================================================
const meRoute = createRoute({
  method: "get",
  path: "/api/auth/me",
  tags: ["Authentication"],
  summary: "Get current user",
  description: "Get the authenticated user's profile",
  request: {
    header: z.object({
      authorization: z.string().describe("Bearer token"),
    }),
  },
  responses: {
    200: {
      content: {
        "application/json": {
          schema: MeResponseSchema,
        },
      },
      description: "User profile retrieved",
    },
    401: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(false),
            error: z.string(),
          }),
        },
      },
      description: "Unauthorized - invalid or missing token",
    },
    404: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(false),
            error: z.string(),
          }),
        },
      },
      description: "User not found",
    },
    500: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(false),
            error: z.string(),
          }),
        },
      },
      description: "Internal server error",
    },
  },
});

app.openapi(meRoute, async (c) => {
  try {
    const authHeader = c.req.header("authorization");
    const userId = extractUserIdFromHeader(authHeader);

    if (!userId) {
      return c.json(
        {
          success: false,
          error: "Unauthorized - invalid or missing token",
        },
        401
      );
    }

    // Get user
    const foundUsers = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (foundUsers.length === 0) {
      return c.json(
        {
          success: false,
          error: "User not found",
        },
        404
      );
    }

    const user = foundUsers[0];

    return c.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        username: user.username,
        fullname: user.fullname,
        createdAt: user.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Get user error:", error);
    return c.json(
      {
        success: false,
        error: "Failed to get user",
      },
      500
    );
  }
});

// ============================================================
// Promote User to Admin
// ============================================================
const promoteToAdminRoute = createRoute({
  method: "post",
  path: "/api/auth/promote-admin",
  tags: ["Authentication"],
  summary: "Promote user to admin",
  description: "Promote a user to admin role (requires admin authentication)",
  request: {
    header: z.object({
      authorization: z.string().describe("Bearer JWT token"),
    }),
    body: {
      content: {
        "application/json": {
          schema: z.object({
            username: z.string().optional().describe("Username of user to promote"),
            userId: z.string().uuid().optional().describe("User ID of user to promote"),
          }),
        },
      },
    },
  },
  responses: {
    200: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(true),
            message: z.string(),
            data: z.object({
              id: z.string().uuid(),
              username: z.string(),
              role: z.string(),
            }),
          }),
        },
      },
      description: "User promoted to admin successfully",
    },
    400: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(false),
            error: z.string(),
          }),
        },
      },
      description: "Invalid request - must provide username or userId",
    },
    401: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(false),
            error: z.string(),
          }),
        },
      },
      description: "Unauthorized - invalid or missing token",
    },
    403: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(false),
            error: z.string(),
          }),
        },
      },
      description: "Forbidden - admin access required",
    },
    404: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(false),
            error: z.string(),
          }),
        },
      },
      description: "User not found",
    },
    500: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(false),
            error: z.string(),
          }),
        },
      },
      description: "Internal server error",
    },
  },
});

app.openapi(promoteToAdminRoute, async (c) => {
  try {
    // Check admin authentication
    const authHeader = c.req.header("authorization");
    const adminUserId = extractUserIdFromHeader(authHeader);

    if (!adminUserId) {
      return c.json(
        {
          success: false,
          error: "Unauthorized - valid token required",
        },
        401
      );
    }

    // Get requesting user and check if admin
    const adminUser = await db
      .select()
      .from(users)
      .where(eq(users.id, adminUserId))
      .limit(1);

    if (adminUser.length === 0) {
      return c.json(
        {
          success: false,
          error: "Admin user not found",
        },
        404
      );
    }

    if (adminUser[0].role !== "admin") {
      return c.json(
        {
          success: false,
          error: "Forbidden - admin access required",
        },
        403
      );
    }

    // Parse request body
    const body = c.req.valid("json");
    const { username, userId } = body;

    // Must provide either username or userId
    if (!username && !userId) {
      return c.json(
        {
          success: false,
          error: "Must provide either username or userId",
        },
        400
      );
    }

    // Find user to promote
    let targetUser;
    if (username) {
      const found = await db
        .select()
        .from(users)
        .where(eq(users.username, username))
        .limit(1);
      if (found.length > 0) {
        targetUser = found[0];
      }
    } else if (userId) {
      const found = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (found.length > 0) {
        targetUser = found[0];
      }
    }

    if (!targetUser) {
      return c.json(
        {
          success: false,
          error: "User not found",
        },
        404
      );
    }

    // Check if user is already admin
    if (targetUser.role === "admin") {
      return c.json(
        {
          success: false,
          error: "User is already an admin",
        },
        400
      );
    }

    // Update user role to admin
    const updated = await db
      .update(users)
      .set({ role: "admin" })
      .where(eq(users.id, targetUser.id))
      .returning();

    return c.json({
      success: true,
      message: "User promoted to admin successfully",
      data: {
        id: updated[0].id,
        username: updated[0].username || "N/A",
        role: updated[0].role,
      },
    });
  } catch (error) {
    console.error("Promote to admin error:", error);
    return c.json(
      {
        success: false,
        error: "Failed to promote user to admin",
      },
      500
    );
  }
});

export default app;
