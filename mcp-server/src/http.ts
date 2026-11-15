// Streamable HTTP transport, stateless mode: each POST /mcp gets a fresh server + transport.
// No session state to manage, so it scales horizontally and survives restarts.
import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { Request, Response } from "express";
import { ProfileApiClient } from "./apiClient.js";
import { config } from "./config.js";
import { createServer } from "./server.js";

const api = new ProfileApiClient(config.apiUrl);
// Binding to localhost enables the SDK's DNS-rebinding protection automatically.
const app = createMcpExpressApp({ host: config.httpHost });

app.post("/mcp", async (req: Request, res: Response) => {
  const server = createServer(api);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => {
    transport.close();
    server.close();
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("MCP request failed:", err);
    if (!res.headersSent) {
      res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null });
    }
  }
});

// Stateless mode has no server-initiated streams or sessions to delete.
const methodNotAllowed = (_req: Request, res: Response) => {
  res.status(405).json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed" }, id: null });
};
app.get("/mcp", methodNotAllowed);
app.delete("/mcp", methodNotAllowed);

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

app.listen(config.httpPort, config.httpHost, () => {
  console.error(`profile-mcp-server (HTTP) on http://${config.httpHost}:${config.httpPort}/mcp, using API ${config.apiUrl}`);
});
