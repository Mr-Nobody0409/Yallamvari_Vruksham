"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  api,
  errorText,
  fullName,
  type MemberBrief,
  type MemberDetail,
  type Relationship,
} from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { Modal } from "@/components/Modal";
import { MemberForm } from "@/components/MemberForm";
import { IconEdit, IconFamily, IconLink, IconRoute, IconUsers } from "@/components/icons";

export default function MemberDetailPage() {
  const params = useParams<{ id: string }>();
  const memberId = Number(params.id);
  const { t, intercasteHex } = usePrefs();
  const [member, setMember] = useState<MemberDetail | null>(null);
  const [rels, setRels] = useState<Relationship[]>([]);
  const [allMembers, setAllMembers] = useState<MemberBrief[]>([]);
  const [error, setError] = useState("");
  const [showEdit, setShowEdit] = useState(false);

  const [relType, setRelType] = useState<"parent_child" | "spouse">("parent_child");
  const [direction, setDirection] = useState<"parent" | "child">("parent");
  const [otherId, setOtherId] = useState("");
  const [intercaste, setIntercaste] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setMember(await api<MemberDetail>(`members/${memberId}`));
      setRels(await api<Relationship[]>(`relationships?member_id=${memberId}`));
      setError("");
    } catch (e) {
      setError(errorText(e));
    }
  }, [memberId]);

  useEffect(() => {
    load();
    api<MemberBrief[]>("members").then(setAllMembers).catch(() => {});
  }, [load]);

  if (!member) {
    return error ? <p className="field-error">{error}</p> : <p className="text-sm text-[#8b93a3]">{t("common.loading")}</p>;
  }

  const nameOf = (id: number) => {
    const m = allMembers.find((x) => x.id === id) ?? member;
    return fullName(m);
  };

  const intercasteFor = (spouseId: number) =>
    rels.some(
      (r) =>
        r.rel_type === "spouse" &&
        r.is_intercaste &&
        ((r.member_a_id === memberId && r.member_b_id === spouseId) ||
          (r.member_b_id === memberId && r.member_a_id === spouseId))
    );

  async function addRelationship(e: React.FormEvent) {
    e.preventDefault();
    if (!otherId) return;
    setBusy(true);
    setError("");
    try {
      const other = Number(otherId);
      const parentId = relType === "spouse" ? memberId : direction === "parent" ? memberId : other;
      const childId = relType === "spouse" ? other : direction === "parent" ? other : memberId;
      await api("relationships", {
        method: "POST",
        json: {
          rel_type: relType,
          member_a_id: parentId,
          member_b_id: childId,
          is_intercaste: relType === "spouse" ? intercaste : false,
        },
      });
      setOtherId("");
      setIntercaste(false);
      load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeRel(id: number) {
    if (!window.confirm(t("common.confirm"))) return;
    try {
      await api(`relationships/${id}`, { method: "DELETE" });
      load();
    } catch (e) {
      setError(errorText(e));
    }
  }

  const relationsFor = (otherId: number, type: string) =>
    rels.filter(
      (r) =>
        r.rel_type === type &&
        ((r.member_a_id === memberId && r.member_b_id === otherId) ||
          (r.member_b_id === memberId && r.member_a_id === otherId))
    );

  return (
    <div className="space-y-5">
      <Link href="/members" className="inline-flex items-center gap-1.5 text-xs text-[#8b93a3] transition hover:text-[#e7bb6b]">
        ← {t("common.back")}
      </Link>

      <div className="panel rise relative overflow-hidden">
        <div className="ring-tree pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-60" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className="display grid h-16 w-16 shrink-0 place-items-center rounded-full border border-[#e7bb6b]/35 bg-[#e7bb6b]/8 text-2xl text-[#e7bb6b]">
              {member.name.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <p className="eyebrow">{t("member.title")}</p>
              <h1 className="display mt-1 text-3xl text-[#f3ecdd]">
                {member.name} {member.surname}
              </h1>
              <p className="mt-1 text-sm text-[#98a0ae]">{member.village || "—"}</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {member.families.map((f) => (
                  <Link key={f.id} href={`/families/${f.id}`} className="chip hover:border-[#e7bb6b]/40 hover:text-[#e7bb6b]">
                    <IconFamily size={12} />
                    {f.name}
                  </Link>
                ))}
                {member.families.length === 0 && <span className="text-xs text-[#7f879a]">{t("member.no_family")}</span>}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/relationships?from=${member.id}`} className="btn-outline">
              <IconRoute size={15} />
              {t("nav.relationships")}
            </Link>
            <button type="button" className="btn-primary" onClick={() => setShowEdit(true)}>
              <IconEdit size={15} />
              {t("common.edit")}
            </button>
          </div>
        </div>
      </div>

      {error && <p className="field-error">{error}</p>}

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { title: t("member.parents"), list: member.parents, type: "parent_child", icon: <IconUsers size={15} /> },
          { title: t("member.children"), list: member.children, type: "parent_child", icon: <IconUsers size={15} /> },
          { title: t("member.spouses"), list: member.spouses, type: "spouse", icon: <IconLink size={15} /> },
        ].map((section) => (
          <section key={section.title} className="panel">
            <h2 className="display mb-3 flex items-center gap-2 text-base text-[#efe7d6]">
              <span className="text-[#e7bb6b]">{section.icon}</span>
              {section.title}
              <span className="text-[11px] font-normal text-[#7f879a]">({section.list.length})</span>
            </h2>
            {section.list.length === 0 ? (
              <p className="text-xs text-[#6f7787]">{t("member.no_links")}</p>
            ) : (
              <ul className="space-y-1.5">
                {section.list.map((p) => {
                  const linked = relationsFor(p.id, section.type);
                  const flagged = section.type === "spouse" && intercasteFor(p.id);
                  return (
                    <li key={p.id} className="flex items-center justify-between gap-2 rounded-lg px-1 py-1">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <Link href={`/members/${p.id}`} className="truncate text-sm font-medium text-[#e3ded2] hover:text-[#e7bb6b]">
                          {p.name} {p.surname}
                        </Link>
                        {flagged && (
                          <span className="badge-intercaste" style={{ backgroundColor: intercasteHex }}>
                            {t("member.intercaste")}
                          </span>
                        )}
                      </div>
                      {linked[0] && (
                        <button
                          type="button"
                          className="text-xs text-[#6f7787] transition hover:text-rose-300"
                          onClick={() => removeRel(linked[0].id)}
                          aria-label={t("common.delete")}
                        >
                          ✕
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
      </div>

      <form onSubmit={addRelationship} className="panel space-y-3">
        <h2 className="display flex items-center gap-2 text-base text-[#efe7d6]">
          <IconLink size={15} className="text-[#e7bb6b]" />
          {t("member.add_rel")}
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="rel-type">
              {t("member.rel_type")}
            </label>
            <select
              id="rel-type"
              className="input"
              value={relType}
              onChange={(e) => setRelType(e.target.value as "parent_child" | "spouse")}
            >
              <option value="parent_child">{t("member.parent_child")}</option>
              <option value="spouse">{t("member.spouse")}</option>
            </select>
          </div>
          {relType === "parent_child" && (
            <div>
              <label className="label" htmlFor="rel-dir">
                {t("member.direction")}
              </label>
              <select
                id="rel-dir"
                className="input"
                value={direction}
                onChange={(e) => setDirection(e.target.value as "parent" | "child")}
              >
                <option value="parent">{t("member.is_parent")}</option>
                <option value="child">{t("member.is_child")}</option>
              </select>
            </div>
          )}
          <div>
            <label className="label" htmlFor="rel-other">
              {t("member.other")}
            </label>
            <select id="rel-other" className="input" value={otherId} onChange={(e) => setOtherId(e.target.value)}>
              <option value="">{t("family.pick_member")}</option>
              {allMembers
                .filter((m) => m.id !== memberId)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {fullName(m)} {m.village && `· ${m.village}`}
                  </option>
                ))}
            </select>
          </div>
        </div>
        {relType === "spouse" && (
          <label className="flex items-center gap-2 text-sm text-[#c3c8d2]">
            <input
              type="checkbox"
              checked={intercaste}
              onChange={(e) => setIntercaste(e.target.checked)}
              className="accent-[#e7bb6b]"
            />
            {t("member.flagged")}
          </label>
        )}
        <button type="submit" className="btn-primary" disabled={busy || !otherId}>
          {t("common.add")}
        </button>
      </form>

      <div className="panel">
        <h2 className="display mb-2 flex items-center gap-2 text-base text-[#efe7d6]">
          <IconRoute size={15} className="text-[#e7bb6b]" />
          {t("nav.relationships")}
        </h2>
        {rels.length === 0 ? (
          <p className="text-xs text-[#6f7787]">{t("member.no_links")}</p>
        ) : (
          <ul className="divide-y divide-white/6 text-sm">
            {rels.map((r) => {
              const other = r.member_a_id === memberId ? r.member_b_id : r.member_a_id;
              const isParentLink = r.rel_type === "parent_child" && r.member_b_id === memberId;
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[#e3ded2]">{nameOf(other)}</span>
                    <span className="text-[11px] text-[#7f879a]">
                      {r.rel_type === "spouse"
                        ? t("rel.spouse_of")
                        : isParentLink
                          ? t("member.is_parent")
                          : t("member.is_child")}
                    </span>
                    {r.is_intercaste && (
                      <span className="badge-intercaste" style={{ backgroundColor: intercasteHex }}>
                        {t("member.intercaste")}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    className="btn-ghost px-2 text-xs hover:!bg-rose-500/10 hover:!text-rose-300"
                    onClick={() => removeRel(r.id)}
                  >
                    {t("common.delete")}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {showEdit && (
        <Modal title={t("members.edit")} onClose={() => setShowEdit(false)}>
          <MemberForm
            initial={member}
            onClose={() => setShowEdit(false)}
            onSaved={(_m: MemberDetail) => {
              setShowEdit(false);
              load();
            }}
          />
        </Modal>
      )}
    </div>
  );
}
