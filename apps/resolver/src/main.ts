import { resolve } from "node:path";
import { serve } from "@hono/node-server";
import { config as loadEnv } from "dotenv";
import { app } from "./app.js";

loadEnv({ path: resolve(process.cwd(), ".env") });

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port }, () => {
  console.log(`resolver listening on http://127.0.0.1:${port}`);
});
