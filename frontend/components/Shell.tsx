"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePrefs } from "@/lib/prefs";
import { api } from "@/lib/api";
import { GlobalSearch } from "./GlobalSearch";
import {
  IconArchive,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconFamily,
  IconHome,
  IconLink,
  IconLogout,
  IconMenu,
  IconRoute,
  IconSearch,
  IconSettings,
  IconTree,
  IconUsers,
  TreeMark,
} from "./icons";

type NavItem = { href: string; key: string; label: string; icon: React.ReactNode; hint: string };

const GROUPS: { title: string; keys: { href: string; key: string; icon: React.ReactNode; hint: string }[] }[] = [
  {
    title: "nav.group.overview",
    keys: [{ href: "/", key: "nav.dashboard", icon: <IconHome />, hint: "Your family at a glance" }],
  },
  {
    title: "nav.group.records",
    keys: [
      { href: "/families", key: "nav.families", icon: <IconFamily />, hint: "Families and photos" },
      { href: "/members", key: "nav.members", icon: <IconUsers />, hint: "One record per person" },
      { href: "/tree", key: "nav.tree", icon: <IconTree />, hint: "Generations and marriages" },
    ],
  },
  {
    title: "nav.group.explore",
    keys: [
      { href: "/relationships", key: "nav.relationships", icon: <IconRoute />, hint: "Verified shortest path" },
      { href: "/connections", key: "nav.connections", icon: <IconLink />, hint: "Bridge two families" },
      { href: "/search", key: "nav.search", icon: <IconSearch />, hint: "Find anyone" },
    ],
  },
  {
    title: "nav.group.manage",
    keys: [
      { href: "/settings", key: "nav.settings", icon: <IconSettings />, hint: "Language and colors" },
      { href: "/backup", key: "nav.backup", icon: <IconArchive />, hint: "Export and restore" },
    ],
  },
];

const SIDEBAR_KEY = "ft_sidebar_collapsed";

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, lang, setLang } = usePrefs();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCollapsed(localStorage.getItem(SIDEBAR_KEY) === "1");
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    setDrawer(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((c) => {
      localStorage.setItem(SIDEBAR_KEY, c ? "0" : "1");
      return !c;
    });
  }, []);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  const current = [...GROUPS.flatMap((g) => g.keys)]
    .filter((k) => isActive(k.href))
    .sort((a, b) => b.href.length - a.href.length)[0];

  const sectionLabel = current ? t(current.key) : t("app.name");

  async function logout() {
    try {
      await api("auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  const navLink = (item: NavItem, compact: boolean) => (
    <Link
      key={item.href}
      href={item.href}
      title={compact ? t(item.key) : undefined}
      className={`group relative flex items-center gap-3 rounded-xl py-2.5 text-sm transition ${
        compact ? "justify-center px-2" : "px-3"
      } ${
        isActive(item.href)
          ? "bg-gradient-to-r from-[#4ade80]/16 to-[#4ade80]/4 text-[#dcfce7]"
          : "text-[#a1a8b5] hover:bg-white/5 hover:text-[#eae6dc]"
      }`}
    >
      <span
        className={`absolute left-0 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full transition-all ${
          isActive(item.href) ? "bg-[#4ade80] opacity-100" : "opacity-0"
        }`}
      />
      <span
        className={`transition ${
          isActive(item.href) ? "text-[#4ade80]" : "text-[#7f879a] group-hover:text-[#86efac]"
        }`}
      >
        {item.icon}
      </span>
      {!compact && (
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{t(item.key)}</span>
          <span className="block truncate text-[10.5px] text-[#6b7382] group-hover:text-[#7f879a]">
            {item.hint}
          </span>
        </span>
      )}
    </Link>
  );

  const sidebarBody = (compact: boolean) => (
    <div className="flex h-full flex-col">
      <div className={`flex items-center gap-3 ${compact ? "justify-center px-1 py-1" : "px-1 py-1"}`}>
        <Link
          href="/"
          className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#4ade80]/40 bg-[#4ade80]/10"
          aria-label={t("app.name")}
        >
          <span className="ring-tree absolute inset-0 rounded-full opacity-60" />
          <TreeMark size={22} className="relative text-[#4ade80]" />
        </Link>
        {!compact && (
          <div className="min-w-0">
            <p className="display truncate text-[15px] leading-tight text-[#e8f5ec]">{t("app.name")}</p>
            <p className="truncate text-[10.5px] tracking-wide text-[#7f879a]">{t("app.tagline")}</p>
          </div>
        )}
      </div>

      <div className="relative mt-6 flex-1 overflow-y-auto overflow-x-hidden pr-0.5">
        <span
          className={`sidebar-trunk pointer-events-none absolute bottom-2 top-2 w-px ${
            compact ? "left-1/2 -translate-x-1/2" : "left-[21px]"
          }`}
        />
        {GROUPS.map((group) => (
          <div key={group.title} className="mb-4">
            {!compact ? (
              <p className="mb-2 px-3 text-[9.5px] font-semibold uppercase tracking-[0.22em] text-[#5d6472]">
                {t(group.title)}
              </p>
            ) : (
              <div className="mx-auto mb-2 h-px w-6 bg-white/10" />
            )}
            <nav className="space-y-1">
              {group.keys.map((item) =>
                navLink(
                  { ...item, label: t(item.key) },
                  compact
                )
              )}
            </nav>
          </div>
        ))}
      </div>

      <div className="mt-3 space-y-2 border-t border-white/8 pt-3">
        <div className={`flex items-center gap-1.5 ${compact ? "justify-center" : ""}`}>
          <button
            type="button"
            onClick={() => setLang("en")}
            className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
              lang === "en" ? "bg-[#4ade80]/18 text-[#bbf7d0]" : "text-[#7f879a] hover:text-[#eae6dc]"
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLang("te")}
            className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
              lang === "te" ? "bg-[#4ade80]/18 text-[#bbf7d0]" : "text-[#7f879a] hover:text-[#eae6dc]"
            }`}
          >
            తె
          </button>
          {!compact && (
            <span className="ml-auto flex items-center gap-1.5 text-[10px] text-[#6b7382]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
              {t("settings.account")}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={logout}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs text-[#8b93a3] transition hover:bg-rose-500/10 hover:text-rose-300 ${
            compact ? "justify-center" : ""
          }`}
          title={t("nav.logout")}
        >
          <IconLogout size={16} />
          {!compact && t("nav.logout")}
        </button>
      </div>
    </div>
  );

  return (
    <div className="grain min-h-screen">
      {/* desktop sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden border-r border-white/8 bg-[#090b10]/85 backdrop-blur-xl transition-[width] duration-300 md:block ${
          collapsed ? "w-[84px]" : "w-[268px]"
        }`}
      >
        <div className="h-full p-3.5">{sidebarBody(collapsed)}</div>
        <button
          type="button"
          onClick={toggleCollapsed}
          className="absolute -right-3 top-24 grid h-6 w-6 place-items-center rounded-full border border-white/12 bg-[#12151d] text-[#a1a8b5] shadow-lg transition hover:border-[#4ade80]/50 hover:text-[#4ade80]"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <IconChevronRight size={14} /> : <IconChevronLeft size={14} />}
        </button>
      </aside>

      {/* mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <aside className="pop absolute inset-y-0 left-0 w-[280px] border-r border-white/10 bg-[#0a0c12] p-3.5">
            <button
              type="button"
              onClick={() => setDrawer(false)}
              className="btn-ghost absolute right-2 top-2 px-1.5"
              aria-label="Close menu"
            >
              <IconClose size={16} />
            </button>
            {sidebarBody(false)}
          </aside>
        </div>
      )}

      <div className={`transition-[padding] duration-300 ${collapsed ? "md:pl-[84px]" : "md:pl-[268px]"}`}>
        <header className="sticky top-0 z-30 border-b border-white/8 bg-[#07080c]/80 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-3 px-4 md:px-8">
            <button
              type="button"
              className="btn-ghost px-1.5 md:hidden"
              onClick={() => setDrawer(true)}
              aria-label="Open menu"
            >
              <IconMenu />
            </button>
            <div className="hidden min-w-0 items-center gap-2 text-[13px] text-[#7f879a] sm:flex">
              <Link href="/" className="hover:text-[#4ade80]">
                {t("app.name")}
              </Link>
              <span className="text-[#4d5361]">/</span>
              <span className="display truncate text-[15px] text-[#e9e3d6]">{sectionLabel}</span>
            </div>

            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="group flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[#9aa1af] transition hover:border-[#4ade80]/40 hover:text-[#4ade80] sm:pr-2.5"
                aria-label={t("nav.search")}
                title={`${t("nav.search")} (Ctrl K)`}
              >
                <IconSearch size={17} />
                <span className="hidden text-xs sm:inline">{t("common.search")}</span>
                <kbd className="hidden rounded border border-white/10 bg-black/30 px-1.5 py-0.5 text-[9.5px] text-[#7f879a] sm:inline">
                  ⌘K
                </kbd>
              </button>

              <div className="hidden items-center rounded-xl border border-white/10 bg-white/[0.03] p-0.5 sm:flex">
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    lang === "en" ? "bg-[#4ade80]/18 text-[#bbf7d0]" : "text-[#7f879a] hover:text-[#eae6dc]"
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLang("te")}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    lang === "te" ? "bg-[#4ade80]/18 text-[#bbf7d0]" : "text-[#7f879a] hover:text-[#eae6dc]"
                  }`}
                >
                  తె
                </button>
              </div>

              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex items-center gap-1.5 rounded-full border border-[#4ade80]/30 bg-[#4ade80]/10 py-1 pl-1 pr-2 text-[#4ade80] transition hover:bg-[#4ade80]/20"
                  title={t("nav.menu")}
                  aria-label={t("nav.menu")}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                >
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-[#0b1a10] text-[11px] font-semibold">
                    O
                  </span>
                  <IconChevronDown size={14} />
                </button>
                {menuOpen && (
                  <div
                    className="pop absolute right-0 top-[calc(100%+8px)] w-56 overflow-hidden rounded-xl border border-white/10 bg-[#0b120e] shadow-2xl"
                    role="menu"
                  >
                    <div className="flex items-center gap-2.5 border-b border-white/8 px-3.5 py-3">
                      <span className="grid h-8 w-8 place-items-center rounded-full border border-[#4ade80]/30 bg-[#4ade80]/10">
                        <TreeMark size={16} className="text-[#4ade80]" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#e8f5ec]">{t("settings.account")}</p>
                        <p className="truncate text-[10.5px] text-[#7f879a]">{t("app.tagline")}</p>
                      </div>
                    </div>
                    <div className="p-1.5">
                      <Link
                        href="/settings"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-[#cfd8d2] transition hover:bg-white/6 hover:text-[#e8f5ec]"
                      >
                        <IconSettings size={15} className="text-[#7f879a]" />
                        {t("nav.menu_settings")}
                      </Link>
                      <Link
                        href="/connections"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-[#cfd8d2] transition hover:bg-white/6 hover:text-[#e8f5ec]"
                      >
                        <IconLink size={15} className="text-[#7f879a]" />
                        {t("nav.menu_connections")}
                      </Link>
                      <div className="my-1 h-px bg-white/8" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          logout();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-[#cfd8d2] transition hover:bg-rose-500/10 hover:text-rose-300"
                      >
                        <IconLogout size={15} />
                        {t("nav.menu_logout")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="relative mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-9">{children}</main>
      </div>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
