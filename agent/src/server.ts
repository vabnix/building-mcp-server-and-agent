// HTTP front door for the web app. Each call streams AgentEvents back as Server-Sent Events.
//   POST /api/chat                      { conversationId?, message }   -> SSE
//   POST /api/chat/:id/approval         { approved: boolean }          -> SSE (continues the paused turn)
//   GET  /health
import express, { type Request, type Response } from "express";
import { Agent, type AgentEvent, type Conversation } from "./agent.js";
import { config } from "./config.js";
import { McpToolbox } from "./mcp.js";

const tools = new McpToolbox(config.mcpServerUrl);
try {
  await tools.connect();
  console.error(`Connected to MCP server ${config.mcpServerUrl}: ${tools.toolNames.join(", ")}`);
} catch (e) {
  console.error(`Warning: MCP server not reachable at ${config.mcpServerUrl} yet (${e instanceof Error ? e.message : e}). Will retry on first request.`);
}
const agent = new Agent(tools);

const app = express();
app.use(express.json({ limit: "100kb" }));
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && config.corsOrigin.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
  if (req.method === "OPTIONS") return void res.sendStatus(204);
  next();
});

/** Opens an SSE response, runs `work`, and guarantees the stream ends with a `done`. */
async function stream(res: Response, conv: Conversation, work: (emit: (e: AgentEvent) => void) => Promise<void>) {
  if (conv.busy) {
    res.status(409).json({ error: "This conversation is still processing the previous message" });
    return;
  }
  conv.busy = true;
  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
  let done = false;
  const emit = (e: AgentEvent) => {
    if (e.type === "done") done = true;
    // If the browser went away, keep running so the conversation history stays consistent.
    if (!res.writableEnded) res.write(`data: ${JSON.stringify(e)}\n\n`);
  };
  emit({ type: "conversation", id: conv.id });
  try {
    await work(emit);
  } catch (e) {
    emit({ type: "error", message: e instanceof Error ? e.message : String(e) });
  } finally {
    if (!done) emit({ type: "done", stopReason: "error" });
    conv.busy = false;
    res.end();
  }
}

app.post("/api/chat", async (req: Request, res: Response) => {
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message || message.length > 4000) {
    res.status(400).json({ error: "message must be a non-empty string up to 4000 characters" });
    return;
  }
  const conv = agent.getOrCreate(typeof req.body?.conversationId === "string" ? req.body.conversationId : undefined);
  await stream(res, conv, (emit) => agent.send(conv, message, emit));
});

app.post("/api/chat/:id/approval", async (req: Request, res: Response) => {
  const conv = agent.get(String(req.params.id));
  if (!conv) {
    res.status(404).json({ error: "Unknown conversation" });
    return;
  }
  if (!conv.pending) {
    res.status(409).json({ error: "Nothing is waiting for approval" });
    return;
  }
  const approved = req.body?.approved === true;
  await stream(res, conv, (emit) => agent.approve(conv, approved, emit));
});

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", model: config.model, mcpServer: config.mcpServerUrl, tools: tools.toolNames });
});

app.listen(config.port, config.host, () => {
  console.error(`profile-agent on http://${config.host}:${config.port} (model ${config.model}, effort ${config.effort})`);
});
