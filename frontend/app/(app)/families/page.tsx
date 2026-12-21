"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, errorText, type Family, type FamilyDetail, type MemberBrief } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { StarButton } from "@/components/StarButton";
import { Modal } from "@/components/Modal";
import { FamilyForm } from "@/components/FamilyForm";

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

  const load = useCallback(async () => {
    setError("");
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (favOnly) params.set("favorite", "true");
      setFamilies(await api<Family[]>(`families?${params.toString()}`));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [q, favOnly]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("favorite") === "1") setFavOnly(true);
    api<MemberBrief[]>("members").then(setMembers).catch(() => {});
  }, []);

  async function toggleFavorite(f: Family) {
    try {
      await api(`families/${f.id}/favorite`, { method: "POST" });
      load();
    } catch (e) {
      setError(errorText(e));
    }
  }

  async function remove(f: Family) {
    if (!window.confirm(`${t("common.confirm")}\n${f.name}`)) return;
    try {
      await api(`families/${f.id}`, { method: "DELETE" });
      load();
    } catch (e) {
      setError(errorText(e));
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("families.title")}</h1>
          <p className="text-sm text-slate-500">{t("families.subtitle")}</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => { setEditing(null); setShowForm(true); }}>
          + {t("families.add")}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input className="input max-w-xs" placeholder={t("families.search_ph")} value={q}
          onChange={(e) => setQ(e.target.value)} />
        <div className="flex overflow-hidden rounded-lg border border-slate-300 text-sm">
          <button type="button" onClick={() => setFavOnly(false)}
            className={`px-3 py-2 ${!favOnly ? "bg-slate-900 text-white" : "bg-white text-slate-600"}`}>
            {t("families.all")}
          </button>
          <button type="button" onClick={() => setFavOnly(true)}
            className={`px-3 py-2 ${favOnly ? "bg-slate-900 text-white" : "bg-white text-slate-600"}`}>
            ★ {t("families.favorites_only")}
          </button>
        </div>
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      <div className="card overflow-x-auto p-0">
        {loading ? (
          <p className="p-5 text-sm text-slate-500">{t("common.loading")}</p>
        ) : families.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">{t("families.empty")}</p>
        ) : (
          <table className="table-base">
            <thead>
              <tr>
                <th className="w-10"></th>
                <th>{t("common.name")}</th>
                <th>{t("common.surname")}</th>
                <th>{t("common.village")}</th>
                <th className="text-right">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {families.map((f) => (
                <tr key={f.id} className={f.is_favorite ? "bg-amber-50/40" : undefined}>
                  <td>
                    <StarButton active={f.is_favorite} onClick={() => toggleFavorite(f)}
                      label={t("common.favorite")} />
                  </td>
                  <td>
                    <Link href={`/families/${f.id}`} className="link">{f.name}</Link>
                  </td>
                  <td className="text-slate-600">{f.surname || "—"}</td>
                  <td className="text-slate-600">{f.village || "—"}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <Link href={`/families/${f.id}`} className="btn-ghost text-xs">{t("common.view")}</Link>
                      <button type="button" className="btn-ghost text-xs"
                        onClick={() => { setEditing(f); setShowForm(true); }}>
                        {t("common.edit")}
                      </button>
                      <button type="button" className="btn-ghost text-xs text-rose-600" onClick={() => remove(f)}>
                        {t("common.delete")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <Modal title={editing ? t("families.edit") : t("families.add")}
          onClose={() => { setShowForm(false); setEditing(null); }}>
          <FamilyForm
            initial={editing}
            members={members}
            onClose={() => { setShowForm(false); setEditing(null); }}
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
