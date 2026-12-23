"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { translate, type Lang } from "./i18n";

export type IntercasteColor = "amber" | "purple";
export type Theme = "dark" | "light";

export const INTERCASTE_HEX: Record<IntercasteColor, string> = {
  amber: "#d97706",
  purple: "#9333ea",
};

type Prefs = {
  theme: Theme;
  lang: Lang;
  intercasteColor: IntercasteColor;
  setTheme: (theme: Theme) => void;
  setLang: (lang: Lang) => void;
  setIntercasteColor: (color: IntercasteColor) => void;
  t: (key: string) => string;
  intercasteHex: string;
};

const Ctx = createContext<Prefs | null>(null);
const KEY = "ft_prefs";

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");
  const [lang, setLangState] = useState<Lang>("en");
  const [intercasteColor, setColorState] = useState<IntercasteColor>("amber");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
      if (saved.theme === "light" || saved.theme === "dark") setThemeState(saved.theme);
      else if (typeof window !== "undefined" && window.matchMedia) {
        // No choice saved yet: follow the operating system like the head script.
        setThemeState(window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
      }
      if (saved.lang === "te" || saved.lang === "en") setLangState(saved.lang);
      if (saved.intercasteColor === "purple" || saved.intercasteColor === "amber")
        setColorState(saved.intercasteColor);
    } catch {
      /* ignore bad storage */
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document.documentElement.lang = lang;
    localStorage.setItem(KEY, JSON.stringify({ theme, lang, intercasteColor }));
    document.documentElement.style.setProperty("--intercaste", INTERCASTE_HEX[intercasteColor]);
  }, [theme, lang, intercasteColor]);

  const setTheme = useCallback((value: Theme) => setThemeState(value), []);
  const setLang = useCallback((value: Lang) => setLangState(value), []);
  const setIntercasteColor = useCallback((c: IntercasteColor) => setColorState(c), []);
  const t = useCallback((key: string) => translate(lang, key), [lang]);

  return (
    <Ctx.Provider
      value={{
        theme,
        lang,
        intercasteColor,
        setTheme,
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
