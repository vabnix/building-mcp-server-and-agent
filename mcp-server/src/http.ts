// stateless - new server + transport per request, no sessions to track
import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { Request, Response } from "express";
import { ProfileApiClient } from "./apiClient.js";
import { config } from "./config.js";
import { createServer } from "./server.js";

const api = new ProfileApiClient(config.apiUrl);
// binding to localhost turns on the SDK's dns rebinding protection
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
