"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api, errorText, fullName, type FamilyDetail, type MemberBrief, type MemberDetail } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { StarButton } from "@/components/StarButton";
import { Modal } from "@/components/Modal";
import { FamilyForm } from "@/components/FamilyForm";
import { MemberForm } from "@/components/MemberForm";

export default function FamilyDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const familyId = Number(params.id);
  const { t } = usePrefs();
  const [family, setFamily] = useState<FamilyDetail | null>(null);
  const [allMembers, setAllMembers] = useState<MemberBrief[]>([]);
  const [pick, setPick] = useState("");
  const [error, setError] = useState("");
  const [showEdit, setShowEdit] = useState(false);
  const [showAddNew, setShowAddNew] = useState(false);

  const load = useCallback(async () => {
    try {
      setFamily(await api<FamilyDetail>(`families/${familyId}`));
      setError("");
    } catch (e) {
      setError(errorText(e));
    }
  }, [familyId]);

  useEffect(() => {
    load();
    api<MemberBrief[]>("members").then(setAllMembers).catch(() => {});
  }, [load]);

  async function toggleFavorite() {
    if (!family) return;
    try {
      setFamily(await api<FamilyDetail>(`families/${family.id}/favorite`, { method: "POST" }));
    } catch (e) {
      setError(errorText(e));
    }
  }

  async function addExisting(e: React.FormEvent) {
    e.preventDefault();
    if (!pick) return;
    try {
      setFamily(await api<FamilyDetail>(`families/${familyId}/members?member_id=${pick}`, { method: "POST" }));
      setPick("");
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function removeMember(memberId: number) {
    if (!window.confirm(t("common.confirm"))) return;
    try {
      setFamily(await api<FamilyDetail>(`families/${familyId}/members/${memberId}`, { method: "DELETE" }));
    } catch (e) {
      setError(errorText(e));
    }
  }

  async function removeFamily() {
    if (!family || !window.confirm(`${t("common.confirm")}\n${family.name}`)) return;
    try {
      await api(`families/${familyId}`, { method: "DELETE" });
      router.push("/families");
    } catch (e) {
      setError(errorText(e));
    }
  }

  if (!family) {
    return error ? (
      <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
    ) : (
      <p className="text-sm text-slate-500">{t("common.loading")}</p>
    );
  }

  const root = family.members.find((m) => m.id === family.root_member_id);
  const available = allMembers.filter((m) => !family.members.some((fm) => fm.id === m.id));

  return (
    <div className="space-y-5">
      <Link href="/families" className="text-sm text-slate-500 hover:underline">← {t("common.back")}</Link>

      <div className="card flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{family.name}</h1>
            <StarButton active={family.is_favorite} onClick={toggleFavorite} label={t("common.favorite")} size={22} />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {family.surname || "—"} · {family.village || "—"}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {t("family.root")}: <span className="font-medium text-slate-700">{root ? fullName(root) : t("family.no_root")}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/tree?family=${family.id}`} className="btn-outline">{t("family.view_tree")}</Link>
          <Link href={`/connections?family=${family.id}`} className="btn-outline">{t("nav.connections")}</Link>
          <button type="button" className="btn-outline" onClick={() => setShowEdit(true)}>{t("common.edit")}</button>
          <button type="button" className="btn-danger" onClick={removeFamily}>{t("common.delete")}</button>
        </div>
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      <div className="card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{t("common.members")} ({family.member_count})</h2>
          <button type="button" className="btn-outline text-xs" onClick={() => setShowAddNew(true)}>
            + {t("family.add_new")}
          </button>
        </div>

        {family.members.length === 0 ? (
          <p className="text-sm text-slate-500">{t("family.no_members")}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {family.members.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2">
                <div>
                  <Link href={`/members/${m.id}`} className="link">{m.name} {m.surname}</Link>
                  {m.id === family.root_member_id && <span className="ml-2 text-xs text-amber-600">★ {t("family.root")}</span>}
                  {m.village && <span className="ml-2 text-xs text-slate-500">{m.village}</span>}
                </div>
                <button type="button" className="btn-ghost text-xs text-rose-600" onClick={() => removeMember(m.id)}>
                  {t("family.remove")}
                </button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={addExisting} className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
          <div className="min-w-52 flex-1">
            <label className="label" htmlFor="add-existing">{t("family.add_existing")}</label>
            <select id="add-existing" className="input" value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">{t("family.pick_member")}</option>
              {available.map((m) => (
                <option key={m.id} value={m.id}>{fullName(m)} {m.village && `· ${m.village}`}</option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-primary" disabled={!pick}>{t("common.add")}</button>
        </form>
      </div>

      {showEdit && (
        <Modal title={t("families.edit")} onClose={() => setShowEdit(false)}>
          <FamilyForm initial={family} members={allMembers} onClose={() => setShowEdit(false)}
            onSaved={(f) => { setFamily(f); setShowEdit(false); }} />
        </Modal>
      )}

      {showAddNew && (
        <Modal title={t("family.add_new")} onClose={() => setShowAddNew(false)}>
          <MemberForm familyId={family.id} onClose={() => setShowAddNew(false)}
            onSaved={(_m: MemberDetail) => { setShowAddNew(false); load(); }} />
        </Modal>
      )}
    </div>
  );
}
