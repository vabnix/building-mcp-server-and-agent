// Load test for the MCP server. Starts its own api + mcp server on spare ports with a
// temporary database, so it never touches api/data. Run through npm so both get built first:
//   npm run load
//   npm run load -- --scenario read,mixed --clients 1,50 --duration 10 --profiles 50000
//   npm run load:ui     same servers, but opens the MCP Inspector to run load tests by hand
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

const API_PORT = 4002;
const MCP_PORT = 4202;
const API = `http://127.0.0.1:${API_PORT}`;
const MCP = `http://127.0.0.1:${MCP_PORT}`;
const TIMEOUT_MS = 15_000;
const SCENARIOS = ["baseline", "read", "mixed", "connect"];

const { values: args } = parseArgs({
  options: {
    scenario: { type: "string", default: "all" },
    clients: { type: "string", default: "1,10,50,100,200" },
    duration: { type: "string", default: "20" },
    warmup: { type: "string", default: "5" },
    profiles: { type: "string", default: "1000" },
    ui: { type: "boolean", default: false },
  },
});

const fail = (msg: string): never => {
  console.error(msg);
  process.exit(1);
};
const positive = (name: string, v: string, min = 1) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min ? n : fail(`--${name} must be a whole number >= ${min}, got "${v}"`);
};
const scenarios = args.scenario === "all" ? SCENARIOS : args.scenario.split(",");
for (const s of scenarios) if (!SCENARIOS.includes(s)) fail(`Unknown scenario "${s}". Use: ${SCENARIOS.join(", ")}`);
const levels = args.clients.split(",").map((c) => positive("clients", c));
const duration = positive("duration", args.duration);
const warmup = positive("warmup", args.warmup, 0);
const profileCount = positive("profiles", args.profiles);

// ---- servers ----

const children: ChildProcess[] = [];
const tmp = mkdtempSync(join(tmpdir(), "mcp-load-"));
let stopping = false;
process.on("exit", () => {
  stopping = true;
  for (const c of children) c.kill();
  rmSync(tmp, { recursive: true, force: true });
});
for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => process.exit(130));

// if something else has the port, the load would go to that instead of our servers
const assertPortFree = (port: number) =>
  new Promise<void>((resolve) => {
    const probe = createServer();
    probe.once("error", () => fail(`Port ${port} is already in use`));
    probe.listen(port, "127.0.0.1", () => probe.close(() => resolve()));
  });

async function start(name: string, dir: string, entry: string, url: string, env: Record<string, string>) {
  const child = spawn(process.execPath, [entry], {
    cwd: fileURLToPath(new URL(dir, import.meta.url)),
    env: { ...process.env, ...env },
    // the api logs every request to stdout, drop it
    stdio: ["ignore", "ignore", "inherit"],
  });
  children.push(child);
  child.on("exit", (code) => {
    if (!stopping) fail(`${name} exited early (code ${code})`);
  });
  for (let i = 0; i < 100; i++) {
    const ok = await fetch(`${url}/health`).then((r) => r.ok, () => false);
    if (ok) return child.pid!;
    await sleep(100);
  }
  return fail(`${name} did not become healthy`);
}

// total cpu seconds used so far, from ps ("1:02.50", "01:02:03" or "1-01:02:03")
const cpuSeconds = (pid: number) => {
  const [time, days = "0"] = execFileSync("ps", ["-o", "time=", "-p", String(pid)], { encoding: "utf8" }).trim().split("-").reverse();
  return Number(days) * 86400 + time.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
};

// ---- operations ----

const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)];
const FIRST = ["Maya", "Liam", "Aroha", "Kenji", "Sofia", "Omar", "Ingrid", "Tunde"];
const LAST = ["Patel", "Garcia", "Ngata", "Tanaka", "Rossi", "Haddad", "Larsen", "Okafor"];
const JOBS = ["Staff Engineer", "Designer", "Product Manager", "Data Analyst", "Recruiter"];
const CITIES = ["London, UK", "Berlin, Germany", "Auckland, New Zealand", "Lagos, Nigeria", "Austin, USA"];
const TERMS = [...FIRST, ...LAST, "Engineer", "Berlin", "example.com"];

let seq = 0;
const newProfile = () => ({
  firstName: pick(FIRST),
  lastName: pick(LAST),
  email: `load-${seq++}@example.com`,
  jobTitle: pick(JOBS),
  location: pick(CITIES),
  bio: "Created by the load test.",
});

async function seed(count: number) {
  const ids: string[] = [];
  let left = count;
  const worker = async () => {
    while (left-- > 0) {
      const res = await fetch(`${API}/api/profiles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newProfile()),
      });
      if (!res.ok) throw new Error(`Seeding failed: ${res.status} ${await res.text()}`);
      ids.push(((await res.json()) as { id: string }).id);
    }
  };
  await Promise.all(Array.from({ length: 20 }, worker));
  return ids;
}

// the tool ran and returned isError, as opposed to the MCP request itself failing
class ToolError extends Error {}

type Recorder = <T>(op: string, fn: () => Promise<T>) => Promise<T | undefined>;

const connect = async () => {
  const client = new Client({ name: "load-test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${MCP}/mcp`)), { timeout: TIMEOUT_MS });
  return client;
};

const call = async (client: Client, name: string, toolArgs: Record<string, unknown>) => {
  const r = (await client.callTool({ name, arguments: toolArgs }, undefined, { timeout: TIMEOUT_MS })) as CallToolResult;
  const text = (r.content[0] as { text: string }).text;
  if (r.isError) throw new ToolError(text);
  return text;
};

const apiGet = async (id: string) => {
  const res = await fetch(`${API}/api/profiles/${id}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  const body = await res.text();
  if (!res.ok) throw new Error(`API ${res.status}: ${body}`);
};

type Step = (rec: Recorder, client: Client) => Promise<unknown>;
interface Phase {
  name: string;
  step: Step;
  // connect opens its own client per step, and baseline:api doesn't use one
  ownClient?: boolean;
}

function phasesFor(scenario: string, ids: string[]): Phase[] {
  const get: Step = (rec, c) => rec("get_profile", () => call(c, "get_profile", { id: pick(ids) }));
  const search: Step = (rec, c) => rec("search_profiles", () => call(c, "search_profiles", { query: pick(TERMS) }));

  switch (scenario) {
    case "baseline":
      return [
        { name: "baseline:api", step: (rec) => rec("GET /:id", () => apiGet(pick(ids))), ownClient: true },
        { name: "baseline:mcp", step: get },
      ];
    case "read":
      return [{ name: "read", step: (rec, c) => (Math.random() < 0.5 ? get : search)(rec, c) }];
    case "mixed":
      return [
        {
          name: "mixed",
          step: async (rec, c) => {
            const r = Math.random();
            if (r < 0.6) return search(rec, c);
            if (r < 0.85) return get(rec, c);
            if (r < 0.95) {
              return rec("update_profile", () => call(c, "update_profile", { id: pick(ids), location: pick(CITIES) }));
            }
            const created = await rec("create_profile", () => call(c, "create_profile", newProfile()));
            if (!created) return;
            const { id } = JSON.parse(created) as { id: string };
            return rec("delete_profile", () => call(c, "delete_profile", { id }));
          },
        },
      ];
    default:
      return [
        {
          name: "connect",
          ownClient: true,
          step: (rec) =>
            rec("connect+get+close", async () => {
              const c = await connect();
              try {
                await call(c, "get_profile", { id: pick(ids) });
              } finally {
                await c.close();
              }
            }),
        },
      ];
  }
}

// ---- measuring ----

const round = (n: number) => Math.round(n * 10) / 10;
const stats = (ms: number[]) => {
  const s = ms.toSorted((a, b) => a - b);
  const p = (q: number) => (s.length ? round(s[Math.max(0, Math.ceil(q * s.length) - 1)]) : null);
  return { count: s.length, p50: p(0.5), p95: p(0.95), p99: p(0.99), max: p(1) };
};

async function runPhase(phase: Phase, clients: number, pids: { api: number; mcp: number }) {
  const latencies = new Map<string, number[]>();
  const errorSamples = new Set<string>();
  let toolErrors = 0;
  let protocolErrors = 0;
  let measuring = false;
  let running = true;

  // anything that finishes after warmup counts, including calls still in flight when time is up,
  // otherwise the slowest calls would be the ones left out
  const rec: Recorder = async (op, fn) => {
    const t0 = performance.now();
    try {
      const result = await fn();
      if (measuring) {
        const list = latencies.get(op);
        if (list) list.push(performance.now() - t0);
        else latencies.set(op, [performance.now() - t0]);
      }
      return result;
    } catch (e) {
      if (measuring) {
        if (e instanceof ToolError) toolErrors++;
        else protocolErrors++;
        if (errorSamples.size < 5) errorSamples.add(String(e).slice(0, 200));
      }
      // don't spin if the server is refusing connections
      await sleep(50);
      return undefined;
    }
  };

  const pool: Client[] = [];
  if (!phase.ownClient) {
    for (let i = 0; i < clients; i += 20) {
      pool.push(...(await Promise.all(Array.from({ length: Math.min(20, clients - i) }, connect))));
    }
  }

  const loops = Array.from({ length: clients }, async (_, i) => {
    while (running) await phase.step(rec, pool[i]);
  });

  await sleep(warmup * 1000);
  const cpu0 = { api: cpuSeconds(pids.api), mcp: cpuSeconds(pids.mcp) };
  const elu0 = performance.eventLoopUtilization();
  const t0 = performance.now();
  measuring = true;
  await sleep(duration * 1000);
  running = false;
  await Promise.all(loops);
  const seconds = (performance.now() - t0) / 1000;
  const generatorBusy = performance.eventLoopUtilization(elu0).utilization;
  const cpu = (k: "api" | "mcp") => Math.round(((cpuSeconds(pids[k]) - cpu0[k]) / seconds) * 100);

  const all = stats([...latencies.values()].flat());
  const result = {
    scenario: phase.name,
    clients,
    rps: round(all.count / seconds),
    ...all,
    toolErrors,
    protocolErrors,
    apiCpuPct: cpu("api"),
    mcpCpuPct: cpu("mcp"),
    generatorBusyPct: Math.round(generatorBusy * 100),
    perTool: Object.fromEntries([...latencies].map(([op, ms]) => [op, stats(ms)])),
    errorSamples: [...errorSamples],
  };
  await Promise.all(pool.map((c) => c.close()));
  return result;
}

// ---- inspector ----

// The Inspector can't look up ids or chain calls, so give it a scenario with real ids filled in.
async function openInspector(ids: string[]) {
  const gets = ids.slice(0, 5);
  const scenario = {
    steps: [
      ...["Maya", "Engineer", "Berlin", "example.com"].map((query) => ({
        name: `search ${query}`, method: "tools/call", tool: "search_profiles", args: { query }, weight: 3,
      })),
      ...gets.map((id, i) => ({ name: `get ${i + 1}`, method: "tools/call", tool: "get_profile", args: { id }, weight: 1 })),
      {
        name: "update", method: "tools/call", tool: "update_profile",
        args: { id: ids[0], jobTitle: "Engineer {{seq}}" }, weight: 2,
      },
      {
        name: "create", method: "tools/call", tool: "create_profile",
        args: { firstName: "Load", lastName: "Test", email: "ui-{{uuid}}@example.com" }, weight: 1,
      },
    ],
  };
  console.log(`\nScenario to paste into the Load test panel:\n${JSON.stringify(scenario)}\n`);
  console.log(`A profile id for get_profile: ${ids[0]}\nCtrl+C stops everything and deletes the temporary database.\n`);

  const inspector = spawn(
    "npx",
    ["-y", "@modelcontextprotocol/inspector@2.19.0", "--web", "--server-url", `${MCP}/mcp`, "--transport", "http"],
    { stdio: "inherit" }
  );
  children.push(inspector);
  inspector.on("exit", (code) => process.exit(code ?? 0));
  await new Promise(() => {});
}

// ---- main ----

await assertPortFree(API_PORT);
await assertPortFree(MCP_PORT);
const pids = {
  api: await start("api", "../../api", "dist/server.js", API, {
    PORT: String(API_PORT),
    HOST: "127.0.0.1",
    DB_PATH: join(tmp, "load.db"),
  }),
  mcp: await start("mcp-server", "..", "dist/http.js", MCP, {
    PROFILE_API_URL: API,
    MCP_HTTP_PORT: String(MCP_PORT),
    MCP_HTTP_HOST: "127.0.0.1",
  }),
};

console.log(`Seeding ${profileCount} profiles...`);
const ids = await seed(profileCount);

if (args.ui) await openInspector(ids);

const results: Awaited<ReturnType<typeof runPhase>>[] = [];
for (const scenario of scenarios) {
  for (const phase of phasesFor(scenario, ids)) {
    for (const clients of levels) {
      const r = await runPhase(phase, clients, pids);
      results.push(r);
      console.log(
        `${r.scenario.padEnd(13)} clients=${String(clients).padEnd(4)} ${r.rps} req/s  p95=${r.p95}ms  errors=${r.toolErrors + r.protocolErrors}`
      );
      for (const e of r.errorSamples) console.log(`    ${e}`);
    }
  }
}

console.table(
  results.map((r) => ({
    scenario: r.scenario,
    clients: r.clients,
    "req/s": r.rps,
    p50: r.p50,
    p95: r.p95,
    p99: r.p99,
    "tool err": r.toolErrors,
    "mcp err": r.protocolErrors,
    "api cpu%": r.apiCpuPct,
    "mcp cpu%": r.mcpCpuPct,
    "loadgen %": r.generatorBusyPct,
  }))
);
console.log("Latency in ms. If loadgen % is near 100, this script was a limit too and the servers could do more.");

const outDir = fileURLToPath(new URL("../load-results/", import.meta.url));
mkdirSync(outDir, { recursive: true });
const file = join(outDir, `${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
writeFileSync(file, JSON.stringify({ node: process.version, profiles: profileCount, duration, warmup, results }, null, 2));
console.log(`Saved ${file}`);
process.exit(0);
