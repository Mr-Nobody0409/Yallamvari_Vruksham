"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { translate } from "./i18n";

export type IntercasteColor = "amber" | "purple";
export type Theme = "dark" | "light";

export const INTERCASTE_HEX: Record<IntercasteColor, string> = {
  amber: "#d97706",
  purple: "#9333ea",
};

type Prefs = {
  theme: Theme;
  intercasteColor: IntercasteColor;
  setTheme: (theme: Theme) => void;
  setIntercasteColor: (color: IntercasteColor) => void;
  t: (key: string) => string;
  intercasteHex: string;
};

const Ctx = createContext<Prefs | null>(null);
const KEY = "ft_prefs";

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");
  const [intercasteColor, setColorState] = useState<IntercasteColor>("amber");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
      if (saved.theme === "light" || saved.theme === "dark") setThemeState(saved.theme);
      else if (typeof window !== "undefined" && window.matchMedia) {
        // No choice saved yet: follow the operating system like the head script.
        setThemeState(window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
      }
      if (saved.intercasteColor === "purple" || saved.intercasteColor === "amber")
        setColorState(saved.intercasteColor);
    } catch {
      /* ignore bad storage */
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem(KEY, JSON.stringify({ theme, intercasteColor }));
    document.documentElement.style.setProperty("--intercaste", INTERCASTE_HEX[intercasteColor]);
  }, [theme, intercasteColor]);

  const setTheme = useCallback((value: Theme) => setThemeState(value), []);
  const setIntercasteColor = useCallback((c: IntercasteColor) => setColorState(c), []);
  const t = useCallback((key: string) => translate("en", key), []);

  return (
    <Ctx.Provider
      value={{
        theme,
        intercasteColor,
        setTheme,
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
