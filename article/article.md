# My MCP Server Was Fast. Then I Gave It 50,000 Rows.

### How I load tested Model Context Protocol tools on my laptop, and why my first guess about the bottleneck was wrong

![Bar chart: 4,212 calls per second with 1,000 rows, 98 calls per second with 50,000 rows](images/cover.png)
*Same server, same code, same 50 clients. Only the table got bigger.*

With 1,000 profiles in the database, my MCP server handled 4,212 tool calls per second. With 50,000, it handled 98.

I hadn't changed a line of code. And the part I expected to be slow was nearly idle while it happened.

Most MCP tutorials stop when the tool returns the right answer once. But an agent doesn't call a tool once. It searches, reads, searches again, and it does that for every user at the same time. So I wanted to know what happens when a lot of calls arrive together, and I wanted to find out without paying for a single model token.

## The setup

I've been learning MCP by building a small profile manager end to end: a Fastify API on SQLite, an MCP server that exposes it as five tools, and a Claude agent that uses those tools.

![Diagram: a load generator calls the MCP server, which calls the profile API, which queries SQLite. The Claude agent is left out.](images/architecture.png)
*The agent sits this one out.*

Leaving the agent out was the first real decision. Each agent message is at least one paid model call, and the results would mostly tell me how fast the model is. I wanted to test the part I wrote.

The second decision was to use a throwaway database. A load test that includes `create_profile` will happily fill your real one with thousands of fake people.

## The easy way: there's a button for this

I wrote a load testing script first. Then I found out that the MCP Inspector, the tool many of us already use to poke at servers, has load testing built in.

```
npx @modelcontextprotocol/inspector \
  --server-url http://127.0.0.1:4202/mcp --transport http
```

Connect, open **Tools**, pick a tool, fill in its arguments, and click **Load test**.

![The MCP Inspector load test form, set to 10 concurrent calls for 10 seconds](images/load-form.png)
*Ten calls in flight, for ten seconds.*

Ten seconds later I had my first result: 8,465 calls, no failures, and 95% of them finished within 19.8 ms.

![Inspector results: 8,465 requests, 0 errors, 845 calls per second, p95 of 19.8 ms](images/load-results.png)
*My first run, straight from the Inspector.*

One catch: in the web UI every call passes through the browser and the Inspector's own backend, so the numbers include that trip. For cleaner figures, the same engine runs from the command line:

```
npx @modelcontextprotocol/inspector --cli \
  --server-url http://127.0.0.1:4202/mcp --transport http \
  --method tools/call --tool-name search_profiles \
  --tool-arg query=Maya \
  --load --load-steps 1,10,50 --load-step-duration 10
```

I kept my script too. It starts a clean set of servers every time, compares MCP with calling the API directly, and records how much CPU each process uses. That last one turned out to matter most.

## The error that looks like a success

If you reach for a general HTTP load testing tool, watch out for this.

When an MCP tool fails, the server usually still answers with HTTP 200. The failure is inside the body:

```
{
  "isError": true,
  "content": [{ "type": "text", "text": "Profile API unreachable..." }]
}
```

That's by design, because the model needs to read the error and react to it. But a load tester that only looks at status codes will report a perfect run while your tools are failing. Count `isError` results separately.

## Round one: 1,000 profiles

I ran a mix of half searches and half lookups by ID, and raised the number of clients from 1 to 200.

![Two charts. Calls per second level off near 4,200 from 10 clients on, while p95 latency climbs from 0.9 to 61.5 ms](images/plateau.png)
*The left chart goes flat. The right one doesn't.*

Throughput was nearly maxed out at 10 clients. After that, each extra client just made the queue longer. At 200 clients the server did about the same work as at 10, and the p95 was 14 times higher.

Still, 61.5 ms at 200 clients is fine. No errors anywhere. I could have stopped here and called it fast.

## Round two: 50,000 profiles

Same test, bigger table.

![Bar chart: 4,212 calls per second with 1,000 profiles, 98 with 50,000 profiles, 223 with 50,000 profiles and an index](images/cliff.png)
*The blue bar at the bottom is the one-line fix. More on that below.*

At 50 clients, throughput fell from 4,212 calls per second to 98. The p95 went from 20 ms to 678 ms. One call hit the 10-second timeout and came back as, yes, an `isError` inside a successful response.

## My first guess was wrong

Before running anything, I had written down my suspects. At the top was the MCP layer, because my server builds a new MCP server object and registers all five tools again on every request. It looks wasteful, so it had to be the problem.

Then I looked at the CPU numbers for the 50,000-row run:

- **MCP server:** 7%
- **Profile API:** 100%

The MCP server was sitting around waiting. If I had "optimized" it, I'd have spent an evening speeding up the part that wasn't slow.

MCP does have a cost. With small data and simple lookups, going through it gave me roughly a sixth of the throughput of calling the API directly. But for one client, that was about 0.3 ms per call instead of 0.1 ms. No one using an agent will ever notice that.

## The innocent bystander

This is the result I keep thinking about.

`get_profile` fetches one row by primary key. It's about the cheapest query there is. On a quiet server with 50,000 profiles, it took 0.7 ms. With 50 clients, the median was 435 ms.

Nothing was wrong with `get_profile`. It was stuck in line.

![Diagram: on a quiet server get_profile runs immediately. With 50 clients it waits behind a row of searches for 435 ms](images/queue.png)
*A fast query behind slow ones is a slow query.*

The API uses Node's built-in SQLite module, whose calls are synchronous. While one search runs, nothing else in that process does. Each search took about 20 ms, and every other request had to wait its turn.

So one slow tool doesn't only slow itself down. It slows down every tool that shares its process. Testing `get_profile` on its own would never have shown me that.

## The one-line fix, and what it didn't fix

Each search was doing two expensive things: reading the whole table to count the matches, then reading it again and sorting the results by date to return the newest 20.

An index takes care of the sorting:

```
CREATE INDEX idx_created ON profiles(created_at);
```

Throughput went from 98 to 223 calls per second, and the p95 dropped from 678 ms to 312 ms. That's more than twice as fast for one line of SQL.

It's also nowhere near 4,212. The count still reads every row, because `LIKE '%maya%'` can't use a normal index. The next things to try are a proper full-text index, or not counting every match on every search. Does an agent really need to know there are exactly 6,214 results?

## What this test can't tell you

After all this, a friend asked me a fair question: is this real load testing, or does it just look like it?

Both. The traffic is real. My script uses the official MCP SDK client, so every call goes through the same `initialize` handshake and the same JSON-RPC `tools/call` that Claude Desktop or my agent would send. My server can't tell the difference. So what I learned about the server holds up: which process was busy, why the cheap lookup got slow, what the index fixed.

What isn't real is everything around the calls. Here's where it falls short of production.

**The load generator is too polite.** Each simulated client waits for an answer before it sends the next call. When the server slows down, the clients slow down with it, so the queue never grows the way it would with real users, who keep arriving no matter what. My p95 and p99 numbers under heavy load are probably better than the truth. The SDK client also isn't built to generate load. It validates and parses every message, and it ran on the same laptop as the servers, competing with them for CPU.

**My clients don't think.** A real agent spends seconds waiting for the model between tool calls. My clients send the next call the moment the last one returns. So 200 clients in my test is not 200 users. It's a lot more than that, and it's also a much smoother load than real people produce. Real traffic comes in bursts, searches for the same popular things, and returns bigger results than my fake profiles.

**My server is the easy kind.** It's stateless: a fresh MCP server for every request, no sessions. That skips a lot of what the protocol can do: sessions, streamed responses, notifications, progress updates. A stateful server running behind a load balancer has to send every request in a session to the same instance, and that's a common place for things to break. I didn't test any of it. stdio servers can't really be load tested at all, but they only ever have one client, so that's fine.

**There's no production around it.** No TLS, no auth token check on every call, no proxy or rate limiter, no second instance, no network between the MCP server and the API. The database was a SQLite file on the same disk. Each of those adds latency and its own ways to fail.

**The runs were short.** Each level ran once for 10 seconds. A memory leak, or a slow climb in garbage collection, wouldn't show up in 10 seconds. That bothers me a bit, given that my server builds a new object for every request.

**The Inspector button is a convenience feature.** It's great for a quick look. But in the web UI every call also goes through the browser and the Inspector's own backend. It can't chain calls, like creating a profile and then deleting it. And it has no ramp-up schedules and no way to run from several machines.

So I trust these numbers for comparing one run with another: before and after the index, 1,000 rows against 50,000, MCP against the plain API. I don't trust them to tell me how many users a production server can handle. For that I'd use a real load testing tool like k6 or Locust and run it from separate machines against a staging copy with auth and TLS turned on. I'd have it send JSON-RPC directly and count `isError` results, and have new users arrive at a fixed rate whether or not the server keeps up, with think time between calls. Then I'd let it run for an hour.

## What I'd tell you to try

1. **Test with the amount of data you expect to have.** My 1,000-row test said everything was fine.
2. **Mix your tools.** The worst problem only appeared when slow and fast calls ran together.
3. **Watch CPU per process.** It took one glance to clear my main suspect.
4. **Count `isError` separately** from HTTP failures.
5. **Leave the model out** until the tools hold up on their own.

The code is on GitHub: [building-mcp-server-and-agent](https://github.com/vabnix/building-mcp-server-and-agent). If you have an MCP server of your own, open the Inspector, pick your slowest tool, and click **Load test**. It takes ten seconds.

**What's the first thing you think will break? Write it down before you run it, then tell me in the comments if you were right.**
