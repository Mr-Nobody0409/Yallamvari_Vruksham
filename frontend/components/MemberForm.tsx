"use client";

import { useState } from "react";
import { api, errorText, type MemberBrief, type MemberDetail } from "@/lib/api";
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = { name: name.trim(), surname: surname.trim(), village: village.trim() };
      let saved: MemberDetail;
      if (initial) {
        saved = await api<MemberDetail>(`members/${initial.id}`, { method: "PATCH", json: body });
      } else if (familyId) {
        await api(`families/${familyId}/members`, { method: "POST", json: body });
        saved = { ...body, id: 0, created_at: "", families: [], parents: [], children: [], spouses: [] };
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
