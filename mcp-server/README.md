# profile-mcp-server

MCP server for the profile API. It calls `../api` over HTTP rather than touching the database, so all the API's validation still applies.

## Tools

| Tool | What it does |
|---|---|
| `search_profiles` | list / search, paginated (read-only) |
| `get_profile` | fetch one by id (read-only) |
| `create_profile` | create a profile |
| `update_profile` | change only the fields you pass, `null` clears one |
| `delete_profile` | delete. Marked destructive, so clients should ask first |

There's also a `profile://{id}` resource that returns a profile as JSON.

When the API returns an error (404, duplicate email, API down), the tool returns it as an error result with the message instead of throwing. That way the model can read what went wrong and try again. Bad arguments get rejected by the zod schemas before anything is sent to the API.

## Running

Start the API first.

```bash
npm install
npm run build

npm run start:stdio     # for clients that launch the process themselves
npm run start:http      # http://127.0.0.1:4200/mcp
npm run dev:http        # same, with reload
```

`.env` options: `PROFILE_API_URL` (default `http://localhost:4000`), `MCP_HTTP_PORT` (4200) and `MCP_HTTP_HOST` (127.0.0.1).

I picked 4200 because macOS uses port 5000 for AirPlay.

## Connecting clients

Claude Code: the repo root has a `.mcp.json`, so starting `claude` from the root picks it up. To use the HTTP version instead:

```bash
claude mcp add --transport http profiles-http http://127.0.0.1:4200/mcp
```

Claude Desktop, in `claude_desktop_config.json`:

```json
{ "mcpServers": { "profiles": { "command": "node", "args": ["/full/path/to/mcp-server/dist/stdio.js"] } } }
```

To click through the tools by hand: `npm run inspector`.

## Testing

```bash
npm run smoke:stdio
npm run smoke:http      # needs start:http running
```

Both go through every tool and the resource. They create one `smoke-<timestamp>@example.com` profile and delete it at the end.
