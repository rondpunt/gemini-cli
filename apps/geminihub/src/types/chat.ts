export type ThemeMode = "light" | "dark" | "system";
export type AppTheme = ThemeMode;

export type FocusMode =
  | "chat"
  | "research"
  | "code"
  | "creative"
  | "translate";

export type FocusModeValue = FocusMode;

export type SafetyThreshold =
  | "BLOCK_NONE"
  | "BLOCK_ONLY_HIGH"
  | "BLOCK_MEDIUM_AND_ABOVE"
  | "BLOCK_LOW_AND_ABOVE";

export interface SafetySettingsState {
  harassment: SafetyThreshold;
  hateSpeech: SafetyThreshold;
  dangerousContent: SafetyThreshold;
  sexuallyExplicit: SafetyThreshold;
}

export interface AppSettings {
  temperature: number;
  topP: number;
  systemPrompt: string;
  theme: ThemeMode;
  focusMode: FocusMode;
  webSearch: boolean;
  safety: SafetySettingsState;
}

export interface AttachmentRecord {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
  textPreview?: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface GroundingState {
  usedGoogleSearch: boolean;
  queries: string[];
  sources: GroundingSource[];
}

export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt?: string;
  attachments: AttachmentRecord[];
  grounding?: GroundingState;
}

export interface SpaceRecord {
  id: string;
  userId: string;
  name: string;
  description: string;
  instructions: string;
  focusMode: FocusMode;
  createdAt?: string;
  updatedAt?: string;
}

export interface ConversationRecord {
  id: string;
  userId: string;
  title: string;
  focusMode: FocusMode;
  spaceId: string | null;
  messages: ChatMessage[];
  createdAt?: string;
  updatedAt?: string;
  lastMessagePreview?: string;
}
