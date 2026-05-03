"use client";

import { PropsWithChildren, useEffect } from "react";

import { useTheme } from "@/src/hooks/use-theme";

export function Providers({ children }: PropsWithChildren) {
  const { resolvedTheme } = useTheme("system");

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  return <>{children}</>;
}
