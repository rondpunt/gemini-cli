import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { User } from 'firebase/auth';
import {
  DEFAULT_SETTINGS,
  type ChatMessage,
  type Conversation,
  type FocusMode,
  type Space,
  type UserSettings,
} from '@/types';
import { uid } from '@/lib/utils';

export const DEFAULT_SPACE_ID = 'default';

export interface AppState {
  user: User | null;
  authReady: boolean;
  setUser: (user: User | null) => void;
  setAuthReady: (ready: boolean) => void;

  apiKey: string | null;
  setApiKey: (key: string | null) => void;

  settings: UserSettings;
  updateSettings: (patch: Partial<UserSettings>) => void;

  spaces: Space[];
  setSpaces: (spaces: Space[]) => void;

  conversations: Conversation[];
  setConversations: (conversations: Conversation[]) => void;
  upsertConversationLocal: (conv: Conversation) => void;
  removeConversationLocal: (id: string) => void;

  activeSpaceId: string;
  setActiveSpaceId: (id: string) => void;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;

  focusMode: FocusMode;
  setFocusMode: (mode: FocusMode) => void;

  /** True while a stream is in flight. */
  streaming: boolean;
  setStreaming: (s: boolean) => void;
  abortController: AbortController | null;
  setAbortController: (c: AbortController | null) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      user: null,
      authReady: false,
      setUser: (user) => set({ user }),
      setAuthReady: (authReady) => set({ authReady }),

      apiKey: null,
      setApiKey: (apiKey) => set({ apiKey }),

      settings: DEFAULT_SETTINGS,
      updateSettings: (patch) =>
        set((s) => ({ settings: { ...s.settings, ...patch } })),

      spaces: [],
      setSpaces: (spaces) => set({ spaces }),

      conversations: [],
      setConversations: (conversations) => set({ conversations }),
      upsertConversationLocal: (conv) =>
        set((s) => {
          const next = [...s.conversations];
          const idx = next.findIndex((c) => c.id === conv.id);
          if (idx >= 0) next[idx] = conv;
          else next.unshift(conv);
          next.sort((a, b) => b.updatedAt - a.updatedAt);
          return { conversations: next };
        }),
      removeConversationLocal: (id) =>
        set((s) => ({ conversations: s.conversations.filter((c) => c.id !== id) })),

      activeSpaceId: DEFAULT_SPACE_ID,
      setActiveSpaceId: (activeSpaceId) => set({ activeSpaceId }),
      activeConversationId: null,
      setActiveConversationId: (activeConversationId) => set({ activeConversationId }),

      focusMode: 'chat',
      setFocusMode: (focusMode) => set({ focusMode }),

      streaming: false,
      setStreaming: (streaming) => set({ streaming }),
      abortController: null,
      setAbortController: (abortController) => set({ abortController }),
    }),
    {
      name: 'geminihub:state',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        settings: s.settings,
        activeSpaceId: s.activeSpaceId,
        focusMode: s.focusMode,
      }),
    },
  ),
);

export function newConversation(
  userId: string,
  spaceId: string,
  focusMode: FocusMode,
): Conversation {
  const now = Date.now();
  return {
    id: uid(),
    userId,
    spaceId,
    title: 'New conversation',
    messages: [],
    createdAt: now,
    updatedAt: now,
    focusMode,
  };
}

export function newMessage(role: ChatMessage['role'], content: string): ChatMessage {
  return {
    id: uid(),
    role,
    content,
    createdAt: Date.now(),
  };
}
