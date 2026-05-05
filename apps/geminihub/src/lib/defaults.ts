import type {
  AppSettings,
  FocusMode,
  SpaceRecord,
} from "@/src/types/chat";

export const APP_NAME = "GeminiHub";
export const GEMINI_MODEL = "gemini-2.5-pro";
export const LOCAL_STORAGE_KEYS = {
  apiKey: "geminihub.apiKey",
  settings: "geminihub.settings",
} as const;

export const focusModeLabels: Record<FocusMode, string> = {
  chat: "Chat",
  research: "Research",
  code: "Code",
  creative: "Creative",
  translate: "Translate",
};

export const defaultAppSettings: AppSettings = {
  temperature: 0.7,
  topP: 0.95,
  systemPrompt:
    "You are GeminiHub, a polished AI workspace assistant. Be accurate, useful, and format answers clearly.",
  theme: "system",
  focusMode: "chat",
  webSearch: false,
  safety: {
    harassment: "BLOCK_ONLY_HIGH",
    hateSpeech: "BLOCK_ONLY_HIGH",
    dangerousContent: "BLOCK_ONLY_HIGH",
    sexuallyExplicit: "BLOCK_ONLY_HIGH",
  },
};

export const defaultSafetyState = defaultAppSettings.safety;

export function buildFocusModeInstructions(mode: FocusMode): string {
  switch (mode) {
    case "research":
      return "Prefer structured answers, cite evidence when available, and explicitly call out uncertainty.";
    case "code":
      return "Prioritize correctness, short examples, edge cases, and actionable debugging steps.";
    case "creative":
      return "Be imaginative, specific, and stylistically expressive while staying coherent.";
    case "translate":
      return "Preserve meaning, nuance, tone, and formatting. Explain ambiguity when relevant.";
    case "chat":
    default:
      return "Be conversational, efficient, and user-centered.";
  }
}

export function createInitialSpace(userId: string): Omit<SpaceRecord, "id"> {
  const timestamp = new Date().toISOString();
  return {
    userId,
    name: "Default Space",
    description: "A flexible workspace for everyday conversations.",
    instructions:
      "Adapt to the user and keep responses clear. Use markdown when it improves readability.",
    focusMode: "chat",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}
