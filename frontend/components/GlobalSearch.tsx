"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, type Family, type MemberBrief } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { IconSearch, IconClose, IconFamily, IconUsers } from "./icons";

type Results = { query: string; members: MemberBrief[]; families: Family[] };

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = usePrefs();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Results | null>(null);
  const [loading, setLoading] = useState(false);
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQ("");
    setResults(null);
    setCursor(0);
    const id = window.setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.value = "";
        inputRef.current.focus();
      }
    }, 30);
    return () => window.clearTimeout(id);
  }, [open]);

  const load = useCallback(async (term: string) => {
    if (!term.trim()) {
      setResults(null);
      return;
    }
    setLoading(true);
    try {
      setResults(await api<Results>(`search?q=${encodeURIComponent(term.trim())}`));
      setCursor(0);
    } catch {
      setResults(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => load(q), 220);
    return () => window.clearTimeout(id);
  }, [q, load]);

  if (!open) return null;

  const rows: { key: string; href: string; title: string; meta: string; kind: "member" | "family" }[] = [
    ...(results?.families ?? []).map((f) => ({
      key: `f-${f.id}`,
      href: `/families/${f.id}`,
      title: f.name,
      meta: f.surname,
      kind: "family" as const,
    })),
    ...(results?.members ?? []).map((m) => ({
      key: `m-${m.id}`,
      href: `/members/${m.id}`,
      title: `${m.name} ${m.surname}`.trim(),
      meta: m.surname,
      kind: "member" as const,
    })),
  ];

  function go(href: string) {
    onClose();
    router.push(href);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(rows.length - 1, c + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(0, c - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (rows[cursor]) go(rows[cursor].href);
      else if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-black/70 p-4 pt-[10vh] backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pop mx-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-[#0d1016]/95 shadow-2xl">
        <div className="flex items-center gap-3 border-b border-white/8 px-4 py-3">
          <IconSearch size={18} className="text-[#4ade80]" />
          <input
            ref={inputRef}
            defaultValue=""
            onInput={(e) => setQ(e.currentTarget.value)}
            onKeyDown={onKeyDown}
            placeholder={t("search.ph")}
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-transparent text-sm text-[#eae6dc] outline-none placeholder:text-[#6b7382]"
          />
          <button type="button" onClick={onClose} className="btn-ghost px-1.5" aria-label="Close">
            <IconClose size={16} />
          </button>
        </div>

        <div className="max-h-[52vh] overflow-y-auto p-2">
          {!q.trim() ? (
            <p className="px-3 py-4 text-xs text-[#8b93a3]">{t("search.prompt")}</p>
          ) : loading && !results ? (
            <p className="px-3 py-4 text-xs text-[#8b93a3]">{t("common.loading")}</p>
          ) : rows.length === 0 ? (
            <p className="px-3 py-4 text-xs text-[#8b93a3]">{t("search.no_results")}</p>
          ) : (
            <ul className="space-y-0.5">
              {rows.map((row, i) => (
                <li key={row.key}>
                  <button
                    type="button"
                    onMouseEnter={() => setCursor(i)}
                    onClick={() => go(row.href)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                      i === cursor ? "bg-[#4ade80]/12 text-[#f3e4c6]" : "text-[#d3d7de] hover:bg-white/5"
                    }`}
                  >
                    <span className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/5 text-[#4ade80]">
                      {row.kind === "family" ? <IconFamily size={15} /> : <IconUsers size={15} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{row.title}</span>
                      {row.meta && <span className="block truncate text-[11px] text-[#8b93a3]">{row.meta}</span>}
                    </span>
                    <span className="text-[10px] uppercase tracking-widest text-[#6b7382]">
                      {row.kind === "family" ? t("common.family") : t("common.member")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/8 px-4 py-2.5 text-[11px] text-[#6f7787]">
          <span>{t("search.enter_hint")}</span>
          <Link href={`/search?q=${encodeURIComponent(q)}`} onClick={onClose} className="link">
            {t("search.open_page")}
          </Link>
        </div>
      </div>
    </div>
  );
}
