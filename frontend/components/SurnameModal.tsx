"use client";

import { useState } from "react";
import { api, errorText, fullName, type SurnameAnalysis } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { Modal } from "@/components/Modal";

export function SurnameModal({ onClose }: { onClose: () => void }) {
  const { t } = usePrefs();
  const [names, setNames] = useState("");
  const [analysis, setAnalysis] = useState<SurnameAnalysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function analyse(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setAnalysis(null);
    if (!names.trim()) {
      setError(t("surname.need"));
      return;
    }
    setBusy(true);
    try {
      setAnalysis(
        await api<SurnameAnalysis>(
          `relationships/surname-analysis?names=${encodeURIComponent(names.trim())}`
        )
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={t("surname.title")} onClose={onClose}>
      <form onSubmit={analyse} className="space-y-3">
        <p className="text-xs leading-relaxed text-[#8b93a3]">{t("surname.subtitle")}</p>
        <div>
          <label className="label" htmlFor="surnames">{t("common.surname")}</label>
          <textarea
            id="surnames"
            className="input min-h-20"
            placeholder={t("surname.placeholder")}
            value={names}
            onChange={(e) => setNames(e.target.value)}
          />
        </div>
        {error && <p className="field-error">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onClose}>{t("common.cancel")}</button>
          <button type="submit" className="btn-primary" disabled={busy || !names.trim()}>
            {busy ? "..." : t("surname.analyse")}
          </button>
        </div>
      </form>

      {analysis && (
        <div className="mt-4 max-h-[50vh] space-y-4 overflow-y-auto border-t border-white/8 pt-4">
          <div>
            <h3 className="eyebrow mb-2">{t("surname.groups")}</h3>
            <div className="space-y-2">
              {analysis.groups.map((g) => (
                <div key={g.surname} className="rounded-xl border border-white/8 bg-black/25 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="display text-base text-[#dcfce7]">{g.surname}</p>
                    <p className="text-[11px] text-[#7f879a]">
                      {g.family_count} {t("surname.families")} · {g.member_count} {t("surname.members")}
                    </p>
                  </div>
                  {g.members.length === 0 && g.families.length === 0 ? (
                    <p className="mt-1 text-xs text-[#6f7787]">{t("surname.empty")}</p>
                  ) : (
                    <>
                      {g.families.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {g.families.map((f) => (
                            <span key={f.id} className="chip">{f.name}</span>
                          ))}
                        </div>
                      )}
                      {g.members.length > 0 && (
                        <p className="mt-2 text-[11px] leading-relaxed text-[#8b93a3]">
                          {g.members.slice(0, 8).map((m) => fullName(m)).join(", ")}
                          {g.members.length > 8 ? ` +${g.members.length - 8}` : ""}
                        </p>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          {analysis.links.length > 0 && (
            <div>
              <h3 className="eyebrow mb-2">{t("surname.links")}</h3>
              <ul className="space-y-1.5">
                {analysis.links.map((l) => (
                  <li
                    key={`${l.a}-${l.b}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/8 bg-black/20 px-3 py-2 text-xs"
                  >
                    <span className="text-[#e3ded2]">{l.a} ↔ {l.b}</span>
                    <span className={l.found ? "text-emerald-300" : "text-[#8b93a3]"}>
                      {l.found
                        ? `${t("surname.connected")} · ${l.hops} ${t("rel.hops")}`
                        : l.note || t("surname.not_connected")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
