# Graph Report - MyMCPServer  (2026-11-14)

## Corpus Check
- 30 files · ~7,541 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: .example 3, (none) 3, .ico 1)

## Summary
- 291 nodes · 372 edges · 15 communities
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 20 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- API Server & Database
- MCP Architecture (Docs)
- Web Dependencies
- MCP API Client
- API Dependencies
- Web Profile UI
- MCP Server Dependencies
- Web TS Config
- API TS Config
- MCP TS Config
- devDependencies
- Next.js App Shell
- MCP Smoke Test
- Claude Code MCP Registration
- seed.ts

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `createServer()` - 12 edges
3. `ProfileRepository` - 11 edges
4. `ProfileApiClient` - 11 edges
5. `profileRoutes()` - 9 edges
6. `compilerOptions` - 9 edges
7. `scripts` - 9 edges
8. `compilerOptions` - 9 edges
9. `ProfileManager()` - 8 edges
10. `Profile Management REST API (Fastify, port 4000)` - 8 edges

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

## Communities (15 total, 0 thin omitted)

### Community 0 - "API Server & Database"
Cohesion: 0.08
Nodes (23): AppOptions, buildApp(), COLUMNS, EmailTakenError, Profile, ProfileInput, ProfileRepository, Row (+15 more)

### Community 1 - "MCP Architecture (Docs)"
Cohesion: 0.07
Nodes (32): apiClient (typed REST client), Claude Code Client, Claude Desktop Client, create_profile tool, delete_profile tool, DNS-Rebinding Protection, get_profile tool, MCP Config (PROFILE_API_URL, MCP_HTTP_PORT, MCP_HTTP_HOST) (+24 more)

### Community 2 - "Web Package & Lint"
Cohesion: 0.09
Nodes (22): eslint, eslint-config-next, react-dom, tailwindcss, @tailwindcss/turbopack, @types/react, @types/react-dom, eslintConfig (+14 more)

### Community 3 - "MCP API Client"
Cohesion: 0.12
Nodes (17): ApiError, Profile, ProfileApiClient, ProfileInput, ProfileList, config, api, app (+9 more)

### Community 4 - "API Dependencies"
Cohesion: 0.07
Nodes (26): dependencies, fastify, @fastify/cors, @fastify/swagger, @fastify/swagger-ui, description, devDependencies, tsx (+18 more)

### Community 5 - "Web Profile UI"
Cohesion: 0.14
Nodes (17): react, Home(), FIELDS, ProfileForm(), handleSubmit(), toForm(), toInput(), Avatar() (+9 more)

### Community 6 - "MCP Package & Scripts"
Cohesion: 0.06
Nodes (32): bin, profile-mcp-server, dependencies, express, @modelcontextprotocol/sdk, zod, description, devDependencies (+24 more)

### Community 7 - "Web TS Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 8 - "API TS Config"
Cohesion: 0.18
Nodes (10): compilerOptions, esModuleInterop, module, moduleResolution, outDir, rootDir, skipLibCheck, strict (+2 more)

### Community 9 - "MCP TS Config"
Cohesion: 0.18
Nodes (10): compilerOptions, esModuleInterop, module, moduleResolution, outDir, rootDir, skipLibCheck, strict (+2 more)

### Community 10 - "Web Dev Dependencies"
Cohesion: 0.22
Nodes (9): devDependencies, eslint, eslint-config-next, tailwindcss, @tailwindcss/turbopack, @types/node, @types/react, @types/react-dom (+1 more)

### Community 11 - "Next.js App Shell"
Cohesion: 0.22
Nodes (5): next, nextConfig, geistMono, geistSans, metadata

### Community 12 - "MCP Smoke Test"
Cohesion: 0.29
Nodes (3): client, id, u

### Community 13 - "Claude Code MCP Registration"
Cohesion: 0.50
Nodes (3): PROFILE_API_URL, node, profiles

### Community 14 - "Seed Script"
Cohesion: 0.50
Nodes (3): emailFor(), Seed, SEEDS

## Knowledge Gaps
- **29 isolated node(s):** `node`, `PROFILE_API_URL`, `@types/node`, `tsx`, `typescript` (+24 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 175 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Web Profile UI` to `Web Dependencies`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `createServer()` (e.g. with `.create()` and `.delete()`) actually correct?**
  _`createServer()` has 5 INFERRED edges - model-reasoned connections that need verification._
- **What connects `node`, `PROFILE_API_URL`, `@types/node` to the rest of the system?**
  _29 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `API Server & Database` be split into smaller, more focused modules?**
  _Cohesion score 0.08292682926829269 - nodes in this community are weakly interconnected._
- **Why does `@modelcontextprotocol/sdk` connect `MCP API Client` to `MCP Smoke Test`, `MCP Server Dependencies`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `profileRoutes()` (e.g. with `.create()` and `.delete()`) actually correct?**
  _`profileRoutes()` has 5 INFERRED edges - model-reasoned connections that need verification._
- **Should `MCP Architecture (Docs)` be split into smaller, more focused modules?**
  _Cohesion score 0.06951871657754011 - nodes in this community are weakly interconnected._