try {
  process.loadEnvFile?.(new URL("../.env", import.meta.url));
} catch {
  // .env is optional
}

export const config = {
  apiUrl: process.env.PROFILE_API_URL ?? "http://localhost:4000",
  httpPort: Number(process.env.MCP_HTTP_PORT ?? 4200),
  httpHost: process.env.MCP_HTTP_HOST ?? "127.0.0.1",
};
