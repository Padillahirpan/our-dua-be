import { z } from "zod";

// Category Schema
export const CategorySchema = z.object({
  id: z.number().int().positive().describe("Category ID"),
  slug: z.string().describe("Unique slug for the category"),
  name: z.string().describe("Category name"),
  icon: z.string().describe("Emoji or icon code"),
  createdAt: z.string().datetime().describe("Creation timestamp"),
});

export type Category = z.infer<typeof CategorySchema>;

// Prayer Schema
export const PrayerSchema = z.object({
  id: z.number().int().positive().describe("Prayer ID"),
  categoryId: z.number().int().positive().describe("Category ID"),
  title: z.string().describe("Prayer title"),
  arabic: z.string().describe("Arabic text"),
  latin: z.string().describe("Latin transliteration"),
  translation: z.string().describe("Indonesian translation"),
  source: z.string().describe("Source (e.g., HR. Bukhari)"),
  benefit: z.string().optional().describe("Benefits/virtues of the prayer"),
  createdAt: z.string().datetime().describe("Creation timestamp"),
  category: CategorySchema.optional().describe("Category information"),
});

export type Prayer = z.infer<typeof PrayerSchema>;

// User Schema
export const UserSchema = z.object({
  id: z.string().uuid().describe("User ID"),
  deviceId: z.string().describe("Device identifier"),
  createdAt: z.string().datetime().describe("Creation timestamp"),
});

export type User = z.infer<typeof UserSchema>;

// Bookmark Schema
export const BookmarkSchema = z.object({
  id: z.number().int().positive().describe("Prayer ID"),
  categoryId: z.number().int().positive().describe("Category ID"),
  title: z.string().describe("Prayer title"),
  arabic: z.string().describe("Arabic text"),
  latin: z.string().describe("Latin transliteration"),
  translation: z.string().describe("Indonesian translation"),
  source: z.string().describe("Source"),
  benefit: z.string().optional().describe("Benefits"),
  createdAt: z.string().datetime().describe("Prayer creation timestamp"),
  category: CategorySchema.optional().describe("Category information"),
  bookmarkedAt: z.string().datetime().describe("Bookmark creation timestamp"),
});

export type Bookmark = z.infer<typeof BookmarkSchema>;

// Response Schemas
export const SuccessResponseSchema = <T extends z.ZodTypeAny>(data: T) =>
  z.object({
    success: z.literal(true),
    data: data,
  });

export const ErrorResponseSchema = z.object({
  success: z.literal(false),
  error: z.string(),
});

// Query Parameter Schemas
export const PrayersQuerySchema = z.object({
  category_id: z.string().optional().describe("Filter by category ID"),
  search: z.string().optional().describe("Search in title, Latin, or translation"),
});

export const PrayerParamsSchema = z.object({
  id: z.string().regex(/^\d+$/).describe("Prayer ID"),
});

export const BookmarkParamsSchema = z.object({
  prayer_id: z.string().regex(/^\d+$/).describe("Prayer ID to bookmark"),
});

// Health Response Schema
export const HealthResponseSchema = z.object({
  status: z.enum(["ok", "error"]),
  database: z.enum(["connected", "disconnected"]),
  timestamp: z.string().datetime().optional(),
  error: z.string().optional(),
});
