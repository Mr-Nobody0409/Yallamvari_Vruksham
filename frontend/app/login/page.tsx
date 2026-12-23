"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { TreeMark } from "@/components/icons";

export default function LoginPage() {
  const router = useRouter();
  const { t, theme, setTheme } = usePrefs();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [next, setNext] = useState("/");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const target = params.get("next");
    // Only a same-site path is allowed. "//host" and "/\\host" would send the
    // owner to another website after sign-in.
    if (target && target.startsWith("/") && !target.startsWith("//") && !target.startsWith("/\\")) {
      setNext(target);
    }
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api("auth/login", { method: "POST", json: { username, password } });
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("login.error"));
      setBusy(false);
    }
  }

  return (
    <div className="grain relative flex min-h-screen flex-col lg:flex-row">
      <div className="relative hidden flex-1 overflow-hidden border-r border-white/8 lg:block">
        <div className="ring-tree absolute left-1/2 top-1/2 h-[620px] w-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-70" />
        <div className="absolute left-1/2 top-1/2 h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#4ade80]/15" />
        <TreeMark size={210} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[#4ade80]/15" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <div className="flex items-center gap-3">
            <span className="relative grid h-12 w-12 place-items-center rounded-full border border-[#4ade80]/40 bg-[#4ade80]/10">
              <span className="ring-tree absolute inset-0 rounded-full opacity-70" />
              <TreeMark size={24} className="relative text-[#4ade80]" />
            </span>
            <div>
              <p className="display text-lg text-[#e8f5ec]">{t("app.name")}</p>
              <p className="text-[11px] tracking-[0.18em] text-[#7f879a]">{t("app.tagline")}</p>
            </div>
          </div>

          <div className="max-w-md">
            <p className="eyebrow">Family archive</p>
            <h1 className="display mt-3 text-4xl leading-tight text-[#eef8f1]">
              Every name kept,
              <br />
              every branch remembered.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#98a0ae]">
              A private place for your families, their stories and the links between them. Only you can
              open this archive.
            </p>
          </div>

          <div className="flex items-center gap-6 text-[11px] uppercase tracking-[0.18em] text-[#6b7382]">
            <span>Private</span>
            <span className="h-px w-8 bg-white/10" />
            <span>Single owner</span>
            <span className="h-px w-8 bg-white/10" />
            <span>Verified links</span>
          </div>
        </div>
      </div>

      <div className="relative flex flex-1 items-center justify-center p-5">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <div className="flex items-center gap-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-full border border-[#4ade80]/40 bg-[#4ade80]/10">
                <TreeMark size={20} className="text-[#4ade80]" />
              </span>
              <div>
                <p className="display text-sm text-[#e8f5ec]">{t("app.name")}</p>
                <p className="text-[10px] tracking-widest text-[#7f879a]">{t("app.tagline")}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-[#a1a8b5] transition hover:text-[#eae6dc]"
            >
              {theme === "dark" ? t("theme.light") : t("theme.dark")}
            </button>
          </div>

          <div className="rise rounded-2xl border border-white/10 bg-[#0d1016]/80 p-7 shadow-2xl backdrop-blur-xl">
            <p className="eyebrow">{t("login.title")}</p>
            <h2 className="display mt-2 text-2xl text-[#e9f2ec]">{t("login.title")}</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8b93a3]">{t("login.subtitle")}</p>

            <form onSubmit={submit} className="mt-6 space-y-4">              <div>
                <label className="label" htmlFor="username">
                  {t("login.username")}
                </label>
                <input
                  id="username"
                  className="input"
                  autoComplete="username"
                  autoFocus
                  required
                  placeholder={t("login.placeholder_user")}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="password">
                  {t("login.password")}
                </label>
                <input
                  id="password"
                  type="password"
                  className="input"
                  autoComplete="current-password"
                  required
                  placeholder={t("login.placeholder_pass")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              {error && (
                <p className="field-error" role="alert">
                  {error}
                </p>
              )}
              <button type="submit" className="btn-primary w-full" disabled={busy} aria-busy={busy}>
                {busy ? t("common.loading") : t("login.signin")}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-center gap-2 text-[10.5px] uppercase tracking-[0.18em] text-[#5f6674]">
              <span className="h-1 w-1 rounded-full bg-[#4ade80]/60" />
              Owner access only
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
