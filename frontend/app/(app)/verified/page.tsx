"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, errorText, fullName, type MemberBrief, type Relationship } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { IconLink, TreeMark } from "@/components/icons";

export default function VerifiedLinksPage() {
  const { t } = usePrefs();
  const [rels, setRels] = useState<Relationship[]>([]);
  const [members, setMembers] = useState<MemberBrief[]>([]);
  const [q, setQ] = useState("");
  const [onlyUnverified, setOnlyUnverified] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savedId, setSavedId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [labels, setLabels] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    try {
      const [list, people] = await Promise.all([
        api<Relationship[]>("relationships"),
        api<MemberBrief[]>("members?limit=2000"),
      ]);
      setRels(list);
      setMembers(people);
      setLabels(Object.fromEntries(list.map((r) => [r.id, r.label || ""])));
      setError("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const nameOf = useMemo(() => {
    const map = new Map(members.map((m) => [m.id, fullName(m)]));
    return (id: number) => map.get(id) ?? `#${id}`;
  }, [members]);

  async function save(rel: Relationship, patch: Partial<Relationship>) {
    if (busyId !== null) return;
    setBusyId(rel.id);
    try {
      const updated = await api<Relationship>(`relationships/${rel.id}`, {
        method: "PATCH",
        json: patch,
      });
      setRels((prev) => prev.map((r) => (r.id === rel.id ? updated : r)));
      setLabels((prev) => ({ ...prev, [rel.id]: updated.label }));
      setSavedId(rel.id);
      window.setTimeout(() => setSavedId((id) => (id === rel.id ? null : id)), 1500);
      setError("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusyId(null);
    }
  }

  const shown = rels.filter((r) => {
    if (onlyUnverified && r.is_verified) return false;
    if (!q.trim()) return true;
    const needle = q.trim().toLowerCase();
    return (
      nameOf(r.member_a_id).toLowerCase().includes(needle) ||
      nameOf(r.member_b_id).toLowerCase().includes(needle) ||
      (r.label || "").toLowerCase().includes(needle)
    );
  });

  const unverified = rels.filter((r) => !r.is_verified).length;

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow flex items-center gap-1.5">
          <TreeMark size={13} />
          {t("nav.verified")}
        </p>
        <h1 className="display mt-1 text-3xl text-[#e9f2ec]">{t("verified.title")}</h1>
        <p className="mt-1 text-sm text-[#8b93a3]">{t("verified.subtitle")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          className="input max-w-sm"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("common.search")}
          aria-label={t("common.search")}
          type="search"
        />
        <button
          type="button"
          className={`chip ${onlyUnverified ? "border-[#4ade80]/50 text-[#4ade80]" : ""}`}
          onClick={() => setOnlyUnverified((v) => !v)}
        >
          {t("verified.verified")}: {unverified} ✕
        </button>
        <span className="text-xs text-[#6f7787]">
          {shown.length} / {rels.length}
        </span>
      </div>

      {unverified > 0 && <p className="text-xs text-amber-300">{t("verified.unverified_warn")}</p>}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="panel text-sm text-[#8b93a3]">{t("common.loading")}</p>
      ) : shown.length === 0 ? (
        <div className="panel py-10 text-center text-sm text-[#8b93a3]">
          <IconLink size={26} className="mx-auto text-[#3f4552]" />
          <p className="mt-3">{t("verified.empty")}</p>
        </div>
      ) : (
        <div className="panel !p-0">
          <ul className="divide-y divide-white/6">
            {shown.map((rel) => (
              <li key={rel.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-sm">
                    <Link href={`/members/${rel.member_a_id}`} className="font-medium text-[#e9e3d6] hover:text-[#4ade80]">
                      {nameOf(rel.member_a_id)}
                    </Link>
                    <span className="text-[11px] text-[#7f879a]">
                      {rel.rel_type === "spouse" ? "↔" : "→"}
                    </span>
                    <Link href={`/members/${rel.member_b_id}`} className="font-medium text-[#e9e3d6] hover:text-[#4ade80]">
                      {nameOf(rel.member_b_id)}
                    </Link>
                    <span className="chip">
                      {rel.rel_type === "spouse" ? t("verified.spouse") : t("verified.parent_child")}
                    </span>
                    {rel.is_divorced && (
                      <span className="chip border-rose-400/40 text-rose-300">{t("verified.divorced")}</span>
                    )}
                    {savedId === rel.id && <span className="text-[11px] text-[#4ade80]">{t("verified.save")}</span>}
                  </div>
                </div>

                <input
                  className="input max-w-56"
                  value={labels[rel.id] ?? ""}
                  placeholder={t("verified.label_ph")}
                  aria-label={t("verified.label")}
                  onChange={(e) => setLabels((prev) => ({ ...prev, [rel.id]: e.target.value }))}
                  onBlur={() => {
                    if ((labels[rel.id] ?? "") !== (rel.label || "")) {
                      save(rel, { label: labels[rel.id] ?? "" });
                    }
                  }}
                />
                <label className="flex items-center gap-1.5 text-xs text-[#c3c8d2]">
                  <input
                    type="checkbox"
                    className="accent-[#4ade80]"
                    checked={rel.is_verified}
                    disabled={busyId === rel.id}
                    onChange={(e) => save(rel, { is_verified: e.target.checked })}
                  />
                  {t("verified.verified")}
                </label>
                {rel.rel_type === "spouse" && (
                  <label className="flex items-center gap-1.5 text-xs text-[#c3c8d2]">
                    <input
                      type="checkbox"
                      className="accent-rose-400"
                      checked={rel.is_divorced}
                      disabled={busyId === rel.id}
                      onChange={(e) => save(rel, { is_divorced: e.target.checked })}
                    />
                    {t("verified.divorced")}
                  </label>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
