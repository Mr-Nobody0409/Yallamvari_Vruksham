"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, errorText, type Family, type TreeData } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { TreeCanvas } from "@/components/TreeCanvas";
import { SurnameModal } from "@/components/SurnameModal";
import { StarButton } from "@/components/StarButton";
import { IconSearch, IconTree, TreeMark } from "@/components/icons";

type Mode = "full" | "family";

export default function TreePage() {
  const { t, intercasteHex } = usePrefs();
  const router = useRouter();
  const [families, setFamilies] = useState<Family[]>([]);
  const [familyId, setFamilyId] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("full");
  const [tree, setTree] = useState<TreeData | null>(null);
  const [surnameOpen, setSurnameOpen] = useState(false);
  const [error, setError] = useState("");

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
    try {
      const path = mode === "full" || !familyId ? "tree/full" : `tree/family/${familyId}`;
      setTree(await api<TreeData>(path));
      setError("");
    } catch (e) {
      setError(errorText(e));
    }
  }, [mode, familyId]);

  useEffect(() => {
    loadTree();
  }, [loadTree]);

  async function toggleFavorite() {
    if (!familyId || mode !== "family") return;
    await api(`families/${familyId}/favorite`, { method: "POST" });
    loadTree();
    api<Family[]>("families").then(setFamilies).catch(() => {});
  }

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
          <button type="button" className="btn-outline" onClick={() => setSurnameOpen(true)}>
            <IconSearch size={15} />
            {t("tree.surname")}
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

      {error && <p className="field-error">{error}</p>}

      {families.length === 0 && mode === "family" ? (
        <div className="panel py-10 text-center text-sm text-[#8b93a3]">
          <IconTree size={28} className="mx-auto text-[#3f4552]" />
          <p className="mt-3">{t("tree.no_family")}</p>
        </div>
      ) : tree && tree.nodes.length === 0 ? (
        <div className="panel text-sm text-[#8b93a3]">
          {mode === "full" ? t("tree.full_empty") : t("tree.empty")}
        </div>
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
                <line x1="1" y1="5" x2="29" y2="5" stroke="#86efac" strokeWidth="2" />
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
          <p className="text-xs text-[#6f7787]">{t("tree.hint")} {t("tree.hide_hint")}</p>
        </>
      ) : (
        <p className="text-sm text-[#8b93a3]">{t("common.loading")}</p>
      )}

      {surnameOpen && <SurnameModal onClose={() => setSurnameOpen(false)} />}
    </div>
  );
}
