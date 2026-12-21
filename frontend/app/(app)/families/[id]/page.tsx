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
import { FamilyPhotos } from "@/components/FamilyPhotos";
import {
  IconEdit,
  IconLink,
  IconPlus,
  IconTrash,
  IconTree,
  IconUsers,
} from "@/components/icons";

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
    return error ? <p className="field-error">{error}</p> : <p className="text-sm text-[#8b93a3]">{t("common.loading")}</p>;
  }

  const root = family.members.find((m) => m.id === family.root_member_id);
  const available = allMembers.filter((m) => !family.members.some((fm) => fm.id === m.id));

  return (
    <div className="space-y-5">
      <Link href="/families" className="inline-flex items-center gap-1.5 text-xs text-[#8b93a3] transition hover:text-[#e7bb6b]">
        ← {t("common.back")}
      </Link>

      <div className="panel rise relative overflow-hidden">
        <div className="ring-tree pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full opacity-60" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className="display grid h-16 w-16 shrink-0 place-items-center rounded-full border border-[#e7bb6b]/35 bg-[#e7bb6b]/8 text-2xl text-[#e7bb6b]">
              {family.name.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <p className="eyebrow">{t("family.title")}</p>
              <div className="mt-1 flex items-center gap-2">
                <h1 className="display text-3xl text-[#f3ecdd]">{family.name}</h1>
                <StarButton active={family.is_favorite} onClick={toggleFavorite} label={t("common.favorite")} size={22} />
              </div>
              <p className="mt-1 text-sm text-[#98a0ae]">
                {family.surname || "—"} · {family.village || "—"}
              </p>
              <p className="mt-1.5 text-xs text-[#8b93a3]">
                {t("family.root")}:{" "}
                <span className="font-medium text-[#e7bb6b]">{root ? fullName(root) : t("family.no_root")}</span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/tree?family=${family.id}`} className="btn-primary">
              <IconTree size={16} />
              {t("family.view_tree")}
            </Link>
            <Link href={`/connections?family=${family.id}`} className="btn-outline">
              <IconLink size={16} />
              {t("nav.connections")}
            </Link>
            <button type="button" className="btn-outline" onClick={() => setShowEdit(true)}>
              <IconEdit size={15} />
              {t("common.edit")}
            </button>
            <button type="button" className="btn-danger" onClick={removeFamily} aria-label={t("common.delete")}>
              <IconTrash size={15} />
            </button>
          </div>
        </div>
      </div>

      {error && <p className="field-error">{error}</p>}

      <FamilyPhotos familyId={family.id} />

      <div className="panel">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="display flex items-center gap-2 text-lg text-[#efe7d6]">
            <IconUsers size={17} className="text-[#e7bb6b]" />
            {t("common.members")}
            <span className="text-xs font-normal text-[#7f879a]">({family.member_count})</span>
          </h2>
          <button type="button" className="btn-outline px-3 py-1.5 text-xs" onClick={() => setShowAddNew(true)}>
            <IconPlus size={14} />
            {t("family.add_new")}
          </button>
        </div>

        {family.members.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/12 bg-black/20 px-4 py-6 text-center text-sm text-[#8b93a3]">
            {t("family.no_members")}
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {family.members.map((m) => (
              <li
                key={m.id}
                className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/[0.02] px-3 py-2.5 transition hover:border-[#e7bb6b]/30"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-xs font-semibold text-[#cfae72]">
                  {m.name.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={`/members/${m.id}`} className="block truncate text-sm font-medium text-[#e3ded2] hover:text-[#e7bb6b]">
                    {fullName(m)}
                  </Link>
                  <p className="truncate text-[11px] text-[#7f879a]">
                    {m.id === family.root_member_id && <span className="text-[#e7bb6b]">★ {t("family.root")} · </span>}
                    {m.village || "—"}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-ghost px-2 text-xs hover:!bg-rose-500/10 hover:!text-rose-300"
                  onClick={() => removeMember(m.id)}
                  title={t("family.remove")}
                >
                  {t("family.remove")}
                </button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={addExisting} className="mt-4 flex flex-wrap items-end gap-2 border-t border-white/8 pt-4">
          <div className="min-w-52 flex-1">
            <label className="label" htmlFor="add-existing">
              {t("family.add_existing")}
            </label>
            <select id="add-existing" className="input" value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">{t("family.pick_member")}</option>
              {available.map((m) => (
                <option key={m.id} value={m.id}>
                  {fullName(m)} {m.village && `· ${m.village}`}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-primary" disabled={!pick}>
            {t("common.add")}
          </button>
        </form>
      </div>

      {showEdit && (
        <Modal title={t("families.edit")} onClose={() => setShowEdit(false)}>
          <FamilyForm
            initial={family}
            members={allMembers}
            onClose={() => setShowEdit(false)}
            onSaved={(f) => {
              setFamily(f);
              setShowEdit(false);
            }}
          />
        </Modal>
      )}

      {showAddNew && (
        <Modal title={t("family.add_new")} onClose={() => setShowAddNew(false)}>
          <MemberForm
            familyId={family.id}
            onClose={() => setShowAddNew(false)}
            onSaved={(_m: MemberDetail) => {
              setShowAddNew(false);
              load();
            }}
          />
        </Modal>
      )}
    </div>
  );
}
