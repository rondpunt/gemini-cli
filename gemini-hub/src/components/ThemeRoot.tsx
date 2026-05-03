import { useEffect } from "react";
import type { AppSettings } from "../types";

function resolveTheme(theme: AppSettings["theme"]): "light" | "dark" {
  if (theme === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return theme;
}

export function ThemeRoot({
  settings,
  children,
}: {
  settings: AppSettings;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const mode = resolveTheme(settings.theme);
    document.documentElement.classList.remove("light", "dark");
    document.documentElement.classList.add(mode);
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content",
      mode === "dark" ? "#0f172a" : "#f8fafc",
    );

    if (settings.theme !== "system") return;

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      const m = mq.matches ? "dark" : "light";
      document.documentElement.classList.remove("light", "dark");
      document.documentElement.classList.add(m);
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [settings.theme]);

  return <>{children}</>;
}
