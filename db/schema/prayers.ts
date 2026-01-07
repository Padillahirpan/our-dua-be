import { pgTable, serial, varchar, text, timestamp, integer } from "drizzle-orm/pg-core";
import { categories } from "./categories";

export const prayers = pgTable("prayers", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id")
    .references(() => categories.id, { onDelete: "restrict" })
    .notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  arabic: text("arabic").notNull(),
  latin: text("latin").notNull(),
  translation: text("translation").notNull(),
  source: varchar("source", { length: 255 }).notNull(),
  benefit: text("benefit"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
