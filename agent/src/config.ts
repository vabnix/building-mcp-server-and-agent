try {
  process.loadEnvFile?.(new URL("../.env", import.meta.url));
} catch {
  // .env is optional
}

type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export const config = {
  mcpServerUrl: process.env.MCP_SERVER_URL ?? "http://127.0.0.1:4200/mcp",
  port: Number(process.env.AGENT_PORT ?? 4100),
  host: process.env.AGENT_HOST ?? "127.0.0.1",
  model: process.env.AGENT_MODEL ?? "claude-opus-5-5",
  effort: (process.env.AGENT_EFFORT ?? "medium") as Effort,
  corsOrigin: (process.env.CORS_ORIGIN ?? "http://localhost:3000").split(",").map((s) => s.trim()),
  /** Safety valve: max model round-trips per user turn. */
  maxIterations: 15,
};
