#!/usr/bin/env node
// stdout is used by the protocol, so only log to stderr
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ProfileApiClient } from "./apiClient.js";
import { config } from "./config.js";
import { createServer } from "./server.js";

const server = createServer(new ProfileApiClient(config.apiUrl));
await server.connect(new StdioServerTransport());
console.error(`profile-mcp-server (stdio) ready, using API ${config.apiUrl}`);
