export type Gender = "" | "male" | "female" | "other";
export type MemberBrief = {
  id: number;
  name: string;
  surname: string;
  village: string;
  gender: Gender;
  is_alive: boolean;
  dob: string | null;
  dod: string | null;
  married_from: string;
  married_to: string;
  birth_order: number;
  generation_override: number | null;
  relation_unknown: boolean;
  is_adopted: boolean;
  x_offset: number;
  y_offset: number;
  generation: number;
  sibling_count: number;
  marital_status: string;
};

export const GENDER_HEX: Record<Gender | "unknown", string> = {
  male: "#60a5fa",
  female: "#f9a8d4",
  other: "#c4b5fd",
  "": "#94a3b8",
  unknown: "#94a3b8",
};

export function genderHex(gender?: Gender | null): string {
  return GENDER_HEX[(gender || "unknown") as Gender | "unknown"] ?? GENDER_HEX.unknown;
}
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
  siblings: MemberBrief[];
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
  is_adopted: boolean;
  spouse_order: number;
  co_parent_id: number | null;
  label: string;
  is_verified: boolean;
  is_divorced: boolean;
};
export type PathStep = {
  from_id: number;
  to_id: number;
  from_name: string;
  to_name: string;
  rel_type: string;
  is_intercaste: boolean;
  from_gender: Gender;
  to_gender: Gender;
  relation_en: string;
  relation_phonetic: string;
};
export type PathResult = {
  found: boolean;
  nodes: MemberBrief[];
  steps: PathStep[];
  hops: number;
  note: string | null;
  relation_en: string;
  relation_te: string;
  relation_phonetic: string;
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
  edges: {
    from_id: number;
    to_id: number;
    rel_type: string;
    is_intercaste: boolean;
    is_adopted: boolean;
    spouse_order: number;
    co_parent_id: number | null;
    is_divorced?: boolean;
    is_verified?: boolean;
    label?: string;
  }[];
  head_ids: number[];
};

export type SurnameGroup = {
  surname: string;
  family_count: number;
  member_count: number;
  families: Family[];
  members: MemberBrief[];
};
export type SurnameLink = { a: string; b: string; found: boolean; hops: number; note: string | null };
export type SurnameAnalysis = { groups: SurnameGroup[]; links: SurnameLink[] };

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
    if (typeof window !== "undefined" && window.location.pathname !== "/login") {
      // Keep the page the owner wanted so the sign-in can return there.
      const next = window.location.pathname + window.location.search;
      window.location.href = next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`;
    }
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
