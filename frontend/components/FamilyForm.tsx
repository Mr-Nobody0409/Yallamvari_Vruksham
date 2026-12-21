"use client";

import { useState } from "react";
import { api, errorText, fullName, type Family, type FamilyDetail, type MemberBrief } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";

export function FamilyForm({
  initial,
  members,
  onSaved,
  onClose,
}: {
  initial?: Family | null;
  members: MemberBrief[];
  onSaved: (family: FamilyDetail) => void;
  onClose: () => void;
}) {
  const { t } = usePrefs();
  const [name, setName] = useState(initial?.name ?? "");
  const [surname, setSurname] = useState(initial?.surname ?? "");
  const [village, setVillage] = useState(initial?.village ?? "");
  const [rootId, setRootId] = useState(initial?.root_member_id ? String(initial.root_member_id) : "");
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
        root_member_id: rootId ? Number(rootId) : null,
      };
      const saved = initial
        ? await api<FamilyDetail>(`families/${initial.id}`, { method: "PATCH", json: body })
        : await api<FamilyDetail>("families", { method: "POST", json: body });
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
        <label className="label" htmlFor="f-name">{t("common.name")}</label>
        <input id="f-name" className="input" value={name} required maxLength={120}
          onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="f-surname">{t("common.surname")}</label>
          <input id="f-surname" className="input" value={surname} maxLength={120}
            onChange={(e) => setSurname(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="f-village">{t("common.village")}</label>
          <input id="f-village" className="input" value={village} maxLength={120}
            onChange={(e) => setVillage(e.target.value)} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="f-root">{t("families.root")}</label>
        <select id="f-root" className="input" value={rootId} onChange={(e) => setRootId(e.target.value)}>
          <option value="">{t("common.none")}</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>{fullName(m)}</option>
          ))}
        </select>
        <p className="mt-1 text-xs text-slate-500">{t("families.root_hint")}</p>
      </div>
      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className="btn-outline" onClick={onClose}>{t("common.cancel")}</button>
        <button type="submit" className="btn-primary" disabled={busy || !name.trim()}>
          {busy ? "..." : t("common.save")}
        </button>
      </div>
    </form>
  );
}
