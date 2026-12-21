"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, errorText, type MemberBrief, type MemberDetail } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { Modal } from "@/components/Modal";
import { MemberForm } from "@/components/MemberForm";

export default function MembersPage() {
  const { t } = usePrefs();
  const [members, setMembers] = useState<MemberBrief[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<MemberBrief | null>(null);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      setMembers(await api<MemberBrief[]>(`members?${params.toString()}`));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    const id = setTimeout(load, 200);
    return () => clearTimeout(id);
  }, [load]);

  async function remove(m: MemberBrief) {
    if (!window.confirm(`${t("common.confirm")}\n${m.name} ${m.surname}`)) return;
    try {
      await api(`members/${m.id}`, { method: "DELETE" });
      load();
    } catch (e) {
      setError(errorText(e));
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("members.title")}</h1>
          <p className="text-sm text-slate-500">{t("members.subtitle")}</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => { setEditing(null); setShowForm(true); }}>
          + {t("members.add")}
        </button>
      </div>

      <input className="input max-w-sm" placeholder={t("members.search_ph")} value={q}
        onChange={(e) => setQ(e.target.value)} />

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      <div className="card overflow-x-auto p-0">
        {loading ? (
          <p className="p-5 text-sm text-slate-500">{t("common.loading")}</p>
        ) : members.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">{t("members.empty")}</p>
        ) : (
          <table className="table-base">
            <thead>
              <tr>
                <th>{t("common.name")}</th>
                <th>{t("common.surname")}</th>
                <th>{t("common.village")}</th>
                <th className="text-right">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td><Link href={`/members/${m.id}`} className="link">{m.name}</Link></td>
                  <td className="text-slate-600">{m.surname || "—"}</td>
                  <td className="text-slate-600">{m.village || "—"}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <Link href={`/members/${m.id}`} className="btn-ghost text-xs">{t("common.view")}</Link>
                      <button type="button" className="btn-ghost text-xs"
                        onClick={() => { setEditing(m); setShowForm(true); }}>
                        {t("common.edit")}
                      </button>
                      <button type="button" className="btn-ghost text-xs text-rose-600" onClick={() => remove(m)}>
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
        <Modal title={editing ? t("members.edit") : t("members.add")}
          onClose={() => { setShowForm(false); setEditing(null); }}>
          <MemberForm initial={editing} onClose={() => { setShowForm(false); setEditing(null); }}
            onSaved={(_m: MemberDetail) => { setShowForm(false); setEditing(null); load(); }} />
        </Modal>
      )}
    </div>
  );
}
