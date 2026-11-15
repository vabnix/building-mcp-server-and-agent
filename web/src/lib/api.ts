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

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
const BASE = `${API_URL}/api/profiles`;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch {
    throw new ApiError(0, `Cannot reach the API at ${API_URL}. Is it running?`);
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body?.message ?? `Request failed (${res.status})`);
  return body as T;
}

export const profilesApi = {
  list: (params: { search?: string; limit?: number; offset?: number } = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.offset) qs.set("offset", String(params.offset));
    return request<ProfileList>(`${BASE}?${qs}`);
  },
  get: (id: string) => request<Profile>(`${BASE}/${id}`),
  create: (input: ProfileInput) => request<Profile>(BASE, { method: "POST", body: JSON.stringify(input) }),
  update: (id: string, patch: Partial<ProfileInput>) =>
    request<Profile>(`${BASE}/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  remove: (id: string) => request<void>(`${BASE}/${id}`, { method: "DELETE" }),
};
