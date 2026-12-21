"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, errorText, type Stats } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { StarButton } from "@/components/StarButton";

export default function DashboardPage() {
  const { t } = usePrefs();
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    try {
      setStats(await api<Stats>("stats"));
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleFavorite(id: number) {
    await api(`families/${id}/favorite`, { method: "POST" });
    load();
  }

  const cards = [
    { label: t("dash.total_families"), value: stats?.total_families ?? 0, href: "/families" },
    { label: t("dash.total_members"), value: stats?.total_members ?? 0, href: "/members" },
    { label: t("dash.total_relationships"), value: stats?.total_relationships ?? 0, href: "/relationships" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("dash.title")}</h1>
        <p className="text-sm text-slate-500">{t("common.welcome")} · {t("app.tagline")}</p>
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="card transition hover:border-indigo-300">
            <p className="text-sm text-slate-500">{c.label}</p>
            <p className="mt-1 text-3xl font-bold text-indigo-700">{c.value}</p>
          </Link>
        ))}
      </div>

      <div className="card">
        <h2 className="mb-2 text-sm font-semibold">{t("dash.quick_search")}</h2>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            router.push(`/search?q=${encodeURIComponent(q)}`);
          }}
        >
          <input className="input" placeholder={t("dash.quick_search_ph")} value={q}
            onChange={(e) => setQ(e.target.value)} />
          <button type="submit" className="btn-primary shrink-0">{t("common.search")}</button>
        </form>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">★ {t("dash.favorites")}</h2>
            <Link href="/families?favorite=1" className="text-xs link">{t("dash.view_all")}</Link>
          </div>
          {stats && stats.favorites.length === 0 && (
            <p className="text-sm text-slate-500">{t("dash.no_favorites")}</p>
          )}
          <ul className="space-y-1">
            {stats?.favorites.map((f) => (
              <li key={f.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50">
                <StarButton active onClick={() => toggleFavorite(f.id)} label={t("common.favorite")} size={16} />
                <Link href={`/families/${f.id}`} className="flex-1 text-sm font-medium hover:underline">
                  {f.name}
                </Link>
                <span className="text-xs text-slate-500">{f.village}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2 className="mb-3 font-semibold">{t("dash.recent_members")}</h2>
          {stats?.recent_members.length === 0 && (
            <p className="text-sm text-slate-500">{t("common.no_data")}</p>
          )}
          <ul className="space-y-1 text-sm">
            {stats?.recent_members.map((m) => (
              <li key={m.id} className="flex justify-between rounded-lg px-2 py-1.5 hover:bg-slate-50">
                <Link href={`/members/${m.id}`} className="font-medium hover:underline">
                  {m.name} {m.surname}
                </Link>
                <span className="text-xs text-slate-500">{m.village}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">{t("dash.recent_families")}</h2>
            <Link href="/families" className="text-xs link">{t("dash.view_all")}</Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {stats?.recent_families.map((f) => (
              <Link key={f.id} href={`/families/${f.id}`} className="chip hover:bg-indigo-50">
                {f.name} {f.surname && `· ${f.surname}`}
              </Link>
            ))}
            {stats && stats.recent_families.length === 0 && (
              <p className="text-sm text-slate-500">{t("common.no_data")}</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
