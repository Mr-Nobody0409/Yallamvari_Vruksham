"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, errorText, type Family, type TreeData } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { TreeCanvas } from "@/components/TreeCanvas";
import { StarButton } from "@/components/StarButton";

export default function TreePage() {
  const { t, intercasteHex } = usePrefs();
  const router = useRouter();
  const [families, setFamilies] = useState<Family[]>([]);
  const [familyId, setFamilyId] = useState<number | null>(null);
  const [tree, setTree] = useState<TreeData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const wanted = Number(params.get("family") || 0);
    api<Family[]>("families")
      .then((list) => {
        setFamilies(list);
        const initial = wanted && list.some((f) => f.id === wanted) ? wanted : list[0]?.id ?? null;
        setFamilyId(initial);
      })
      .catch((e) => setError(errorText(e)));
  }, []);

  const loadTree = useCallback(async (id: number) => {
    try {
      setTree(await api<TreeData>(`tree/family/${id}`));
      setError("");
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  useEffect(() => {
    if (familyId) loadTree(familyId);
  }, [familyId, loadTree]);

  async function toggleFavorite() {
    if (!familyId) return;
    await api(`families/${familyId}/favorite`, { method: "POST" });
    loadTree(familyId);
    api<Family[]>("families").then(setFamilies).catch(() => {});
  }

  const favorites = families.filter((f) => f.is_favorite);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("tree.title")}</h1>
          <p className="text-sm text-slate-500">{t("tree.back_links")}</p>
        </div>
        <div className="flex items-center gap-2">
          {tree && (
            <StarButton active={tree.family.is_favorite} onClick={toggleFavorite} label={t("common.favorite")} size={22} />
          )}
          <select
            className="input max-w-xs"
            value={familyId ?? ""}
            onChange={(e) => setFamilyId(Number(e.target.value))}
            aria-label={t("tree.pick")}
          >
            {families.map((f) => (
              <option key={f.id} value={f.id}>
                {f.is_favorite ? "★ " : ""}{f.name}{f.surname ? ` · ${f.surname}` : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {favorites.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>★ {t("common.favorites")}:</span>
          {favorites.map((f) => (
            <button key={f.id} type="button" className="chip hover:bg-amber-50"
              onClick={() => setFamilyId(f.id)}>
              {f.name}
            </button>
          ))}
        </div>
      )}

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      {families.length === 0 ? (
        <div className="card text-sm text-slate-500">{t("tree.no_family")}</div>
      ) : tree && tree.nodes.length === 0 ? (
        <div className="card text-sm text-slate-500">{t("tree.empty")}</div>
      ) : tree ? (
        <>
          <TreeCanvas data={tree} intercasteHex={intercasteHex} onPick={(id) => router.push(`/members/${id}`)} />
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
            <span className="font-semibold text-slate-500">Legend</span>
            <span className="flex items-center gap-1.5">
              <svg width="28" height="10"><line x1="1" y1="5" x2="27" y2="5" stroke="#94a3b8" strokeWidth="2" /></svg>
              {t("tree.legend_parent")}
            </span>
            <span className="flex items-center gap-1.5">
              <svg width="28" height="10"><line x1="1" y1="5" x2="27" y2="5" stroke="#0ea5e9" strokeWidth="2" /></svg>
              {t("tree.legend_spouse")}
            </span>
            <span className="flex items-center gap-1.5">
              <svg width="28" height="10">
                <line x1="1" y1="5" x2="27" y2="5" stroke={intercasteHex} strokeWidth="3.5" strokeDasharray="8 5" />
              </svg>
              {t("tree.legend_intercaste")}
            </span>
            <span className="flex items-center gap-1.5"><span className="text-amber-500">★</span>{t("family.root")}</span>
          </div>
          <p className="text-xs text-slate-500">{t("tree.hint")}</p>
        </>
      ) : (
        <p className="text-sm text-slate-500">{t("common.loading")}</p>
      )}
    </div>
  );
}
