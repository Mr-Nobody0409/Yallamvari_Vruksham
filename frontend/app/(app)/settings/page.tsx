"use client";

import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { IconSettings } from "@/components/icons";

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
        <p className="eyebrow">{t("nav.settings")}</p>
        <h1 className="display mt-1 text-3xl text-[#f3ecdd]">{t("settings.title")}</h1>
        <p className="mt-1 text-sm text-[#8b93a3]">{t("settings.subtitle")}</p>
      </div>

      {error && <p className="field-error">{error}</p>}

      <section className="panel">
        <h2 className="display mb-3 text-lg text-[#efe7d6]">{t("settings.language")}</h2>
        <div className="flex gap-2">
          <button type="button" onClick={() => setLang("en")} className={lang === "en" ? "btn-primary" : "btn-outline"}>
            {t("settings.english")}
          </button>
          <button type="button" onClick={() => setLang("te")} className={lang === "te" ? "btn-primary" : "btn-outline"}>
            {t("settings.telugu")}
          </button>
        </div>
      </section>

      <section className="panel">
        <h2 className="display mb-3 text-lg text-[#efe7d6]">{t("settings.color")}</h2>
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
        <span className="grid h-10 w-10 place-items-center rounded-full border border-[#e7bb6b]/30 bg-[#e7bb6b]/10 text-[#e7bb6b]">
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
