"use client";

import { useEffect, useState } from "react";
import { api, errorText, type MemberBrief, type PathResult } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { PathView } from "@/components/PathView";
import { MemberPicker } from "@/components/MemberPicker";
import { IconRoute } from "@/components/icons";

export default function RelationshipsPage() {
  const { t } = usePrefs();
  const [members, setMembers] = useState<MemberBrief[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [result, setResult] = useState<PathResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<MemberBrief[]>("members?limit=2000")
      .then((list) => {
        setMembers(list);
        const params = new URLSearchParams(window.location.search);
        if (params.get("from")) setFrom(params.get("from")!);
        if (params.get("to")) setTo(params.get("to")!);
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, []);

  async function find(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setResult(null);
    if (!from || !to) {
      setError(t("rel.pick_both"));
      return;
    }
    if (from === to) {
      setError(t("rel.self"));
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

      <form onSubmit={find} className="panel space-y-3">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
          <div>
            <label className="label" htmlFor="from">
              {t("rel.from")}
            </label>
            <MemberPicker id="from" members={members} value={from} onChange={setFrom} />
          </div>
          <button
            type="button"
            className="btn-outline h-[42px] px-3"
            onClick={() => {
              setFrom(to);
              setTo(from);
              setResult(null);
            }}
            aria-label={t("rel.swap")}
            title={t("rel.swap")}
          >
            ⇄
          </button>
          <div>
            <label className="label" htmlFor="to">
              {t("rel.to")}
            </label>
            <MemberPicker id="to" members={members} value={to} onChange={setTo} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary" disabled={busy || loading}>
            <IconRoute size={15} />
            {busy ? t("common.loading") : t("rel.find")}
          </button>
          {loading && <span className="text-xs text-[#7f879a]">{t("common.loading")}</span>}
        </div>
      </form>

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {result && <PathView result={result} />}
    </div>
  );
}
