"use client";

import { useState } from "react";
import { api, errorText, type Gender, type MemberBrief, type MemberDetail } from "@/lib/api";
import { formatDate, parseDisplayDate } from "@/lib/format";
import { usePrefs } from "@/lib/prefs";
import { MemberPicker } from "./MemberPicker";

type RelativeAction = "none" | "parent" | "child" | "spouse";

export function MemberForm({
  initial,
  onSaved,
  onClose,
  familyId,
  members = [],
}: {
  initial?: MemberBrief | null;
  onSaved: (member: MemberDetail) => void;
  onClose: () => void;
  familyId?: number;
  members?: MemberBrief[];
}) {
  const { t } = usePrefs();
  const [name, setName] = useState(initial?.name ?? "");
  const [surname, setSurname] = useState(initial?.surname ?? "");
  const [village, setVillage] = useState(initial?.village ?? "");
  const [gender, setGender] = useState<Gender>(initial?.gender ?? "");
  const [isAlive, setIsAlive] = useState(initial?.is_alive ?? true);
  const [dobText, setDobText] = useState(formatDate(initial?.dob));
  const [deathYear, setDeathYear] = useState(initial?.dod?.slice(0, 4) ?? "");
  const [marriedFrom, setMarriedFrom] = useState(initial?.married_from ?? "");
  const [marriedTo, setMarriedTo] = useState(initial?.married_to ?? "");
  const [marriedOut, setMarriedOut] = useState(Boolean(initial?.married_to));
  const [birthOrder, setBirthOrder] = useState(String(initial?.birth_order || ""));
  const [unknown, setUnknown] = useState(initial?.relation_unknown ?? false);
  const [adopted, setAdopted] = useState(initial?.is_adopted ?? false);
  const [relativeAction, setRelativeAction] = useState<RelativeAction>("none");
  const [relatedId, setRelatedId] = useState("");
  const [spouseOrder, setSpouseOrder] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const showMarriage = gender === "female" && (Boolean(initial) || relativeAction === "spouse");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // A rapid second click must not create the same person twice.
    if (busy) return;
    setBusy(true);
    setError("");
    const dob = parseDisplayDate(dobText);
    if (dobText.trim() && !dob) {
      setError(t("member.date_format"));
      setBusy(false);
      return;
    }
    try {
      const body = {
        name: name.trim(),
        surname: surname.trim(),
        village: village.trim(),
        gender,
        is_alive: isAlive,
        dob: dob || null,
        dod: isAlive || !deathYear ? null : `${deathYear}-01-01`,
        married_from: marriedFrom.trim(),
        married_to: marriedTo.trim(),
        birth_order: Number(birthOrder) || 0,
        generation_override: initial?.generation_override ?? null,
        relation_unknown: unknown,
        is_adopted: adopted,
      };
      let saved: MemberDetail;
      if (initial) {
        saved = await api<MemberDetail>(`members/${initial.id}`, { method: "PATCH", json: body });
      } else {
        saved = await api<MemberDetail>("members", { method: "POST", json: body });
        // The person now exists. If a later link fails, keep the person and
        // report the problem, so a retry cannot create a duplicate.
        try {
          if (familyId) {
            await api(`families/${familyId}/members?member_id=${saved.id}`, { method: "POST" });
          }
          if (relativeAction !== "none" && relatedId) {
            const other = Number(relatedId);
            const parentId =
              relativeAction === "parent" ? saved.id : relativeAction === "child" ? other : saved.id;
            const childId =
              relativeAction === "parent" ? other : relativeAction === "child" ? saved.id : other;
            await api("relationships", {
              method: "POST",
              json: {
                rel_type: relativeAction === "spouse" ? "spouse" : "parent_child",
                member_a_id: parentId,
                member_b_id: childId,
                spouse_order: relativeAction === "spouse" ? Number(spouseOrder) || 1 : 0,
                co_parent_id: null,
                is_adopted: false,
                is_intercaste: false,
              },
            });
          }
        } catch (linkError) {
          onSaved(saved);
          setError(`${saved.name} was saved, but the link failed: ${errorText(linkError)}`);
          return;
        }
      }
      onSaved(saved);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label className="label" htmlFor="m-name">{t("common.name")}</label>
        <input id="m-name" className="input" value={name} required maxLength={120}
          onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="m-surname">{t("common.surname")}</label>
          <input id="m-surname" className="input" value={surname} maxLength={120}
            onChange={(e) => setSurname(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="m-village">{t("common.village")}</label>
          <input id="m-village" className="input" value={village} maxLength={120}
            onChange={(e) => setVillage(e.target.value)} />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="m-gender">{t("gender.label")}</label>
          <select id="m-gender" className="input" value={gender}
            onChange={(e) => setGender(e.target.value as Gender)}>
            <option value="">{t("gender.unknown")}</option>
            <option value="male">{t("gender.male")}</option>
            <option value="female">{t("gender.female")}</option>
            <option value="other">{t("gender.other")}</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="m-birth-order">{t("member.birth_order")}</label>
          <input id="m-birth-order" type="number" min={0} max={99} className="input"
            value={birthOrder} placeholder="1"
            onChange={(e) => setBirthOrder(e.target.value)} />
        </div>
      </div>

      {showMarriage && (
        <div className="space-y-3 rounded-xl border border-pink-300/20 bg-pink-300/[0.04] p-3">
          <p className="text-xs font-semibold text-pink-200">{t("member.marriage_place")}</p>
          <label className="flex items-center gap-2 text-xs text-[#e7c7d7]">
            <input type="checkbox" className="accent-[#f9a8d4]" checked={marriedOut}
              onChange={(e) => setMarriedOut(e.target.checked)} />
            {t("member.marries_out")}
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            {!marriedOut && (
              <div>
                <label className="label" htmlFor="m-married-from">{t("member.married_from")}</label>
                <input id="m-married-from" className="input" value={marriedFrom} maxLength={120}
                  placeholder={t("member.married_from_ph")}
                  onChange={(e) => setMarriedFrom(e.target.value)} />
              </div>
            )}
            {marriedOut && (
              <div>
                <label className="label" htmlFor="m-married-to">{t("member.married_to")}</label>
                <input id="m-married-to" className="input" value={marriedTo} maxLength={120}
                  placeholder={t("member.married_to_ph")}
                  onChange={(e) => setMarriedTo(e.target.value)} />
              </div>
            )}
          </div>
          <p className="text-[11px] leading-relaxed text-[#b8a7b3]">{t("member.marries_out_hint")}</p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="m-dob">{t("member.dob")}</label>
          <input id="m-dob" type="text" inputMode="numeric" className="input"
            value={dobText} placeholder="dd/mm/yyyy"
            onChange={(e) => setDobText(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="m-dod">{t("member.dod")}</label>
          <input id="m-dod" type="number" min={1} max={9999} className="input"
            value={deathYear} disabled={isAlive} placeholder={t("member.dod_ph")}
            onChange={(e) => setDeathYear(e.target.value)} />
        </div>
      </div>
      <p className="text-[11px] text-[#6f7787]">{t("member.date_format")}</p>

      <div className="flex flex-wrap gap-4 rounded-xl border border-white/8 bg-black/20 px-3 py-2.5">
        <label className="flex items-center gap-2 text-xs text-[#c3c8d2]">
          <input type="checkbox" className="accent-[#4ade80]" checked={isAlive}
            onChange={(e) => { setIsAlive(e.target.checked); if (e.target.checked) setDeathYear(""); }} />
          {t("member.alive")}
        </label>
        <label className="flex items-center gap-2 text-xs text-[#c3c8d2]">
          <input type="checkbox" className="accent-[#4ade80]" checked={adopted}
            onChange={(e) => setAdopted(e.target.checked)} />
          {t("member.adopted")}
        </label>
        <label className="flex items-center gap-2 text-xs text-[#c3c8d2]">
          <input type="checkbox" className="accent-[#4ade80]" checked={unknown}
            onChange={(e) => setUnknown(e.target.checked)} />
          {t("member.relation_unknown")}
        </label>
      </div>

      {!initial && members.length > 0 && (
        <div className="space-y-3 rounded-xl border border-[#4ade80]/20 bg-[#4ade80]/[0.04] p-3">
          <p className="text-xs font-semibold text-[#bbf7d0]">{t("member.add_relation_new")}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="m-relation">{t("member.relation_to")}</label>
              <select id="m-relation" className="input" value={relativeAction}
                onChange={(e) => setRelativeAction(e.target.value as RelativeAction)}>
                <option value="none">{t("member.rel_none")}</option>
                <option value="parent">{t("member.rel_parent")}</option>
                <option value="child">{t("member.rel_child")}</option>
                <option value="spouse">{t("member.rel_spouse")}</option>
              </select>
            </div>
            {relativeAction !== "none" && (
              <div>
                <label className="label" htmlFor="m-related">{t("member.select_related")}</label>
                <MemberPicker
                  id="m-related"
                  members={members}
                  value={relatedId}
                  onChange={setRelatedId}
                />
              </div>
            )}
            {relativeAction === "spouse" && (
              <div>
                <label className="label" htmlFor="m-spouse-order">{t("member.spouses")}</label>
                <input id="m-spouse-order" type="number" min={1} max={9} className="input"
                  value={spouseOrder} onChange={(e) => setSpouseOrder(e.target.value)} />
              </div>
            )}
          </div>
        </div>
      )}

      {error && <p className="field-error">{error}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className="btn-outline" onClick={onClose}>{t("common.cancel")}</button>
        <button type="submit" className="btn-primary" disabled={busy || !name.trim()}>
          {busy ? "..." : t("common.save")}
        </button>
      </div>
    </form>
  );
}
