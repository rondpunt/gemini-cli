import { defaultAppSettings } from "@/src/lib/defaults";
import type { AppSettings } from "@/src/types/chat";

const LOCAL_STORAGE_KEYS = {
  settings: "geminihub.settings",
  apiKey: "geminihub.apiKey",
} as const;

export function getStoredSettings(): AppSettings {
  if (typeof window === "undefined") {
    return defaultAppSettings;
  }

  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEYS.settings);
    if (!raw) {
      return defaultAppSettings;
    }

    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...defaultAppSettings,
      ...parsed,
      safety: {
        ...defaultAppSettings.safety,
        ...(parsed.safety ?? {}),
      },
    };
  } catch {
    return defaultAppSettings;
  }
}

export function setStoredSettings(settings: AppSettings) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    LOCAL_STORAGE_KEYS.settings,
    JSON.stringify(settings),
  );
}

export function getStoredApiKey(): string {
  if (typeof window === "undefined") {
    return "";
  }

  return window.localStorage.getItem(LOCAL_STORAGE_KEYS.apiKey) ?? "";
}

export function setStoredApiKey(apiKey: string) {
  if (typeof window === "undefined") {
    return;
  }

  if (!apiKey) {
    window.localStorage.removeItem(LOCAL_STORAGE_KEYS.apiKey);
    return;
  }

  window.localStorage.setItem(LOCAL_STORAGE_KEYS.apiKey, apiKey);
}
