import { Hono } from "hono";
import { db } from "../../db";
import { bookmarks, users, prayers, categories } from "../../db/schema";
import { eq, and } from "drizzle-orm";
import { extractUserIdFromHeader } from "../../lib/auth";

export const bookmarksRouter = new Hono();

// Helper function to get user by either JWT token or device_id
const getUser = async (authHeader: string | undefined, deviceId: string | undefined) => {
  // Try JWT authentication first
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

  // Fall back to device_id authentication
  if (!deviceId) {
    return null;
  }

  // Get or create user by device_id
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

// GET /api/bookmarks - Get user's bookmarks
bookmarksRouter.get("/", async (c) => {
  try {
    const authHeader = c.req.header("authorization");
    const deviceId = c.req.header("x-device-id");

    const user = await getUser(authHeader, deviceId);

    if (!user) {
      return c.json(
        {
          success: false,
          error: "Authentication required - provide either Authorization header or x-device-id header",
        },
        401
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

// POST /api/bookmarks/:prayer_id - Add bookmark
bookmarksRouter.post("/:prayer_id", async (c) => {
  try {
    const authHeader = c.req.header("authorization");
    const deviceId = c.req.header("x-device-id");

    const user = await getUser(authHeader, deviceId);

    if (!user) {
      return c.json(
        {
          success: false,
          error: "Authentication required - provide either Authorization header or x-device-id header",
        },
        401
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

    // Check if prayer exists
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

    // Check if already bookmarked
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

    // Create bookmark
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

// DELETE /api/bookmarks/:prayer_id - Remove bookmark
bookmarksRouter.delete("/:prayer_id", async (c) => {
  try {
    const authHeader = c.req.header("authorization");
    const deviceId = c.req.header("x-device-id");

    const user = await getUser(authHeader, deviceId);

    if (!user) {
      return c.json(
        {
          success: false,
          error: "Authentication required - provide either Authorization header or x-device-id header",
        },
        401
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

    const result = await db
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
