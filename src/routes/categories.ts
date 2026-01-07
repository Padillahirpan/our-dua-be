import { Hono } from "hono";
import { db } from "../../db";
import { categories } from "../../db/schema";

export const categoriesRouter = new Hono();

// GET /api/categories - List all categories
categoriesRouter.get("/", async (c) => {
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
