"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, errorText, fullName, type Family, type MemberBrief } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { StarButton } from "@/components/StarButton";
import { IconFamily, IconSearch, IconUsers } from "@/components/icons";

type Results = { query: string; members: MemberBrief[]; families: Family[] };

export default function SearchPage() {
  const { t } = usePrefs();
  const [q, setQ] = useState("");
  const [favOnly, setFavOnly] = useState(false);
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const start = params.get("q") ?? "";
    setQ(start);
    if (inputRef.current) inputRef.current.value = start;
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
      <div>
        <p className="eyebrow">{t("nav.search")}</p>
        <h1 className="display mt-1 text-3xl text-[#e9f2ec]">{t("search.title")}</h1>
      </div>

      <div className="panel flex flex-wrap items-center gap-3 !p-3.5">
        <div className="flex min-w-56 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2 focus-within:border-[#4ade80]/50">
          <IconSearch size={16} className="text-[#4ade80]" />
          <input
            ref={inputRef}
            className="w-full bg-transparent text-sm text-[#eae6dc] outline-none placeholder:text-[#6b7382]"
            placeholder={t("search.ph")}
            defaultValue=""
            autoFocus
            autoComplete="off"
            onInput={(e) => setQ(e.currentTarget.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-[#a1a8b5]">
          <input
            type="checkbox"
            checked={favOnly}
            onChange={(e) => setFavOnly(e.target.checked)}
            className="accent-[#4ade80]"
          />
          ★ {t("search.favorites_only")}
        </label>
      </div>

      {error && <p className="field-error">{error}</p>}

      {!q.trim() && !favOnly && <p className="text-sm text-[#6f7787]">{t("search.prompt")}</p>}

      {results && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="panel">
            <h2 className="display mb-3 flex items-center gap-2 text-lg text-[#e6efe9]">
              <IconFamily size={16} className="text-[#4ade80]" />
              {t("search.families")}
              <span className="text-xs font-normal text-[#7f879a]">({results.families.length})</span>
            </h2>
            {results.families.length === 0 ? (
              <p className="text-sm text-[#6f7787]">{t("search.no_results")}</p>
            ) : (
              <ul className="space-y-1">
                {results.families.map((f) => (
                  <li
                    key={f.id}
                    className="flex items-center gap-2 rounded-xl px-2 py-2 transition hover:bg-white/[0.03]"
                  >
                    <StarButton active={f.is_favorite} onClick={() => toggleFavorite(f)} label={t("common.favorite")} size={16} />
                    <Link href={`/families/${f.id}`} className="flex-1 truncate text-sm font-medium text-[#e3ded2] hover:text-[#4ade80]">
                      {f.name}
                    </Link>
                    <span className="text-[11px] text-[#7f879a]">{f.surname}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel">
            <h2 className="display mb-3 flex items-center gap-2 text-lg text-[#e6efe9]">
              <IconUsers size={16} className="text-[#4ade80]" />
              {t("search.members")}
              <span className="text-xs font-normal text-[#7f879a]">({results.members.length})</span>
            </h2>
            {results.members.length === 0 ? (
              <p className="text-sm text-[#6f7787]">{t("search.no_results")}</p>
            ) : (
              <ul className="space-y-1">
                {results.members.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-white/[0.03]">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-[11px] font-semibold text-[#86efac]">
                      {m.name.slice(0, 1).toUpperCase()}
                    </span>
                    <Link href={`/members/${m.id}`} className="flex-1 truncate text-sm font-medium text-[#e3ded2] hover:text-[#4ade80]">
                      {fullName(m)}
                    </Link>
                    <span className="text-[11px] text-[#7f879a]">{m.surname}</span>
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
