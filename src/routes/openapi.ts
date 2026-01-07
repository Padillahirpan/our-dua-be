import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { db } from "../../db";
import { categories, prayers, users, bookmarks } from "../../db/schema";
import { eq, and, sql, ilike, or } from "drizzle-orm";
import {
  CategorySchema,
  PrayerSchema,
  BookmarkSchema,
  SuccessResponseSchema,
  ErrorResponseSchema,
  PrayersQuerySchema,
  PrayerParamsSchema,
  BookmarkParamsSchema,
  HealthResponseSchema,
} from "../schemas";
import {
  hashPassword,
  comparePassword,
  generateToken,
  extractUserIdFromHeader,
  isValidEmail,
  isValidUsername,
  isValidPassword,
} from "../lib/auth";
import { adminMiddleware } from "../lib/middleware";

// Create OpenAPI app
const app = new OpenAPIHono();

// ============================================================
// Health Check
// ============================================================
const healthRoute = createRoute({
  method: "get",
  path: "/health",
  tags: ["Health"],
  responses: {
    200: {
      content: {
        "application/json": {
          schema: HealthResponseSchema,
        },
      },
      description: "Health check response",
    },
    503: {
      content: {
        "application/json": {
          schema: HealthResponseSchema,
        },
      },
      description: "Service unavailable",
    },
  },
});

app.openapi(healthRoute, async (c) => {
  try {
    await db.execute("SELECT 1");
    return c.json({
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return c.json(
      {
        status: "error",
        database: "disconnected",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      503
    );
  }
});

// ============================================================
// Authentication
// ============================================================

// Register Request/Response Schemas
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

const UserSchema = z.object({
  id: z.string().uuid().describe("User ID"),
  email: z.string().describe("User email"),
  username: z.string().describe("Username"),
  fullname: z.string().describe("Full name"),
  createdAt: z.string().datetime().describe("Account creation date"),
});

const AuthResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.object({
    user: UserSchema,
    token: z.string().describe("JWT authentication token"),
  }),
});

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
          schema: AuthResponseSchema,
        },
      },
      description: "User registered successfully",
    },
    400: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Invalid request or validation error",
    },
    409: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Email or username already exists",
    },
    500: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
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
      return c.json({ success: false, error: "Invalid email format" }, 400);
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
      return c.json({ success: false, error: "Password must be at least 8 characters" }, 400);
    }

    // Check if email or username already exists
    const existingUser = await db
      .select()
      .from(users)
      .where(or(eq(users.email, email), eq(users.username, username)))
      .limit(1);

    if (existingUser.length > 0) {
      if (existingUser[0].email === email) {
        return c.json({ success: false, error: "Email already exists" }, 409);
      }
      if (existingUser[0].username === username) {
        return c.json({ success: false, error: "Username already exists" }, 409);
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
    return c.json({ success: false, error: "Failed to register user" }, 500);
  }
});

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
          schema: AuthResponseSchema,
        },
      },
      description: "Login successful",
    },
    401: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Invalid credentials",
    },
    500: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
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
      .where(or(eq(users.email, identifier), eq(users.username, identifier)))
      .limit(1);

    if (foundUsers.length === 0) {
      return c.json({ success: false, error: "Invalid credentials" }, 401);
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
      return c.json({ success: false, error: "Invalid credentials" }, 401);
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
    return c.json({ success: false, error: "Failed to login" }, 500);
  }
});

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
          schema: SuccessResponseSchema(UserSchema),
        },
      },
      description: "User profile retrieved",
    },
    401: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Unauthorized - invalid or missing token",
    },
    404: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "User not found",
    },
    500: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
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
      return c.json({ success: false, error: "User not found" }, 404);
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
    return c.json({ success: false, error: "Failed to get user" }, 500);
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

// ============================================================
// Categories
// ============================================================
const listCategoriesRoute = createRoute({
  method: "get",
  path: "/api/categories",
  tags: ["Categories"],
  summary: "List all categories",
  description: "Retrieve a list of all prayer categories",
  responses: {
    200: {
      content: {
        "application/json": {
          schema: SuccessResponseSchema(
            z.array(CategorySchema)
          ),
        },
      },
      description: "List of categories",
    },
    500: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Internal server error",
    },
  },
});

app.openapi(listCategoriesRoute, async (c) => {
  try {
    const allCategories = await db.select().from(categories).orderBy(categories.id);
    return c.json({
      success: true,
      data: allCategories,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: "Failed to fetch categories",
      },
      500
    );
  }
});

// ============================================================
// Prayers
// ============================================================
const listPrayersRoute = createRoute({
  method: "get",
  path: "/api/prayers",
  tags: ["Prayers"],
  summary: "List all prayers",
  description: "Retrieve all prayers with optional filtering",
  request: {
    query: PrayersQuerySchema,
  },
  responses: {
    200: {
      content: {
        "application/json": {
          schema: SuccessResponseSchema(
            z.array(PrayerSchema)
          ),
        },
      },
      description: "List of prayers",
    },
    500: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Internal server error",
    },
  },
});

app.openapi(listPrayersRoute, async (c) => {
  try {
    const categoryId = c.req.query("category_id");
    const search = c.req.query("search");

    let query = db
      .select({
        id: prayers.id,
        categoryId: prayers.categoryId,
        title: prayers.title,
        arabic: prayers.arabic,
        latin: prayers.latin,
        translation: prayers.translation,
        source: prayers.source,
        benefit: prayers.benefit,
        createdAt: prayers.createdAt,
        category: {
          id: categories.id,
          slug: categories.slug,
          name: categories.name,
          icon: categories.icon,
        },
      })
      .from(prayers)
      .innerJoin(categories, eq(prayers.categoryId, categories.id));

    const conditions = [];
    if (categoryId) {
      conditions.push(eq(prayers.categoryId, parseInt(categoryId)));
    }
    if (search) {
      conditions.push(
        sql`${ilike(prayers.title, `%${search}%`)} OR ${ilike(prayers.latin, `%${search}%`)} OR ${ilike(prayers.translation, `%${search}%`)}`
      );
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const allPrayers = await query.orderBy(prayers.id);

    return c.json({
      success: true,
      data: allPrayers,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: "Failed to fetch prayers",
      },
      500
    );
  }
});

const getPrayerRoute = createRoute({
  method: "get",
  path: "/api/prayers/{id}",
  tags: ["Prayers"],
  summary: "Get prayer by ID",
  description: "Retrieve detailed information about a specific prayer",
  request: {
    params: PrayerParamsSchema,
  },
  responses: {
    200: {
      content: {
        "application/json": {
          schema: SuccessResponseSchema(PrayerSchema),
        },
      },
      description: "Prayer details",
    },
    400: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Invalid prayer ID",
    },
    404: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Prayer not found",
    },
    500: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Internal server error",
    },
  },
});

app.openapi(getPrayerRoute, async (c) => {
  try {
    const id = parseInt(c.req.param("id"));

    if (isNaN(id)) {
      return c.json(
        {
          success: false,
          error: "Invalid prayer ID",
        },
        400
      );
    }

    const prayer = await db
      .select({
        id: prayers.id,
        categoryId: prayers.categoryId,
        title: prayers.title,
        arabic: prayers.arabic,
        latin: prayers.latin,
        translation: prayers.translation,
        source: prayers.source,
        benefit: prayers.benefit,
        createdAt: prayers.createdAt,
        category: {
          id: categories.id,
          slug: categories.slug,
          name: categories.name,
          icon: categories.icon,
        },
      })
      .from(prayers)
      .innerJoin(categories, eq(prayers.categoryId, categories.id))
      .where(eq(prayers.id, id))
      .limit(1);

    if (prayer.length === 0) {
      return c.json(
        {
          success: false,
          error: "Prayer not found",
        },
        404
      );
    }

    return c.json({
      success: true,
      data: prayer[0],
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: "Failed to fetch prayer",
      },
      500
    );
  }
});

const getRandomPrayerRoute = createRoute({
  method: "get",
  path: "/api/prayers/random/one",
  tags: ["Prayers"],
  summary: "Get a random prayer",
  description: "Retrieve a random prayer (Doa of the Day)",
  responses: {
    200: {
      content: {
        "application/json": {
          schema: SuccessResponseSchema(PrayerSchema),
        },
      },
      description: "Random prayer",
    },
    404: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "No prayers found",
    },
    500: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Internal server error",
    },
  },
});

app.openapi(getRandomPrayerRoute, async (c) => {
  try {
    const prayer = await db
      .select({
        id: prayers.id,
        categoryId: prayers.categoryId,
        title: prayers.title,
        arabic: prayers.arabic,
        latin: prayers.latin,
        translation: prayers.translation,
        source: prayers.source,
        benefit: prayers.benefit,
        createdAt: prayers.createdAt,
        category: {
          id: categories.id,
          slug: categories.slug,
          name: categories.name,
          icon: categories.icon,
        },
      })
      .from(prayers)
      .innerJoin(categories, eq(prayers.categoryId, categories.id))
      .orderBy(sql`RANDOM()`)
      .limit(1);

    if (prayer.length === 0) {
      return c.json(
        {
          success: false,
          error: "No prayers found",
        },
        404
      );
    }

    return c.json({
      success: true,
      data: prayer[0],
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: "Failed to fetch random prayer",
      },
      500
    );
  }
});

const createPrayerRoute = createRoute({
  method: "post",
  path: "/api/prayers",
  tags: ["Prayers"],
  summary: "Create a new prayer",
  description: "Create a new prayer (requires JWT authentication)",
  request: {
    header: z.object({
      authorization: z.string().describe("Bearer JWT token"),
    }),
    body: {
      content: {
        "application/json": {
          schema: z.object({
            category_id: z.number().describe("Category ID"),
            title: z.string().min(1).describe("Prayer title"),
            arabic: z.string().min(1).describe("Arabic text"),
            latin: z.string().min(1).describe("Latin transliteration"),
            translation: z.string().min(1).describe("Indonesian translation"),
            source: z.string().optional().describe("Source/hadith reference"),
            benefit: z.string().optional().describe("Benefits/virtues"),
          }),
        },
      },
    },
  },
  responses: {
    201: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(true),
            message: z.string(),
            data: PrayerSchema,
          }),
        },
      },
      description: "Prayer created successfully",
    },
    400: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Invalid request or validation error",
    },
    401: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Unauthorized - invalid or missing token",
    },
    404: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Category not found",
    },
    500: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Internal server error",
    },
  },
});

app.openapi(createPrayerRoute, async (c) => {
  try {
    // Check admin authentication
    const authHeader = c.req.header("authorization");
    const userId = extractUserIdFromHeader(authHeader);

    if (!userId) {
      return c.json(
        { success: false, error: "Authentication required - please provide a valid JWT token" },
        401
      );
    }

    // Get user and check admin role
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (user.length === 0) {
      return c.json(
        { success: false, error: "User not found" },
        404
      );
    }

    if (user[0].role !== "admin") {
      return c.json(
        { success: false, error: "Forbidden - admin access required" },
        403
      );
    }

    // Parse and validate request body
    const body = c.req.valid("json");
    const { category_id, title, arabic, latin, translation, source, benefit } = body;

    // Check if category exists
    const categoryExists = await db
      .select()
      .from(categories)
      .where(eq(categories.id, category_id))
      .limit(1);

    if (categoryExists.length === 0) {
      return c.json(
        { success: false, error: `Category with id ${category_id} not found` },
        404
      );
    }

    // Create the prayer
    const newPrayers = await db
      .insert(prayers)
      .values({
        categoryId: category_id,
        title,
        arabic,
        latin,
        translation,
        source: source || null,
        benefit: benefit || null,
      })
      .returning();

    const newPrayer = newPrayers[0];

    // Fetch the complete prayer with category information
    const prayerWithCategory = await db
      .select({
        id: prayers.id,
        categoryId: prayers.categoryId,
        title: prayers.title,
        arabic: prayers.arabic,
        latin: prayers.latin,
        translation: prayers.translation,
        source: prayers.source,
        benefit: prayers.benefit,
        createdAt: prayers.createdAt,
        category: {
          id: categories.id,
          slug: categories.slug,
          name: categories.name,
          icon: categories.icon,
        },
      })
      .from(prayers)
      .innerJoin(categories, eq(prayers.categoryId, categories.id))
      .where(eq(prayers.id, newPrayer.id))
      .limit(1);

    return c.json(
      {
        success: true,
        message: "Prayer created successfully",
        data: prayerWithCategory[0],
      },
      201
    );
  } catch (error) {
    console.error("Create prayer error:", error);
    return c.json({ success: false, error: "Failed to create prayer" }, 500);
  }
});

const updatePrayerRoute = createRoute({
  method: "put",
  path: "/api/prayers/{id}",
  tags: ["Prayers"],
  summary: "Update a prayer",
  description: "Update an existing prayer (requires JWT authentication)",
  request: {
    params: z.object({
      id: z.string().describe("Prayer ID"),
    }),
    header: z.object({
      authorization: z.string().describe("Bearer JWT token"),
    }),
    body: {
      content: {
        "application/json": {
          schema: z.object({
            category_id: z.number().optional().describe("Category ID"),
            title: z.string().min(1).optional().describe("Prayer title"),
            arabic: z.string().min(1).optional().describe("Arabic text"),
            latin: z.string().min(1).optional().describe("Latin transliteration"),
            translation: z.string().min(1).optional().describe("Indonesian translation"),
            source: z.string().optional().describe("Source/hadith reference"),
            benefit: z.string().optional().describe("Benefits/virtues"),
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
            data: PrayerSchema,
          }),
        },
      },
      description: "Prayer updated successfully",
    },
    400: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Invalid request or validation error",
    },
    401: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Unauthorized - invalid or missing token",
    },
    404: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Prayer or category not found",
    },
    500: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Internal server error",
    },
  },
});

app.openapi(updatePrayerRoute, async (c) => {
  try {
    // Check admin authentication
    const authHeader = c.req.header("authorization");
    const userId = extractUserIdFromHeader(authHeader);

    if (!userId) {
      return c.json(
        { success: false, error: "Authentication required - please provide a valid JWT token" },
        401
      );
    }

    // Get user and check admin role
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (user.length === 0) {
      return c.json(
        { success: false, error: "User not found" },
        404
      );
    }

    if (user[0].role !== "admin") {
      return c.json(
        { success: false, error: "Forbidden - admin access required" },
        403
      );
    }

    // Get prayer ID from params
    const prayerId = parseInt(c.req.param("id"));

    if (isNaN(prayerId)) {
      return c.json(
        { success: false, error: "Invalid prayer ID" },
        400
      );
    }

    // Check if prayer exists
    const prayerExists = await db
      .select()
      .from(prayers)
      .where(eq(prayers.id, prayerId))
      .limit(1);

    if (prayerExists.length === 0) {
      return c.json(
        { success: false, error: `Prayer with id ${prayerId} not found` },
        404
      );
    }

    // Parse and validate request body
    const body = c.req.valid("json");
    const { category_id, title, arabic, latin, translation, source, benefit } = body;

    // Build update object with only provided fields
    const updateData: any = {};
    if (category_id !== undefined) updateData.categoryId = category_id;
    if (title !== undefined) updateData.title = title;
    if (arabic !== undefined) updateData.arabic = arabic;
    if (latin !== undefined) updateData.latin = latin;
    if (translation !== undefined) updateData.translation = translation;
    if (source !== undefined) updateData.source = source;
    if (benefit !== undefined) updateData.benefit = benefit;

    // Check if category exists if category_id is being updated
    if (category_id !== undefined) {
      const categoryExists = await db
        .select()
        .from(categories)
        .where(eq(categories.id, category_id))
        .limit(1);

      if (categoryExists.length === 0) {
        return c.json(
          { success: false, error: `Category with id ${category_id} not found` },
          404
        );
      }
    }

    // Update the prayer
    await db
      .update(prayers)
      .set(updateData)
      .where(eq(prayers.id, prayerId));

    // Fetch the updated prayer with category information
    const updatedPrayer = await db
      .select({
        id: prayers.id,
        categoryId: prayers.categoryId,
        title: prayers.title,
        arabic: prayers.arabic,
        latin: prayers.latin,
        translation: prayers.translation,
        source: prayers.source,
        benefit: prayers.benefit,
        createdAt: prayers.createdAt,
        category: {
          id: categories.id,
          slug: categories.slug,
          name: categories.name,
          icon: categories.icon,
        },
      })
      .from(prayers)
      .innerJoin(categories, eq(prayers.categoryId, categories.id))
      .where(eq(prayers.id, prayerId))
      .limit(1);

    return c.json({
      success: true,
      message: "Prayer updated successfully",
      data: updatedPrayer[0],
    });
  } catch (error) {
    console.error("Update prayer error:", error);
    return c.json({ success: false, error: "Failed to update prayer" }, 500);
  }
});

const deletePrayerRoute = createRoute({
  method: "delete",
  path: "/api/prayers/{id}",
  tags: ["Prayers"],
  summary: "Delete a prayer",
  description: "Delete an existing prayer (requires JWT authentication)",
  request: {
    params: z.object({
      id: z.string().describe("Prayer ID"),
    }),
    header: z.object({
      authorization: z.string().describe("Bearer JWT token"),
    }),
  },
  responses: {
    200: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(true),
            message: z.string(),
          }),
        },
      },
      description: "Prayer deleted successfully",
    },
    400: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Invalid request",
    },
    401: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Unauthorized - invalid or missing token",
    },
    404: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Prayer not found",
    },
    500: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Internal server error",
    },
  },
});

app.openapi(deletePrayerRoute, async (c) => {
  try {
    // Check admin authentication
    const authHeader = c.req.header("authorization");
    const userId = extractUserIdFromHeader(authHeader);

    if (!userId) {
      return c.json(
        { success: false, error: "Authentication required - please provide a valid JWT token" },
        401
      );
    }

    // Get user and check admin role
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (user.length === 0) {
      return c.json(
        { success: false, error: "User not found" },
        404
      );
    }

    if (user[0].role !== "admin") {
      return c.json(
        { success: false, error: "Forbidden - admin access required" },
        403
      );
    }

    // Get prayer ID from params
    const prayerId = parseInt(c.req.param("id"));

    if (isNaN(prayerId)) {
      return c.json(
        { success: false, error: "Invalid prayer ID" },
        400
      );
    }

    // Check if prayer exists
    const prayerExists = await db
      .select()
      .from(prayers)
      .where(eq(prayers.id, prayerId))
      .limit(1);

    if (prayerExists.length === 0) {
      return c.json(
        { success: false, error: `Prayer with id ${prayerId} not found` },
        404
      );
    }

    // Delete associated bookmarks first (foreign key constraint)
    await db.delete(bookmarks).where(eq(bookmarks.prayerId, prayerId));

    // Delete the prayer
    await db.delete(prayers).where(eq(prayers.id, prayerId));

    return c.json({
      success: true,
      message: "Prayer deleted successfully",
    });
  } catch (error) {
    console.error("Delete prayer error:", error);
    return c.json({ success: false, error: "Failed to delete prayer" }, 500);
  }
});

// ============================================================
// Bookmarks
// ============================================================
const getOrCreateUser = async (deviceId: string) => {
  let user = await db
    .select()
    .from(users)
    .where(eq(users.deviceId, deviceId))
    .limit(1);

  if (user.length === 0) {
    const newUser = await db
      .insert(users)
      .values({ deviceId })
      .returning();
    user = newUser;
  }

  return user[0];
};

const getUserFromRequest = async (c: any) => {
  // First try to get authenticated user from JWT
  const authHeader = c.req.header("authorization");
  const userId = extractUserIdFromHeader(authHeader);

  if (userId) {
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (user.length > 0) {
      return user[0];
    }
  }

  // Fallback to device_id
  const deviceId = c.req.header("x-device-id");
  if (deviceId) {
    return getOrCreateUser(deviceId);
  }

  return null;
};

const listBookmarksRoute = createRoute({
  method: "get",
  path: "/api/bookmarks",
  tags: ["Bookmarks"],
  summary: "Get user's bookmarks",
  description: "Retrieve all bookmarked prayers. Works with either JWT token or device ID header",
  request: {
    header: z.object({
      authorization: z.string().optional().describe("Bearer token for authenticated users"),
      "x-device-id": z.string().optional().describe("Device identifier for guest users"),
    }),
  },
  responses: {
    200: {
      content: {
        "application/json": {
          schema: SuccessResponseSchema(
            z.array(BookmarkSchema)
          ),
        },
      },
      description: "List of bookmarked prayers",
    },
    400: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Missing authentication",
    },
    500: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Internal server error",
    },
  },
});

app.openapi(listBookmarksRoute, async (c) => {
  try {
    const user = await getUserFromRequest(c);

    if (!user) {
      return c.json(
        {
          success: false,
          error: "Authentication required - provide either Authorization header or x-device-id header",
        },
        400
      );
    }

    const userBookmarks = await db
      .select({
        id: prayers.id,
        categoryId: prayers.categoryId,
        title: prayers.title,
        arabic: prayers.arabic,
        latin: prayers.latin,
        translation: prayers.translation,
        source: prayers.source,
        benefit: prayers.benefit,
        createdAt: prayers.createdAt,
        category: {
          id: categories.id,
          slug: categories.slug,
          name: categories.name,
          icon: categories.icon,
        },
        bookmarkedAt: bookmarks.createdAt,
      })
      .from(bookmarks)
      .innerJoin(prayers, eq(bookmarks.prayerId, prayers.id))
      .innerJoin(categories, eq(prayers.categoryId, categories.id))
      .where(eq(bookmarks.userId, user.id))
      .orderBy(bookmarks.createdAt);

    return c.json({
      success: true,
      data: userBookmarks,
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: "Failed to fetch bookmarks",
      },
      500
    );
  }
});

const addBookmarkRoute = createRoute({
  method: "post",
  path: "/api/bookmarks/{prayer_id}",
  tags: ["Bookmarks"],
  summary: "Add a bookmark",
  description: "Bookmark a prayer. Works with either JWT token or device ID header",
  request: {
    params: BookmarkParamsSchema,
    header: z.object({
      authorization: z.string().optional().describe("Bearer token for authenticated users"),
      "x-device-id": z.string().optional().describe("Device identifier for guest users"),
    }),
  },
  responses: {
    200: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(true),
            message: z.string(),
          }),
        },
      },
      description: "Bookmark added successfully",
    },
    400: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Invalid request or missing authentication",
    },
    404: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Prayer not found",
    },
    409: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Prayer already bookmarked",
    },
    500: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Internal server error",
    },
  },
});

app.openapi(addBookmarkRoute, async (c) => {
  try {
    const user = await getUserFromRequest(c);

    if (!user) {
      return c.json(
        {
          success: false,
          error: "Authentication required - provide either Authorization header or x-device-id header",
        },
        400
      );
    }

    const prayerId = parseInt(c.req.param("prayer_id"));

    if (isNaN(prayerId)) {
      return c.json(
        {
          success: false,
          error: "Invalid prayer ID",
        },
        400
      );
    }

    const prayer = await db
      .select()
      .from(prayers)
      .where(eq(prayers.id, prayerId))
      .limit(1);

    if (prayer.length === 0) {
      return c.json(
        {
          success: false,
          error: "Prayer not found",
        },
        404
      );
    }

    const existing = await db
      .select()
      .from(bookmarks)
      .where(
        and(
          eq(bookmarks.userId, user.id),
          eq(bookmarks.prayerId, prayerId)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return c.json(
        {
          success: false,
          error: "Prayer already bookmarked",
        },
        409
      );
    }

    await db.insert(bookmarks).values({
      userId: user.id,
      prayerId: prayerId,
    });

    return c.json({
      success: true,
      message: "Bookmark added successfully",
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: "Failed to add bookmark",
      },
      500
    );
  }
});

const removeBookmarkRoute = createRoute({
  method: "delete",
  path: "/api/bookmarks/{prayer_id}",
  tags: ["Bookmarks"],
  summary: "Remove a bookmark",
  description: "Remove a bookmarked prayer. Works with either JWT token or device ID header",
  request: {
    params: BookmarkParamsSchema,
    header: z.object({
      authorization: z.string().optional().describe("Bearer token for authenticated users"),
      "x-device-id": z.string().optional().describe("Device identifier for guest users"),
    }),
  },
  responses: {
    200: {
      content: {
        "application/json": {
          schema: z.object({
            success: z.literal(true),
            message: z.string(),
          }),
        },
      },
      description: "Bookmark removed successfully",
    },
    400: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Invalid request or missing authentication",
    },
    500: {
      content: {
        "application/json": {
          schema: ErrorResponseSchema,
        },
      },
      description: "Internal server error",
    },
  },
});

app.openapi(removeBookmarkRoute, async (c) => {
  try {
    const user = await getUserFromRequest(c);

    if (!user) {
      return c.json(
        {
          success: false,
          error: "Authentication required - provide either Authorization header or x-device-id header",
        },
        400
      );
    }

    const prayerId = parseInt(c.req.param("prayer_id"));

    if (isNaN(prayerId)) {
      return c.json(
        {
          success: false,
          error: "Invalid prayer ID",
        },
        400
      );
    }

    await db
      .delete(bookmarks)
      .where(
        and(
          eq(bookmarks.userId, user.id),
          eq(bookmarks.prayerId, prayerId)
        )
      );

    return c.json({
      success: true,
      message: "Bookmark removed successfully",
    });
  } catch (error) {
    return c.json(
      {
        success: false,
        error: "Failed to remove bookmark",
      },
      500
    );
  }
});

// OpenAPI Documentation
app.doc("/doc", {
  openapi: "3.1.0",
  info: {
    version: "1.0.0",
    title: "Doa Harian API",
    description: "API for Muslim daily prayers with Arabic text, Latin transliteration, and Indonesian translations",
  },
  servers: [
    {
      url: "http://localhost:3000",
      description: "Local development server",
    },
  ],
  tags: [
    {
      name: "Health",
      description: "Health check endpoints",
    },
    {
      name: "Authentication",
      description: "User authentication and management",
    },
    {
      name: "Categories",
      description: "Prayer category management",
    },
    {
      name: "Prayers",
      description: "Prayer CRUD operations",
    },
    {
      name: "Bookmarks",
      description: "User bookmark management",
    },
  ],
});

export default app;
