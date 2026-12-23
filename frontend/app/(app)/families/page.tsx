"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, errorText, type Family, type FamilyDetail, type MemberBrief } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { StarButton } from "@/components/StarButton";
import { Modal } from "@/components/Modal";
import { FamilyForm } from "@/components/FamilyForm";
import { IconEdit, IconPlus, IconSearch, IconTrash, IconTree } from "@/components/icons";

export default function FamiliesPage() {
  const { t } = usePrefs();
  const [families, setFamilies] = useState<Family[]>([]);
  const [members, setMembers] = useState<MemberBrief[]>([]);
  const [q, setQ] = useState("");
  const [favOnly, setFavOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Family | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setError("");
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (favOnly) params.set("favorite", "true");
      const list = await api<Family[]>(`families?${params.toString()}`);
      if (id !== requestId.current) return;
      setFamilies(list);
    } catch (e) {
      if (id !== requestId.current) return;
      setError(errorText(e));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [q, favOnly]);

  useEffect(() => {
    // Keep the current list on screen while a new search runs.
    const id = setTimeout(load, 200);
    return () => clearTimeout(id);
  }, [load]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("favorite") === "1") setFavOnly(true);
    api<MemberBrief[]>("members").then(setMembers).catch(() => {});
  }, []);

  async function toggleFavorite(f: Family) {
    if (busyId !== null) return;
    setBusyId(f.id);
    try {
      await api(`families/${f.id}/favorite`, { method: "POST" });
      await load();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(f: Family) {
    if (busyId !== null) return;
    if (!window.confirm(`${t("common.confirm")}\n${f.name}`)) return;
    setBusyId(f.id);
    try {
      await api(`families/${f.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{t("nav.families")}</p>
          <h1 className="display mt-1 text-3xl text-[#e9f2ec]">{t("families.title")}</h1>
          <p className="mt-1 text-sm text-[#8b93a3]">{t("families.subtitle")}</p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
        >
          <IconPlus size={16} />
          {t("families.add")}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full max-w-xs items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2 focus-within:border-[#4ade80]/50">
          <IconSearch size={15} className="text-[#7f879a]" />
          <input
            className="w-full bg-transparent text-sm text-[#eae6dc] outline-none placeholder:text-[#6b7382]"
            placeholder={t("families.search_ph")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            type="search"
            aria-label={t("common.search")}
          />
        </div>
        <div className="flex rounded-xl border border-white/10 bg-white/[0.03] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setFavOnly(false)}
            className={`rounded-lg px-3 py-1.5 transition ${
              !favOnly ? "bg-[#4ade80]/18 text-[#bbf7d0]" : "text-[#8b93a3] hover:text-[#eae6dc]"
            }`}
          >
            {t("families.all")}
          </button>
          <button
            type="button"
            onClick={() => setFavOnly(true)}
            className={`rounded-lg px-3 py-1.5 transition ${
              favOnly ? "bg-[#4ade80]/18 text-[#bbf7d0]" : "text-[#8b93a3] hover:text-[#eae6dc]"
            }`}
          >
            ★ {t("families.favorites_only")}
          </button>
        </div>
      </div>

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="panel text-sm text-[#8b93a3]" aria-live="polite">
          {t("common.loading")}
        </p>
      ) : families.length === 0 ? (
        <p className="panel text-sm text-[#8b93a3]">
          {q.trim() || favOnly ? t("families.no_match") : t("families.empty")}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {families.map((f, i) => (
            <article
              key={f.id}
              className="panel-hover rise group relative flex flex-col overflow-hidden"
              style={{ animationDelay: `${i * 45}ms` }}
            >
              <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full border border-[#4ade80]/10 transition group-hover:border-[#4ade80]/25" />
              <div className="relative flex items-start gap-3">
                <span className="display grid h-12 w-12 shrink-0 place-items-center rounded-full border border-[#4ade80]/30 bg-[#4ade80]/8 text-lg text-[#4ade80]">
                  {f.name.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={`/families/${f.id}`} className="block truncate">
                    <h2 className="display truncate text-xl text-[#e9f2ec] transition group-hover:text-[#4ade80]">
                      {f.name}
                    </h2>
                  </Link>
                  <p className="mt-0.5 truncate text-xs text-[#8b93a3]">
                    {f.surname || "—"}
                  </p>
                </div>
                <StarButton active={f.is_favorite} onClick={() => toggleFavorite(f)} label={t("common.favorite")} />
              </div>

              <div className="relative mt-4 flex flex-wrap items-center gap-1.5">
                {f.is_favorite && <span className="chip border-[#4ade80]/30 text-[#4ade80]">★ {t("common.favorite")}</span>}
                {f.root_member_id && <span className="chip">★ {t("families.root")}</span>}
              </div>

              <div className="relative mt-4 flex items-center gap-1.5 border-t border-white/8 pt-3">
                <Link href={`/families/${f.id}`} className="btn-ghost px-2 text-xs">
                  {t("common.view")}
                </Link>
                <Link href={`/tree?family=${f.id}`} className="btn-ghost px-2 text-xs">
                  <IconTree size={14} /> {t("nav.tree")}
                </Link>
                <span className="ml-auto flex items-center gap-0.5">
                  <button
                    type="button"
                    className="btn-ghost px-2 text-xs"
                    onClick={() => {
                      setEditing(f);
                      setShowForm(true);
                    }}
                    aria-label={t("common.edit")}
                    title={t("common.edit")}
                  >
                    <IconEdit size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost px-2 text-xs hover:!bg-rose-500/10 hover:!text-rose-300"
                    onClick={() => remove(f)}
                    disabled={busyId !== null}
                    aria-label={t("common.delete")}
                    title={t("common.delete")}
                  >
                    <IconTrash size={14} />
                  </button>
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {showForm && (
        <Modal
          title={editing ? t("families.edit") : t("families.add")}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
          }}
        >
          <FamilyForm
            initial={editing}
            members={members}
            onClose={() => {
              setShowForm(false);
              setEditing(null);
            }}
            onSaved={(_saved: FamilyDetail) => {
              setShowForm(false);
              setEditing(null);
              load();
            }}
          />
        </Modal>
      )}
    </div>
  );
}
