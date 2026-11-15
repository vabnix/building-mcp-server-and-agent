import Anthropic from "@anthropic-ai/sdk";
import { randomUUID } from "node:crypto";
import { config } from "./config.js";
import type { McpToolbox } from "./mcp.js";

export type AgentEvent =
  | { type: "conversation"; id: string }
  | { type: "text"; delta: string }
  | { type: "thinking"; delta: string }
  | { type: "tool_call"; id: string; name: string; input: unknown }
  | { type: "tool_result"; id: string; name: string; isError: boolean; output: string }
  | { type: "approval_required"; calls: { id: string; name: string; input: unknown }[] }
  | { type: "data_changed" }
  | { type: "fallback"; from: string; to: string }
  | { type: "refusal"; category: string | null; explanation: string | null }
  | { type: "error"; message: string }
  | { type: "done"; stopReason: string };

export type Emit = (e: AgentEvent) => void;

// keep this static (no dates etc.) so it stays cached with the tools
const SYSTEM = `You are a profile management assistant. You manage user profiles through the provided tools, which call a Profile Management API.

How to work:
- Profiles are identified by UUID. Use search_profiles to find the right profile before getting, updating or deleting it. Never invent an ID.
- If a request matches several profiles and it is unclear which one is meant, ask the user instead of guessing.
- When asked to change or delete several profiles, handle each one, then report what you did.
- Deleting is permanent. The app automatically asks the user to approve every delete_profile call, so call it directly once the user has clearly asked for a deletion; do not ask for confirmation in text as well.
- If a tool returns an error (for example a duplicate email), explain it plainly and suggest a fix; do not retry with made-up data.

Reply in plain text without Markdown (no **bold**, headings or tables). Keep answers short; use simple "- " lists when listing several profiles, with name, job title and location.`;

interface PendingApproval {
  calls: Anthropic.Beta.BetaToolUseBlock[];
}

export class Conversation {
  readonly id = randomUUID();
  messages: Anthropic.Beta.BetaMessageParam[] = [];
  pending: PendingApproval | null = null;
  busy = false;
  lastUsed = Date.now();
}

export class Agent {
  private conversations = new Map<string, Conversation>();

  // client is a param so tests can pass in a fake
  constructor(
    private tools: McpToolbox,
    private client: Pick<Anthropic, "beta"> = new Anthropic()
  ) {}

  getOrCreate(id?: string): Conversation {
    const existing = id ? this.conversations.get(id) : undefined;
    if (existing) return existing;
    const conv = new Conversation();
    this.conversations.set(conv.id, conv);
    // don't keep conversations around forever
    if (this.conversations.size > 200) {
      const oldest = [...this.conversations.values()].sort((a, b) => a.lastUsed - b.lastUsed)[0];
      this.conversations.delete(oldest.id);
    }
    return conv;
  }

  get(id: string) {
    return this.conversations.get(id);
  }

  async send(conv: Conversation, text: string, emit: Emit) {
    if (conv.pending) {
      // user typed something instead of approving, treat it as a no
      this.resolvePending(conv, false);
    }
    // take the snapshot before adding the message so a failed turn removes it too
    const snapshot = conv.messages.slice();
    const last = conv.messages[conv.messages.length - 1];
    if (last?.role === "user" && Array.isArray(last.content)) {
      // last message is tool results, so add the text there instead of sending two user
      // messages in a row. copy instead of mutating, the snapshot still points at it
      conv.messages[conv.messages.length - 1] = { role: "user", content: [...last.content, { type: "text", text }] };
    } else {
      conv.messages.push({ role: "user", content: text });
    }
    await this.runTurn(conv, emit, snapshot);
  }

  async approve(conv: Conversation, approved: boolean, emit: Emit) {
    if (!conv.pending) throw new Error("Nothing is waiting for approval in this conversation");
    const calls = conv.pending.calls;
    conv.pending = null;
    const results = await this.executeCalls(calls, approved, emit);
    conv.messages.push({ role: "user", content: results });
    // tool results have to stay in history, so roll back to after them
    await this.runTurn(conv, emit, conv.messages.slice());
  }

  private resolvePending(conv: Conversation, approved: boolean) {
    if (!conv.pending) return;
    // still need a tool_result for every tool_use, even though nothing ran
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = conv.pending.calls.map((c) => ({
      type: "tool_result",
      tool_use_id: c.id,
      is_error: true,
      content: approved ? "Not executed." : "The user did not approve this action, so it was not executed.",
    }));
    conv.messages.push({ role: "user", content: results });
    conv.pending = null;
  }

  private async runTurn(conv: Conversation, emit: Emit, snapshot: Anthropic.Beta.BetaMessageParam[]) {
    conv.lastUsed = Date.now();
    const rollback = () => {
      conv.messages = snapshot;
      conv.pending = null;
    };
    let jsonRetries = 0;

    for (let i = 0; i < config.maxIterations; i++) {
      const stream = this.client.beta.messages.stream({
        model: config.model,
        max_tokens: 32000,
        system: SYSTEM,
        tools: this.tools.anthropicTools,
        messages: conv.messages,
        thinking: { type: "adaptive", display: "summarized" },
        output_config: { effort: config.effort },
        cache_control: { type: "ephemeral" },
        // if the model refuses, the API retries on a fallback model
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      });
      stream.on("text", (delta) => emit({ type: "text", delta }));
      stream.on("thinking", (delta) => emit({ type: "thinking", delta }));

      let message: Anthropic.Beta.BetaMessage;
      try {
        message = await stream.finalMessage();
        jsonRetries = 0;
      } catch (err) {
        // eager input streaming can give us broken tool JSON - retry that, but not real API errors
        if (err instanceof Anthropic.APIError || jsonRetries++ >= 2) {
          rollback();
          emit({ type: "error", message: describeError(err) });
          return;
        }
        continue;
      }

      for (const b of message.content) {
        if (b.type === "fallback") emit({ type: "fallback", from: b.from.model, to: b.to.model });
      }

      if (message.stop_reason === "refusal") {
        rollback();
        emit({
          type: "refusal",
          category: message.stop_details?.category ?? null,
          explanation: message.stop_details?.explanation ?? null,
        });
        return;
      }

      const content = echoableContent(message.content);
      const toolUses = content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");

      if (message.stop_reason === "pause_turn") {
        conv.messages.push({ role: "assistant", content });
        continue;
      }
      if (toolUses.length === 0) {
        conv.messages.push({ role: "assistant", content });
        emit({ type: "done", stopReason: message.stop_reason ?? "end_turn" });
        return;
      }
      if (message.stop_reason === "max_tokens") {
        // tool input got cut off, don't run it
        rollback();
        emit({ type: "error", message: "The response was cut off (max_tokens) in the middle of a tool call. Please try again." });
        return;
      }

      conv.messages.push({ role: "assistant", content });
      for (const t of toolUses) emit({ type: "tool_call", id: t.id, name: t.name, input: t.input });

      const needsApproval = toolUses.filter((t) => this.tools.isDestructive(t.name));
      if (needsApproval.length > 0) {
        conv.pending = { calls: toolUses };
        emit({ type: "approval_required", calls: needsApproval.map((t) => ({ id: t.id, name: t.name, input: t.input })) });
        emit({ type: "done", stopReason: "awaiting_approval" });
        return;
      }

      const results = await this.executeCalls(toolUses, true, emit);
      conv.messages.push({ role: "user", content: results });
    }

    emit({ type: "error", message: `Stopped after ${config.maxIterations} steps without finishing.` });
    emit({ type: "done", stopReason: "max_iterations" });
  }

  private async executeCalls(calls: Anthropic.Beta.BetaToolUseBlock[], approved: boolean, emit: Emit) {
    let changed = false;
    const results = await Promise.all(
      calls.map(async (call): Promise<Anthropic.Beta.BetaToolResultBlockParam> => {
        if (this.tools.isDestructive(call.name) && !approved) {
          const text = "The user declined this action, so it was not executed.";
          emit({ type: "tool_result", id: call.id, name: call.name, isError: true, output: text });
          return { type: "tool_result", tool_use_id: call.id, is_error: true, content: text };
        }
        const r = await this.tools.call(call.name, call.input);
        if (!r.isError && this.tools.isMutating(call.name)) changed = true;
        emit({ type: "tool_result", id: call.id, name: call.name, isError: r.isError, output: r.text });
        return { type: "tool_result", tool_use_id: call.id, is_error: r.isError, content: r.text };
      })
    );
    if (changed) emit({ type: "data_changed" });
    return results;
  }
}

// after a fallback mid-response, thinking/tool_use blocks from before the fallback block can't be sent back
function echoableContent(content: Anthropic.Beta.BetaContentBlock[]): Anthropic.Beta.BetaContentBlock[] {
  const boundary = content.map((b) => b.type).lastIndexOf("fallback");
  if (boundary <= 0) return content;
  const drop = new Set(["thinking", "redacted_thinking", "tool_use"]);
  return content.filter((b, i) => i >= boundary || !drop.has(b.type));
}

function describeError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) {
    return "Claude API authentication failed. Set ANTHROPIC_API_KEY in agent/.env or run `ant auth login`.";
  }
  if (err instanceof Anthropic.RateLimitError) return "Claude API rate limit reached. Wait a moment and try again.";
  if (err instanceof Anthropic.APIConnectionError) return "Could not reach the Claude API. Check your network connection.";
  if (err instanceof Anthropic.APIError) return `Claude API error ${err.status ?? ""}: ${err.message}`;
  if (err instanceof Error && /credential|api key|apiKey|authToken/i.test(err.message)) {
    return "No Claude credentials found. Set ANTHROPIC_API_KEY in agent/.env or run `ant auth login`.";
  }
  return err instanceof Error ? err.message : String(err);
}
