import { Hono } from "hono";
import { cors } from "hono/cors";
import { Scalar } from "@scalar/hono-api-reference";
import { createMarkdownFromOpenApi } from "@scalar/openapi-to-markdown";
import openApiApp from "./src/routes/openapi";

const app = new Hono();

// Middleware
app.use("/*", cors());

// Mount OpenAPI routes (includes all API endpoints including auth)
app.route("/", openApiApp);

// Scalar API Documentation UI
app.get(
  "/scalar",
  Scalar({
    url: "/doc",
    pageTitle: "Doa Harian API Documentation",
    theme: "purple",
  })
);

// LLM-friendly Markdown documentation
app.get("/llms.txt", async (c) => {
  // Fetch the OpenAPI document
  const docResponse = await fetch("http://localhost:3000/doc");
  const openApiSpec = await docResponse.text();

  // Generate Markdown
  const markdown = await createMarkdownFromOpenApi(openApiSpec);

  return c.text(markdown);
});

// Root endpoint
app.get("/", (c) => {
  return c.json({
    name: "Doa Harian API",
    version: "1.0.0",
    documentation: {
      scalar: "GET /scalar - Interactive API documentation",
      openapi: "GET /doc - OpenAPI specification",
      llms: "GET /llms.txt - LLM-friendly Markdown documentation",
    },
    endpoints: {
      health: "GET /health",
      auth: {
        register: "POST /api/auth/register",
        login: "POST /api/auth/login",
        me: "GET /api/auth/me (requires JWT token)",
      },
      categories: "GET /api/categories",
      prayers: "GET /api/prayers",
      prayerDetail: "GET /api/prayers/:id",
      randomPrayer: "GET /api/prayers/random/one",
      bookmarks: "GET /api/bookmarks (JWT or x-device-id)",
      addBookmark: "POST /api/bookmarks/:prayer_id (JWT or x-device-id)",
      removeBookmark: "DELETE /api/bookmarks/:prayer_id (JWT or x-device-id)",
    },
  });
});

const port = parseInt(process.env.PORT || "3000");

console.log(`🚀 Server starting on port ${port}...`);

export default {
  port,
  fetch: app.fetch,
};