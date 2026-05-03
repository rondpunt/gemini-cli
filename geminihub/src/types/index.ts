export type Role = 'user' | 'model' | 'system';

export type FocusMode = 'chat' | 'research' | 'code' | 'creative' | 'translate';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface Attachment {
  /** Stable id within the message. */
  id: string;
  /** Original file name. */
  name: string;
  /** MIME type. */
  mimeType: string;
  /** Base64 (no data: prefix) of the file contents — kept short-lived in memory only. */
  data: string;
  /** Size in bytes. */
  size: number;
}

export interface GroundingChunk {
  title?: string;
  uri?: string;
  snippet?: string;
}

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  /** Attachments included in the user turn (rehydrated from Firestore omits raw bytes). */
  attachments?: Attachment[];
  /** Grounding sources returned by Gemini when web search is enabled. */
  groundingChunks?: GroundingChunk[];
  createdAt: number;
  /** True while the model is still streaming this message. */
  pending?: boolean;
  /** If the request errored, the message will be present with `error` set. */
  error?: string;
}

export interface Conversation {
  id: string;
  userId: string;
  /** The Space this conversation belongs to (or 'default'). */
  spaceId: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  focusMode: FocusMode;
}

export interface Space {
  id: string;
  userId: string;
  name: string;
  emoji?: string;
  description?: string;
  /** Custom system instructions appended on top of focus-mode defaults. */
  instructions?: string;
  defaultFocus?: FocusMode;
  createdAt: number;
  updatedAt: number;
}

export interface SafetyToggle {
  /** When true, the corresponding category is allowed to surface content. */
  allowHarassment: boolean;
  allowHateSpeech: boolean;
  allowSexuallyExplicit: boolean;
  allowDangerousContent: boolean;
}

export interface UserSettings {
  theme: ThemePreference;
  temperature: number;
  topP: number;
  maxOutputTokens: number;
  systemPrompt: string;
  safety: SafetyToggle;
  webSearchEnabled: boolean;
  defaultFocus: FocusMode;
  /** Last selected model id. */
  model: string;
}

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'system',
  temperature: 0.7,
  topP: 0.95,
  maxOutputTokens: 4096,
  systemPrompt: '',
  safety: {
    allowHarassment: false,
    allowHateSpeech: false,
    allowSexuallyExplicit: false,
    allowDangerousContent: false,
  },
  webSearchEnabled: false,
  defaultFocus: 'chat',
  model: 'gemini-2.5-pro',
};
