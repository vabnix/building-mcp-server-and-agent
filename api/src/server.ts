import { buildApp } from "./app.js";

try {
  process.loadEnvFile?.(".env");
} catch {
  // .env is optional
}

const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST ?? "0.0.0.0";
const corsOrigin = (process.env.CORS_ORIGIN ?? "http://localhost:3000").split(",").map((s) => s.trim());

const app = await buildApp({ dbPath: process.env.DB_PATH ?? "./data/profiles.db", corsOrigin });

try {
  await app.listen({ port, host });
  app.log.info(`Swagger UI: http://localhost:${port}/docs`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
