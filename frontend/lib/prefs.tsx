"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { translate, type Lang } from "./i18n";

export type IntercasteColor = "amber" | "purple";

export const INTERCASTE_HEX: Record<IntercasteColor, string> = {
  amber: "#d97706",
  purple: "#9333ea",
};

type Prefs = {
  lang: Lang;
  intercasteColor: IntercasteColor;
  setLang: (lang: Lang) => void;
  setIntercasteColor: (color: IntercasteColor) => void;
  t: (key: string) => string;
  intercasteHex: string;
};

const Ctx = createContext<Prefs | null>(null);
const KEY = "ft_prefs";

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  const [intercasteColor, setColorState] = useState<IntercasteColor>("amber");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
      if (saved.lang === "te" || saved.lang === "en") setLangState(saved.lang);
      if (saved.intercasteColor === "purple" || saved.intercasteColor === "amber")
        setColorState(saved.intercasteColor);
    } catch {
      /* ignore bad storage */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem(KEY, JSON.stringify({ lang, intercasteColor }));
    document.documentElement.style.setProperty("--intercaste", INTERCASTE_HEX[intercasteColor]);
  }, [lang, intercasteColor]);

  const setLang = useCallback((l: Lang) => setLangState(l), []);
  const setIntercasteColor = useCallback((c: IntercasteColor) => setColorState(c), []);
  const t = useCallback((key: string) => translate(lang, key), [lang]);

  return (
    <Ctx.Provider
      value={{
        lang,
        intercasteColor,
        setLang,
        setIntercasteColor,
        t,
        intercasteHex: INTERCASTE_HEX[intercasteColor],
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function usePrefs(): Prefs {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePrefs must be used inside PrefsProvider");
  return ctx;
}
