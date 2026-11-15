#!/usr/bin/env node
// stdio transport: the MCP client (Claude Code, Claude Desktop, Inspector) spawns this process.
// stdout carries the protocol, so log ONLY to stderr.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ProfileApiClient } from "./apiClient.js";
import { config } from "./config.js";
import { createServer } from "./server.js";

const server = createServer(new ProfileApiClient(config.apiUrl));
await server.connect(new StdioServerTransport());
console.error(`profile-mcp-server (stdio) ready, using API ${config.apiUrl}`);
