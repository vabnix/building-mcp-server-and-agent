import type { FastifyPluginAsync } from "fastify";
import { EmailTakenError, type ProfileInput, type ProfileRepository } from "../db/profiles.js";
import { idParams } from "./schemas.js";

const err = (description: string) => ({ description, $ref: "Error#" });

export const profileRoutes =
  (repo: ProfileRepository): FastifyPluginAsync =>
  async (app) => {
    app.setErrorHandler((error, _req, reply) => {
      if (error instanceof EmailTakenError) {
        return reply.code(409).send({ statusCode: 409, error: "Conflict", message: error.message });
      }
      return reply.send(error);
    });

    app.get<{ Querystring: { search?: string; limit: number; offset: number } }>(
      "/",
      {
        schema: {
          tags: ["Profiles"],
          summary: "List profiles",
          description: "Returns profiles newest first. `search` matches name, email, job title or location.",
          querystring: {
            type: "object",
            properties: {
              search: { type: "string", maxLength: 100 },
              limit: { type: "integer", minimum: 1, maximum: 100, default: 20 },
              offset: { type: "integer", minimum: 0, default: 0 },
            },
          },
          response: { 200: { $ref: "ProfileList#" } },
        },
      },
      async (req) => repo.list({ search: req.query.search?.trim() || undefined, limit: req.query.limit, offset: req.query.offset })
    );

    app.get<{ Params: { id: string } }>(
      "/:id",
      {
        schema: {
          tags: ["Profiles"],
          summary: "Get a profile",
          params: idParams,
          response: { 200: { $ref: "Profile#" }, 404: err("Profile not found") },
        },
      },
      async (req, reply) => {
        const p = repo.get(req.params.id);
        return p ?? reply.code(404).send({ statusCode: 404, error: "Not Found", message: "Profile not found" });
      }
    );

    app.post<{ Body: ProfileInput }>(
      "/",
      {
        schema: {
          tags: ["Profiles"],
          summary: "Create a profile",
          body: { $ref: "CreateProfile#" },
          response: {
            201: { $ref: "Profile#" },
            400: err("Validation failed"),
            409: err("Email already in use"),
          },
        },
      },
      async (req, reply) => reply.code(201).send(repo.create(req.body))
    );

    app.patch<{ Params: { id: string }; Body: Partial<ProfileInput> }>(
      "/:id",
      {
        schema: {
          tags: ["Profiles"],
          summary: "Update a profile",
          description: "Partial update: only the fields you send are changed. Send `null` to clear an optional field.",
          params: idParams,
          body: { $ref: "UpdateProfile#" },
          response: {
            200: { $ref: "Profile#" },
            400: err("Validation failed"),
            404: err("Profile not found"),
            409: err("Email already in use"),
          },
        },
      },
      async (req, reply) => {
        const p = repo.update(req.params.id, req.body);
        return p ?? reply.code(404).send({ statusCode: 404, error: "Not Found", message: "Profile not found" });
      }
    );

    app.delete<{ Params: { id: string } }>(
      "/:id",
      {
        schema: {
          tags: ["Profiles"],
          summary: "Delete a profile",
          params: idParams,
          response: { 204: { description: "Deleted", type: "null" }, 404: err("Profile not found") },
        },
      },
      async (req, reply) => {
        if (!repo.delete(req.params.id)) {
          return reply.code(404).send({ statusCode: 404, error: "Not Found", message: "Profile not found" });
        }
        return reply.code(204).send();
      }
    );
  };
