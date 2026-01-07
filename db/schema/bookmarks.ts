import { pgTable, uuid, integer, timestamp, primaryKey } from "drizzle-orm/pg-core";
import { users } from "./users";
import { prayers } from "./prayers";

export const bookmarks = pgTable("bookmarks", {
  userId: uuid("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  prayerId: integer("prayer_id")
    .references(() => prayers.id, { onDelete: "cascade" })
    .notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.userId, table.prayerId] }),
}));
