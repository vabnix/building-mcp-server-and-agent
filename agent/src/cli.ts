// Terminal chat with the agent: `npm run chat`. Handy for testing without the web UI.
import { createInterface } from "node:readline/promises";
import { Agent, type AgentEvent } from "./agent.js";
import { config } from "./config.js";
import { McpToolbox } from "./mcp.js";

const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;
const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`;
const red = (s: string) => `\x1b[31m${s}\x1b[0m`;

const tools = new McpToolbox(config.mcpServerUrl);
await tools.connect();
const agent = new Agent(tools);
const conv = agent.getOrCreate();
const rl = createInterface({ input: process.stdin, output: process.stdout });

let awaitingApproval = false;
let thinkingShown = false;
const emit = (e: AgentEvent) => {
  switch (e.type) {
    case "thinking":
      if (!thinkingShown) process.stdout.write(dim("(thinking) "));
      thinkingShown = true;
      break;
    case "text":
      process.stdout.write(e.delta);
      break;
    case "tool_call":
      console.log(dim(`\n-> ${e.name} ${JSON.stringify(e.input)}`));
      break;
    case "tool_result":
      console.log(dim(`<- ${e.name}${e.isError ? red(" ERROR") : ""}: ${e.output.replace(/\s+/g, " ").slice(0, 160)}`));
      break;
    case "approval_required":
      awaitingApproval = true;
      for (const c of e.calls) console.log(yellow(`\nApproval needed: ${c.name} ${JSON.stringify(c.input)}`));
      break;
    case "fallback":
      console.log(dim(`\n(${e.from} declined; continuing on ${e.to})`));
      break;
    case "refusal":
      console.log(red(`\nRequest declined${e.category ? ` (${e.category})` : ""}. ${e.explanation ?? ""}`));
      break;
    case "error":
      console.log(red(`\nError: ${e.message}`));
      break;
    case "done":
      thinkingShown = false;
      process.stdout.write("\n");
      break;
  }
};

console.log(`Profile agent (${config.model}, tools: ${tools.toolNames.join(", ")}). Type "exit" to quit.\n`);
for (;;) {
  if (awaitingApproval) {
    const answer = (await rl.question(yellow("Approve? [y/N] "))).trim().toLowerCase();
    awaitingApproval = false;
    await agent.approve(conv, answer === "y" || answer === "yes", emit);
    continue;
  }
  const line = (await rl.question("\nyou> ")).trim();
  if (!line) continue;
  if (line === "exit" || line === "quit") break;
  process.stdout.write("\nagent> ");
  await agent.send(conv, line, emit);
}
rl.close();
await tools.close();
