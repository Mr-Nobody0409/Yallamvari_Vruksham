"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, errorText, fullName, type Stats } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { StarButton } from "@/components/StarButton";
import {
  IconArrowUpRight,
  IconFamily,
  IconPlus,
  IconSearch,
  IconTree,
  IconUsers,
  TreeMark,
} from "@/components/icons";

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
    {
      label: t("dash.total_families"),
      value: stats?.total_families ?? 0,
      href: "/families",
      icon: <IconFamily size={18} />,
    },
    {
      label: t("dash.total_members"),
      value: stats?.total_members ?? 0,
      href: "/members",
      icon: <IconUsers size={18} />,
    },
    {
      label: t("dash.total_relationships"),
      value: stats?.total_relationships ?? 0,
      href: "/relationships",
      icon: <IconTree size={18} />,
    },
  ];

  return (
    <div className="space-y-6">
      <section className="panel rise relative overflow-hidden">
        <div className="ring-tree pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full opacity-70" />
        <TreeMark size={150} className="pointer-events-none absolute -bottom-4 right-6 text-[#4ade80]/10" />
        <div className="pointer-events-none absolute -bottom-20 right-24 h-48 w-48 rounded-full border border-[#4ade80]/10" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-xl">
            <p className="eyebrow flex items-center gap-1.5">
              <TreeMark size={13} />
              {t("app.tagline")}
            </p>
            <h1 className="display mt-2 text-3xl leading-tight text-[#e9f2ec] md:text-[38px]">
              {t("common.welcome")}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#98a0ae]">
              {stats
                ? `${stats.total_families} ${t("dash.total_families").toLowerCase()} · ${stats.total_members} ${t(
                    "dash.total_members"
                  ).toLowerCase()} · ${stats.total_relationships} ${t("dash.total_relationships").toLowerCase()}`
                : t("common.loading")}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/families" className="btn-primary">
                <IconPlus size={16} />
                {t("families.add")}
              </Link>
              <Link href="/tree" className="btn-outline">
                <IconTree size={16} />
                {t("family.view_tree")}
              </Link>
              <button type="button" className="btn-ghost" onClick={() => router.push("/search")}>
                <IconSearch size={16} />
                {t("nav.search")}
              </button>
            </div>
          </div>

          <form
            className="relative w-full max-w-sm"
            onSubmit={(e) => {
              e.preventDefault();
              router.push(`/search?q=${encodeURIComponent(q)}`);
            }}
          >
            <p className="eyebrow mb-2">{t("dash.quick_search")}</p>
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2 transition focus-within:border-[#4ade80]/50">
              <IconSearch size={16} className="text-[#4ade80]" />
              <input
                className="w-full bg-transparent text-sm text-[#eae6dc] outline-none placeholder:text-[#6b7382]"
                placeholder={t("dash.quick_search_ph")}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <button type="submit" className="text-[11px] font-semibold uppercase tracking-widest text-[#4ade80]">
                ↵
              </button>
            </div>
          </form>
        </div>
      </section>

      {error && <p className="field-error">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((c, i) => (
          <Link
            key={c.label}
            href={c.href}
            className="panel-hover rise group relative overflow-hidden"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full border border-[#4ade80]/10" />
            <div className="flex items-start justify-between">
              <p className="text-xs uppercase tracking-[0.16em] text-[#8b93a3]">{c.label}</p>
              <span className="grid h-9 w-9 place-items-center rounded-xl border border-[#4ade80]/20 bg-[#4ade80]/8 text-[#4ade80]">
                {c.icon}
              </span>
            </div>
            <p className="display mt-3 text-4xl text-[#dcf5e5]">{c.value}</p>
            <p className="mt-2 flex items-center gap-1 text-[11px] text-[#7f879a] transition group-hover:text-[#4ade80]">
              {t("common.view")} <IconArrowUpRight size={12} />
            </p>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="display flex items-center gap-2 text-lg text-[#e6efe9]">
              <span className="text-[#4ade80]">★</span> {t("dash.favorites")}
            </h2>
            <Link href="/families?favorite=1" className="text-xs link">
              {t("dash.view_all")}
            </Link>
          </div>
          {stats && stats.favorites.length === 0 && (
            <p className="text-sm text-[#8b93a3]">{t("dash.no_favorites")}</p>
          )}
          <ul className="space-y-1.5">
            {stats?.favorites.map((f) => (
              <li
                key={f.id}
                className="flex items-center gap-2 rounded-xl border border-transparent px-2 py-2 transition hover:border-white/8 hover:bg-white/[0.03]"
              >
                <StarButton active onClick={() => toggleFavorite(f.id)} label={t("common.favorite")} size={16} />
                <Link href={`/families/${f.id}`} className="flex-1 text-sm font-medium text-[#e3ded2] hover:text-[#4ade80]">
                  {f.name}
                </Link>
                <span className="text-[11px] text-[#7f879a]">{f.village}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2 className="display mb-3 flex items-center gap-2 text-lg text-[#e6efe9]">
            <IconUsers size={16} className="text-[#4ade80]" /> {t("dash.recent_members")}
          </h2>
          {stats?.recent_members.length === 0 && <p className="text-sm text-[#8b93a3]">{t("common.no_data")}</p>}
          <ul className="space-y-1">
            {stats?.recent_members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-white/[0.03]">
                <span className="grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-[11px] font-semibold text-[#86efac]">
                  {m.name.slice(0, 1).toUpperCase()}
                </span>
                <Link href={`/members/${m.id}`} className="flex-1 text-sm font-medium text-[#e3ded2] hover:text-[#4ade80]">
                  {fullName(m)}
                </Link>
                <span className="text-[11px] text-[#7f879a]">{m.village}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="display flex items-center gap-2 text-lg text-[#e6efe9]">
              <IconFamily size={16} className="text-[#4ade80]" /> {t("dash.recent_families")}
            </h2>
            <Link href="/families" className="text-xs link">
              {t("dash.view_all")}
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {stats?.recent_families.map((f) => (
              <Link key={f.id} href={`/families/${f.id}`} className="chip hover:border-[#4ade80]/40 hover:text-[#4ade80]">
                <IconFamily size={13} />
                {f.name} {f.surname && `· ${f.surname}`}
              </Link>
            ))}
            {stats && stats.recent_families.length === 0 && (
              <p className="text-sm text-[#8b93a3]">{t("common.no_data")}</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
