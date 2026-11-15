export const AGENT_URL = (process.env.NEXT_PUBLIC_AGENT_URL ?? "http://localhost:4100").replace(/\/$/, "");

/** Mirrors AgentEvent in agent/src/agent.ts. */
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

/** POSTs to the agent and calls onEvent for each Server-Sent Event in the streamed response. */
async function streamEvents(path: string, body: unknown, onEvent: (e: AgentEvent) => void) {
  let res: Response;
  try {
    res = await fetch(`${AGENT_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    onEvent({ type: "error", message: `Cannot reach the agent at ${AGENT_URL}. Is it running?` });
    onEvent({ type: "done", stopReason: "error" });
    return;
  }
  if (!res.ok || !res.body) {
    const err = (await res.json().catch(() => null)) as { error?: string } | null;
    onEvent({ type: "error", message: err?.error ?? `Agent returned ${res.status}` });
    onEvent({ type: "done", stopReason: "error" });
    return;
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let sep: number;
    while ((sep = buffer.indexOf("\n\n")) !== -1) {
      const frame = buffer.slice(0, sep);
      buffer = buffer.slice(sep + 2);
      const data = frame
        .split("\n")
        .filter((l) => l.startsWith("data: "))
        .map((l) => l.slice(6))
        .join("\n");
      if (data) onEvent(JSON.parse(data) as AgentEvent);
    }
  }
}

export const agentApi = {
  send: (message: string, conversationId: string | null, onEvent: (e: AgentEvent) => void) =>
    streamEvents("/api/chat", { message, conversationId }, onEvent),
  approve: (conversationId: string, approved: boolean, onEvent: (e: AgentEvent) => void) =>
    streamEvents(`/api/chat/${conversationId}/approval`, { approved }, onEvent),
};
