"use client";

import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import {
  Bot,
  Brain,
  FileText,
  Image as ImageIcon,
  Loader2,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  PanelLeft,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Sun,
  Trash2,
  WandSparkles,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";

import {
  createConversation,
  createSpace,
  deleteConversation,
  deleteSpace,
  listenToConversations,
  listenToSpaces,
  saveMessage,
  updateConversation,
  updateSpace,
} from "@/src/lib/firestore";
import { auth, db } from "@/src/lib/firebase";
import {
  streamGeminiResponse,
  type AttachmentInput,
} from "@/src/lib/gemini";
import {
  createInitialSpace,
  defaultAppSettings,
  focusModeLabels,
} from "@/src/lib/defaults";
import {
  getStoredApiKey,
  getStoredSettings,
  setStoredApiKey,
  setStoredSettings,
} from "@/src/lib/storage";
import {
  Button,
  Card,
  Input,
  Label,
  Select,
  TextArea,
  Toggle,
} from "@/src/components/ui";
import { useMounted } from "@/src/hooks/use-mounted";
import { useTheme } from "@/src/hooks/use-theme";
import type {
  AppSettings,
  AttachmentRecord,
  ChatMessage,
  ConversationRecord,
  FocusMode,
  SafetyThreshold,
  SpaceRecord,
} from "@/src/types/chat";

const googleProvider = new GoogleAuthProvider();

type PendingAttachment = AttachmentRecord & {
  file: File;
};

function formatDate(date?: string) {
  if (!date) {
    return "Just now";
  }
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

function Header({
  user,
  onSignIn,
  onSignOut,
  theme,
  toggleTheme,
  onOpenSettings,
  onToggleSidebar,
}: {
  user: User | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  theme: AppSettings["theme"];
  toggleTheme: () => void;
  onOpenSettings: () => void;
  onToggleSidebar: () => void;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={onToggleSidebar} className="lg:hidden">
            <PanelLeft className="h-4 w-4" />
          </Button>
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-200">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-white">GeminiHub</div>
            <div className="text-xs text-slate-400">
              AI workspaces with Gemini 2.5 Pro
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={toggleTheme}>
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </Button>
          <Button variant="ghost" onClick={onOpenSettings}>
            <Settings2 className="h-4 w-4" />
          </Button>
          {user ? (
            <div className="flex items-center gap-2">
              <div className="hidden text-right sm:block">
                <div className="text-sm font-medium text-white">
                  {user.displayName ?? "Signed in"}
                </div>
                <div className="text-xs text-slate-400">{user.email}</div>
              </div>
              <Button variant="secondary" onClick={onSignOut}>
                <LogOut className="h-4 w-4" />
                Sign out
              </Button>
            </div>
          ) : (
            <Button variant="secondary" onClick={onSignIn}>
              <LogIn className="h-4 w-4" />
              Sign in with Google
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

function Sidebar({
  open,
  user,
  spaces,
  activeSpaceId,
  onCreateSpace,
  onSelectSpace,
  onDeleteSpace,
  conversations,
  activeConversationId,
  onSelectConversation,
  onDeleteConversation,
}: {
  open: boolean;
  user: User | null;
  spaces: SpaceRecord[];
  activeSpaceId: string | null;
  onCreateSpace: () => Promise<void>;
  onSelectSpace: (spaceId: string) => void;
  onDeleteSpace: (spaceId: string) => Promise<void>;
  conversations: ConversationRecord[];
  activeConversationId: string | null;
  onSelectConversation: (conversationId: string) => void;
  onDeleteConversation: (conversationId: string) => Promise<void>;
}) {
  return (
    <aside
      className={[
        "fixed inset-y-[73px] left-0 z-10 w-80 border-r border-white/10 bg-slate-950/95 px-4 py-4 backdrop-blur transition-transform lg:static lg:inset-auto lg:block lg:w-80 lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full",
      ].join(" ")}
    >
      <div className="flex h-full flex-col gap-4">
        <Card className="gap-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-white">Spaces</div>
              <div className="text-xs text-slate-400">
                Instruction presets for different workflows
              </div>
            </div>
            <Button size="sm" onClick={onCreateSpace} disabled={!user}>
              <Plus className="h-4 w-4" />
              New
            </Button>
          </div>

          <div className="space-y-2">
            {spaces.map((space) => (
              <button
                key={space.id}
                type="button"
                onClick={() => onSelectSpace(space.id)}
                className={[
                  "w-full rounded-2xl border px-3 py-3 text-left transition",
                  activeSpaceId === space.id
                    ? "border-cyan-400/40 bg-cyan-500/10"
                    : "border-white/10 bg-white/5 hover:bg-white/8",
                ].join(" ")}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-white">
                      {space.name}
                    </div>
                    <div className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {space.instructions}
                    </div>
                  </div>
                  {spaces.length > 1 ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        void onDeleteSpace(space.id);
                      }}
                      className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </button>
            ))}
          </div>
        </Card>

        <Card className="min-h-0 flex-1">
          <div className="mb-3">
            <div className="text-sm font-semibold text-white">Conversations</div>
            <div className="text-xs text-slate-400">
              Stored in Firestore per signed-in user
            </div>
          </div>
          <div className="space-y-2 overflow-y-auto pr-1">
            {conversations.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 p-4 text-sm text-slate-400">
                {user
                  ? "Start a chat to create your first synced conversation."
                  : "Sign in to save conversations and spaces to Firestore."}
              </div>
            ) : null}
            {conversations.map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                onClick={() => onSelectConversation(conversation.id)}
                className={[
                  "w-full rounded-2xl border px-3 py-3 text-left transition",
                  activeConversationId === conversation.id
                    ? "border-cyan-400/40 bg-cyan-500/10"
                    : "border-white/10 bg-white/5 hover:bg-white/8",
                ].join(" ")}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="line-clamp-1 text-sm font-medium text-white">
                      {conversation.title}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                      <Brain className="h-3 w-3" />
                      {focusModeLabels[conversation.focusMode]}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {formatDate(conversation.updatedAt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      void onDeleteConversation(conversation.id);
                    }}
                    className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </aside>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  return (
    <div
      className={[
        "flex gap-3 rounded-3xl border p-4",
        message.role === "user"
          ? "border-cyan-400/20 bg-cyan-500/10"
          : "border-white/10 bg-white/5",
      ].join(" ")}
    >
      <div
        className={[
          "mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl",
          message.role === "user"
            ? "bg-cyan-400/20 text-cyan-100"
            : "bg-white/10 text-white",
        ].join(" ")}
      >
        {message.role === "user" ? (
          <MessageSquare className="h-4 w-4" />
        ) : (
          <Bot className="h-4 w-4" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-2 flex items-center gap-2 text-xs text-slate-400">
          <span className="font-medium text-slate-200">
            {message.role === "user" ? "You" : "Gemini 2.5 Pro"}
          </span>
          <span>{formatDate(message.createdAt)}</span>
          {message.grounding?.usedGoogleSearch ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2 py-0.5 text-emerald-200">
              <Search className="h-3 w-3" />
              Grounded
            </span>
          ) : null}
        </div>

        {message.attachments.length > 0 ? (
          <div className="mb-3 flex flex-wrap gap-2">
            {message.attachments.map((attachment) => (
              <div
                key={attachment.id}
                className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/50 px-3 py-2 text-xs text-slate-300"
              >
                {attachment.mimeType.startsWith("image/") ? (
                  <ImageIcon className="h-3.5 w-3.5" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                <span>{attachment.name}</span>
              </div>
            ))}
          </div>
        ) : null}

        <div className="prose prose-invert max-w-none prose-pre:overflow-x-auto prose-pre:rounded-2xl prose-pre:border prose-pre:border-white/10 prose-pre:bg-slate-950 prose-code:text-cyan-200">
          <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
            {message.content || "_Streaming..._"}
          </ReactMarkdown>
        </div>

        {message.grounding?.queries?.length ? (
          <div className="mt-3 rounded-2xl border border-white/10 bg-slate-900/60 p-3">
            <div className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">
              Search queries
            </div>
            <div className="flex flex-wrap gap-2">
              {message.grounding.queries.map((query) => (
                <span
                  key={query}
                  className="rounded-full bg-white/8 px-3 py-1 text-xs text-slate-300"
                >
                  {query}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function SettingsPanel({
  open,
  settings,
  apiKey,
  activeSpace,
  onClose,
  onSettingsChange,
  onApiKeyChange,
  onSpaceChange,
}: {
  open: boolean;
  settings: AppSettings;
  apiKey: string;
  activeSpace: SpaceRecord | null;
  onClose: () => void;
  onSettingsChange: (next: AppSettings) => void;
  onApiKeyChange: (value: string) => void;
  onSpaceChange: (next: SpaceRecord) => Promise<void>;
}) {
  const updateSafety = (key: keyof AppSettings["safety"], value: SafetyThreshold) => {
    onSettingsChange({
      ...settings,
      safety: {
        ...settings.safety,
        [key]: value,
      },
    });
  };

  return (
    <div
      className={[
        "fixed inset-y-0 right-0 z-30 w-full max-w-xl border-l border-white/10 bg-slate-950/95 p-5 backdrop-blur transition-transform",
        open ? "translate-x-0" : "translate-x-full",
      ].join(" ")}
    >
      <div className="flex h-full flex-col gap-5 overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">Workspace settings</h2>
            <p className="text-sm text-slate-400">
              API key stays in localStorage and is never sent to your server.
            </p>
          </div>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>

        <Card>
          <Label htmlFor="api-key">Gemini API key</Label>
          <Input
            id="api-key"
            type="password"
            placeholder="Paste your Gemini Developer API key"
            value={apiKey}
            onChange={(event) => onApiKeyChange(event.target.value)}
          />
          <p className="text-xs text-slate-400">
            Configure your project integration in Firebase / Google AI Studio, then
            each user enters their own key here for direct browser-side calls.
          </p>
        </Card>

        <Card>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="temperature">Temperature</Label>
              <Input
                id="temperature"
                type="number"
                min="0"
                max="2"
                step="0.1"
                value={settings.temperature}
                onChange={(event) =>
                  onSettingsChange({
                    ...settings,
                    temperature: Number(event.target.value),
                  })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="top-p">Top-p</Label>
              <Input
                id="top-p"
                type="number"
                min="0"
                max="1"
                step="0.05"
                value={settings.topP}
                onChange={(event) =>
                  onSettingsChange({
                    ...settings,
                    topP: Number(event.target.value),
                  })
                }
              />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Theme</Label>
              <Select
                value={settings.theme}
                onChange={(event) =>
                  onSettingsChange({
                    ...settings,
                    theme: event.target.value as AppSettings["theme"],
                  })
                }
              >
                <option value="system">System</option>
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Web search grounding</Label>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                <Toggle
                  checked={settings.webSearch}
                  onChange={(event) =>
                    onSettingsChange({
                      ...settings,
                      webSearch: event.target.checked,
                    })
                  }
                  label="Enable Gemini native Google Search grounding"
                />
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="system-prompt">Global system prompt</Label>
            <TextArea
              id="system-prompt"
              value={settings.systemPrompt}
              onChange={(event) =>
                onSettingsChange({
                  ...settings,
                  systemPrompt: event.target.value,
                })
              }
              placeholder="Extra global instructions to prepend to every space..."
            />
          </div>
        </Card>

        <Card>
          <div className="mb-3">
            <div className="text-sm font-semibold text-white">Safety settings</div>
            <div className="text-xs text-slate-400">
              Per-category harm thresholds passed through to Gemini.
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Harassment</Label>
              <Select
                value={settings.safety.harassment}
                onChange={(event) =>
                  updateSafety(
                    "harassment",
                    event.target.value as SafetyThreshold,
                  )
                }
              >
                <option value="BLOCK_NONE">Allow</option>
                <option value="BLOCK_ONLY_HIGH">Block only high</option>
                <option value="BLOCK_MEDIUM_AND_ABOVE">Block medium+</option>
                <option value="BLOCK_LOW_AND_ABOVE">Block low+</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Hate speech</Label>
              <Select
                value={settings.safety.hateSpeech}
                onChange={(event) =>
                  updateSafety(
                    "hateSpeech",
                    event.target.value as SafetyThreshold,
                  )
                }
              >
                <option value="BLOCK_NONE">Allow</option>
                <option value="BLOCK_ONLY_HIGH">Block only high</option>
                <option value="BLOCK_MEDIUM_AND_ABOVE">Block medium+</option>
                <option value="BLOCK_LOW_AND_ABOVE">Block low+</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Dangerous content</Label>
              <Select
                value={settings.safety.dangerousContent}
                onChange={(event) =>
                  updateSafety(
                    "dangerousContent",
                    event.target.value as SafetyThreshold,
                  )
                }
              >
                <option value="BLOCK_NONE">Allow</option>
                <option value="BLOCK_ONLY_HIGH">Block only high</option>
                <option value="BLOCK_MEDIUM_AND_ABOVE">Block medium+</option>
                <option value="BLOCK_LOW_AND_ABOVE">Block low+</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Sexually explicit</Label>
              <Select
                value={settings.safety.sexuallyExplicit}
                onChange={(event) =>
                  updateSafety(
                    "sexuallyExplicit",
                    event.target.value as SafetyThreshold,
                  )
                }
              >
                <option value="BLOCK_NONE">Allow</option>
                <option value="BLOCK_ONLY_HIGH">Block only high</option>
                <option value="BLOCK_MEDIUM_AND_ABOVE">Block medium+</option>
                <option value="BLOCK_LOW_AND_ABOVE">Block low+</option>
              </Select>
            </div>
          </div>
        </Card>

        {activeSpace ? (
          <Card>
            <div className="mb-3">
              <div className="text-sm font-semibold text-white">
                Active space
              </div>
              <div className="text-xs text-slate-400">
                Stored in Cloud Firestore under your user ID.
              </div>
            </div>
            <div className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="space-name">Space name</Label>
                <Input
                  id="space-name"
                  value={activeSpace.name}
                  onChange={(event) =>
                    void onSpaceChange({
                      ...activeSpace,
                      name: event.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="space-instructions">Space instructions</Label>
                <TextArea
                  id="space-instructions"
                  value={activeSpace.instructions}
                  onChange={(event) =>
                    void onSpaceChange({
                      ...activeSpace,
                      instructions: event.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="space-mode">Default focus mode</Label>
                <Select
                  id="space-mode"
                  value={activeSpace.focusMode}
                  onChange={(event) =>
                    void onSpaceChange({
                      ...activeSpace,
                      focusMode: event.target.value as FocusMode,
                    })
                  }
                >
                  {Object.entries(focusModeLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

function WelcomeState({
  signedIn,
  onSignIn,
  activeSpace,
}: {
  signedIn: boolean;
  onSignIn: () => Promise<void>;
  activeSpace: SpaceRecord | null;
}) {
  return (
    <Card className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center gap-3">
        <div className="rounded-2xl bg-cyan-500/15 p-3 text-cyan-200">
          <WandSparkles className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-2xl font-semibold text-white">
            Build in focused AI spaces
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Chat with Gemini 2.5 Pro, upload images or PDFs, and save every
            workspace and conversation to Firestore.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="mb-2 text-sm font-medium text-white">Chat + streaming</div>
          <p className="text-sm text-slate-400">
            Real-time token streaming with markdown and syntax highlighting.
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="mb-2 text-sm font-medium text-white">Spaces</div>
          <p className="text-sm text-slate-400">
            Separate instructions for chat, research, code, creative, and translation.
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="mb-2 text-sm font-medium text-white">Personal key</div>
          <p className="text-sm text-slate-400">
            Your Gemini API key stays in localStorage and never goes through a server.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        {!signedIn ? (
          <Button onClick={onSignIn}>
            <LogIn className="h-4 w-4" />
            Sign in with Google
          </Button>
        ) : null}
        {activeSpace ? (
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-100">
            <Brain className="h-4 w-4" />
            Active space: {activeSpace.name}
          </div>
        ) : null}
      </div>
    </Card>
  );
}

export default function HomePage() {
  const mounted = useMounted();
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<AppSettings>(defaultAppSettings);
  const [apiKey, setApiKey] = useState("");
  const [spaces, setSpaces] = useState<SpaceRecord[]>([]);
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeSpaceId, setActiveSpaceId] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null,
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>(
    [],
  );
  const [loading, setLoading] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeSpace = useMemo(
    () => spaces.find((space) => space.id === activeSpaceId) ?? null,
    [activeSpaceId, spaces],
  );

  const activeConversation = useMemo(
    () =>
      conversations.find((conversation) => conversation.id === activeConversationId) ??
      null,
    [activeConversationId, conversations],
  );

  const { resolvedTheme, setThemePreference } = useTheme(settings.theme);

  useEffect(() => {
    if (!mounted) {
      return;
    }
    const nextSettings = getStoredSettings();
    setSettings(nextSettings);
    setApiKey(getStoredApiKey());
  }, [mounted]);

  useEffect(() => {
    if (!mounted) {
      return;
    }
    setStoredSettings(settings);
    setThemePreference(settings.theme);
  }, [mounted, settings, setThemePreference]);

  useEffect(() => {
    if (!mounted) {
      return;
    }
    setStoredApiKey(apiKey);
  }, [apiKey, mounted]);

  useEffect(() => {
    if (!auth) {
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user) {
      setSpaces([]);
      setConversations([]);
      setMessages([]);
      setActiveSpaceId(null);
      setActiveConversationId(null);
      return;
    }

    const unsubscribeSpaces = listenToSpaces(user.uid, (nextSpaces) => {
      setSpaces(nextSpaces);
      setActiveSpaceId((current) => current ?? nextSpaces[0]?.id ?? null);
    });

    const unsubscribeConversations = listenToConversations(
      user.uid,
      (nextConversations) => {
        setConversations(nextConversations);
        setActiveConversationId(
          (current) => current ?? nextConversations[0]?.id ?? null,
        );
      },
    );

    return () => {
      unsubscribeSpaces();
      unsubscribeConversations();
    };
  }, [user]);

  useEffect(() => {
    if (!user || !activeConversationId) {
      setMessages([]);
      return;
    }

    if (!db) {
      return;
    }

    return onSnapshot(
      doc(db, "users", user.uid, "conversations", activeConversationId),
      (snapshot) => {
        const data = snapshot.data() as ConversationRecord | undefined;
        if (data?.messages) {
          setMessages(data.messages);
        }
      },
    );
  }, [activeConversationId, user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const ensureSignedInDefaults = async (currentUser: User) => {
    if (spaces.length === 0) {
      const seed = createInitialSpace(currentUser.uid);
      const id = await createSpace(currentUser.uid, seed);
      setActiveSpaceId(id);
    }
  };

  const handleSignIn = async () => {
    if (!auth) {
      setError("Firebase Authentication is not configured yet.");
      return;
    }
    const credential = await signInWithPopup(auth, googleProvider);
    await ensureSignedInDefaults(credential.user);
  };

  const handleSignOut = async () => {
    if (!auth) {
      return;
    }
    await signOut(auth);
  };

  const handleCreateSpace = async () => {
    if (!user) {
      return;
    }
    const seed = createInitialSpace(user.uid);
    const id = await createSpace(user.uid, {
      ...seed,
      name: `Space ${spaces.length + 1}`,
    });
    setActiveSpaceId(id);
  };

  const handleDeleteSpace = async (spaceId: string) => {
    if (!user || spaces.length <= 1) {
      return;
    }
    await deleteSpace(user.uid, spaceId);
    if (activeSpaceId === spaceId) {
      const next = spaces.find((space) => space.id !== spaceId);
      setActiveSpaceId(next?.id ?? null);
    }
  };

  const handleSpaceChange = async (next: SpaceRecord) => {
    if (!user) {
      return;
    }
    await updateSpace(user.uid, next.id, {
      name: next.name,
      instructions: next.instructions,
      focusMode: next.focusMode,
    });
  };

  const handleDeleteConversation = async (conversationId: string) => {
    if (!user) {
      return;
    }
    await deleteConversation(user.uid, conversationId);
    if (activeConversationId === conversationId) {
      const next = conversations.find(
        (conversation) => conversation.id !== conversationId,
      );
      setActiveConversationId(next?.id ?? null);
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    const nextAttachments = await Promise.all(
      files
        .filter((file) =>
          ["application/pdf"].includes(file.type) || file.type.startsWith("image/"),
        )
        .map(async (file) => {
          const buffer = await file.arrayBuffer();
          const attachment: PendingAttachment = {
            id: crypto.randomUUID(),
            name: file.name,
            mimeType: file.type,
            size: file.size,
            dataUrl: URL.createObjectURL(new Blob([buffer], { type: file.type })),
            file,
          };
          return attachment;
        }),
    );
    setPendingAttachments((current) => [...current, ...nextAttachments]);
    event.target.value = "";
  };

  const removePendingAttachment = (attachmentId: string) => {
    setPendingAttachments((current) =>
      current.filter((attachment) => attachment.id !== attachmentId),
    );
  };

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!user) {
      setError("Sign in with Google to save your chat history and spaces.");
      return;
    }
    if (!apiKey.trim()) {
      setError("Add your Gemini API key in settings before chatting.");
      setSettingsOpen(true);
      return;
    }
    if (!activeSpace) {
      setError("Create or select a space before sending a message.");
      return;
    }
    if (!input.trim() && pendingAttachments.length === 0) {
      return;
    }

    const attachmentsForMessage: AttachmentRecord[] = pendingAttachments.map(
      ({ file, ...attachment }) => attachment,
    );
    const attachmentInputs: AttachmentInput[] = await Promise.all(
      pendingAttachments.map(async (attachment) => ({
        name: attachment.name,
        mimeType: attachment.mimeType,
        base64: Buffer.from(await attachment.file.arrayBuffer()).toString("base64"),
      })),
    );

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: input,
      createdAt: new Date().toISOString(),
      attachments: attachmentsForMessage,
    };

    let conversationId = activeConversationId;
    if (!conversationId) {
      conversationId = await createConversation(user.uid, {
        userId: user.uid,
        title: input.slice(0, 80) || "New conversation",
        focusMode: activeSpace.focusMode,
        spaceId: activeSpace.id,
        messages: [],
      });
      setActiveConversationId(conversationId);
    }

    await saveMessage(user.uid, conversationId, userMessage);

    const assistantId = crypto.randomUUID();
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
      attachments: [],
    };
    await saveMessage(user.uid, conversationId, assistantPlaceholder);

    setInput("");
    setPendingAttachments([]);
    setLoading(true);

    try {
      let finalText = "";
      let finalGrounding: ChatMessage["grounding"];

      await streamGeminiResponse({
        apiKey: apiKey.trim(),
        settings,
        space: activeSpace,
        history: [...messages, userMessage],
        attachments: attachmentInputs,
        userMessage: input || "Analyze the provided attachments.",
        onText: async (partialText) => {
          finalText = partialText;
          await updateConversation(user.uid, conversationId!, {
            messages: [...messages, userMessage, { ...assistantPlaceholder, content: partialText }],
          });
        },
        onMetadata: (metadata) => {
          finalGrounding = metadata.grounding;
        },
      });

      const finalMessage: ChatMessage = {
        ...assistantPlaceholder,
        content: finalText,
        grounding: finalGrounding,
      };

      await updateConversation(user.uid, conversationId, {
        title:
          activeConversation?.title ??
          (input.slice(0, 80) || "New conversation"),
        focusMode: activeSpace.focusMode,
        spaceId: activeSpace.id,
        messages: [...messages, userMessage, finalMessage],
      });
    } catch (streamError) {
      const message =
        streamError instanceof Error ? streamError.message : "Streaming failed.";
      setError(message);
      await updateConversation(user.uid, conversationId, {
        messages: [
          ...messages,
          userMessage,
          {
            ...assistantPlaceholder,
            content: `Error: ${message}`,
          },
        ],
      });
    } finally {
      setLoading(false);
    }
  };

  const focusMode = activeSpace?.focusMode ?? "chat";

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.12),_transparent_30%),radial-gradient(circle_at_bottom_right,_rgba(168,85,247,0.14),_transparent_28%),linear-gradient(180deg,_#020617,_#020617)] text-slate-100">
      <Header
        user={user}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        theme={settings.theme}
        toggleTheme={() =>
          setSettings((current) => ({
            ...current,
            theme: resolvedTheme === "dark" ? "light" : "dark",
          }))
        }
        onOpenSettings={() => setSettingsOpen(true)}
        onToggleSidebar={() => setSidebarOpen((current) => !current)}
      />

      <div className="mx-auto flex max-w-7xl">
        <Sidebar
          open={sidebarOpen}
          user={user}
          spaces={spaces}
          activeSpaceId={activeSpaceId}
          onCreateSpace={handleCreateSpace}
          onSelectSpace={(spaceId) => {
            setActiveSpaceId(spaceId);
            setSidebarOpen(false);
          }}
          onDeleteSpace={handleDeleteSpace}
          conversations={conversations.filter(
            (conversation) =>
              !activeSpaceId || conversation.spaceId === activeSpaceId,
          )}
          activeConversationId={activeConversationId}
          onSelectConversation={(conversationId) => {
            setActiveConversationId(conversationId);
            setSidebarOpen(false);
          }}
          onDeleteConversation={handleDeleteConversation}
        />

        <section className="min-h-[calc(100vh-73px)] flex-1 px-4 py-5">
          <div className="mx-auto flex h-full max-w-4xl flex-col gap-4">
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-white">
                    {activeSpace?.name ?? "No active space"}
                  </div>
                  <div className="mt-1 text-sm text-slate-400">
                    Focus mode:{" "}
                    <span className="text-slate-200">
                      {focusModeLabels[focusMode]}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(focusModeLabels).map(([value, label]) => (
                    <span
                      key={value}
                      className={[
                        "rounded-full px-3 py-1.5 text-xs",
                        value === focusMode
                          ? "bg-cyan-500/15 text-cyan-100"
                          : "bg-white/8 text-slate-400",
                      ].join(" ")}
                    >
                      {label}
                    </span>
                  ))}
                </div>
              </div>
            </Card>

            <div className="flex-1 space-y-4 overflow-hidden">
              {messages.length === 0 ? (
                <WelcomeState
                  signedIn={Boolean(user)}
                  onSignIn={handleSignIn}
                  activeSpace={activeSpace}
                />
              ) : (
                <div className="space-y-4">
                  {messages.map((message) => (
                    <MessageBubble key={message.id} message={message} />
                  ))}
                  <div ref={bottomRef} />
                </div>
              )}
            </div>

            <Card>
              <form className="space-y-4" onSubmit={sendMessage}>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1">
                    <Brain className="h-3.5 w-3.5" />
                    Gemini 2.5 Pro
                  </span>
                  {settings.webSearch ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 py-1 text-emerald-200">
                      <Search className="h-3.5 w-3.5" />
                      Web grounding on
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1">
                    <ImageIcon className="h-3.5 w-3.5" />
                    Image / PDF uploads
                  </span>
                </div>

                <TextArea
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder="Ask Gemini to plan, code, research, translate, or analyze a document..."
                  rows={5}
                />

                {pendingAttachments.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {pendingAttachments.map((attachment) => (
                      <div
                        key={attachment.id}
                        className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-200"
                      >
                        {attachment.mimeType.startsWith("image/") ? (
                          <ImageIcon className="h-3.5 w-3.5" />
                        ) : (
                          <FileText className="h-3.5 w-3.5" />
                        )}
                        <span>{attachment.name}</span>
                        <button
                          type="button"
                          onClick={() => removePendingAttachment(attachment.id)}
                          className="rounded-full bg-white/10 p-1 text-slate-300 hover:text-white"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}

                {error ? (
                  <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                    {error}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <ImageIcon className="h-4 w-4" />
                      Upload image / PDF
                    </Button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,application/pdf"
                      multiple
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </div>
                  <Button type="submit" disabled={loading}>
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    Send
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        </section>
      </div>

      <SettingsPanel
        open={settingsOpen}
        settings={settings}
        apiKey={apiKey}
        activeSpace={activeSpace}
        onClose={() => setSettingsOpen(false)}
        onSettingsChange={setSettings}
        onApiKeyChange={setApiKey}
        onSpaceChange={handleSpaceChange}
      />
    </main>
  );
}
