# MyMCPServer

A side project where I'm learning MCP by building the whole thing end to end: a small profile management API, a web app on top of it, an MCP server that exposes the API as tools, and an agent that uses those tools through Claude.

```
web (3000) ──▶ api (4000) ◀── mcp-server (4200) ◀── agent (4100) ──▶ Claude
   └────────── chat panel ─────────────────────────────┘
```

| Folder | What it is | Port |
|---|---|---|
| `api/` | Fastify + TypeScript REST API, SQLite storage, Swagger docs | 4000 |
| `web/` | Next.js app to browse and edit profiles, plus an "Ask AI" chat | 3000 |
| `mcp-server/` | MCP server with profile tools (stdio and HTTP) | 4200 |
| `agent/` | Claude agent that uses the MCP tools | 4100 |

You need Node 22.5 or newer (the API uses the built-in `node:sqlite`).

## Running it

Each part runs in its own terminal:

```bash
cd api && npm install && npm run dev
cd mcp-server && npm install && npm run dev:http
cd agent && npm install && npm run dev
cd web && npm install && npm run dev
```

Then open http://localhost:3000.

To get some data to play with: `cd api && npm run seed` adds 42 fake profiles. `npm run seed -- --clean` wipes those and adds them again.

The agent needs Claude credentials. Either log in once with the `ant` CLI (`ant auth login`) or put `ANTHROPIC_API_KEY` in `agent/.env`.

## API

Swagger UI is at http://localhost:4000/docs (raw spec at `/docs/json`).

| Method | Path | |
|---|---|---|
| GET | `/api/profiles?search=&limit=20&offset=0` | list / search |
| GET | `/api/profiles/{id}` | get one |
| POST | `/api/profiles` | create (firstName, lastName, email required) |
| PATCH | `/api/profiles/{id}` | partial update, `null` clears a field |
| DELETE | `/api/profiles/{id}` | delete |
| GET | `/health` | |

A profile has `firstName`, `lastName`, `email` (unique, case-insensitive), `phone`, `jobTitle`, `location`, `bio`, `avatarUrl`, plus `id` and timestamps. Errors look like `{ statusCode, error, message }`. You get 400 for bad input, 404 when it's not found, and 409 when the email is taken.

The JSON schemas in `api/src/routes/schemas.ts` do the request validation and also generate the Swagger docs, so I only maintain them in one place.

API settings live in `api/.env` (see `.env.example`): `PORT`, `HOST`, `DB_PATH` (default `./data/profiles.db`) and `CORS_ORIGIN`.

## MCP server and agent

The details are in [mcp-server/README.md](mcp-server/README.md) and [agent/README.md](agent/README.md).

If you open this repo in Claude Code, `.mcp.json` registers the MCP server as `profiles` (build it first with `cd mcp-server && npm run build`).

## Code graph

`graphify-out/` has a knowledge graph of the code. Open `graph.html` in a browser to explore it. Run `graphify update .` after changing code.
