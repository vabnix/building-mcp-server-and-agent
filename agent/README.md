# profile-agent

Lets you manage profiles by just asking, e.g. "move Lena Schmidt to Hamburg" or "who works in Westlake?".

It connects to the MCP server, hands its tools to Claude (Opus 5.5), and runs the tool loop. Claude picks a tool, the agent calls it over MCP, and the result goes back to Claude until it's done. The web app's "Ask AI" panel talks to it over SSE.

```
web chat ──▶ agent (4100) ──▶ mcp-server (4200) ──▶ api (4000)
                 └──▶ Claude
```

A few things worth knowing:

- Tools come from the MCP server at startup, so a new tool there shows up here without code changes.
- Anything the server marks as destructive (right now just `delete_profile`) waits for you to click Approve. If you type a new message instead, that counts as a no.
- If Claude refuses something, the request gets retried on a fallback model. If that refuses too, the chat says so and the conversation is rolled back so you can keep going.
- Conversations are only kept in memory, so restarting the agent clears them.

## Setup

Credentials: run `ant auth login` once, or copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY`.

Start the api and mcp-server (`npm run dev:http`), then:

```bash
npm install
npm run dev      # http://127.0.0.1:4100
npm run chat     # or chat from the terminal instead
```

Other `.env` options: `MCP_SERVER_URL`, `AGENT_PORT`, `AGENT_HOST`, `AGENT_MODEL` (default `claude-opus-5-5`), `AGENT_EFFORT` (default `medium`) and `CORS_ORIGIN`.

## Endpoints

- `POST /api/chat` with `{ message, conversationId? }`
- `POST /api/chat/:id/approval` with `{ approved: true | false }`
- `GET /health`

Both POSTs stream events back as SSE: `conversation`, `text`, `thinking`, `tool_call`, `tool_result`, `approval_required`, `data_changed`, `fallback`, `refusal`, `error` and `done`.

## Tests

`npm run test:offline` swaps Claude for a scripted fake and runs the loop against the real MCP server and API. It covers tool calls, approve/decline, refusal rollback, and checks that the history stays valid. No API key needed. It creates and removes one test profile.
