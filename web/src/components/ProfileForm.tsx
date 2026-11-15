"use client";

import { useState, type FormEvent } from "react";
import type { Profile, ProfileInput } from "@/lib/api";

const FIELDS: { key: keyof ProfileInput; label: string; type?: string; required?: boolean; wide?: boolean }[] = [
  { key: "firstName", label: "First name", required: true },
  { key: "lastName", label: "Last name", required: true },
  { key: "email", label: "Email", type: "email", required: true },
  { key: "phone", label: "Phone", type: "tel" },
  { key: "jobTitle", label: "Job title" },
  { key: "location", label: "Location" },
  { key: "avatarUrl", label: "Avatar URL", type: "url", wide: true },
];

const toForm = (p?: Profile | null): Record<keyof ProfileInput, string> => ({
  firstName: p?.firstName ?? "",
  lastName: p?.lastName ?? "",
  email: p?.email ?? "",
  phone: p?.phone ?? "",
  jobTitle: p?.jobTitle ?? "",
  location: p?.location ?? "",
  bio: p?.bio ?? "",
  avatarUrl: p?.avatarUrl ?? "",
});

/** Trims values and turns empty optional fields into null, which the API treats as "cleared". */
const toInput = (f: Record<keyof ProfileInput, string>): ProfileInput => {
  const opt = (v: string) => (v.trim() === "" ? null : v.trim());
  return {
    firstName: f.firstName.trim(),
    lastName: f.lastName.trim(),
    email: f.email.trim(),
    phone: opt(f.phone),
    jobTitle: opt(f.jobTitle),
    location: opt(f.location),
    bio: opt(f.bio),
    avatarUrl: opt(f.avatarUrl),
  };
};

const inputCls =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-900";

export function ProfileForm({
  profile,
  onSubmit,
  onCancel,
}: {
  profile: Profile | null;
  onSubmit: (input: ProfileInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(() => toForm(profile));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof ProfileInput) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit(toInput(form));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <label key={f.key} className={`block ${f.wide ? "sm:col-span-2" : ""}`}>
            <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              {f.label}
              {f.required && <span className="text-red-500"> *</span>}
            </span>
            <input type={f.type ?? "text"} required={f.required} value={form[f.key]} onChange={set(f.key)} className={inputCls} />
          </label>
        ))}
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">Bio</span>
          <textarea rows={3} maxLength={2000} value={form.bio} onChange={set("bio")} className={inputCls} />
        </label>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-md px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60">
          {saving ? "Saving…" : profile ? "Save changes" : "Create profile"}
        </button>
      </div>
    </form>
  );
}
