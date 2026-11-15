// MCP client side of the agent: discovers the MCP server's tools and executes calls against it.
import type Anthropic from "@anthropic-ai/sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { CallToolResult, Tool as McpTool } from "@modelcontextprotocol/sdk/types.js";

export interface ToolOutcome {
  text: string;
  isError: boolean;
}

export class McpToolbox {
  private client: Client | null = null;
  private mcpTools: McpTool[] = [];

  constructor(private url: string) {}

  /** (Re)connects and refreshes the tool list. The server is stateless, so reconnecting is cheap. */
  async connect(): Promise<void> {
    await this.client?.close().catch(() => {});
    const client = new Client({ name: "profile-agent", version: "1.0.0" });
    await client.connect(new StreamableHTTPClientTransport(new URL(this.url)));
    this.mcpTools = (await client.listTools()).tools;
    this.client = client;
  }

  /** Tool definitions in Claude API format. Order follows the server, so it is stable (good for prompt caching). */
  get anthropicTools(): Anthropic.Beta.BetaTool[] {
    return this.mcpTools.map((t) => {
      const { $schema: _ignored, ...schema } = t.inputSchema as Record<string, unknown>;
      return {
        name: t.name,
        description: t.description ?? t.title ?? t.name,
        input_schema: schema as Anthropic.Beta.BetaTool.InputSchema,
        // Stream tool inputs as they are generated. The API no longer validates them,
        // but the MCP server validates every call against its zod schema.
        eager_input_streaming: true,
      };
    });
  }

  get toolNames(): string[] {
    return this.mcpTools.map((t) => t.name);
  }

  /** Tools the server marks destructive need human approval before they run. */
  isDestructive(name: string): boolean {
    return this.mcpTools.find((t) => t.name === name)?.annotations?.destructiveHint === true;
  }

  /** Tools that may change data (used to tell the UI to refresh). */
  isMutating(name: string): boolean {
    return this.mcpTools.find((t) => t.name === name)?.annotations?.readOnlyHint !== true;
  }

  async call(name: string, args: unknown): Promise<ToolOutcome> {
    if (!this.toolNames.includes(name)) return { text: `Unknown tool: ${name}`, isError: true };
    const input = (args && typeof args === "object" ? args : {}) as Record<string, unknown>;
    try {
      return this.toOutcome(await this.invoke(name, input));
    } catch {
      // Connection may have dropped (e.g. MCP server restarted): reconnect once and retry.
      try {
        await this.connect();
        return this.toOutcome(await this.invoke(name, input));
      } catch (e) {
        return { text: `MCP server error: ${e instanceof Error ? e.message : String(e)}`, isError: true };
      }
    }
  }

  async close() {
    await this.client?.close().catch(() => {});
  }

  private async invoke(name: string, args: Record<string, unknown>) {
    if (!this.client) await this.connect();
    return (await this.client!.callTool({ name, arguments: args })) as CallToolResult;
  }

  private toOutcome(r: CallToolResult): ToolOutcome {
    const text = r.content
      .map((c) => (c.type === "text" ? c.text : `[${c.type} content]`))
      .join("\n");
    return { text: text || "(empty result)", isError: r.isError === true };
  }
}
