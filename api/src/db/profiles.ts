import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";

export interface Profile {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  jobTitle: string | null;
  location: string | null;
  bio: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ProfileInput = Omit<Profile, "id" | "createdAt" | "updatedAt">;

interface Row {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  job_title: string | null;
  location: string | null;
  bio: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

const toProfile = (r: Row): Profile => ({
  id: r.id,
  firstName: r.first_name,
  lastName: r.last_name,
  email: r.email,
  phone: r.phone,
  jobTitle: r.job_title,
  location: r.location,
  bio: r.bio,
  avatarUrl: r.avatar_url,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

// Maps camelCase API fields to snake_case columns. Only these keys may be written.
const COLUMNS: Record<keyof ProfileInput, string> = {
  firstName: "first_name",
  lastName: "last_name",
  email: "email",
  phone: "phone",
  jobTitle: "job_title",
  location: "location",
  bio: "bio",
  avatarUrl: "avatar_url",
};

export class EmailTakenError extends Error {
  constructor(email: string) {
    super(`A profile with email "${email}" already exists`);
  }
}

export class ProfileRepository {
  private db: DatabaseSync;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS profiles (
        id          TEXT PRIMARY KEY,
        first_name  TEXT NOT NULL,
        last_name   TEXT NOT NULL,
        email       TEXT NOT NULL UNIQUE COLLATE NOCASE,
        phone       TEXT,
        job_title   TEXT,
        location    TEXT,
        bio         TEXT,
        avatar_url  TEXT,
        created_at  TEXT NOT NULL,
        updated_at  TEXT NOT NULL
      );
    `);
  }

  list(opts: { search?: string; limit: number; offset: number }) {
    const where = opts.search
      ? `WHERE first_name LIKE :q OR last_name LIKE :q OR email LIKE :q OR job_title LIKE :q OR location LIKE :q`
      : "";
    const params: Record<string, string> = opts.search ? { q: `%${opts.search}%` } : {};
    const total = (
      this.db.prepare(`SELECT COUNT(*) AS n FROM profiles ${where}`).get(params) as { n: number }
    ).n;
    const rows = this.db
      .prepare(`SELECT * FROM profiles ${where} ORDER BY created_at DESC LIMIT :limit OFFSET :offset`)
      .all({ ...params, limit: opts.limit, offset: opts.offset }) as unknown as Row[];
    return { items: rows.map(toProfile), total, limit: opts.limit, offset: opts.offset };
  }

  get(id: string): Profile | null {
    const row = this.db.prepare(`SELECT * FROM profiles WHERE id = ?`).get(id) as Row | undefined;
    return row ? toProfile(row) : null;
  }

  create(input: ProfileInput): Profile {
    const now = new Date().toISOString();
    const id = randomUUID();
    try {
      this.db
        .prepare(
          `INSERT INTO profiles (id, first_name, last_name, email, phone, job_title, location, bio, avatar_url, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          id,
          input.firstName,
          input.lastName,
          input.email,
          input.phone ?? null,
          input.jobTitle ?? null,
          input.location ?? null,
          input.bio ?? null,
          input.avatarUrl ?? null,
          now,
          now
        );
    } catch (e) {
      throw this.mapError(e, input.email);
    }
    return this.get(id)!;
  }

  update(id: string, patch: Partial<ProfileInput>): Profile | null {
    const keys = (Object.keys(patch) as (keyof ProfileInput)[]).filter((k) => k in COLUMNS);
    if (keys.length === 0) return this.get(id);
    const sets = keys.map((k) => `${COLUMNS[k]} = ?`).join(", ");
    const values = keys.map((k) => patch[k] ?? null);
    try {
      const res = this.db
        .prepare(`UPDATE profiles SET ${sets}, updated_at = ? WHERE id = ?`)
        .run(...values, new Date().toISOString(), id);
      if (res.changes === 0) return null;
    } catch (e) {
      throw this.mapError(e, patch.email ?? "");
    }
    return this.get(id);
  }

  delete(id: string): boolean {
    return this.db.prepare(`DELETE FROM profiles WHERE id = ?`).run(id).changes > 0;
  }

  private mapError(e: unknown, email: string) {
    if (e instanceof Error && /UNIQUE constraint failed: profiles\.email/.test(e.message)) {
      return new EmailTakenError(email);
    }
    return e;
  }
}
