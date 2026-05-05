import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore, newConversation, newMessage, DEFAULT_SPACE_ID } from '@/store/useAppStore';
import { saveConversation } from '@/lib/firestore';
import {
  generateConversationTitle,
  hasApiKey,
  streamChatCompletion,
} from '@/lib/gemini';
import { ChatInput } from './ChatInput';
import { MessageBubble } from './MessageBubble';
import { uid } from '@/lib/utils';
import {
  CodeIcon,
  GlobeIcon,
  LanguageIcon,
  MessageIcon,
  PaletteIcon,
  SparklesIcon,
} from './Icon';
import type { Attachment, ChatMessage, Conversation, FocusMode } from '@/types';

interface Props {
  onOpenSettings: () => void;
  onConnectKey: () => void;
}

const FOCUS_META: Record<FocusMode, { title: string; subtitle: string; Icon: typeof MessageIcon }> = {
  chat: {
    title: 'Chat',
    subtitle: 'A friendly, capable conversational assistant.',
    Icon: MessageIcon,
  },
  research: {
    title: 'Research',
    subtitle: 'Structured, source-aware answers.',
    Icon: GlobeIcon,
  },
  code: {
    title: 'Code',
    subtitle: 'Senior-engineer code reviews and snippets.',
    Icon: CodeIcon,
  },
  creative: {
    title: 'Creative',
    subtitle: 'Imaginative writing and ideation.',
    Icon: PaletteIcon,
  },
  translate: {
    title: 'Translate',
    subtitle: 'Faithful, idiomatic translations.',
    Icon: LanguageIcon,
  },
};

const SUGGESTIONS: Record<FocusMode, string[]> = {
  chat: [
    'Explain quantum entanglement like I’m a curious 12 year old.',
    'Plan a 3-day itinerary for Lisbon focused on food and architecture.',
    'Help me draft a thoughtful birthday message for a coworker.',
  ],
  research: [
    'Summarize the latest developments in fusion energy with citations.',
    'Compare GPT-5, Claude 4 and Gemini 2.5 on coding benchmarks.',
    'What are the strongest arguments for and against UBI?',
  ],
  code: [
    'Refactor this React component to use hooks and TypeScript: …',
    'Write a Python script that watches a folder for new images and resizes them.',
    'Explain why my Postgres query is slow and how to add the right index.',
  ],
  creative: [
    'Write a noir-style opening paragraph set in a rainy Tokyo alley.',
    'Brainstorm 10 product names for a sleep tracking app for parents.',
    'Compose a haiku about deploying to production on a Friday.',
  ],
  translate: [
    'Translate to Japanese: "We deeply appreciate your patience and trust."',
    'Render this idiom in Spanish in a culturally appropriate way: …',
    'Localize this product copy for a German audience.',
  ],
};

export function ChatView({ onConnectKey, onOpenSettings }: Props) {
  const user = useAppStore((s) => s.user)!;
  const apiKey = useAppStore((s) => s.apiKey);
  const settings = useAppStore((s) => s.settings);
  const focusMode = useAppStore((s) => s.focusMode);
  const setFocusMode = useAppStore((s) => s.setFocusMode);
  const spaces = useAppStore((s) => s.spaces);
  const activeSpaceId = useAppStore((s) => s.activeSpaceId);
  const conversations = useAppStore((s) => s.conversations);
  const activeConversationId = useAppStore((s) => s.activeConversationId);
  const setActiveConversationId = useAppStore((s) => s.setActiveConversationId);
  const upsertConversationLocal = useAppStore((s) => s.upsertConversationLocal);
  const setStreaming = useAppStore((s) => s.setStreaming);
  const setAbortController = useAppStore((s) => s.setAbortController);
  const abortController = useAppStore((s) => s.abortController);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId],
  );
  const activeSpace = useMemo(
    () => spaces.find((s) => s.id === activeSpaceId) ?? null,
    [spaces, activeSpaceId],
  );

  const scrollerRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  useEffect(() => {
    if (!autoScroll) return;
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [activeConversation?.messages, activeConversation?.id, autoScroll]);

  function onScroll() {
    const el = scrollerRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setAutoScroll(nearBottom);
  }

  const userInitial = (user.displayName ?? user.email ?? '?').slice(0, 1).toUpperCase();

  function disabledReason(): string | null {
    if (!hasApiKey()) {
      return 'Connect your Gemini API key to start chatting.';
    }
    return null;
  }

  async function handleSend(text: string, attachments: Attachment[]) {
    if (!user) return;
    const key = apiKey ?? (hasApiKey() ? '' : null);
    if (!key && !hasApiKey()) {
      onConnectKey();
      return;
    }
    const apiKeyToUse = apiKey || (typeof localStorage !== 'undefined' ? localStorage.getItem('geminihub:api-key') : null);
    if (!apiKeyToUse) {
      onConnectKey();
      return;
    }

    let conv: Conversation =
      activeConversation ??
      newConversation(user.uid, activeSpaceId, focusMode);
    if (!activeConversation) {
      setActiveConversationId(conv.id);
    }

    const userMsg: ChatMessage = {
      ...newMessage('user', text),
      attachments,
    };
    const placeholder: ChatMessage = {
      ...newMessage('model', ''),
      pending: true,
    };

    conv = {
      ...conv,
      messages: [...conv.messages, userMsg, placeholder],
      updatedAt: Date.now(),
    };
    upsertConversationLocal(conv);

    const controller = new AbortController();
    setAbortController(controller);
    setStreaming(true);

    try {
      const res = await streamChatCompletion({
        apiKey: apiKeyToUse,
        settings,
        focus: conv.focusMode,
        spaceInstructions: activeSpace?.instructions,
        history: conv.messages.slice(0, -2),
        userMessage: userMsg,
        signal: controller.signal,
        onDelta: (delta) => {
          const current = useAppStore.getState().conversations.find((c) => c.id === conv.id);
          if (!current) return;
          const msgs = current.messages.map((m) =>
            m.id === placeholder.id
              ? { ...m, content: m.content + delta, pending: true }
              : m,
          );
          upsertConversationLocal({ ...current, messages: msgs, updatedAt: Date.now() });
        },
        onGrounding: (chunks) => {
          const current = useAppStore.getState().conversations.find((c) => c.id === conv.id);
          if (!current) return;
          const msgs = current.messages.map((m) =>
            m.id === placeholder.id ? { ...m, groundingChunks: chunks } : m,
          );
          upsertConversationLocal({ ...current, messages: msgs });
        },
      });

      const finalCurrent = useAppStore
        .getState()
        .conversations.find((c) => c.id === conv.id)!;
      const finalized: Conversation = {
        ...finalCurrent,
        messages: finalCurrent.messages.map((m) =>
          m.id === placeholder.id
            ? {
                ...m,
                content: res.fullText || m.content,
                pending: false,
                groundingChunks:
                  res.groundingChunks.length > 0 ? res.groundingChunks : m.groundingChunks,
              }
            : m,
        ),
        updatedAt: Date.now(),
      };

      let toSave = finalized;
      if (finalized.title === 'New conversation' && finalized.messages.length >= 2) {
        const title = await generateConversationTitle(
          apiKeyToUse,
          userMsg.content,
          res.fullText,
        );
        toSave = { ...finalized, title };
      }
      upsertConversationLocal(toSave);
      await saveConversation(toSave);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const current = useAppStore.getState().conversations.find((c) => c.id === conv.id);
      if (current) {
        const msgs = current.messages.map((m) =>
          m.id === placeholder.id
            ? {
                ...m,
                pending: false,
                error: message,
                content:
                  m.content ||
                  'Something went wrong while contacting the Gemini API. Please verify your API key and try again.',
              }
            : m,
        );
        const updated = { ...current, messages: msgs, updatedAt: Date.now() };
        upsertConversationLocal(updated);
        await saveConversation(updated);
      }
    } finally {
      setStreaming(false);
      setAbortController(null);
    }
  }

  function handleStop() {
    abortController?.abort();
  }

  const messages = activeConversation?.messages ?? [];

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between gap-2 border-b border-border bg-bg-elevated/60 px-4 py-2.5 backdrop-blur">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold">
            {activeConversation?.title ?? 'New conversation'}
          </h1>
          <p className="truncate text-xs text-fg-subtle">
            {(activeSpace?.emoji ?? '✨') + ' '}
            {activeSpace?.name ?? 'Default'} · {FOCUS_META[focusMode].title}
            {settings.webSearchEnabled && ' · Web search on'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="btn-ghost text-xs text-fg-muted"
          title="Settings"
        >
          <SparklesIcon size={14} />
          {settings.model}
        </button>
      </header>

      <div
        ref={scrollerRef}
        onScroll={onScroll}
        className="flex-1 overflow-y-auto px-2 py-4 sm:px-6"
      >
        {messages.length === 0 ? (
          <EmptyState
            focusMode={focusMode}
            spaceName={activeSpace?.name ?? 'Default'}
            onPickPrompt={(p) => handleSend(p, [])}
            onChangeFocus={setFocusMode}
            apiKeyMissing={!hasApiKey()}
            onConnectKey={onConnectKey}
          />
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-5">
            {messages.map((m) => (
              <MessageBubble
                key={m.id}
                message={m}
                userPhoto={user.photoURL}
                userInitial={userInitial}
              />
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-border bg-bg/40 px-2 py-3 sm:px-6 sm:py-4">
        <ChatInput
          onSend={handleSend}
          onStop={handleStop}
          disabledReason={disabledReason()}
        />
        <p className="mt-2 text-center text-[11px] text-fg-subtle">
          GeminiHub can make mistakes. Verify important information.
        </p>
      </div>
    </div>
  );
}

function EmptyState(props: {
  focusMode: FocusMode;
  spaceName: string;
  onPickPrompt: (p: string) => void;
  onChangeFocus: (m: FocusMode) => void;
  apiKeyMissing: boolean;
  onConnectKey: () => void;
}) {
  const meta = FOCUS_META[props.focusMode];
  const Icon = meta.Icon;
  return (
    <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-cyan-400 text-white shadow-lg">
        <SparklesIcon size={28} />
      </div>
      <h2 className="text-2xl font-semibold tracking-tight">
        Hi, what would you like to explore today?
      </h2>
      <p className="mt-1 text-sm text-fg-muted">
        <Icon size={14} className="mr-1 inline" />
        {meta.title} mode · in <strong>{props.spaceName}</strong> · {meta.subtitle}
      </p>

      {props.apiKeyMissing && (
        <button
          type="button"
          onClick={props.onConnectKey}
          className="btn-primary mt-5"
        >
          Connect your Gemini API key
        </button>
      )}

      <div className="mt-8 grid w-full grid-cols-1 gap-2 sm:grid-cols-3">
        {SUGGESTIONS[props.focusMode].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => props.onPickPrompt(s)}
            disabled={props.apiKeyMissing}
            className="card group rounded-xl p-3 text-left text-sm text-fg-muted transition-colors hover:border-accent/40 hover:bg-bg-subtle hover:text-fg disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-1 text-xs text-fg-subtle">
        <span>Try a different focus:</span>
        {(Object.keys(FOCUS_META) as FocusMode[]).map((f) => {
          const F = FOCUS_META[f].Icon;
          const active = f === props.focusMode;
          return (
            <button
              key={f}
              type="button"
              onClick={() => props.onChangeFocus(f)}
              className={`chip ml-1 ${active ? 'border-accent text-accent' : ''}`}
            >
              <F size={11} />
              {FOCUS_META[f].title}
            </button>
          );
        })}
      </div>
    </div>
  );
}
