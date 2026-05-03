const KEY = "geminihub_gemini_api_key";

export function getStoredApiKey(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function setStoredApiKey(key: string): void {
  localStorage.setItem(KEY, key.trim());
}

export function clearStoredApiKey(): void {
  localStorage.removeItem(KEY);
}
