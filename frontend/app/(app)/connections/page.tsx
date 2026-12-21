"use client";

import { useEffect, useState } from "react";
import { api, errorText, type Family, type PathResult } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { PathView } from "@/components/PathView";
import { IconLink } from "@/components/icons";

export default function ConnectionsPage() {
  const { t } = usePrefs();
  const [families, setFamilies] = useState<Family[]>([]);
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [result, setResult] = useState<PathResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">{t("nav.connections")}</p>
        <h1 className="display mt-1 text-3xl text-[#f3ecdd]">{t("conn.title")}</h1>
        <p className="mt-1 text-sm text-[#8b93a3]">{t("conn.subtitle")}</p>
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
    </div>
  );
}
