"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, errorText, type Family, type TreeData } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { TreeCanvas } from "@/components/TreeCanvas";
import { StarButton } from "@/components/StarButton";
import { IconTree } from "@/components/icons";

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
          <p className="eyebrow">{t("nav.tree")}</p>
          <h1 className="display mt-1 text-3xl text-[#f3ecdd]">{t("tree.title")}</h1>
          <p className="mt-1 text-sm text-[#8b93a3]">{t("tree.back_links")}</p>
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
                {f.is_favorite ? "★ " : ""}
                {f.name}
                {f.surname ? ` · ${f.surname}` : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {favorites.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#8b93a3]">
          <span>★ {t("common.favorites")}:</span>
          {favorites.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`chip hover:border-[#e7bb6b]/40 hover:text-[#e7bb6b] ${
                familyId === f.id ? "border-[#e7bb6b]/50 text-[#e7bb6b]" : ""
              }`}
              onClick={() => setFamilyId(f.id)}
            >
              {f.name}
            </button>
          ))}
        </div>
      )}

      {error && <p className="field-error">{error}</p>}

      {families.length === 0 ? (
        <div className="panel py-10 text-center text-sm text-[#8b93a3]">
          <IconTree size={28} className="mx-auto text-[#3f4552]" />
          <p className="mt-3">{t("tree.no_family")}</p>
        </div>
      ) : tree && tree.nodes.length === 0 ? (
        <div className="panel text-sm text-[#8b93a3]">{t("tree.empty")}</div>
      ) : tree ? (
        <>
          <TreeCanvas data={tree} intercasteHex={intercasteHex} onPick={(id) => router.push(`/members/${id}`)} />
          <div className="panel flex flex-wrap items-center gap-5 !py-3.5 text-xs text-[#98a0ae]">
            <span className="eyebrow">Legend</span>
            <span className="flex items-center gap-2">
              <svg width="30" height="10">
                <line x1="1" y1="5" x2="29" y2="5" stroke="#8a93a6" strokeWidth="2" />
              </svg>
              {t("tree.legend_parent")}
            </span>
            <span className="flex items-center gap-2">
              <svg width="30" height="10">
                <line x1="1" y1="5" x2="29" y2="5" stroke="#5eead4" strokeWidth="2" />
              </svg>
              {t("tree.legend_spouse")}
            </span>
            <span className="flex items-center gap-2">
              <svg width="30" height="10">
                <line x1="1" y1="5" x2="29" y2="5" stroke={intercasteHex} strokeWidth="3.5" strokeDasharray="8 5" />
              </svg>
              {t("tree.legend_intercaste")}
            </span>
            <span className="flex items-center gap-2">
              <span className="text-[#e7bb6b]">★</span>
              {t("family.root")}
            </span>
          </div>
          <p className="text-xs text-[#6f7787]">{t("tree.hint")}</p>
        </>
      ) : (
        <p className="text-sm text-[#8b93a3]">{t("common.loading")}</p>
      )}
    </div>
  );
}
