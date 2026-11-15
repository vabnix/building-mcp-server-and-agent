# MyMCPServer

Monorepo for a profile-management stack, the foundation for an upcoming MCP server and MCP agent.

| Folder | What | Stack | Port |
|---|---|---|---|
| `api/` | Profile management REST API with Swagger | Fastify 5, TypeScript, SQLite (`node:sqlite`) | 4000 |
| `web/` | Single-page app for managing profiles | Next.js (App Router), React, Tailwind | 3000 |
| `mcp-server/` | MCP server exposing profile tools to AI clients (see its README) | MCP TypeScript SDK, stdio + Streamable HTTP | 4200 |
| `agent/` | AI agent: Claude + the MCP tools, with approval for deletes (see its README) | Anthropic SDK, MCP client, Express SSE | 4100 |

## Quick start

```bash
# Terminal 1: API
cd api
cp .env.example .env     # optional
npm install
npm run dev              # http://localhost:4000, Swagger UI at /docs

# Terminal 2: Web
cd web
npm install
npm run dev              # http://localhost:3000
```

Requires Node.js 22.5+ (for built-in `node:sqlite`).

## API

Base path: `/api/profiles`. Swagger UI: `http://localhost:4000/docs`, raw OpenAPI JSON: `/docs/json`.

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Health check |
| GET | `/api/profiles?search=&limit=20&offset=0` | List / search profiles (paginated) |
| GET | `/api/profiles/{id}` | Get one profile |
| POST | `/api/profiles` | Create (`firstName`, `lastName`, `email` required) |
| PATCH | `/api/profiles/{id}` | Partial update; `null` clears an optional field |
| DELETE | `/api/profiles/{id}` | Delete |

Profile fields: `id`, `firstName`, `lastName`, `email` (unique, case-insensitive), `phone`, `jobTitle`, `location`, `bio`, `avatarUrl`, `createdAt`, `updatedAt`.

Errors use `{ statusCode, error, message }`: 400 validation, 404 not found, 409 duplicate email.

Request/response JSON Schemas in `api/src/routes/schemas.ts` drive both validation and the Swagger docs, so they can't drift apart. The OpenAPI spec at `/docs/json` is also what an MCP server can use to generate its tools.

### Config (`api/.env`)

| Var | Default |
|---|---|
| `PORT` | `4000` |
| `HOST` | `0.0.0.0` |
| `DB_PATH` | `./data/profiles.db` |
| `CORS_ORIGIN` | `http://localhost:3000` (comma-separated list allowed) |

## MCP server

See [`mcp-server/README.md`](mcp-server/README.md). Quick version: `cd mcp-server && npm install && npm run build`, then start `claude` from the repo root. `.mcp.json` registers the server as `profiles`.

## Agent

See [`agent/README.md`](agent/README.md). Needs `ANTHROPIC_API_KEY` in `agent/.env` (or `ant auth login`). Start `mcp-server` with `npm run dev:http` and `agent` with `npm run dev`, then click **Ask AI** in the web app.

## Dummy data

`cd api && npm run seed` loads 42 sample profiles (`@example.com`); `npm run seed -- --clean` deletes and reloads them.

## Web

Configure the API location in `web/.env.local`:

```
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_AGENT_URL=http://localhost:4100
```
