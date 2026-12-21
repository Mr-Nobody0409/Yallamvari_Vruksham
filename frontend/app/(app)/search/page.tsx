"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, errorText, type Family, type MemberBrief } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { StarButton } from "@/components/StarButton";

type Results = { query: string; members: MemberBrief[]; families: Family[] };

export default function SearchPage() {
  const { t } = usePrefs();
  const [q, setQ] = useState("");
  const [favOnly, setFavOnly] = useState(false);
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setQ(params.get("q") ?? "");
    if (params.get("favorite") === "1") setFavOnly(true);
  }, []);

  const load = useCallback(async (term: string, favorites: boolean) => {
    try {
      const params = new URLSearchParams();
      if (term.trim()) params.set("q", term.trim());
      if (favorites) params.set("favorite", "true");
      setResults(await api<Results>(`search?${params.toString()}`));
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => load(q, favOnly), 250);
    return () => clearTimeout(id);
  }, [q, favOnly, load]);

  async function toggleFavorite(f: Family) {
    try {
      await api(`families/${f.id}/favorite`, { method: "POST" });
      load(q, favOnly);
    } catch (e) {
      setError(errorText(e));
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold tracking-tight">{t("search.title")}</h1>

      <div className="flex flex-wrap items-center gap-3">
        <input className="input max-w-md" placeholder={t("search.ph")} value={q} autoFocus
          onChange={(e) => setQ(e.target.value)} />
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={favOnly} onChange={(e) => setFavOnly(e.target.checked)} />
          ★ {t("search.favorites_only")}
        </label>
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      {!q.trim() && !favOnly && <p className="text-sm text-slate-500">{t("search.prompt")}</p>}

      {results && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card">
            <h2 className="mb-2 font-semibold">{t("search.families")} ({results.families.length})</h2>
            {results.families.length === 0 ? (
              <p className="text-sm text-slate-500">{t("search.no_results")}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {results.families.map((f) => (
                  <li key={f.id} className="flex items-center gap-2 py-2">
                    <StarButton active={f.is_favorite} onClick={() => toggleFavorite(f)} label={t("common.favorite")} size={16} />
                    <Link href={`/families/${f.id}`} className="flex-1 text-sm font-medium text-indigo-700 hover:underline">
                      {f.name}
                    </Link>
                    <span className="text-xs text-slate-500">{[f.surname, f.village].filter(Boolean).join(" · ")}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <h2 className="mb-2 font-semibold">{t("search.members")} ({results.members.length})</h2>
            {results.members.length === 0 ? (
              <p className="text-sm text-slate-500">{t("search.no_results")}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {results.members.map((m) => (
                  <li key={m.id} className="flex items-center justify-between py-2">
                    <Link href={`/members/${m.id}`} className="text-sm font-medium text-indigo-700 hover:underline">
                      {m.name} {m.surname}
                    </Link>
                    <span className="text-xs text-slate-500">{m.village}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
