"use client";

import { useState } from "react";
import { api, errorText, type Gender, type MemberBrief, type MemberDetail } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";

export function MemberForm({
  initial,
  onSaved,
  onClose,
  familyId,
}: {
  initial?: MemberBrief | null;
  onSaved: (member: MemberDetail) => void;
  onClose: () => void;
  familyId?: number;
}) {
  const { t } = usePrefs();
  const [name, setName] = useState(initial?.name ?? "");
  const [surname, setSurname] = useState(initial?.surname ?? "");
  const [village, setVillage] = useState(initial?.village ?? "");
  const [gender, setGender] = useState<Gender>(initial?.gender ?? "");
  const [isAlive, setIsAlive] = useState(initial?.is_alive ?? true);
  const [dob, setDob] = useState(initial?.dob ?? "");
  const [dod, setDod] = useState(initial?.dod ?? "");
  const [marriedFrom, setMarriedFrom] = useState(initial?.married_from ?? "");
  const [unknown, setUnknown] = useState(initial?.relation_unknown ?? false);
  const [adopted, setAdopted] = useState(initial?.is_adopted ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = {
        name: name.trim(),
        surname: surname.trim(),
        village: village.trim(),
        gender,
        is_alive: isAlive,
        dob: dob || null,
        dod: isAlive ? null : dod || null,
        married_from: marriedFrom.trim(),
        relation_unknown: unknown,
        is_adopted: adopted,
      };
      let saved: MemberDetail;
      if (initial) {
        saved = await api<MemberDetail>(`members/${initial.id}`, { method: "PATCH", json: body });
      } else if (familyId) {
        await api(`families/${familyId}/members`, { method: "POST", json: body });
        saved = {
          ...body,
          id: 0,
          created_at: "",
          families: [],
          parents: [],
          children: [],
          siblings: [],
          spouses: [],
        } as MemberDetail;
      } else {
        saved = await api<MemberDetail>("members", { method: "POST", json: body });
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
          <label className="label" htmlFor="m-married-from">{t("member.married_from")}</label>
          <input id="m-married-from" className="input" value={marriedFrom} maxLength={120}
            placeholder={t("member.married_from_ph")}
            onChange={(e) => setMarriedFrom(e.target.value)} />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="m-dob">{t("member.dob")}</label>
          <input id="m-dob" type="date" className="input" value={dob}
            onChange={(e) => setDob(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="m-dod">{t("member.dod")}</label>
          <input id="m-dod" type="date" className="input" value={dod} disabled={isAlive}
            onChange={(e) => setDod(e.target.value)} />
        </div>
      </div>

      <div className="flex flex-wrap gap-4 rounded-xl border border-white/8 bg-black/20 px-3 py-2.5">
        <label className="flex items-center gap-2 text-xs text-[#c3c8d2]">
          <input type="checkbox" className="accent-[#4ade80]" checked={isAlive}
            onChange={(e) => { setIsAlive(e.target.checked); if (e.target.checked) setDod(""); }} />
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
