# profile-agent

An AI agent that manages profiles from plain-English requests. It connects to the MCP server (`../mcp-server`) as an MCP client, gives Claude the server's tools, and runs the tool loop: Claude picks a tool, the agent calls it over MCP, and the result goes back to Claude until the task is done.

```
web chat panel ──SSE──▶ agent (:4100) ──MCP/HTTP──▶ mcp-server (:4200) ──▶ api (:4000)
                           └──▶ Claude API (claude-opus-5-5)
```

## How it works

- **Tool discovery:** on start it lists the MCP server's tools and passes them to Claude unchanged, so new MCP tools show up automatically.
- **Approval for destructive actions:** tools the server annotates `destructiveHint` (today: `delete_profile`) pause the turn. The UI shows Approve/Decline; sending a new message instead counts as a decline. Nothing destructive runs without a yes.
- **Streaming:** text, tool calls, tool results and approvals stream to the browser as Server-Sent Events.
- **Model settings:** Claude Opus 5.5, adaptive thinking (summaries shown as "Thinking…"), effort `medium` (`AGENT_EFFORT`), prompt caching on the stable system prompt + tools.
- **Refusals:** server-side fallback (`fallbacks: "default"`) re-runs a safety-declined request on Anthropic's recommended fallback model. If the whole chain declines, the UI shows it and the conversation is rolled back so it stays usable.
- **State:** conversations live in memory (lost on restart, capped at 200).

## Setup

You need Claude API credentials. Either:
- copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY=sk-ant-...`, or
- install the `ant` CLI and run `ant auth login` once (the SDK picks the profile up automatically).

Then start everything (each in its own terminal):

```bash
cd api        && npm run dev          # :4000
cd mcp-server && npm run dev:http     # :4200/mcp
cd agent      && npm install && npm run dev   # :4100
cd web        && npm run dev          # :3000, click "Ask AI"
```

Or chat in the terminal (needs api + mcp-server running): `npm run chat`

## Endpoints

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/api/chat` | `{ message, conversationId? }` | SSE stream of events |
| POST | `/api/chat/:id/approval` | `{ approved: boolean }` | SSE stream (continues the paused turn) |
| GET | `/health` | | model, MCP URL, tool names |

Event types: `conversation`, `text`, `thinking`, `tool_call`, `tool_result`, `approval_required`, `data_changed`, `fallback`, `refusal`, `error`, `done`.

## Config (`.env`)

| Var | Default |
|---|---|
| `ANTHROPIC_API_KEY` | (or `ant auth login`) |
| `MCP_SERVER_URL` | `http://127.0.0.1:4200/mcp` |
| `AGENT_PORT` / `AGENT_HOST` | `4100` / `127.0.0.1` |
| `AGENT_MODEL` | `claude-opus-5-5` |
| `AGENT_EFFORT` | `medium` (`low` … `max`) |
| `CORS_ORIGIN` | `http://localhost:3000` |

## Tests

`npm run test:offline` runs the agent loop against the real MCP server and API with a scripted stand-in for Claude (no API key or cost). It covers tool calls, approval pause/approve/decline, refusal rollback and history shape. It creates and deletes one `agent-offline-…@example.com` profile.

## Files

- `src/agent.ts`: agent loop, approvals, refusal handling, system prompt
- `src/mcp.ts`: MCP client: tool discovery, conversion to Claude tool format, calls
- `src/server.ts`: HTTP + SSE endpoints
- `src/cli.ts`: terminal chat
