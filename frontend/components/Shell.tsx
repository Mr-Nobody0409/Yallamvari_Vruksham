"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { usePrefs } from "@/lib/prefs";
import { api } from "@/lib/api";

const NAV: { href: string; key: string; icon: string }[] = [
  { href: "/", key: "nav.dashboard", icon: "▦" },
  { href: "/families", key: "nav.families", icon: "⌂" },
  { href: "/members", key: "nav.members", icon: "☺" },
  { href: "/tree", key: "nav.tree", icon: "⩜" },
  { href: "/relationships", key: "nav.relationships", icon: "⇄" },
  { href: "/connections", key: "nav.connections", icon: "⇋" },
  { href: "/search", key: "nav.search", icon: "⌕" },
  { href: "/settings", key: "nav.settings", icon: "⚙" },
  { href: "/backup", key: "nav.backup", icon: "⤓" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, lang, setLang } = usePrefs();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  async function logout() {
    try {
      await api("auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white md:block">
        <div className="sticky top-0 flex h-screen flex-col p-4">
          <div className="px-2 pb-5">
            <p className="text-lg font-bold tracking-tight text-indigo-700">{t("app.name")}</p>
            <p className="text-xs text-slate-500">{t("app.tagline")}</p>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive(item.href)
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span className="w-4 text-center opacity-70">{item.icon}</span>
                {t(item.key)}
              </Link>
            ))}
          </nav>
          <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
            <div className="flex gap-1 text-xs">
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`rounded px-2 py-1 ${lang === "en" ? "bg-slate-900 text-white" : "text-slate-500"}`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang("te")}
                className={`rounded px-2 py-1 ${lang === "te" ? "bg-slate-900 text-white" : "text-slate-500"}`}
              >
                తె
              </button>
            </div>
            <button type="button" className="btn-ghost text-xs" onClick={logout}>
              {t("nav.logout")}
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <span className="font-bold text-indigo-700">{t("app.name")}</span>
          <button type="button" className="btn-ghost text-xs" onClick={logout}>
            {t("nav.logout")}
          </button>
        </header>
        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-2 py-2 md:hidden">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium ${
                isActive(item.href) ? "bg-indigo-50 text-indigo-700" : "text-slate-600"
              }`}
            >
              {t(item.key)}
            </Link>
          ))}
        </nav>
        <main className="mx-auto max-w-6xl p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
