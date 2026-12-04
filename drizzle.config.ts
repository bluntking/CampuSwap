import { defineConfig } from "drizzle-kit";

const migrationUrl = process.env.DATABASE_URL;
if (!migrationUrl) {
  throw new Error("DATABASE_URL environment variable is required.");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./drizzle/schema.ts",
  out: "./drizzle/migrations",
  dbCredentials: {
    url: migrationUrl,
  },
});
