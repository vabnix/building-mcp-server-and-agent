// Offline test of the agent loop: Claude is replaced by a scripted fake, while the MCP server
// and Profile API are real. Verifies the tool loop, approval pause/approve/decline and refusal rollback.
// Needs: API on :4000 and MCP HTTP server on :4200. Creates and deletes one test profile.
import type Anthropic from "@anthropic-ai/sdk";
import { Agent, type AgentEvent } from "../src/agent.js";
import { McpToolbox } from "../src/mcp.js";

type Block = Anthropic.Beta.BetaContentBlock;
let script: ((req: { messages: Anthropic.Beta.BetaMessageParam[] }) => { content: Block[]; stop_reason: string })[] = [];
const requests: Anthropic.Beta.BetaMessageParam[][] = [];

const fakeClient = {
  beta: {
    messages: {
      stream(req: { messages: Anthropic.Beta.BetaMessageParam[] }) {
        requests.push(structuredClone(req.messages));
        const step = script.shift();
        if (!step) throw new Error("script exhausted");
        const msg = { id: "msg_x", type: "message", role: "assistant", model: "fake", stop_details: null, ...step(req) };
        const listeners: Record<string, ((d: string) => void)[]> = {};
        return {
          on(ev: string, fn: (d: string) => void) {
            (listeners[ev] ??= []).push(fn);
            return this;
          },
          async finalMessage() {
            for (const b of msg.content) if (b.type === "text") listeners.text?.forEach((f) => f(b.text));
            return msg;
          },
        };
      },
    },
  },
} as unknown as Pick<Anthropic, "beta">;

const text = (t: string) => ({ type: "text", text: t, citations: null }) as Block;
const toolUse = (id: string, name: string, input: unknown) => ({ type: "tool_use", id, name, input }) as Block;
const lastToolResult = (req: { messages: Anthropic.Beta.BetaMessageParam[] }) => {
  const m = req.messages[req.messages.length - 1];
  return (m.content as Anthropic.Beta.BetaToolResultBlockParam[])[0];
};

let failures = 0;
const check = (label: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};

const API = "http://localhost:4000/api/profiles";
const email = `agent-offline-${Date.now()}@example.com`;
const created = await (await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ firstName: "Offline", lastName: "Tester", email }) })).json();

const tools = new McpToolbox("http://127.0.0.1:4200/mcp");
await tools.connect();
const agent = new Agent(tools, fakeClient);
const conv = agent.getOrCreate();
let events: AgentEvent[] = [];
const emit = (e: AgentEvent) => events.push(e);

// Turn 1: search -> delete (pauses for approval)
let foundId = "";
script = [
  () => ({ content: [toolUse("t1", "search_profiles", { query: email })], stop_reason: "tool_use" }),
  (req) => {
    foundId = JSON.parse(String(lastToolResult(req).content)).items[0]?.id;
    return { content: [text("Deleting it."), toolUse("t2", "delete_profile", { id: foundId })], stop_reason: "tool_use" };
  },
];
await agent.send(conv, "delete the offline tester", emit);
check("search ran through MCP and found the profile", foundId === created.id);
check("delete paused for approval", events.some((e) => e.type === "approval_required") && conv.pending !== null);
check("profile still exists before approval", (await fetch(`${API}/${created.id}`)).status === 200);

// Decline first via a new message: the pending call gets a 'declined' tool_result
script = [
  (req) => {
    // Last message is one user turn: [tool_result(declined), text]
    const last = req.messages[req.messages.length - 1];
    const r = (last.content as Anthropic.Beta.BetaToolResultBlockParam[])[0];
    return { content: [text(r.is_error && String(r.content).includes("did not approve") ? "OK, not deleted." : "WRONG")], stop_reason: "end_turn" };
  },
];
events = [];
await agent.send(conv, "actually, never mind", emit);
check("typing instead of approving declines the delete", events.some((e) => e.type === "text" && e.delta === "OK, not deleted."));
check("profile survived the decline", (await fetch(`${API}/${created.id}`)).status === 200);

// Turn 3: delete again, then approve
script = [
  () => ({ content: [toolUse("t3", "delete_profile", { id: created.id })], stop_reason: "tool_use" }),
  (req) => ({ content: [text(lastToolResult(req).is_error ? "failed" : "Deleted.")], stop_reason: "end_turn" }),
];
events = [];
await agent.send(conv, "ok delete it now", emit);
await agent.approve(conv, true, emit);
check("approved delete executed", (await fetch(`${API}/${created.id}`)).status === 404);
check("data_changed emitted after delete", events.some((e) => e.type === "data_changed"));
check("final reply streamed", events.some((e) => e.type === "text" && e.delta === "Deleted."));

// Refusal rolls back the turn
const before = conv.messages.length;
script = [() => ({ content: [], stop_reason: "refusal" })];
events = [];
await agent.send(conv, "something that gets declined", emit);
check("refusal reported", events.some((e) => e.type === "refusal"));
check("refusal rolled history back", conv.messages.length === before, `${before} -> ${conv.messages.length}`);

// History stays well-formed: every tool_use is answered by a tool_result in the next message
let wellFormed = true;
conv.messages.forEach((m, i) => {
  if (m.role !== "assistant" || typeof m.content === "string") return;
  const ids = (m.content as Block[]).filter((b) => b.type === "tool_use").map((b) => (b as Anthropic.Beta.BetaToolUseBlock).id);
  const next = conv.messages[i + 1];
  const answered = new Set(Array.isArray(next?.content) ? (next.content as Anthropic.Beta.BetaToolResultBlockParam[]).map((r) => r.tool_use_id) : []);
  if (ids.some((id) => !answered.has(id))) wellFormed = false;
});
check("every tool_use has a matching tool_result", wellFormed);
check("roles alternate user/assistant", conv.messages.every((m, i) => i === 0 || m.role !== conv.messages[i - 1].role));

await tools.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nAll offline checks passed");
process.exit(failures ? 1 : 0);
