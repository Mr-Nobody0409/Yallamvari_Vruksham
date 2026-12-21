export type MemberBrief = { id: number; name: string; surname: string; village: string };
export type Family = {
  id: number;
  name: string;
  surname: string;
  village: string;
  root_member_id: number | null;
  is_favorite: boolean;
  created_at: string;
};
export type FamilyDetail = Family & { members: MemberBrief[]; member_count: number };
export type MemberDetail = MemberBrief & {
  created_at: string;
  families: Family[];
  parents: MemberBrief[];
  children: MemberBrief[];
  spouses: MemberBrief[];
};
export type FamilyPhoto = {
  id: number;
  family_id: number;
  caption: string;
  mime: string;
  created_at: string;
};

export function photoSrc(id: number): string {
  return `/api/photos/${id}/image`;
}

export type Relationship = {
  id: number;
  rel_type: "parent_child" | "spouse";
  member_a_id: number;
  member_b_id: number;
  is_intercaste: boolean;
};
export type PathStep = {
  from_id: number;
  to_id: number;
  from_name: string;
  to_name: string;
  rel_type: string;
  is_intercaste: boolean;
};
export type PathResult = {
  found: boolean;
  nodes: MemberBrief[];
  steps: PathStep[];
  hops: number;
  note: string | null;
};
export type Stats = {
  total_families: number;
  total_members: number;
  total_relationships: number;
  favorites: Family[];
  recent_members: MemberBrief[];
  recent_families: Family[];
};
export type TreeData = {
  family: Family;
  nodes: (MemberBrief & { generation: number })[];
  edges: { from_id: number; to_id: number; rel_type: string; is_intercaste: boolean }[];
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T = unknown>(
  path: string,
  init: RequestInit & { json?: unknown } = {}
): Promise<T> {
  const { json, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`/api/${path.replace(/^\//, "")}`, {
    ...rest,
    headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    credentials: "same-origin",
    cache: "no-store",
  });
  if (res.status === 401 && !path.startsWith("auth/")) {
    if (typeof window !== "undefined") window.location.href = "/login";
    throw new ApiError(401, "Not authenticated");
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const data = await res.json();
      if (typeof data.detail === "string") detail = data.detail;
      else if (Array.isArray(data.detail)) detail = data.detail[0]?.msg ?? detail;
    } catch {
      /* keep statusText */
    }
    throw new ApiError(res.status, detail);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function fullName(m: { name: string; surname?: string }): string {
  return `${m.name} ${m.surname ?? ""}`.trim();
}

export function errorText(e: unknown): string {
  return e instanceof Error ? e.message : "Something went wrong";
}
