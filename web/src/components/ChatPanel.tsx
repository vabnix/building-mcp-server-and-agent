"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { agentApi, type AgentEvent } from "@/lib/agent";

interface ToolItem {
  id: string;
  name: string;
  input: unknown;
  output?: string;
  isError?: boolean;
}

type Item =
  | { kind: "user"; text: string }
  | { kind: "assistant"; text: string; thinking: boolean }
  | { kind: "tool"; tool: ToolItem }
  | { kind: "approval"; calls: { id: string; name: string; input: unknown }[]; decided?: boolean }
  | { kind: "notice"; text: string; tone: "error" | "info" };

const EXAMPLES = [
  "Who works in Westlake?",
  "List all security engineers",
  "Move Lena Schmidt to Hamburg",
  "Delete the profile for Yuki Sato",
];

function ToolCard({ tool }: { tool: ToolItem }) {
  const [open, setOpen] = useState(false);
  const status = tool.output === undefined ? "running…" : tool.isError ? "error" : "done";
  return (
    <div className="rounded-md border border-zinc-200 bg-zinc-50 text-xs dark:border-zinc-800 dark:bg-zinc-900">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left">
        <span className="font-mono font-medium text-indigo-600 dark:text-indigo-400">{tool.name}</span>
        <span className="truncate font-mono text-zinc-500">{JSON.stringify(tool.input)}</span>
        <span className={`ml-auto shrink-0 ${tool.isError ? "text-red-600 dark:text-red-400" : "text-zinc-400"}`}>{status}</span>
      </button>
      {open && tool.output !== undefined && (
        <pre className="max-h-48 overflow-auto border-t border-zinc-200 px-2.5 py-1.5 font-mono whitespace-pre-wrap text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
          {tool.output}
        </pre>
      )}
    </div>
  );
}

export function ChatPanel({ onDataChanged, onClose }: { onDataChanged: () => void; onClose: () => void }) {
  const [items, setItems] = useState<Item[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [items]);

  /** Applies one streamed event to the transcript. */
  function handle(e: AgentEvent) {
    switch (e.type) {
      case "conversation":
        setConversationId(e.id);
        break;
      case "thinking":
      case "text":
        setItems((prev) => {
          const last = prev[prev.length - 1];
          const base = last?.kind === "assistant" ? last : { kind: "assistant" as const, text: "", thinking: false };
          const next = e.type === "text" ? { ...base, text: base.text + e.delta, thinking: false } : { ...base, thinking: base.text === "" };
          return last?.kind === "assistant" ? [...prev.slice(0, -1), next] : [...prev, next];
        });
        break;
      case "tool_call":
        setItems((prev) => [
          ...prev.filter((it) => !(it.kind === "assistant" && it.text === "")),
          { kind: "tool", tool: { id: e.id, name: e.name, input: e.input } },
        ]);
        break;
      case "tool_result":
        setItems((prev) =>
          prev.map((it) => (it.kind === "tool" && it.tool.id === e.id ? { kind: "tool", tool: { ...it.tool, output: e.output, isError: e.isError } } : it))
        );
        break;
      case "approval_required":
        setItems((prev) => [...prev, { kind: "approval", calls: e.calls }]);
        break;
      case "data_changed":
        onDataChanged();
        break;
      case "fallback":
        setItems((prev) => [...prev, { kind: "notice", tone: "info", text: `${e.from} declined; continued on ${e.to}.` }]);
        break;
      case "refusal":
        setItems((prev) => [
          ...prev,
          { kind: "notice", tone: "error", text: `The request was declined${e.category ? ` (${e.category})` : ""}. ${e.explanation ?? "Try rephrasing it."}` },
        ]);
        break;
      case "error":
        setItems((prev) => [...prev, { kind: "notice", tone: "error", text: e.message }]);
        break;
      case "done":
        // Drop an empty assistant bubble (e.g. thinking-only before an error).
        setItems((prev) => prev.filter((it) => !(it.kind === "assistant" && it.text === "")));
        break;
    }
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setInput("");
    setBusy(true);
    // Typing while an approval is pending counts as declining it (the agent does the same).
    setItems((prev) => [...prev.map((it) => (it.kind === "approval" && !it.decided ? { ...it, decided: true } : it)), { kind: "user", text: message }]);
    await agentApi.send(message, conversationId, handle);
    setBusy(false);
  }

  async function decide(index: number, approved: boolean) {
    if (!conversationId || busy) return;
    setBusy(true);
    setItems((prev) => prev.map((it, i) => (i === index && it.kind === "approval" ? { ...it, decided: true } : it)));
    setItems((prev) => [...prev, { kind: "notice", tone: "info", text: approved ? "Approved." : "Declined." }]);
    await agentApi.approve(conversationId, approved, handle);
    setBusy(false);
  }

  function reset() {
    setItems([]);
    setConversationId(null);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    send(input);
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <div>
          <h2 className="font-semibold">Profile assistant</h2>
          <p className="text-xs text-zinc-500">Uses the MCP tools to search and edit profiles</p>
        </div>
        <div className="flex gap-1">
          <button onClick={reset} disabled={busy} className="rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-800">
            New chat
          </button>
          <button onClick={onClose} aria-label="Close assistant" className="rounded px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            ✕
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm">
        {items.length === 0 && (
          <div className="space-y-2">
            <p className="text-zinc-500">Ask in plain English. Try:</p>
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                onClick={() => send(ex)}
                className="block w-full rounded-md border border-zinc-200 px-3 py-2 text-left hover:border-indigo-400 dark:border-zinc-800"
              >
                {ex}
              </button>
            ))}
          </div>
        )}

        {items.map((it, i) => {
          switch (it.kind) {
            case "user":
              return (
                <div key={i} className="ml-8 rounded-lg bg-indigo-600 px-3 py-2 whitespace-pre-wrap text-white">
                  {it.text}
                </div>
              );
            case "assistant":
              return (
                <div key={i} className="mr-4 whitespace-pre-wrap">
                  {it.thinking && !it.text ? <span className="animate-pulse text-zinc-400">Thinking…</span> : it.text}
                </div>
              );
            case "tool":
              return <ToolCard key={i} tool={it.tool} />;
            case "approval":
              return (
                <div key={i} className="rounded-md border border-amber-300 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/40">
                  <p className="mb-1 font-medium text-amber-900 dark:text-amber-200">Approval needed</p>
                  {it.calls.map((c) => (
                    <p key={c.id} className="font-mono text-xs text-amber-900 dark:text-amber-200">
                      {c.name} {JSON.stringify(c.input)}
                    </p>
                  ))}
                  {!it.decided && (
                    <div className="mt-2 flex gap-2">
                      <button onClick={() => decide(i, true)} disabled={busy} className="rounded bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-50">
                        Approve
                      </button>
                      <button onClick={() => decide(i, false)} disabled={busy} className="rounded border border-zinc-300 px-3 py-1 text-xs dark:border-zinc-700">
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              );
            case "notice":
              return (
                <p key={i} className={`text-xs ${it.tone === "error" ? "text-red-600 dark:text-red-400" : "text-zinc-500"}`}>
                  {it.text}
                </p>
              );
          }
        })}
        {busy && items[items.length - 1]?.kind !== "assistant" && <p className="animate-pulse text-xs text-zinc-400">Working…</p>}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={onSubmit} className="flex gap-2 border-t border-zinc-200 p-3 dark:border-zinc-800">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about profiles…"
          maxLength={4000}
          className="flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900"
        />
        <button type="submit" disabled={busy || !input.trim()} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50">
          Send
        </button>
      </form>
    </div>
  );
}
