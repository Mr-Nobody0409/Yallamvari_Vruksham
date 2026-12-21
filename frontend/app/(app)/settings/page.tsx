"use client";

import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";

export default function SettingsPage() {
  const { t, lang, setLang, intercasteColor, setIntercasteColor, intercasteHex } = usePrefs();
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ username: string }>("auth/me")
      .then((me) => setUsername(me.username))
      .catch((e) => setError(errorText(e)));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("settings.title")}</h1>
        <p className="text-sm text-slate-500">{t("settings.subtitle")}</p>
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      <section className="card">
        <h2 className="mb-3 font-semibold">{t("settings.language")}</h2>
        <div className="flex gap-2">
          <button type="button" onClick={() => setLang("en")}
            className={lang === "en" ? "btn-primary" : "btn-outline"}>
            {t("settings.english")}
          </button>
          <button type="button" onClick={() => setLang("te")}
            className={lang === "te" ? "btn-primary" : "btn-outline"}>
            {t("settings.telugu")}
          </button>
        </div>
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">{t("settings.color")}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setIntercasteColor("amber")}
            className={intercasteColor === "amber" ? "btn-primary" : "btn-outline"}>
            <span className="inline-block h-3 w-3 rounded-full bg-amber-600" />
            {t("settings.amber")}
          </button>
          <button type="button" onClick={() => setIntercasteColor("purple")}
            className={intercasteColor === "purple" ? "btn-primary" : "btn-outline"}>
            <span className="inline-block h-3 w-3 rounded-full bg-purple-600" />
            {t("settings.purple")}
          </button>
          <span className="ml-2 text-sm text-slate-500">{t("settings.preview")}:</span>
          <span className="badge-intercaste" style={{ backgroundColor: intercasteHex }}>
            {t("member.intercaste")}
          </span>
        </div>
      </section>

      <section className="card">
        <h2 className="mb-2 font-semibold">{t("settings.account")}</h2>
        <p className="text-sm text-slate-600">
          {username ? <span className="font-medium">{username}</span> : t("common.loading")}
        </p>
      </section>
    </div>
  );
}
