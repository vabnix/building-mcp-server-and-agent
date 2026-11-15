// End-to-end smoke test: connects as an MCP client and exercises every tool + the resource.
// Usage: npx tsx scripts/smoke-test.ts stdio
//        npx tsx scripts/smoke-test.ts http [http://127.0.0.1:4200/mcp]
// Requires the Profile API to be running. Creates and then deletes a test profile.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

const mode = process.argv[2] ?? "stdio";
const transport =
  mode === "http"
    ? new StreamableHTTPClientTransport(new URL(process.argv[3] ?? "http://127.0.0.1:4200/mcp"))
    : new StdioClientTransport({ command: "npx", args: ["tsx", "src/stdio.ts"], stderr: "inherit" });

const client = new Client({ name: "smoke-test", version: "1.0.0" });
await client.connect(transport);

let failures = 0;
const check = (label: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};
const call = async (name: string, args: Record<string, unknown>) =>
  (await client.callTool({ name, arguments: args })) as CallToolResult;
const text = (r: CallToolResult) => (r.content[0] as { text: string }).text;

const { tools } = await client.listTools();
check("lists 5 tools", tools.length === 5, tools.map((t) => t.name).join(", "));
check(
  "delete_profile marked destructive",
  tools.find((t) => t.name === "delete_profile")?.annotations?.destructiveHint === true
);

const email = `smoke-${Date.now()}@example.com`;
const created = await call("create_profile", { firstName: "Smoke", lastName: "Test", email, jobTitle: "QA" });
check("create_profile", !created.isError, text(created).slice(0, 60));
const id = JSON.parse(text(created)).id as string;

const dup = await call("create_profile", { firstName: "X", lastName: "Y", email: email.toUpperCase() });
check("duplicate email -> tool error 409", dup.isError === true && text(dup).includes("409"), text(dup));

const found = await call("search_profiles", { query: "smoke-" });
check("search_profiles finds it", JSON.parse(text(found)).items.some((p: { id: string }) => p.id === id));

const updated = await call("update_profile", { id, location: "Berlin", jobTitle: null });
const u = JSON.parse(text(updated));
check("update_profile (set + clear)", u.location === "Berlin" && u.jobTitle === null);

const empty = await call("update_profile", { id });
check("update with no fields -> tool error", empty.isError === true);

const bad = await call("get_profile", { id: "not-a-uuid" });
check("invalid id rejected by schema", bad.isError === true, text(bad).slice(0, 80));

const res = await client.readResource({ uri: `profile://${id}` });
check("read profile:// resource", (res.contents[0] as { text: string }).text.includes(email));

const del = await call("delete_profile", { id });
check("delete_profile", !del.isError, text(del));
const gone = await call("get_profile", { id });
check("get after delete -> 404", gone.isError === true && text(gone).includes("404"));

await client.close();
console.log(failures ? `\n${failures} check(s) failed` : `\nAll checks passed (${mode})`);
process.exit(failures ? 1 : 0);
