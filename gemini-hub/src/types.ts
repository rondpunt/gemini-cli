export type FocusMode = "chat" | "research" | "code" | "creative" | "translate";

export interface HarmSettings {
  harassment: "BLOCK_NONE" | "BLOCK_ONLY_HIGH" | "BLOCK_MEDIUM_AND_ABOVE";
  hateSpeech: "BLOCK_NONE" | "BLOCK_ONLY_HIGH" | "BLOCK_MEDIUM_AND_ABOVE";
  sexuallyExplicit: "BLOCK_NONE" | "BLOCK_ONLY_HIGH" | "BLOCK_MEDIUM_AND_ABOVE";
  dangerousContent: "BLOCK_NONE" | "BLOCK_ONLY_HIGH" | "BLOCK_MEDIUM_AND_ABOVE";
}

export interface AppSettings {
  temperature: number;
  topP: number;
  topK?: number;
  maxOutputTokens: number;
  systemPrompt: string;
  theme: "light" | "dark" | "system";
  harm: HarmSettings;
  webSearchGrounding: boolean;
  focusMode: FocusMode;
}

export const DEFAULT_SETTINGS: AppSettings = {
  temperature: 0.7,
  topP: 0.95,
  topK: 40,
  maxOutputTokens: 8192,
  systemPrompt:
    "You are a helpful, accurate assistant. Answer clearly and cite uncertainty when appropriate.",
  theme: "system",
  harm: {
    harassment: "BLOCK_MEDIUM_AND_ABOVE",
    hateSpeech: "BLOCK_MEDIUM_AND_ABOVE",
    sexuallyExplicit: "BLOCK_MEDIUM_AND_ABOVE",
    dangerousContent: "BLOCK_MEDIUM_AND_ABOVE",
  },
  webSearchGrounding: false,
  focusMode: "chat",
};

export const FOCUS_MODE_HINTS: Record<FocusMode, string> = {
  chat: "Be conversational and concise unless the user asks for depth.",
  research:
    "Prioritize accuracy, structure findings with headings, and mention when sources would help.",
  code:
    "Prefer correct, runnable code with brief explanations. Use markdown code fences with language tags.",
  creative:
    "Be imaginative and vivid while staying coherent with the user's intent.",
  translate:
    "Translate faithfully. Preserve tone and nuance; note ambiguities briefly.",
};

export interface ChatPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  parts: ChatPart[];
  createdAt: number;
}

export interface Space {
  id: string;
  name: string;
  instructions: string;
  createdAt: number;
  updatedAt: number;
}

export interface ConversationMeta {
  id: string;
  title: string;
  spaceId: string | null;
  focusMode: FocusMode;
  updatedAt: number;
  createdAt: number;
}
