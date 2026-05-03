import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AuthProvider } from "./context/auth-context-internal";
import { useAuth, useOptionalAuth } from "./context/auth-hooks";
import { ThemeRoot } from "./components/ThemeRoot";
import { MarkdownContent } from "./components/MarkdownContent";
import type { AppSettings, ChatMessage, ChatPart, ConversationMeta, FocusMode, Space } from "./types";
import { DEFAULT_SETTINGS, FOCUS_MODE_HINTS } from "./types";
import { getStoredApiKey, setStoredApiKey } from "./lib/apiKey";
import { loadLocalSettings, saveLocalSettings } from "./lib/localSettings";
import { getFirebase } from "./lib/firebase";
import {
  appendMessages,
  createConversation,
  createSpace,
  deleteConversation,
  deleteSpace,
  subscribeConversations,
  subscribeMessages,
  subscribeSpaces,
  updateConversationMeta,
  updateSpace,
} from "./lib/firestore";
import { streamGeminiReply, MODEL_ID } from "./lib/gemini";
import { forFirestorePersist } from "./lib/messagePersistence";

const FOCUS_MODES: FocusMode[] = ["chat", "research", "code", "creative", "translate"];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const r = reader.result as string;
      const base64 = r.split(",")[1] ?? "";
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function LoginScreen() {
  const { signInGoogle, firebaseReady } = useAuth();
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-gradient-to-b from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
      <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 backdrop-blur p-8 shadow-xl">
        <div className="flex items-center gap-3 mb-2">
          <div className="h-12 w-12 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-xl">
            G
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">GeminiHub</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">AI chat with Gemini 2.5 Pro</p>
          </div>
        </div>
        <p className="text-slate-600 dark:text-slate-300 mt-4 mb-6">
          Sign in with Google to sync Spaces and conversations across devices. Your Gemini API key stays in this
          browser only.
        </p>
        {!firebaseReady ? (
          <p className="text-amber-700 dark:text-amber-300 text-sm rounded-lg bg-amber-50 dark:bg-amber-950/40 p-3 border border-amber-200 dark:border-amber-800">
            Firebase is not configured. Add <code className="font-mono">VITE_FIREBASE_*</code> variables (see{" "}
            <code className="font-mono">.env.example</code>).
          </p>
        ) : (
          <button
            type="button"
            onClick={() => signInGoogle()}
            className="w-full py-3 px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 font-medium text-slate-800 dark:text-slate-100 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-750 transition flex items-center justify-center gap-2"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Continue with Google
          </button>
        )}
      </div>
    </div>
  );
}

function ApiKeyBanner({ apiKey, onSave }: { apiKey: string; onSave: (k: string) => void }) {
  const [open, setOpen] = useState(!apiKey);
  const [val, setVal] = useState(apiKey);

  if (!open && apiKey) return null;

  return (
    <div className="border-b border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 px-4 py-3">
      <div className="max-w-3xl mx-auto flex flex-col sm:flex-row gap-3 sm:items-center">
        <p className="text-sm text-amber-900 dark:text-amber-100 flex-1">
          Enter your Gemini API key from{" "}
          <a
            href="https://aistudio.google.com/apikey"
            className="underline font-medium"
            target="_blank"
            rel="noreferrer"
          >
            Google AI Studio
          </a>
          . It is stored only in this browser (localStorage), never on our servers.
        </p>
        <div className="flex gap-2 flex-wrap">
          <input
            type="password"
            autoComplete="off"
            placeholder="API key"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            className="flex-1 min-w-[200px] rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
          />
          <button
            type="button"
            className="rounded-lg bg-amber-600 text-white px-4 py-2 text-sm font-medium hover:bg-amber-700"
            onClick={() => {
              onSave(val.trim());
              if (val.trim()) setOpen(false);
            }}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadLocalSettings());

  useEffect(() => {
    saveLocalSettings(settings);
  }, [settings]);

  const fbConfigured = Boolean(import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID);

  return (
    <ThemeRoot settings={settings}>
      {fbConfigured ? (
        <AuthProvider>
          <AppInner settings={settings} setSettings={setSettings} />
        </AuthProvider>
      ) : (
        <AppInner settings={settings} setSettings={setSettings} />
      )}
    </ThemeRoot>
  );
}

function AppInner({
  settings,
  setSettings,
}: {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}) {
  const authOptional = useOptionalAuth();
  const user = authOptional?.user ?? null;
  const loading = authOptional?.loading ?? false;
  const firebaseReady = authOptional?.firebaseReady ?? false;
  const logOut = authOptional?.logOut ?? (async () => {});
  const fb = getFirebase();

  const [apiKey, setApiKeyState] = useState(() => getStoredApiKey());
  const setApiKey = useCallback((k: string) => {
    setStoredApiKey(k);
    setApiKeyState(k);
  }, []);

  const [conversations, setConversations] = useState<ConversationMeta[]>([]);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState("");
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeConvId) ?? null,
    [conversations, activeConvId],
  );

  const activeSpace = useMemo(
    () => spaces.find((s) => s.id === activeConv?.spaceId) ?? null,
    [spaces, activeConv],
  );

  useEffect(() => {
    if (!fb || !user) return;
    const u1 = subscribeConversations(fb.db, user.uid, setConversations);
    const u2 = subscribeSpaces(fb.db, user.uid, setSpaces);
    return () => {
      u1();
      u2();
    };
  }, [fb, user]);

  useEffect(() => {
    if (!fb || !user || !activeConvId) {
      setMessages([]);
      return;
    }
    const unsub = subscribeMessages(fb.db, user.uid, activeConvId, setMessages);
    return () => unsub();
  }, [fb, user, activeConvId]);

  const ensureConversation = useCallback(async () => {
    if (!fb || !user) return null;
    if (activeConvId) return activeConvId;
    const id = await createConversation(fb.db, user.uid, "New chat", null, settings.focusMode);
    setActiveConvId(id);
    return id;
  }, [fb, user, activeConvId, settings.focusMode]);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if ((!text && pendingFiles.length === 0) || sending) return;
    if (!apiKey) return;

    const uid = user?.uid;
    const db = fb?.db;
    if (!uid || !db) {
      alert("Sign in and configure Firebase to save chats.");
      return;
    }

    setSending(true);
    setStreaming("");
    setInput("");

    try {
      const convId = await ensureConversation();
      if (!convId) return;

      const parts: ChatPart[] = [];
      if (text) parts.push({ text });
      for (const file of pendingFiles) {
        const mime = file.type || "application/octet-stream";
        const data = await fileToBase64(file);
        parts.push({ inlineData: { mimeType: mime, data } });
      }
      setPendingFiles([]);

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        parts,
        createdAt: Date.now(),
      };

      await appendMessages(db, uid, convId, forFirestorePersist([userMsg]));

      /** Prior turns only; current user message is sent as `localParts`. */
      const priorHistory = messages.filter((m) => m.role === "user" || m.role === "model");
      let assistantText = "";

      const genSettings = {
        ...settings,
        focusMode: activeConv?.focusMode ?? settings.focusMode,
      };

      for await (const chunk of streamGeminiReply({
        apiKey,
        settings: genSettings,
        spaceInstructions: activeSpace?.instructions ?? null,
        history: priorHistory,
        localParts: parts,
      })) {
        assistantText += chunk;
        setStreaming(assistantText);
      }

      const modelMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "model",
        parts: [{ text: assistantText }],
        createdAt: Date.now(),
      };
      await appendMessages(db, uid, convId, forFirestorePersist([modelMsg]));
      setStreaming("");

      const title =
        activeConv?.title === "New chat" && text
          ? text.slice(0, 60) + (text.length > 60 ? "…" : "")
          : undefined;
      if (title) {
        await updateConversationMeta(db, uid, convId, { title });
      }
    } catch (e) {
      console.error(e);
      setStreaming("");
      alert(e instanceof Error ? e.message : "Request failed");
    } finally {
      setSending(false);
    }
  }, [
    input,
    pendingFiles,
    sending,
    apiKey,
    user,
    fb,
    ensureConversation,
    messages,
    settings,
    activeConv,
    activeSpace,
  ]);

  const newChat = useCallback(async () => {
    if (!fb || !user) return;
    const id = await createConversation(fb.db, user.uid, "New chat", null, settings.focusMode);
    setActiveConvId(id);
    setSidebarOpen(false);
  }, [fb, user, settings.focusMode]);

  const onSelectConv = (id: string) => {
    setActiveConvId(id);
    setSidebarOpen(false);
  };

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600">
        Loading…
      </div>
    );
  }

  if (firebaseReady && !user) {
    return <LoginScreen />;
  }

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <ApiKeyBanner apiKey={apiKey} onSave={setApiKey} />

      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur">
        <div className="flex items-center gap-3 px-3 py-2 max-w-[1600px] mx-auto w-full">
          <button
            type="button"
            className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Open sidebar"
            onClick={() => setSidebarOpen(true)}
          >
            <MenuIcon />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold truncate">GeminiHub</span>
            <span className="hidden sm:inline text-xs text-slate-500">{MODEL_ID}</span>
          </div>
          <div className="flex-1" />
          <select
            className="text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 max-w-[140px]"
            value={activeConv?.focusMode ?? settings.focusMode}
            onChange={(e) => {
              const fm = e.target.value as FocusMode;
              setSettings((s) => ({ ...s, focusMode: fm }));
              const cid = activeConvId;
              const d = fb?.db;
              const uid = user?.uid;
              if (cid && d && uid) {
                void updateConversationMeta(d, uid, cid, { focusMode: fm });
              }
            }}
            title="Focus mode"
          >
            {FOCUS_MODES.map((m) => (
              <option key={m} value={m}>
                {m[0]!.toUpperCase() + m.slice(1)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="text-sm rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Settings
          </button>
          {user && (
            <button
              type="button"
              onClick={() => logOut()}
              className="text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              Sign out
            </button>
          )}
        </div>
      </header>

      <div className="flex flex-1 min-h-0 max-w-[1600px] mx-auto w-full">
        {/* Sidebar */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-50 w-72 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col transform transition-transform lg:translate-x-0 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          }`}
        >
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex gap-2">
            <button
              type="button"
              onClick={newChat}
              className="flex-1 rounded-lg bg-indigo-600 text-white py-2 text-sm font-medium hover:bg-indigo-700"
            >
              New chat
            </button>
            <button
              type="button"
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close"
            >
              ✕
            </button>
          </div>
          <div className="p-3 overflow-y-auto flex-1 space-y-4">
            <SpacesSection
              spaces={spaces}
              activeSpaceId={activeConv?.spaceId ?? null}
              onCreate={async (name, instructions) => {
                if (!fb || !user) return;
                await createSpace(fb.db, user.uid, name, instructions);
              }}
              onUpdate={async (id, patch) => {
                if (!fb || !user) return;
                await updateSpace(fb.db, user.uid, id, patch);
              }}
              onDelete={async (id) => {
                if (!fb || !user) return;
                if (!confirm("Delete this space?")) return;
                await deleteSpace(fb.db, user.uid, id);
              }}
              onAttachToChat={async (spaceId) => {
                if (!activeConvId || !fb || !user) return;
                await updateConversationMeta(fb.db, user.uid, activeConvId, { spaceId });
              }}
            />
            <div>
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Chats</h3>
              <ul className="space-y-1">
                {conversations.map((c) => (
                  <li key={c.id} className="group flex items-center gap-1 rounded-lg">
                    <button
                      type="button"
                      onClick={() => onSelectConv(c.id)}
                      className={`flex-1 min-w-0 text-left px-2 py-2 rounded-lg text-sm truncate ${
                        c.id === activeConvId
                          ? "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-100"
                          : "hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      {c.title}
                    </button>
                    <button
                      type="button"
                      className="shrink-0 opacity-0 group-hover:opacity-100 text-xs text-red-600 px-1 py-1 rounded hover:bg-red-50 dark:hover:bg-red-950/40"
                      title="Delete chat"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!fb || !user || !confirm("Delete this chat?")) return;
                        void (async () => {
                          await deleteConversation(fb.db, user.uid, c.id);
                          if (activeConvId === c.id) setActiveConvId(null);
                        })();
                      }}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>
        {sidebarOpen && (
          <button
            type="button"
            className="fixed inset-0 z-40 bg-black/40 lg:hidden"
            aria-label="Close overlay"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Chat */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0">
          <div className="flex-1 overflow-y-auto chat-scroll px-4 py-4 space-y-6">
            {!activeConvId && (
              <div className="max-w-2xl mx-auto text-center py-16 text-slate-500">
                <p className="text-lg font-medium text-slate-700 dark:text-slate-300 mb-2">Welcome to GeminiHub</p>
                <p className="text-sm mb-6">
                  Choose focus mode, attach images or PDFs, enable web grounding in Settings, and start a new chat.
                </p>
                <button
                  type="button"
                  onClick={newChat}
                  className="rounded-xl bg-indigo-600 text-white px-6 py-3 font-medium hover:bg-indigo-700"
                >
                  Start chatting
                </button>
              </div>
            )}
            {messages.map((m) => (
              <MessageRow key={m.id} message={m} />
            ))}
            {streaming ? (
              <div className="max-w-3xl mx-auto">
                <div className="text-xs font-medium text-slate-500 mb-1">Assistant</div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3">
                  <MarkdownContent text={streaming} />
                </div>
              </div>
            ) : null}
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 p-3 bg-white/80 dark:bg-slate-900/80 backdrop-blur">
            <div className="max-w-3xl mx-auto space-y-2">
              {pendingFiles.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {pendingFiles.map((f) => (
                    <span
                      key={f.name + f.size}
                      className="text-xs px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800"
                    >
                      {f.name}
                    </span>
                  ))}
                  <button type="button" className="text-xs text-red-600" onClick={() => setPendingFiles([])}>
                    Clear
                  </button>
                </div>
              )}
              <div className="flex gap-2 items-end">
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    setPendingFiles((p) => [...p, ...files]);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  className="shrink-0 p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  aria-label="Attach"
                  onClick={() => fileRef.current?.click()}
                >
                  <AttachIcon />
                </button>
                <textarea
                  rows={1}
                  placeholder="Message Gemini…"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage();
                    }
                  }}
                  className="flex-1 resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm min-h-[48px] max-h-40"
                />
                <button
                  type="button"
                  disabled={sending || !apiKey || (!input.trim() && pendingFiles.length === 0)}
                  onClick={() => void sendMessage()}
                  className="shrink-0 px-5 py-3 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-50 hover:bg-indigo-700"
                >
                  Send
                </button>
              </div>
              <p className="text-[11px] text-slate-500 text-center">
                {FOCUS_MODE_HINTS[activeConv?.focusMode ?? settings.focusMode]} · API key stored locally only.
              </p>
            </div>
          </div>
        </main>
      </div>

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          apiKey={apiKey}
          onClose={() => setSettingsOpen(false)}
          onSaveSettings={(s) => setSettings(s)}
          onSaveApiKey={setApiKey}
        />
      )}
    </div>
  );
}

function MessageRow({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  const textParts = message.parts.filter((p) => p.text).map((p) => p.text ?? "");
  const attachmentParts = message.parts.filter((p) => p.inlineData);
  const body = textParts.join("\n\n");

  return (
    <div className={`max-w-3xl mx-auto flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[95%] rounded-2xl px-4 py-3 ${
          isUser
            ? "bg-indigo-600 text-white rounded-br-md"
            : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-bl-md"
        }`}
      >
        <div className={`text-xs font-medium mb-1 ${isUser ? "text-indigo-200" : "text-slate-500"}`}>
          {isUser ? "You" : "Assistant"}
        </div>
        {attachmentParts.length > 0 && (
          <ul className={`text-xs mb-2 space-y-1 ${isUser ? "text-indigo-100" : "text-slate-500"}`}>
            {attachmentParts.map((p, i) => (
              <li key={i}>📎 {p.inlineData?.mimeType}</li>
            ))}
          </ul>
        )}
        {isUser ? (
          <div className="whitespace-pre-wrap text-sm">{body}</div>
        ) : (
          <MarkdownContent text={body} />
        )}
      </div>
    </div>
  );
}

function SpacesSection({
  spaces,
  activeSpaceId,
  onCreate,
  onUpdate,
  onDelete,
  onAttachToChat,
}: {
  spaces: Space[];
  activeSpaceId: string | null;
  onCreate: (name: string, instructions: string) => Promise<void>;
  onUpdate: (id: string, patch: Partial<Pick<Space, "name" | "instructions">>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onAttachToChat: (spaceId: string | null) => Promise<void>;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [instr, setInstr] = useState("");

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Spaces</h3>
        <button type="button" className="text-xs text-indigo-600" onClick={() => setCreating(true)}>
          + New
        </button>
      </div>
      {creating && (
        <div className="mb-3 p-2 rounded-lg border border-slate-200 dark:border-slate-700 space-y-2">
          <input
            className="w-full text-sm rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1"
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <textarea
            className="w-full text-sm rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1"
            placeholder="Custom AI instructions"
            rows={3}
            value={instr}
            onChange={(e) => setInstr(e.target.value)}
          />
          <div className="flex gap-2">
            <button
              type="button"
              className="text-xs px-2 py-1 bg-indigo-600 text-white rounded"
              onClick={async () => {
                if (!name.trim()) return;
                await onCreate(name.trim(), instr);
                setName("");
                setInstr("");
                setCreating(false);
              }}
            >
              Save
            </button>
            <button type="button" className="text-xs" onClick={() => setCreating(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <ul className="space-y-1">
        <li>
          <button
            type="button"
            className={`w-full text-left px-2 py-1.5 rounded text-sm ${activeSpaceId === null ? "bg-slate-100 dark:bg-slate-800" : "hover:bg-slate-50 dark:hover:bg-slate-800/50"}`}
            onClick={() => onAttachToChat(null)}
          >
            No space
          </button>
        </li>
        {spaces.map((s) => (
          <li key={s.id} className="group">
            <div className="flex items-start gap-1">
              <button
                type="button"
                className={`flex-1 text-left px-2 py-1.5 rounded text-sm truncate ${
                  activeSpaceId === s.id ? "bg-indigo-50 dark:bg-indigo-950/40" : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                }`}
                onClick={() => onAttachToChat(s.id)}
                title={s.instructions}
              >
                {s.name}
              </button>
              <SpaceMenu space={s} onUpdate={onUpdate} onDelete={onDelete} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SpaceMenu({
  space,
  onUpdate,
  onDelete,
}: {
  space: Space;
  onUpdate: (id: string, patch: Partial<Pick<Space, "name" | "instructions">>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(space.name);
  const [instructions, setInstructions] = useState(space.instructions);

  if (edit) {
    return (
      <div className="p-2 mt-1 rounded border border-slate-200 dark:border-slate-700 space-y-2 w-full">
        <input
          className="w-full text-sm rounded border px-2 py-1"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <textarea
          className="w-full text-sm rounded border px-2 py-1"
          rows={3}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
        />
        <div className="flex gap-2">
          <button
            type="button"
            className="text-xs bg-indigo-600 text-white px-2 py-1 rounded"
            onClick={async () => {
              await onUpdate(space.id, { name, instructions });
              setEdit(false);
            }}
          >
            Save
          </button>
          <button type="button" className="text-xs" onClick={() => setEdit(false)}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="opacity-0 group-hover:opacity-100 flex gap-1">
      <button type="button" className="text-[10px] text-slate-500" onClick={() => setEdit(true)}>
        Edit
      </button>
      <button type="button" className="text-[10px] text-red-600" onClick={() => onDelete(space.id)}>
        Del
      </button>
    </div>
  );
}

function SettingsModal({
  settings,
  apiKey,
  onClose,
  onSaveSettings,
  onSaveApiKey,
}: {
  settings: AppSettings;
  apiKey: string;
  onClose: () => void;
  onSaveSettings: (s: AppSettings) => void;
  onSaveApiKey: (k: string) => void;
}) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [keyDraft, setKeyDraft] = useState(apiKey);

  useEffect(() => {
    setDraft(settings);
    setKeyDraft(apiKey);
  }, [settings, apiKey]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <button type="button" className="absolute inset-0 bg-black/50" aria-label="Close" onClick={onClose} />
      <div className="relative w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl">
        <div className="sticky top-0 flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95">
          <h2 className="font-semibold">Settings</h2>
          <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            ✕
          </button>
        </div>
        <div className="p-4 space-y-4 text-sm">
          <label className="block">
            <span className="text-slate-600 dark:text-slate-400">Gemini API key (local only)</span>
            <input
              type="password"
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              autoComplete="off"
            />
            <p className="text-xs text-slate-500 mt-1">
              Configure in{" "}
              <a href="https://aistudio.google.com/apikey" className="underline" target="_blank" rel="noreferrer">
                AI Studio
              </a>
              . Never committed to git.
            </p>
          </label>

          <label className="block">
            <span className="text-slate-600 dark:text-slate-400">Theme</span>
            <select
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              value={draft.theme}
              onChange={(e) =>
                setDraft((d) => ({ ...d, theme: e.target.value as AppSettings["theme"] }))
              }
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>

          <label className="block">
            <span className="text-slate-600 dark:text-slate-400">System prompt</span>
            <textarea
              rows={4}
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs"
              value={draft.systemPrompt}
              onChange={(e) => setDraft((d) => ({ ...d, systemPrompt: e.target.value }))}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="text-slate-600 dark:text-slate-400">Temperature</span>
              <input
                type="number"
                step={0.1}
                min={0}
                max={2}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                value={draft.temperature}
                onChange={(e) => setDraft((d) => ({ ...d, temperature: Number(e.target.value) }))}
              />
            </label>
            <label>
              <span className="text-slate-600 dark:text-slate-400">Top P</span>
              <input
                type="number"
                step={0.05}
                min={0}
                max={1}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                value={draft.topP}
                onChange={(e) => setDraft((d) => ({ ...d, topP: Number(e.target.value) }))}
              />
            </label>
            <label>
              <span className="text-slate-600 dark:text-slate-400">Top K</span>
              <input
                type="number"
                min={1}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                value={draft.topK ?? DEFAULT_SETTINGS.topK}
                onChange={(e) => setDraft((d) => ({ ...d, topK: Number(e.target.value) }))}
              />
            </label>
            <label>
              <span className="text-slate-600 dark:text-slate-400">Max output tokens</span>
              <input
                type="number"
                min={256}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                value={draft.maxOutputTokens}
                onChange={(e) => setDraft((d) => ({ ...d, maxOutputTokens: Number(e.target.value) }))}
              />
            </label>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.webSearchGrounding}
              onChange={(e) => setDraft((d) => ({ ...d, webSearchGrounding: e.target.checked }))}
            />
            <span>Web search grounding (Gemini native Google Search)</span>
          </label>

          <div>
            <span className="text-slate-600 dark:text-slate-400 block mb-2">Safety thresholds</span>
            <div className="space-y-2">
              {(
                [
                  ["harassment", "Harassment"],
                  ["hateSpeech", "Hate speech"],
                  ["sexuallyExplicit", "Sexually explicit"],
                  ["dangerousContent", "Dangerous content"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex flex-col gap-1">
                  <span className="text-xs text-slate-500">{label}</span>
                  <select
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1"
                    value={draft.harm[key]}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        harm: {
                          ...d.harm,
                          [key]: e.target.value as AppSettings["harm"]["harassment"],
                        },
                      }))
                    }
                  >
                    <option value="BLOCK_NONE">Block none</option>
                    <option value="BLOCK_ONLY_HIGH">Block few</option>
                    <option value="BLOCK_MEDIUM_AND_ABOVE">Block some</option>
                  </select>
                </label>
              ))}
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700"
              onClick={() => {
                onSaveSettings(draft);
                onSaveApiKey(keyDraft.trim());
                onClose();
              }}
            >
              Save
            </button>
            <button
              type="button"
              className="py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700"
              onClick={() => {
                setDraft(DEFAULT_SETTINGS);
              }}
            >
              Reset defaults
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function MenuIcon() {
  return (
    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

function AttachIcon() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
      />
    </svg>
  );
}
