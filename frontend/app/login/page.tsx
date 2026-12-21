"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";

export default function LoginPage() {
  const router = useRouter();
  const { t } = usePrefs();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [next, setNext] = useState("/");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const target = params.get("next");
    if (target && target.startsWith("/")) setNext(target);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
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
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <p className="text-xl font-bold text-indigo-700">{t("app.name")}</p>
        <h1 className="mt-4 text-lg font-semibold">{t("login.title")}</h1>
        <p className="mt-1 text-sm text-slate-500">{t("login.subtitle")}</p>
        <form onSubmit={submit} className="mt-5 space-y-3">
          <div>
            <label className="label" htmlFor="username">{t("login.username")}</label>
            <input id="username" className="input" autoComplete="username" required
              placeholder={t("login.placeholder_user")}
              value={username} onChange={(e) => setUsername(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="password">{t("login.password")}</label>
            <input id="password" type="password" className="input" autoComplete="current-password" required
              placeholder={t("login.placeholder_pass")}
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? t("common.loading") : t("login.signin")}
          </button>
        </form>
        <p className="mt-5 text-center text-xs text-slate-400">Private · Owner access only</p>
      </div>
    </div>
  );
}
