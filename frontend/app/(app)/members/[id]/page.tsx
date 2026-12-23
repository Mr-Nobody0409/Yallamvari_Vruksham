"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  api,
  errorText,
  fullName,
  genderHex,
  type MemberBrief,
  type MemberDetail,
  type Relationship,
} from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { formatDate, formatYear, yearsBetween } from "@/lib/format";
import { Modal } from "@/components/Modal";
import { MemberForm } from "@/components/MemberForm";
import { MemberPicker } from "@/components/MemberPicker";
import {
  IconEdit,
  IconFamily,
  IconFlag,
  IconLeaf,
  IconLink,
  IconMemorial,
  IconRoute,
  IconUsers,
} from "@/components/icons";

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
  const [adopted, setAdopted] = useState(false);
  const [spouseOrder, setSpouseOrder] = useState("1");
  const [coParent, setCoParent] = useState("");
  const [linkCoParent, setLinkCoParent] = useState(true);
  const [birthOrder, setBirthOrder] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const detail = await api<MemberDetail>(`members/${memberId}`);
      setMember(detail);
      setBirthOrder(String(detail.birth_order || ""));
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
    if (!error) return <p className="text-sm text-[#8b93a3]">{t("common.loading")}</p>;
    return (
      <div className="space-y-4">
        <Link href="/members" className="inline-flex items-center gap-1.5 text-xs text-[#8b93a3] transition hover:text-[#4ade80]">
          ← {t("common.back")}
        </Link>
        <div className="panel space-y-3">
          <p className="field-error" role="alert">{error}</p>
          <p className="text-sm text-[#8b93a3]">{t("member.not_found")}</p>
        </div>
      </div>
    );
  }

  const nameOf = (id: number) => {
    const m = allMembers.find((x) => x.id === id) ?? member;
    return fullName(m);
  };

  const briefOf = (id: number) => allMembers.find((x) => x.id === id);

  const intercasteFor = (spouseId: number) =>
    rels.some(
      (r) =>
        r.rel_type === "spouse" &&
        r.is_intercaste &&
        ((r.member_a_id === memberId && r.member_b_id === spouseId) ||
          (r.member_b_id === memberId && r.member_a_id === spouseId))
    );

  const spouseRel = (spouseId: number) =>
    rels.find(
      (r) =>
        r.rel_type === "spouse" &&
        ((r.member_a_id === memberId && r.member_b_id === spouseId) ||
          (r.member_b_id === memberId && r.member_a_id === spouseId))
    );

  const spouseOrderOf = (id: number) => spouseRel(id)?.spouse_order ?? 0;

  const orderLabel = (n: number) => {
    if (!n) return "";
    return t(member.gender === "female" ? "member.husband_order" : "member.wife_order").replace("{n}", String(n));
  };

  const childOrderLabel = (childId: number) => {
    if (member.gender === "female") return "";
    const rel = rels.find(
      (r) => r.rel_type === "parent_child" && r.member_a_id === memberId && r.member_b_id === childId
    );
    if (!rel?.co_parent_id) return "";
    const order = spouseOrderOf(rel.co_parent_id);
    if (!order) return "";
    return t("member.child_of_wife").replace("{n}", String(order));
  };

  async function addRelationship(e: React.FormEvent) {
    e.preventDefault();
    if (!otherId || busy) return;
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
          is_adopted: relType === "parent_child" ? adopted : false,
          spouse_order: relType === "spouse" ? Number(spouseOrder) || 0 : 0,
          co_parent_id:
            relType === "parent_child" && direction === "parent" && coParent ? Number(coParent) : null,
          link_co_parent:
            relType === "parent_child" && direction === "parent" && Boolean(coParent) && linkCoParent,
        },
      });
      setOtherId("");
      setIntercaste(false);
      setAdopted(false);
      setCoParent("");
      setLinkCoParent(true);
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

  async function saveBirthOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!member) return;
    try {
      await api(`members/${memberId}`, {
        method: "PATCH",
        json: {
          name: member.name,
          surname: member.surname,
          village: member.village,
          gender: member.gender,
          is_alive: member.is_alive,
          dob: member.dob,
          dod: member.dod,
          married_from: member.married_from,
          married_to: member.married_to,
          birth_order: Number(birthOrder) || 0,
          generation_override: member.generation_override,
          relation_unknown: member.relation_unknown,
          is_adopted: member.is_adopted,
        },
      });
      load();
    } catch (err) {
      setError(errorText(err));
    }
  }

  const relationsFor = (otherId: number, type: string) =>
    rels.filter(
      (r) =>
        r.rel_type === type &&
        ((r.member_a_id === memberId && r.member_b_id === otherId) ||
          (r.member_b_id === memberId && r.member_a_id === otherId))
    );

  const genderKey = member.gender || "unknown";
  const isFamilyHead = member.families.some((f) => f.root_member_id === member.id);
  const ageCount = member.is_alive ? yearsBetween(member.dob) : null;

  const sections = [
    { title: t("member.parents"), list: member.parents, type: "parent_child", icon: <IconUsers size={15} /> },
    { title: t("member.children"), list: member.children, type: "parent_child", icon: <IconUsers size={15} /> },
    { title: t("member.siblings"), list: member.siblings, type: "parent_child", icon: <IconUsers size={15} /> },
    { title: t("member.spouses"), list: member.spouses, type: "spouse", icon: <IconLink size={15} /> },
  ];

  return (
    <div className="space-y-5">
      <Link href="/members" className="inline-flex items-center gap-1.5 text-xs text-[#8b93a3] transition hover:text-[#4ade80]">
        ← {t("common.back")}
      </Link>

      <div className="panel rise relative overflow-hidden">
        <div className="ring-tree pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-60" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <span
              className="display grid h-16 w-16 shrink-0 place-items-center rounded-full border-2 bg-[#0d1511] text-2xl"
              style={{ borderColor: genderHex(member.gender), color: genderHex(member.gender) }}
            >
              {member.name.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <p className="eyebrow">{t("member.title")}</p>
              <h1 className="display mt-1 text-3xl text-[#e9f2ec]">
                {member.name} {member.surname}
              </h1>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <span
                  className="chip"
                  style={{ borderColor: `${genderHex(member.gender)}66`, color: genderHex(member.gender) }}
                >
                  {t(`gender.${genderKey}`)}
                </span>
                <span className={`chip ${member.is_alive ? "border-emerald-400/30 text-emerald-300" : "text-[#9ca3af]"}`}>
                  {member.is_alive ? <IconLeaf size={12} /> : <IconMemorial size={12} />}
                  {member.is_alive ? t("member.alive") : t("member.deceased")}
                </span>
                {isFamilyHead && (
                  <span className="chip border-[#4ade80]/50 text-[#4ade80]">★ {t("member.head")}</span>
                )}
                {member.is_adopted && (
                  <span className="chip border-violet-400/30 text-violet-300">{t("member.adopted")}</span>
                )}
                {member.relation_unknown && (
                  <span className="chip border-amber-400/40 text-amber-300">
                    <IconFlag size={12} />
                    {t("member.relation_unknown")}
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-[#8b93a3]">
                {member.dob && <span>{t("member.dob")}: {formatDate(member.dob)}</span>}
                {!member.is_alive && member.dod && <span>{t("member.dod")}: {formatYear(member.dod)}</span>}
                {ageCount !== null && (
                  <span className="text-[#86efac]">
                    {t("member.age")}: {ageCount}
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {member.families.map((f) => (
                  <Link key={f.id} href={`/families/${f.id}`} className="chip hover:border-[#4ade80]/40 hover:text-[#4ade80]">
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

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      {member.relation_unknown && (
        <div className="panel flex flex-wrap items-center gap-3 border-amber-400/25 !bg-amber-400/[0.05]">
          <IconFlag size={18} className="text-amber-300" />
          <p className="flex-1 text-sm text-amber-200">{t("member.relation_unknown_hint")}</p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {sections.map((section) => (
          <section key={section.title} className="panel">
            <h2 className="display mb-3 flex items-center gap-2 text-base text-[#e6efe9]">
              <span className="text-[#4ade80]">{section.icon}</span>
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
                  const order = section.type === "spouse" ? spouseOrderOf(p.id) : 0;
                  const divorced = section.type === "spouse" && Boolean(spouseRel(p.id)?.is_divorced);
                  const childOf = section.title === t("member.children") ? childOrderLabel(p.id) : "";
                  const siblingRole =
                    section.title === t("member.siblings")
                      ? t(p.gender === "male" ? "gender.male" : p.gender === "female" ? "gender.female" : "gender.unknown")
                      : "";
                  return (
                    <li key={p.id} className="rounded-lg px-1 py-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: genderHex(p.gender) }}
                          />
                          <Link href={`/members/${p.id}`} className="truncate text-sm font-medium text-[#e3ded2] hover:text-[#4ade80]">
                            {p.name} {p.surname}
                          </Link>
                          {flagged && (
                            <span className="badge-intercaste" style={{ backgroundColor: intercasteHex }}>
                              {t("member.intercaste")}
                            </span>
                          )}
                          {divorced && (
                            <span className="chip border-rose-400/40 text-rose-300">{t("member.divorced")}</span>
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
                      </div>
                      {(order > 0 || childOf || siblingRole) && (
                        <p className="mt-0.5 pl-3.5 text-[10.5px] text-[#7f879a]">
                          {order > 0 ? orderLabel(order) : childOf || siblingRole}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
      </div>

      <form onSubmit={saveBirthOrder} className="panel flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="display text-base text-[#e6efe9]">{t("member.birth_order")}</h2>
          <p className="mt-1 text-xs text-[#7f879a]">{t("member.birth_order_hint")}</p>
        </div>
        <input
          type="number"
          min={0}
          max={99}
          className="input max-w-28"
          value={birthOrder}
          onChange={(e) => setBirthOrder(e.target.value)}
          aria-label={t("member.birth_order")}
        />
        <button type="submit" className="btn-outline">{t("common.save")}</button>
      </form>

      <form onSubmit={addRelationship} className="panel space-y-3">
        <h2 className="display flex items-center gap-2 text-base text-[#e6efe9]">
          <IconLink size={15} className="text-[#4ade80]" />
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
              onChange={(e) => {
                const value = e.target.value as "parent_child" | "spouse";
                setRelType(value);
                if (value === "spouse" && member.spouses.length > 0) {
                  const top = Math.max(...member.spouses.map((s) => spouseOrderOf(s.id)));
                  setSpouseOrder(String(top + 1));
                }
              }}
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
          {relType === "spouse" && (
            <div>
              <label className="label" htmlFor="rel-order">
                {t("member.spouses")}
              </label>
              <input
                id="rel-order"
                type="number"
                min={0}
                max={9}
                className="input"
                value={spouseOrder}
                onChange={(e) => setSpouseOrder(e.target.value)}
              />
            </div>
          )}
          <div>
            <label className="label" htmlFor="rel-other">
              {t("member.other")}
            </label>
            <MemberPicker
              id="rel-other"
              members={allMembers.filter((m) => m.id !== memberId)}
              value={otherId}
              onChange={setOtherId}
            />
          </div>
        </div>

        {relType === "parent_child" && direction === "parent" && member.spouses.length > 0 && (
          <div>
            <label className="label" htmlFor="rel-coparent">
              {t("member.co_parent")}
            </label>
            <select id="rel-coparent" className="input" value={coParent} onChange={(e) => setCoParent(e.target.value)}>
              <option value="">{t("member.co_parent_none")}</option>
              {member.spouses.map((s) => {
                const order = spouseOrderOf(s.id);
                return (
                  <option key={s.id} value={s.id}>
                    {fullName(s)}
                    {order ? ` · ${orderLabel(order)}` : ""}
                  </option>
                );
              })}
            </select>
            {coParent && (
              <label className="mt-2 flex items-center gap-2 text-xs text-[#c3c8d2]">
                <input
                  type="checkbox"
                  checked={linkCoParent}
                  onChange={(e) => setLinkCoParent(e.target.checked)}
                  className="accent-[#4ade80]"
                />
                {t("member.link_co_parent")}
              </label>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-4">
          {relType === "spouse" && (
            <label className="flex items-center gap-2 text-sm text-[#c3c8d2]">
              <input
                type="checkbox"
                checked={intercaste}
                onChange={(e) => setIntercaste(e.target.checked)}
                className="accent-[#4ade80]"
              />
              {t("member.flagged")}
            </label>
          )}
          {relType === "parent_child" && (
            <label className="flex items-center gap-2 text-sm text-[#c3c8d2]">
              <input
                type="checkbox"
                checked={adopted}
                onChange={(e) => setAdopted(e.target.checked)}
                className="accent-[#4ade80]"
              />
              {t("member.adopted")}
            </label>
          )}
        </div>

        <button type="submit" className="btn-primary" disabled={busy || !otherId}>
          {t("common.add")}
        </button>
      </form>

      <div className="panel">
        <h2 className="display mb-2 flex items-center gap-2 text-base text-[#e6efe9]">
          <IconRoute size={15} className="text-[#4ade80]" />
          {t("nav.relationships")}
        </h2>
        {rels.length === 0 ? (
          <p className="text-xs text-[#6f7787]">{t("member.no_links")}</p>
        ) : (
          <ul className="divide-y divide-white/6 text-sm">
            {rels.map((r) => {
              const other = r.member_a_id === memberId ? r.member_b_id : r.member_a_id;
              const otherPerson = briefOf(other);
              const isParentLink = r.rel_type === "parent_child" && r.member_b_id === memberId;
              const role =
                r.rel_type === "spouse"
                  ? t("rel.spouse_of")
                  : isParentLink
                    ? t("member.is_parent")
                    : t("member.is_child");
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[#e3ded2]">{nameOf(other)}</span>
                    <span className="text-[11px] text-[#7f879a]">{role}</span>
                    {r.rel_type === "parent_child" && otherPerson && (
                      <span className="text-[10.5px] text-[#6f7787]">
                        {t(`gender.${otherPerson.gender || "unknown"}`)}
                      </span>
                    )}
                    {r.is_adopted && <span className="chip border-violet-400/30 text-violet-300">{t("member.adopted")}</span>}
                    {r.spouse_order > 0 && <span className="chip">{r.spouse_order}</span>}
                    {r.is_divorced && <span className="chip border-rose-400/40 text-rose-300">{t("member.divorced")}</span>}
                    {r.label && <span className="chip">{r.label}</span>}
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
