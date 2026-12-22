"use client";

import { useEffect, useState } from "react";
import { api, errorText, fullName, type MemberBrief, type PathResult } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { PathView } from "@/components/PathView";
import { IconRoute } from "@/components/icons";

export default function RelationshipsPage() {
  const { t } = usePrefs();
  const [members, setMembers] = useState<MemberBrief[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [result, setResult] = useState<PathResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<MemberBrief[]>("members")
      .then((list) => {
        setMembers(list);
        const params = new URLSearchParams(window.location.search);
        if (params.get("from")) setFrom(params.get("from")!);
        if (params.get("to")) setTo(params.get("to")!);
      })
      .catch((e) => setError(errorText(e)));
  }, []);

  async function find(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResult(null);
    if (!from || !to) {
      setError(t("rel.pick_both"));
      return;
    }
    setBusy(true);
    try {
      setResult(await api<PathResult>(`relationships/path?from=${from}&to=${to}`));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">{t("nav.relationships")}</p>
        <h1 className="display mt-1 text-3xl text-[#e9f2ec]">{t("rel.title")}</h1>
        <p className="mt-1 text-sm text-[#8b93a3]">{t("rel.subtitle")}</p>
      </div>

      <form onSubmit={find} className="panel grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="from">
            {t("rel.from")}
          </label>
          <select id="from" className="input" value={from} onChange={(e) => setFrom(e.target.value)}>
            <option value="">{t("family.pick_member")}</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {fullName(m)} {m.village && `· ${m.village}`}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="to">
            {t("rel.to")}
          </label>
          <select id="to" className="input" value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">{t("family.pick_member")}</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {fullName(m)} {m.village && `· ${m.village}`}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn-primary" disabled={busy}>
          <IconRoute size={15} />
          {t("rel.find")}
        </button>
      </form>

      {error && <p className="field-error">{error}</p>}
      {result && <PathView result={result} />}
    </div>
  );
}
