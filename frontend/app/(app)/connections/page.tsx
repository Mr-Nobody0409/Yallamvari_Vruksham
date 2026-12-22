"use client";

import { useEffect, useState } from "react";
import {
  api,
  errorText,
  fullName,
  type Family,
  type PathResult,
  type SurnameAnalysis,
} from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { PathView } from "@/components/PathView";
import { Modal } from "@/components/Modal";
import { IconLink, IconSearch, TreeMark } from "@/components/icons";

export default function ConnectionsPage() {
  const { t } = usePrefs();
  const [families, setFamilies] = useState<Family[]>([]);
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [result, setResult] = useState<PathResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [surnameOpen, setSurnameOpen] = useState(false);
  const [names, setNames] = useState("");
  const [analysis, setAnalysis] = useState<SurnameAnalysis | null>(null);
  const [surnameBusy, setSurnameBusy] = useState(false);
  const [surnameError, setSurnameError] = useState("");

  useEffect(() => {
    api<Family[]>("families")
      .then((list) => {
        setFamilies(list);
        const params = new URLSearchParams(window.location.search);
        const preset = params.get("family");
        if (preset && list.some((f) => String(f.id) === preset)) setA(preset);
      })
      .catch((e) => setError(errorText(e)));
  }, []);

  async function find(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResult(null);
    if (!a || !b) {
      setError(t("conn.pick"));
      return;
    }
    if (a === b) {
      setError(t("conn.same"));
      return;
    }
    setBusy(true);
    try {
      setResult(await api<PathResult>(`relationships/connections?family_a=${a}&family_b=${b}`));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function analyseSurnames(e: React.FormEvent) {
    e.preventDefault();
    setSurnameError("");
    setAnalysis(null);
    const clean = names.trim();
    if (!clean) {
      setSurnameError(t("surname.need"));
      return;
    }
    setSurnameBusy(true);
    try {
      setAnalysis(await api<SurnameAnalysis>(`relationships/surname-analysis?names=${encodeURIComponent(clean)}`));
    } catch (err) {
      setSurnameError(errorText(err));
    } finally {
      setSurnameBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow flex items-center gap-1.5">
            <TreeMark size={13} />
            {t("nav.connections")}
          </p>
          <h1 className="display mt-1 text-3xl text-[#e9f2ec]">{t("conn.title")}</h1>
          <p className="mt-1 text-sm text-[#8b93a3]">{t("conn.subtitle")}</p>
        </div>
        <button type="button" className="btn-outline" onClick={() => setSurnameOpen(true)}>
          <IconSearch size={15} />
          {t("surname.open")}
        </button>
      </div>

      <form onSubmit={find} className="panel grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="family-a">
            {t("conn.family_a")}
          </label>
          <select id="family-a" className="input" value={a} onChange={(e) => setA(e.target.value)}>
            <option value="">{t("conn.pick")}</option>
            {families.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
                {f.surname ? ` · ${f.surname}` : ""}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="family-b">
            {t("conn.family_b")}
          </label>
          <select id="family-b" className="input" value={b} onChange={(e) => setB(e.target.value)}>
            <option value="">{t("conn.pick")}</option>
            {families.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
                {f.surname ? ` · ${f.surname}` : ""}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn-primary" disabled={busy}>
          <IconLink size={15} />
          {t("conn.find")}
        </button>
      </form>

      {error && <p className="field-error">{error}</p>}
      {result && <PathView result={result} />}

      {surnameOpen && (
        <Modal title={t("surname.title")} onClose={() => setSurnameOpen(false)}>
          <form onSubmit={analyseSurnames} className="space-y-3">
            <p className="text-xs leading-relaxed text-[#8b93a3]">{t("surname.subtitle")}</p>
            <div>
              <label className="label" htmlFor="surnames">
                {t("common.surname")}
              </label>
              <textarea
                id="surnames"
                className="input min-h-20"
                placeholder={t("surname.placeholder")}
                value={names}
                onChange={(e) => setNames(e.target.value)}
              />
            </div>
            {surnameError && <p className="field-error">{surnameError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-outline" onClick={() => setSurnameOpen(false)}>
                {t("common.cancel")}
              </button>
              <button type="submit" className="btn-primary" disabled={surnameBusy || !names.trim()}>
                {surnameBusy ? "..." : t("surname.analyse")}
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
                                <span key={f.id} className="chip">
                                  {f.name}
                                  {f.village ? ` · ${f.village}` : ""}
                                </span>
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
                        <span className="text-[#e3ded2]">
                          {l.a} ↔ {l.b}
                        </span>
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
      )}
    </div>
  );
}
