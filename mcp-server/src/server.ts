import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { ApiError, ProfileApiClient, type Profile } from "./apiClient.js";

const json = (data: unknown): CallToolResult => ({
  content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
});

/** API failures go back to the model as tool errors (not protocol errors) so it can read them and self-correct. */
const toolError = (e: unknown): CallToolResult => {
  const msg =
    e instanceof ApiError
      ? e.status === 0
        ? e.message
        : `Profile API returned ${e.status}: ${e.message}`
      : `Unexpected error: ${e instanceof Error ? e.message : String(e)}`;
  return { isError: true, content: [{ type: "text", text: msg }] };
};

const run = async (fn: () => Promise<unknown>): Promise<CallToolResult> => {
  try {
    return json(await fn());
  } catch (e) {
    return toolError(e);
  }
};

const summary = (p: Profile) => `${p.firstName} ${p.lastName} <${p.email}>`;

// Field schemas shared by create/update. Optional text fields accept null to clear them.
const optionalText = (max: number, desc: string) => z.string().max(max).nullable().optional().describe(desc);
const profileFields = {
  firstName: z.string().min(1).max(100).describe("Given name"),
  lastName: z.string().min(1).max(100).describe("Family name"),
  email: z.email().max(254).describe("Email address; must be unique across profiles (case-insensitive)"),
  phone: optionalText(32, "Phone number, e.g. +1 555 0100"),
  jobTitle: optionalText(100, "Job title, e.g. Staff Engineer"),
  location: optionalText(100, "City / country, e.g. London, UK"),
  bio: optionalText(2000, "Free-text biography"),
  avatarUrl: z.url().max(2048).nullable().optional().describe("Absolute URL to an avatar image"),
};
const profileId = z.uuid().describe("Profile ID (UUID), as returned by search_profiles or create_profile");

export function createServer(api: ProfileApiClient): McpServer {
  const server = new McpServer(
    { name: "profile-mcp-server", version: "1.0.0" },
    {
      instructions:
        "Tools for managing user profiles in the Profile Management API. " +
        "Use search_profiles to find a profile's ID before calling get/update/delete. " +
        "Emails are unique; on a 409 conflict, tell the user rather than retrying with a made-up email.",
    }
  );

  server.registerTool(
    "search_profiles",
    {
      title: "Search profiles",
      description:
        "List profiles, newest first. Optional `query` does a case-insensitive substring match on first name, last name, email, job title and location. " +
        "Results are paginated: check `total` and page with `offset`.",
      inputSchema: {
        query: z.string().max(100).optional().describe("Text to search for; omit to list all profiles"),
        limit: z.number().int().min(1).max(100).default(20).describe("Max results to return (1-100)"),
        offset: z.number().int().min(0).default(0).describe("Number of results to skip, for pagination"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ query, limit, offset }) => run(() => api.list({ search: query, limit, offset }))
  );

  server.registerTool(
    "get_profile",
    {
      title: "Get profile",
      description: "Fetch one profile by its ID, including all fields.",
      inputSchema: { id: profileId },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ id }) => run(() => api.get(id))
  );

  server.registerTool(
    "create_profile",
    {
      title: "Create profile",
      description: "Create a new profile. firstName, lastName and email are required; other fields are optional. Returns the created profile with its ID.",
      inputSchema: profileFields,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    (input) => run(() => api.create(input))
  );

  server.registerTool(
    "update_profile",
    {
      title: "Update profile",
      description:
        "Partially update a profile: only the fields you pass are changed. Pass null for an optional field (phone, jobTitle, location, bio, avatarUrl) to clear it. Returns the updated profile.",
      inputSchema: {
        id: profileId,
        firstName: profileFields.firstName.optional(),
        lastName: profileFields.lastName.optional(),
        email: profileFields.email.optional(),
        phone: profileFields.phone,
        jobTitle: profileFields.jobTitle,
        location: profileFields.location,
        bio: profileFields.bio,
        avatarUrl: profileFields.avatarUrl,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ id, ...patch }) => {
      const fields = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
      if (Object.keys(fields).length === 0) {
        return { isError: true, content: [{ type: "text", text: "Nothing to update: pass at least one field besides id." }] };
      }
      return run(() => api.update(id, fields));
    }
  );

  server.registerTool(
    "delete_profile",
    {
      title: "Delete profile",
      description: "Permanently delete a profile by ID. This cannot be undone; confirm with the user first.",
      inputSchema: { id: profileId },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ id }) => {
      try {
        const p = await api.get(id);
        await api.delete(id);
        return json({ deleted: true, id, profile: summary(p) });
      } catch (e) {
        return toolError(e);
      }
    }
  );

  // Resources: each profile is readable as profile://{id}, and listable by clients that browse resources.
  server.registerResource(
    "profile",
    new ResourceTemplate("profile://{id}", {
      list: async () => {
        const { items } = await api.list({ limit: 100 });
        return {
          resources: items.map((p) => ({
            uri: `profile://${p.id}`,
            name: summary(p),
            mimeType: "application/json",
          })),
        };
      },
    }),
    { title: "Profile", description: "A single user profile as JSON", mimeType: "application/json" },
    async (uri, { id }) => {
      const p = await api.get(String(id));
      return { contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(p, null, 2) }] };
    }
  );

  return server;
}
