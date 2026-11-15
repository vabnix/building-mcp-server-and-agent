# profile-mcp-server

MCP server that exposes the Profile Management API (`../api`) as tools for AI clients. It calls the REST API over HTTP and never touches the database directly, so the API's validation and rules apply to AI clients too.

## Tools

| Tool | API call | Annotations |
|---|---|---|
| `search_profiles` | `GET /api/profiles?search=&limit=&offset=` | read-only |
| `get_profile` | `GET /api/profiles/{id}` | read-only |
| `create_profile` | `POST /api/profiles` | |
| `update_profile` | `PATCH /api/profiles/{id}` (only passed fields change; `null` clears) | idempotent |
| `delete_profile` | `DELETE /api/profiles/{id}` | **destructive**, so clients ask before running it |

Resource: `profile://{id}` returns one profile as JSON (also listable).

API failures (404, 409 duplicate email, API unreachable) come back as tool errors (`isError: true`) with a readable message, so the model can correct itself. Bad arguments are rejected by the zod schemas before any API call.

## Run

The Profile API must be running first (`cd ../api && npm run dev`).

```bash
npm install
npm run build

# stdio: the client spawns the process
npm run start:stdio

# Streamable HTTP (stateless) on http://127.0.0.1:4200/mcp
npm run start:http        # or: npm run dev:http (watch mode)
```

Config (`.env` or environment):

| Var | Default |
|---|---|
| `PROFILE_API_URL` | `http://localhost:4000` |
| `MCP_HTTP_PORT` | `4200` |
| `MCP_HTTP_HOST` | `127.0.0.1` (localhost enables DNS-rebinding protection) |

## Connect a client

**Claude Code:** the repo root has a `.mcp.json` that registers this server (stdio) as `profiles`. Run `npm run build` here, then start `claude` from the repo root and approve the server. To use HTTP instead:
```bash
claude mcp add --transport http profiles-http http://127.0.0.1:4200/mcp
```

**Claude Desktop:** add to `claude_desktop_config.json`:
```json
{ "mcpServers": { "profiles": { "command": "node", "args": ["/absolute/path/to/mcp-server/dist/stdio.js"] } } }
```

**MCP Inspector (manual testing UI):** `npm run inspector`

## Test

```bash
npm run smoke:stdio    # or: npm run smoke:http (HTTP server must be running)
```
Runs every tool and the resource through a real MCP client. It creates one `smoke-<timestamp>@example.com` profile in whatever API `PROFILE_API_URL` points to, then deletes it.

## Files

- `src/server.ts`: tool and resource definitions (shared by both transports)
- `src/apiClient.ts`: typed REST client for the Profile API
- `src/stdio.ts` / `src/http.ts`: transport entrypoints
- `scripts/smoke-test.ts`: end-to-end MCP client test
