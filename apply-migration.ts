import postgres from "postgres";

const sql = postgres("postgresql://postgres:postgres@localhost:5432/doa_harian");

async function applyMigration() {
  console.log("🔄 Applying migration for user authentication...");

  try {
    // Alter device_id to be nullable
    await sql`ALTER TABLE users ALTER COLUMN device_id DROP NOT NULL;`;
    console.log("✅ Made device_id nullable");

    // Add new columns
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS email varchar(255);`;
    console.log("✅ Added email column");

    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS username varchar(100);`;
    console.log("✅ Added username column");

    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS fullname varchar(255);`;
    console.log("✅ Added fullname column");

    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash varchar(255);`;
    console.log("✅ Added password_hash column");

    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at timestamp DEFAULT now();`;
    console.log("✅ Added updated_at column");

    // Add unique constraints
    try {
      await sql`ALTER TABLE users ADD CONSTRAINT users_email_unique UNIQUE(email);`;
      console.log("✅ Added unique constraint on email");
    } catch (e: any) {
      if (e.message.includes("already exists")) {
        console.log("ℹ️ Email unique constraint already exists");
      } else {
        throw e;
      }
    }

    try {
      await sql`ALTER TABLE users ADD CONSTRAINT users_username_unique UNIQUE(username);`;
      console.log("✅ Added unique constraint on username");
    } catch (e: any) {
      if (e.message.includes("already exists")) {
        console.log("ℹ️ Username unique constraint already exists");
      } else {
        throw e;
      }
    }

    console.log("✨ Migration completed successfully!");
  } catch (error) {
    console.error("❌ Migration failed:", error);
    process.exit(1);
  } finally {
    await sql.end();
  }
}

applyMigration();
