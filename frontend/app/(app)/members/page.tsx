"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, errorText, fullName, type MemberBrief, type MemberDetail } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { Modal } from "@/components/Modal";
import { MemberForm } from "@/components/MemberForm";
import { IconEdit, IconPlus, IconSearch, IconTrash, IconUsers } from "@/components/icons";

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{t("nav.members")}</p>
          <h1 className="display mt-1 text-3xl text-[#f3ecdd]">{t("members.title")}</h1>
          <p className="mt-1 text-sm text-[#8b93a3]">{t("members.subtitle")}</p>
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
          {t("members.add")}
        </button>
      </div>

      <div className="flex w-full max-w-sm items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2 focus-within:border-[#e7bb6b]/50">
        <IconSearch size={15} className="text-[#7f879a]" />
        <input
          className="w-full bg-transparent text-sm text-[#eae6dc] outline-none placeholder:text-[#6b7382]"
          placeholder={t("members.search_ph")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {error && <p className="field-error">{error}</p>}

      {loading ? (
        <p className="panel text-sm text-[#8b93a3]">{t("common.loading")}</p>
      ) : members.length === 0 ? (
        <div className="panel py-10 text-center">
          <IconUsers size={28} className="mx-auto text-[#3f4552]" />
          <p className="mt-3 text-sm text-[#8b93a3]">{t("members.empty")}</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {members.map((m, i) => (
            <div
              key={m.id}
              className="panel-hover rise flex items-center gap-3 !p-3.5"
              style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }}
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#e7bb6b]/25 bg-[#e7bb6b]/8 text-sm font-semibold text-[#e7bb6b]">
                {m.name.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <Link href={`/members/${m.id}`} className="block truncate text-sm font-medium text-[#e9e3d6] hover:text-[#e7bb6b]">
                  {fullName(m)}
                </Link>
                <p className="truncate text-[11px] text-[#7f879a]">{m.village || "—"}</p>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  className="btn-ghost px-2 text-xs"
                  onClick={() => {
                    setEditing(m);
                    setShowForm(true);
                  }}
                  title={t("common.edit")}
                  aria-label={t("common.edit")}
                >
                  <IconEdit size={14} />
                </button>
                <button
                  type="button"
                  className="btn-ghost px-2 text-xs hover:!bg-rose-500/10 hover:!text-rose-300"
                  onClick={() => remove(m)}
                  title={t("common.delete")}
                  aria-label={t("common.delete")}
                >
                  <IconTrash size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <Modal
          title={editing ? t("members.edit") : t("members.add")}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
          }}
        >
          <MemberForm
            initial={editing}
            onClose={() => {
              setShowForm(false);
              setEditing(null);
            }}
            onSaved={(_m: MemberDetail) => {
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
