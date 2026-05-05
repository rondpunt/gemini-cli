"use client";

import { useEffect, useMemo } from "react";

import type { ThemeMode } from "@/src/types/chat";

function getSystemTheme(): Exclude<ThemeMode, "system"> {
  if (typeof window === "undefined") {
    return "dark";
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function useTheme(preference: ThemeMode) {
  const resolvedTheme = useMemo(
    () => (preference === "system" ? getSystemTheme() : preference),
    [preference],
  );

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    root.classList.toggle("dark", resolvedTheme === "dark");
  }, [resolvedTheme]);

  const setThemePreference = (_theme: ThemeMode) => {
    // Preference is stored by the caller; this hook only applies it to the DOM.
  };

  return { resolvedTheme, setThemePreference };
}
