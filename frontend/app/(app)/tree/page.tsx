"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, errorText, type Family, type MemberDetail, type TreeData } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { TreeCanvas } from "@/components/TreeCanvas";
import { StarButton } from "@/components/StarButton";
import { IconArrange, IconTree, TreeMark } from "@/components/icons";

type Mode = "full" | "family";

export default function TreePage() {
  const { t, intercasteHex } = usePrefs();
  const router = useRouter();
  const [families, setFamilies] = useState<Family[]>([]);
  const [familyId, setFamilyId] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("full");
  const [tree, setTree] = useState<TreeData | null>(null);
  const [branch, setBranch] = useState("");
  const [moveMode, setMoveMode] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const wanted = Number(params.get("family") || 0);
    api<Family[]>("families")
      .then((list) => {
        setFamilies(list);
        const initial = wanted && list.some((f) => f.id === wanted) ? wanted : list[0]?.id ?? null;
        setFamilyId(initial);
        if (wanted) setMode("family");
      })
      .catch((e) => setError(errorText(e)));
  }, []);

  const loadTree = useCallback(async () => {
    setLoading(true);
    try {
      const path = mode === "full" || !familyId ? "tree/full" : `tree/family/${familyId}`;
      setTree(await api<TreeData>(path));
      setError("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [mode, familyId]);

  useEffect(() => {
    loadTree();
  }, [loadTree]);

  // Do not show the previous family's tree under a new family name.
  useEffect(() => {
    setTree(null);
    setBranch("");
  }, [mode, familyId]);

  async function patchMember(id: number, extra: Record<string, unknown>) {
    const m = await api<MemberDetail>(`members/${id}`);
    await api(`members/${id}`, {
      method: "PATCH",
      json: {
        name: m.name,
        surname: m.surname,
        village: m.village,
        gender: m.gender,
        is_alive: m.is_alive,
        dob: m.dob,
        dod: m.dod,
        married_from: m.married_from,
        married_to: m.married_to,
        birth_order: m.birth_order,
        generation_override: m.generation_override,
        relation_unknown: m.relation_unknown,
        is_adopted: m.is_adopted,
        x_offset: m.x_offset ?? 0,
        y_offset: m.y_offset ?? 0,
        ...extra,
      },
    });
  }

  async function nudge(id: number, x: number, y: number) {
    if (busy) return;
    setBusy(true);
    try {
      await patchMember(id, { x_offset: x, y_offset: y });
      loadTree();
      setError("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function clearPositions() {
    if (busy || !tree) return;
    setBusy(true);
    try {
      for (const node of tree.nodes.filter((n) => n.x_offset !== 0 || n.y_offset !== 0)) {
        await patchMember(node.id, { x_offset: 0, y_offset: 0 });
      }
      await loadTree();
      setError("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function toggleFavorite() {
    if (!familyId || mode !== "family") return;
    await api(`families/${familyId}/favorite`, { method: "POST" });
    loadTree();
    api<Family[]>("families").then(setFamilies).catch(() => {});
  }

  // A branch groups the subfamilies that share a surname.
  const branches = useMemo(
    () =>
      [...new Set((tree?.nodes ?? []).map((n) => n.surname.trim()).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [tree]
  );

  const shown = useMemo<TreeData | null>(() => {
    if (!tree || !branch) return tree;
    const keep = new Set<number>();
    const key = branch.trim().toLowerCase();
    for (const node of tree.nodes) {
      if (node.surname.trim().toLowerCase() === key) keep.add(node.id);
    }
    for (const edge of tree.edges) {
      if (edge.rel_type === "spouse" && keep.has(edge.from_id)) keep.add(edge.to_id);
      if (edge.rel_type !== "spouse" && keep.has(edge.from_id)) {
        const child = tree.nodes.find((n) => n.id === edge.to_id);
        if (child && child.surname.trim().toLowerCase() === key) keep.add(edge.to_id);
      }
    }
    return {
      ...tree,
      nodes: tree.nodes.filter((n) => keep.has(n.id)),
      edges: tree.edges.filter((e) => keep.has(e.from_id) && keep.has(e.to_id)),
    };
  }, [tree, branch]);

  const favorites = families.filter((f) => f.is_favorite);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow flex items-center gap-1.5">
            <TreeMark size={13} />
            {t("nav.tree")}
          </p>
          <h1 className="display mt-1 text-3xl text-[#e9f2ec]">{t("tree.title")}</h1>
          <p className="mt-1 text-sm text-[#8b93a3]">{t("tree.back_links")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={`btn-outline ${moveMode ? "border-[#4ade80]/60 text-[#4ade80]" : ""}`}
            onClick={() => setMoveMode((v) => !v)}
            aria-pressed={moveMode}
          >
            <IconArrange size={15} />
            {moveMode ? t("tree.move_on") : t("tree.move")}
          </button>
          {tree && mode === "family" && (
            <StarButton active={tree.family.is_favorite} onClick={toggleFavorite} label={t("common.favorite")} size={22} />
          )}
          <div className="flex rounded-xl border border-white/10 bg-black/25 p-0.5">
            <button
              type="button"
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                mode === "full" ? "bg-[#4ade80]/18 text-[#bbf7d0]" : "text-[#8b93a3] hover:text-[#eae6dc]"
              }`}
              onClick={() => setMode("full")}
            >
              {t("tree.full")}
            </button>
            <button
              type="button"
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                mode === "family" ? "bg-[#4ade80]/18 text-[#bbf7d0]" : "text-[#8b93a3] hover:text-[#eae6dc]"
              }`}
              onClick={() => setMode("family")}
            >
              {t("tree.sub")}
            </button>
          </div>
          {mode === "family" && (
            <select
              className="input max-w-xs"
              value={familyId ?? ""}
              onChange={(e) => setFamilyId(Number(e.target.value))}
              aria-label={t("tree.pick")}
            >
              {families.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.is_favorite ? "★ " : ""}
                  {f.name}
                  {f.surname ? ` · ${f.surname}` : ""}
                </option>
              ))}
            </select>
          )}
          {branches.length > 1 && (
            <select
              className="input max-w-48"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              aria-label={t("tree.branch")}
            >
              <option value="">{t("tree.branch")}: {t("members.all")}</option>
              {branches.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {mode === "family" && favorites.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#8b93a3]">
          <span>★ {t("common.favorites")}:</span>
          {favorites.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`chip hover:border-[#4ade80]/40 hover:text-[#4ade80] ${
                familyId === f.id ? "border-[#4ade80]/50 text-[#4ade80]" : ""
              }`}
              onClick={() => {
                setMode("family");
                setFamilyId(f.id);
              }}
            >
              {f.name}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      {loading && !tree && (
        <p className="panel text-sm text-[#8b93a3]" aria-live="polite">
          {t("common.loading")}
        </p>
      )}

      {!loading && families.length === 0 && mode === "family" ? (
        <div className="panel py-10 text-center text-sm text-[#8b93a3]">
          <IconTree size={28} className="mx-auto text-[#3f4552]" />
          <p className="mt-3">{t("tree.no_family")}</p>
        </div>
      ) : shown && shown.nodes.length === 0 ? (
        <div className="panel text-sm text-[#8b93a3]">
          {mode === "full" ? t("tree.full_empty") : t("tree.empty")}
        </div>
      ) : shown ? (
        <>
          {moveMode && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#4ade80]/25 bg-[#4ade80]/[0.06] px-3.5 py-2.5 text-xs text-[#bbf7d0]">
              <span className="flex-1">{t("tree.move_hint")}</span>
              <button type="button" className="chip" onClick={clearPositions} disabled={busy}>
                {busy ? t("common.loading") : t("tree.move_clear")}
              </button>
            </div>
          )}
          <TreeCanvas
            data={shown}
            intercasteHex={intercasteHex}
            onPick={(id) => router.push(`/members/${id}`)}
            moveMode={moveMode}
            onNudge={nudge}
          />
          <div className="panel flex flex-wrap items-center gap-5 !py-3.5 text-xs text-[#98a0ae]">
            <span className="eyebrow">{t("tree.legend")}</span>
            <span className="flex items-center gap-2">
              <svg width="30" height="10">
                <line x1="1" y1="5" x2="29" y2="5" stroke="#8a93a6" strokeWidth="2" />
              </svg>
              {t("tree.legend_parent")}
            </span>
            <span className="flex items-center gap-2">
              <svg width="30" height="10">
                <line x1="1" y1="5" x2="29" y2="5" stroke="#86efac" strokeWidth="2" />
              </svg>
              {t("tree.legend_spouse")}
            </span>
            <span className="flex items-center gap-2">
              <svg width="30" height="10">
                <line x1="1" y1="5" x2="29" y2="5" stroke="#f87171" strokeWidth="2.4" strokeDasharray="7 5" />
              </svg>
              {t("tree.legend_divorced")}
            </span>
            <span className="flex items-center gap-2">
              <svg width="30" height="10">
                <line x1="1" y1="5" x2="29" y2="5" stroke={intercasteHex} strokeWidth="3.5" strokeDasharray="8 5" />
              </svg>
              {t("tree.legend_intercaste")}
            </span>
            <span className="flex items-center gap-2">
              <span className="text-[#4ade80]">★</span>
              {t("tree.legend_head")}
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#60a5fa]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#f9a8d4]" />
              {t("tree.legend_gender")}
            </span>
            <span className="flex items-center gap-2">
              <span className="text-[#4ade80]">✿</span> {t("tree.legend_alive")}
            </span>
            <span className="flex items-center gap-2">
              <span className="text-[#9ca3af]">†</span> {t("tree.legend_deceased")}
            </span>
            <span className="flex items-center gap-2">
              <svg width="30" height="10">
                <line x1="1" y1="5" x2="29" y2="5" stroke="#7d9a86" strokeWidth="2" strokeDasharray="5 4" />
              </svg>
              {t("member.adopted")}
            </span>
            <span className="flex items-center gap-2">
              <span className="text-[#8fc9a8]">⌂</span>
              {t("member.from_place")}
            </span>
          </div>
          <p className="text-xs text-[#6f7787]">{t("tree.hint")}</p>
        </>
      ) : !loading ? (
        <p className="panel text-sm text-[#8b93a3]">{t("common.no_data")}</p>
      ) : null}
    </div>
  );
}
