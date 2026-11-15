"use client";

import { useEffect, useState } from "react";
import { API_URL, profilesApi, type Profile, type ProfileInput, type ProfileList } from "@/lib/api";
import { ChatPanel } from "./ChatPanel";
import { ProfileForm } from "./ProfileForm";

const PAGE_SIZE = 10;

type Panel = { mode: "view" | "edit"; profile: Profile } | { mode: "create" } | null;

function Avatar({ p, size = 40 }: { p: Profile; size?: number }) {
  const initials = `${p.firstName[0] ?? ""}${p.lastName[0] ?? ""}`.toUpperCase();
  return p.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- arbitrary user-supplied hosts
    <img src={p.avatarUrl} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <div
      className="flex shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-200"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials}
    </div>
  );
}

export function ProfileManager() {
  const [data, setData] = useState<ProfileList | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [version, setVersion] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [chatOpen, setChatOpen] = useState(false);

  const requestKey = `${query}|${offset}|${version}`;
  const loading = loadedKey !== requestKey;
  const reload = () => setVersion((v) => v + 1);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setOffset(0);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    profilesApi
      .list({ search: query, limit: PAGE_SIZE, offset })
      .then(
        (d) => {
          if (cancelled) return;
          setData(d);
          setError(null);
        },
        (e) => {
          if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load profiles");
        }
      )
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [query, offset, requestKey]);

  /** Called when the assistant changed data: refresh the list and the profile being viewed. */
  function handleAgentChange() {
    reload();
    if (panel?.mode === "view") {
      const id = panel.profile.id;
      profilesApi.get(id).then(
        (fresh) => setPanel((cur) => (cur?.mode === "view" && cur.profile.id === id ? { mode: "view", profile: fresh } : cur)),
        () => setPanel((cur) => (cur?.mode === "view" && cur.profile.id === id ? null : cur)) // deleted
      );
    }
  }

  async function handleCreate(input: ProfileInput) {
    const created = await profilesApi.create(input);
    setPanel({ mode: "view", profile: created });
    reload();
  }

  async function handleUpdate(id: string, input: ProfileInput) {
    const updated = await profilesApi.update(id, input);
    setPanel({ mode: "view", profile: updated });
    reload();
  }

  async function handleDelete(p: Profile) {
    if (!confirm(`Delete ${p.firstName} ${p.lastName}? This cannot be undone.`)) return;
    try {
      await profilesApi.remove(p.id);
      setPanel(null);
      // Step back a page if we just removed the last item on it
      if (data && data.items.length === 1 && offset > 0) setOffset(Math.max(0, offset - PAGE_SIZE));
      else reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Delete failed");
    }
  }

  const total = data?.total ?? 0;
  const page = Math.floor(offset / PAGE_SIZE) + 1;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Profiles</h1>
          <p className="text-sm text-zinc-500">
            {total} {total === 1 ? "profile" : "profiles"} ·{" "}
            <a href={`${API_URL}/docs`} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline dark:text-indigo-400">
              API docs
            </a>
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <input
            type="search"
            placeholder="Search name, email, title…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 sm:w-72 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <button
            onClick={() => setPanel({ mode: "create" })}
            className="shrink-0 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            + New profile
          </button>
          <button
            onClick={() => setChatOpen((o) => !o)}
            className="shrink-0 rounded-md border border-indigo-300 px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950/40"
          >
            Ask AI
          </button>
        </div>
      </header>

      {/* Assistant drawer. Kept mounted while closed so the conversation survives toggling. */}
      <div
        className={`fixed inset-y-0 right-0 z-20 w-full max-w-md border-l border-zinc-200 bg-white shadow-xl transition-transform dark:border-zinc-800 dark:bg-zinc-950 ${
          chatOpen ? "translate-x-0" : "pointer-events-none translate-x-full"
        }`}
        inert={!chatOpen}
      >
        <ChatPanel onDataChanged={handleAgentChange} onClose={() => setChatOpen(false)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        {/* List */}
        <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
          {error ? (
            <div className="p-8 text-center">
              <p className="mb-3 text-sm text-red-600 dark:text-red-400">{error}</p>
              <button onClick={reload} className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700">
                Retry
              </button>
            </div>
          ) : loading && !data ? (
            <p className="p-8 text-center text-sm text-zinc-500">Loading…</p>
          ) : data && data.items.length === 0 ? (
            <p className="p-8 text-center text-sm text-zinc-500">
              {query ? `No profiles match “${query}”.` : "No profiles yet. Create the first one."}
            </p>
          ) : (
            <ul className={`divide-y divide-zinc-100 dark:divide-zinc-800 ${loading ? "opacity-60" : ""}`}>
              {data?.items.map((p) => {
                const active = panel && panel.mode !== "create" && panel.profile.id === p.id;
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => setPanel({ mode: "view", profile: p })}
                      className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900 ${active ? "bg-indigo-50 dark:bg-indigo-950/40" : ""}`}
                    >
                      <Avatar p={p} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {p.firstName} {p.lastName}
                        </p>
                        <p className="truncate text-sm text-zinc-500">{p.email}</p>
                      </div>
                      <div className="hidden text-right text-sm text-zinc-500 sm:block">
                        <p className="truncate">{p.jobTitle}</p>
                        <p className="truncate text-xs">{p.location}</p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-2 text-sm dark:border-zinc-800">
              <button disabled={offset === 0} onClick={() => setOffset(offset - PAGE_SIZE)} className="rounded px-2 py-1 disabled:opacity-40">
                ← Prev
              </button>
              <span className="text-zinc-500">
                Page {page} of {pages}
              </span>
              <button disabled={page >= pages} onClick={() => setOffset(offset + PAGE_SIZE)} className="rounded px-2 py-1 disabled:opacity-40">
                Next →
              </button>
            </div>
          )}
        </section>

        {/* Detail / form panel */}
        <aside className="h-fit rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
          {!panel && <p className="py-12 text-center text-sm text-zinc-500">Select a profile to see details.</p>}

          {panel?.mode === "create" && (
            <>
              <h2 className="mb-4 text-lg font-semibold">New profile</h2>
              <ProfileForm key="create" profile={null} onSubmit={handleCreate} onCancel={() => setPanel(null)} />
            </>
          )}

          {panel?.mode === "edit" && (
            <>
              <h2 className="mb-4 text-lg font-semibold">Edit profile</h2>
              <ProfileForm
                key={panel.profile.id}
                profile={panel.profile}
                onSubmit={(input) => handleUpdate(panel.profile.id, input)}
                onCancel={() => setPanel({ mode: "view", profile: panel.profile })}
              />
            </>
          )}

          {panel?.mode === "view" && (
            <div>
              <div className="mb-5 flex items-center gap-4">
                <Avatar p={panel.profile} size={64} />
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-semibold">
                    {panel.profile.firstName} {panel.profile.lastName}
                  </h2>
                  {panel.profile.jobTitle && <p className="text-sm text-zinc-500">{panel.profile.jobTitle}</p>}
                </div>
              </div>
              <dl className="space-y-3 text-sm">
                {(
                  [
                    ["Email", panel.profile.email],
                    ["Phone", panel.profile.phone],
                    ["Location", panel.profile.location],
                    ["Bio", panel.profile.bio],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs font-medium text-zinc-500">{label}</dt>
                    <dd className="whitespace-pre-wrap break-words">{value || <span className="text-zinc-400">—</span>}</dd>
                  </div>
                ))}
                <div className="flex gap-6 text-xs text-zinc-500">
                  <span>Created {new Date(panel.profile.createdAt).toLocaleString()}</span>
                  <span>Updated {new Date(panel.profile.updatedAt).toLocaleString()}</span>
                </div>
              </dl>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={() => handleDelete(panel.profile)}
                  className="rounded-md px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  Delete
                </button>
                <button
                  onClick={() => setPanel({ mode: "edit", profile: panel.profile })}
                  className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
                >
                  Edit
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
