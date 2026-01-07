import { Hono } from "hono";
import { db } from "../../db";
import { prayers, categories } from "../../db/schema";
import { sql, ilike, eq, and } from "drizzle-orm";
import { extractUserIdFromHeader } from "../lib/auth";

export const prayersRouter = new Hono();

// GET /api/prayers - List all prayers with optional filters
prayersRouter.get("/", async (c) => {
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

    // Apply filters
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

// GET /api/prayers/:id - Get prayer detail
prayersRouter.get("/:id", async (c) => {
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

// GET /api/prayers/random - Get random prayer (Doa of the day)
prayersRouter.get("/random/one", async (c) => {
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

// POST /api/prayers - Create new prayer (JWT authentication required)
prayersRouter.post("/", async (c) => {
  try {
    // Check authentication
    const authHeader = c.req.header("authorization");
    const userId = extractUserIdFromHeader(authHeader);

    if (!userId) {
      return c.json(
        {
          success: false,
          error: "Authentication required - please provide a valid JWT token",
        },
        401
      );
    }

    // Parse request body
    const body = await c.req.json();
    const { category_id, title, arabic, latin, translation, source, benefit } = body;

    // Validate required fields
    if (!category_id || !title || !arabic || !latin || !translation) {
      return c.json(
        {
          success: false,
          error: "Missing required fields: category_id, title, arabic, latin, translation are required",
        },
        400
      );
    }

    // Validate category_id is a number
    const categoryId = parseInt(category_id);
    if (isNaN(categoryId)) {
      return c.json(
        {
          success: false,
          error: "Invalid category_id - must be a number",
        },
        400
      );
    }

    // Check if category exists
    const categoryExists = await db
      .select()
      .from(categories)
      .where(eq(categories.id, categoryId))
      .limit(1);

    if (categoryExists.length === 0) {
      return c.json(
        {
          success: false,
          error: `Category with id ${categoryId} not found`,
        },
        404
      );
    }

    // Create the prayer
    const newPrayers = await db
      .insert(prayers)
      .values({
        categoryId,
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
    return c.json(
      {
        success: false,
        error: "Failed to create prayer",
      },
      500
    );
  }
});
