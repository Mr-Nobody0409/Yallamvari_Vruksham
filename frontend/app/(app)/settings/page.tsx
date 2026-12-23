"use client";

import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { IconSettings } from "@/components/icons";

export default function SettingsPage() {
  const { t, lang, setLang, theme, setTheme, intercasteColor, setIntercasteColor, intercasteHex } =
    usePrefs();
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
        <p className="eyebrow">{t("nav.settings")}</p>
        <h1 className="display mt-1 text-3xl text-[#e9f2ec]">{t("settings.title")}</h1>
        <p className="mt-1 text-sm text-[#8b93a3]">{t("settings.subtitle")}</p>
      </div>

      {error && <p className="field-error">{error}</p>}

      <section className="panel">
        <h2 className="display mb-3 text-lg text-[#e6efe9]">{t("settings.language")}</h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setLang("en")}
            className={lang === "en" ? "btn-primary" : "btn-outline"}
            aria-pressed={lang === "en"}
          >
            {t("settings.english")}
          </button>
          <button
            type="button"
            onClick={() => setLang("te")}
            className={lang === "te" ? "btn-primary" : "btn-outline"}
            aria-pressed={lang === "te"}
          >
            {t("settings.telugu")}
          </button>
        </div>
      </section>

      <section className="panel">
        <h2 className="display mb-3 text-lg text-[#e6efe9]">{t("settings.theme")}</h2>
        <div className="flex gap-2">
          <button type="button" onClick={() => setTheme("dark")} className={theme === "dark" ? "btn-primary" : "btn-outline"}>
            {t("theme.dark")}
          </button>
          <button type="button" onClick={() => setTheme("light")} className={theme === "light" ? "btn-primary" : "btn-outline"}>
            {t("theme.light")}
          </button>
        </div>
        <p className="mt-2 text-xs text-[#7f879a]">{t("settings.theme_hint")}</p>
      </section>

      <section className="panel">
        <h2 className="display mb-3 text-lg text-[#e6efe9]">{t("settings.color")}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIntercasteColor("amber")}
            className={intercasteColor === "amber" ? "btn-primary" : "btn-outline"}
          >
            <span className="inline-block h-3 w-3 rounded-full bg-amber-500" />
            {t("settings.amber")}
          </button>
          <button
            type="button"
            onClick={() => setIntercasteColor("purple")}
            className={intercasteColor === "purple" ? "btn-primary" : "btn-outline"}
          >
            <span className="inline-block h-3 w-3 rounded-full bg-purple-500" />
            {t("settings.purple")}
          </button>
          <span className="ml-2 text-xs text-[#7f879a]">{t("settings.preview")}:</span>
          <span className="badge-intercaste" style={{ backgroundColor: intercasteHex }}>
            {t("member.intercaste")}
          </span>
        </div>
      </section>

      <section className="panel flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-full border border-[#4ade80]/30 bg-[#4ade80]/10 text-[#4ade80]">
          <IconSettings size={17} />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-[#e9e3d6]">{t("settings.account")}</h2>
          <p className="text-xs text-[#8b93a3]">{username ? username : t("common.loading")}</p>
        </div>
      </section>
    </div>
  );
}
