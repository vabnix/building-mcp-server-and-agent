# Graph Report - MyMCPServer  (2026-12-12)

## Corpus Check
- 43 files · ~78,011 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 12 file(s) not represented in the graph (top: (none) 6, .example 4, .ico 1)

## Summary
- 481 nodes · 628 edges · 29 communities (27 shown, 2 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 29 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e4ebbcbf`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- db/profiles.ts
- MCP Architecture (Docs)
- Web Package & Lint
- MCP API Client
- api/package.json
- Web Profile UI
- MCP Package & Scripts
- Web TS Config
- API TS Config
- MCP TS Config
- offline-test.ts
- load-test.ts
- MCP Smoke Test
- Claude Code MCP Registration
- Seed Script
- agent/package.json
- compilerOptions
- ProfileRepository
- schemas.ts
- app.ts
- scripts
- dependencies
- devDependencies
- src/agent.ts
- Agent
- My MCP Server Was Fast. Then I Gave It 50,000 Rows.
- cli.ts
- McpToolbox
- AGENTS.md

## God Nodes (most connected - your core abstractions)
1. `McpToolbox` - 16 edges
2. `compilerOptions` - 16 edges
3. `Agent` - 12 edges
4. `createServer()` - 12 edges
5. `ProfileRepository` - 11 edges
6. `scripts` - 11 edges
7. `ProfileApiClient` - 11 edges
8. `My MCP Server Was Fast. Then I Gave It 50,000 Rows.` - 11 edges
9. `ProfileManager()` - 10 edges
10. `compilerOptions` - 9 edges

## Surprising Connections (you probably didn't know these)
- `Zod Argument Schemas` --semantically_similar_to--> `JSON Schemas Drive Validation and Swagger`  [INFERRED] [semantically similar]
  mcp-server/README.md → README.md
- `apiClient (typed REST client)` --calls--> `Profile Management REST API (Fastify, port 4000)`  [EXTRACTED]
  mcp-server/README.md → README.md
- `create_profile tool` --calls--> `/api/profiles CRUD Endpoints`  [EXTRACTED]
  mcp-server/README.md → README.md
- `delete_profile tool` --calls--> `/api/profiles CRUD Endpoints`  [EXTRACTED]
  mcp-server/README.md → README.md
- `get_profile tool` --calls--> `/api/profiles CRUD Endpoints`  [EXTRACTED]
  mcp-server/README.md → README.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **MCP Profile Tools Mapping to REST CRUD** — mcp_server_readme_search_profiles, mcp_server_readme_get_profile, mcp_server_readme_create_profile, mcp_server_readme_update_profile, mcp_server_readme_delete_profile, mcp_server_readme_server_definitions [EXTRACTED 1.00]
- **Profile Stack Services (API, Web, MCP Server)** — readme_profile_api, readme_web_spa, mcp_server_readme_profile_mcp_server, readme_sqlite_database [EXTRACTED 1.00]
- **Layered Validation (zod, JSON Schema, error mapping)** — mcp_server_readme_zod_validation, readme_json_schemas_single_source, readme_error_format, mcp_server_readme_tool_error_handling [INFERRED 0.75]

## Communities (29 total, 2 thin omitted)

### Community 0 - "db/profiles.ts"
Cohesion: 0.15
Nodes (8): COLUMNS, EmailTakenError, Profile, ProfileInput, Row, err(), idParams, fastify

### Community 1 - "MCP Architecture (Docs)"
Cohesion: 0.06
Nodes (36): Endpoints, profile-agent, Setup, Tests, apiClient (typed REST client), Claude Code Client, Claude Desktop Client, create_profile tool (+28 more)

### Community 2 - "Web Package & Lint"
Cohesion: 0.05
Nodes (36): eslint, eslint-config-next, next, react-dom, tailwindcss, @tailwindcss/turbopack, @types/react, @types/react-dom (+28 more)

### Community 3 - "MCP API Client"
Cohesion: 0.12
Nodes (16): ApiError, Profile, ProfileApiClient, ProfileInput, ProfileList, config, api, app (+8 more)

### Community 4 - "api/package.json"
Cohesion: 0.17
Nodes (11): description, tsx, @types/node, typescript, license, main, name, type (+3 more)

### Community 5 - "Web Profile UI"
Cohesion: 0.08
Nodes (29): react, Home(), ChatPanel(), decide(), handle(), onSubmit(), send(), EXAMPLES (+21 more)

### Community 6 - "MCP Package & Scripts"
Cohesion: 0.06
Nodes (35): bin, profile-mcp-server, dependencies, express, @modelcontextprotocol/sdk, zod, description, devDependencies (+27 more)

### Community 7 - "Web TS Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 8 - "API TS Config"
Cohesion: 0.18
Nodes (10): compilerOptions, esModuleInterop, module, moduleResolution, outDir, rootDir, skipLibCheck, strict (+2 more)

### Community 9 - "MCP TS Config"
Cohesion: 0.18
Nodes (10): compilerOptions, esModuleInterop, module, moduleResolution, outDir, rootDir, skipLibCheck, strict (+2 more)

### Community 10 - "offline-test.ts"
Cohesion: 0.14
Nodes (8): agent, Block, conv, events, fakeClient, requests, script, tools

### Community 11 - "load-test.ts"
Cohesion: 0.06
Nodes (35): apiGet(), assertPortFree(), call(), children, CITIES, connect(), cpuSeconds(), duration (+27 more)

### Community 12 - "MCP Smoke Test"
Cohesion: 0.18
Nodes (5): ToolOutcome, client, id, u, @anthropic-ai/sdk

### Community 13 - "Claude Code MCP Registration"
Cohesion: 0.50
Nodes (3): PROFILE_API_URL, node, profiles

### Community 14 - "Seed Script"
Cohesion: 0.50
Nodes (3): emailFor(), Seed, SEEDS

### Community 15 - "agent/package.json"
Cohesion: 0.06
Nodes (30): dependencies, @anthropic-ai/sdk, express, @modelcontextprotocol/sdk, zod, description, devDependencies, tsx (+22 more)

### Community 16 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, esModuleInterop, module, moduleResolution, outDir, rootDir, skipLibCheck, strict (+2 more)

### Community 17 - "ProfileRepository"
Cohesion: 0.42
Nodes (3): ProfileRepository, toProfile(), profileRoutes()

### Community 18 - "schemas.ts"
Cohesion: 0.22
Nodes (7): allSchemas, createProfileSchema, errorSchema, profileListSchema, profileSchema, updateProfileSchema, writableProps

### Community 19 - "app.ts"
Cohesion: 0.33
Nodes (5): AppOptions, buildApp(), corsOrigin, port, @fastify/swagger

### Community 20 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, seed, start, typecheck

### Community 21 - "dependencies"
Cohesion: 0.40
Nodes (5): dependencies, fastify, @fastify/cors, @fastify/swagger, @fastify/swagger-ui

### Community 22 - "devDependencies"
Cohesion: 0.50
Nodes (4): devDependencies, tsx, @types/node, typescript

### Community 23 - "src/agent.ts"
Cohesion: 0.20
Nodes (9): AgentEvent, Conversation, Emit, PendingApproval, config, Effort, agent, app (+1 more)

### Community 24 - "Agent"
Cohesion: 0.26
Nodes (3): Agent, describeError(), echoableContent()

### Community 25 - "My MCP Server Was Fast. Then I Gave It 50,000 Rows."
Cohesion: 0.17
Nodes (11): How I load tested Model Context Protocol tools on my laptop, and why my first guess about the bottleneck was wrong, My first guess was wrong, My MCP Server Was Fast. Then I Gave It 50,000 Rows., Round one: 1,000 profiles, Round two: 50,000 profiles, The easy way: there's a button for this, The error that looks like a success, The innocent bystander (+3 more)

### Community 26 - "cli.ts"
Cohesion: 0.27
Nodes (8): agent, conv, dim(), emit(), red(), rl, tools, yellow()

## Knowledge Gaps
- **39 isolated node(s):** `node`, `PROFILE_API_URL`, `@modelcontextprotocol/sdk`, `express`, `zod` (+34 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 296 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@anthropic-ai/sdk` connect `MCP Smoke Test` to `offline-test.ts`, `src/agent.ts`, `agent/package.json`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `createServer()` (e.g. with `.create()` and `.delete()`) actually correct?**
  _`createServer()` has 5 INFERRED edges - model-reasoned connections that need verification._
- **What connects `node`, `PROFILE_API_URL`, `@modelcontextprotocol/sdk` to the rest of the system?**
  _39 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `MCP Architecture (Docs)` be split into smaller, more focused modules?**
  _Cohesion score 0.059379217273954114 - nodes in this community are weakly interconnected._
- **Why does `McpToolbox` connect `McpToolbox` to `offline-test.ts`, `MCP Smoke Test`, `src/agent.ts`, `Agent`, `cli.ts`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `Web Package & Lint` be split into smaller, more focused modules?**
  _Cohesion score 0.04878048780487805 - nodes in this community are weakly interconnected._
- **Why does `fastify` connect `db/profiles.ts` to `app.ts`, `api/package.json`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._