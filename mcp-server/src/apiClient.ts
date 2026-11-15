// Thin typed client for the Profile REST API (../api). The MCP server never touches the DB directly.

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

export interface ProfileList {
  items: Profile[];
  total: number;
  limit: number;
  offset: number;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

export class ProfileApiClient {
  private base: string;

  constructor(apiUrl: string) {
    this.base = `${apiUrl.replace(/\/$/, "")}/api/profiles`;
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${this.base}${path}`, {
        ...init,
        headers: init?.body ? { "Content-Type": "application/json" } : undefined,
        signal: AbortSignal.timeout(10_000),
      });
    } catch (e) {
      throw new ApiError(0, `Profile API unreachable at ${this.base} (${e instanceof Error ? e.message : e})`);
    }
    if (res.status === 204) return undefined as T;
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    if (!res.ok) throw new ApiError(res.status, body?.message ?? `HTTP ${res.status}`);
    return body as T;
  }

  list(params: { search?: string; limit?: number; offset?: number }) {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.limit !== undefined) qs.set("limit", String(params.limit));
    if (params.offset !== undefined) qs.set("offset", String(params.offset));
    const q = qs.toString();
    return this.request<ProfileList>(q ? `?${q}` : "");
  }

  get(id: string) {
    return this.request<Profile>(`/${encodeURIComponent(id)}`);
  }

  create(input: Partial<ProfileInput>) {
    return this.request<Profile>("", { method: "POST", body: JSON.stringify(input) });
  }

  update(id: string, patch: Partial<ProfileInput>) {
    return this.request<Profile>(`/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(patch) });
  }

  delete(id: string) {
    return this.request<void>(`/${encodeURIComponent(id)}`, { method: "DELETE" });
  }
}
