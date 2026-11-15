import Fastify from "fastify";
import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { ProfileRepository } from "./db/profiles.js";
import { profileRoutes } from "./routes/profiles.js";
import { allSchemas } from "./routes/schemas.js";

export interface AppOptions {
  dbPath: string;
  corsOrigin: string | string[];
  logger?: boolean;
}

export async function buildApp(opts: AppOptions) {
  const app = Fastify({
    logger: opts.logger ?? true,
    ajv: { customOptions: { removeAdditional: false, coerceTypes: "array" } },
  });

  await app.register(cors, {
    origin: opts.corsOrigin,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  });

  for (const s of allSchemas) app.addSchema(s);

  await app.register(swagger, {
    openapi: {
      openapi: "3.1.0",
      info: {
        title: "Profile Management API",
        description: "CRUD API for user profiles.",
        version: "1.0.0",
      },
      tags: [
        { name: "Profiles", description: "Profile management" },
        { name: "System", description: "Health and metadata" },
      ],
    },
    refResolver: { buildLocalReference: (json, _baseUri, _fragment, i) => (json.$id as string) ?? `def-${i}` },
  });
  await app.register(swaggerUi, { routePrefix: "/docs" });

  const repo = new ProfileRepository(opts.dbPath);

  app.get(
    "/health",
    {
      schema: {
        tags: ["System"],
        summary: "Health check",
        response: { 200: { type: "object", properties: { status: { type: "string", examples: ["ok"] } } } },
      },
    },
    async () => ({ status: "ok" })
  );

  await app.register(profileRoutes(repo), { prefix: "/api/profiles" });

  return app;
}
