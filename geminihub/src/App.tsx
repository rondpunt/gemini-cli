import { useEffect, useState } from 'react';
import { useAppStore, newConversation } from '@/store/useAppStore';
import { useAuthSync } from '@/hooks/useAuth';
import { useFirestoreSync } from '@/hooks/useFirestoreSync';
import { useThemeSync } from '@/hooks/useTheme';
import { getApiKey, hasApiKey } from '@/lib/gemini';
import { Sidebar } from '@/components/Sidebar';
import { ChatView } from '@/components/ChatView';
import { SettingsPanel } from '@/components/SettingsPanel';
import { SpaceDialog } from '@/components/SpaceDialog';
import { ApiKeyDialog } from '@/components/ApiKeyDialog';
import { SignIn } from '@/components/SignIn';
import { SidebarIcon, SettingsIcon, KeyIcon } from '@/components/Icon';

export default function App() {
  useAuthSync();
  useFirestoreSync();
  useThemeSync();

  const user = useAppStore((s) => s.user);
  const authReady = useAppStore((s) => s.authReady);
  const setApiKey = useAppStore((s) => s.setApiKey);
  const apiKey = useAppStore((s) => s.apiKey);
  const activeSpaceId = useAppStore((s) => s.activeSpaceId);
  const focusMode = useAppStore((s) => s.focusMode);
  const setActiveConversationId = useAppStore((s) => s.setActiveConversationId);
  const upsertConversationLocal = useAppStore((s) => s.upsertConversationLocal);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [keyOpen, setKeyOpen] = useState(false);
  const [spaceDialogOpen, setSpaceDialogOpen] = useState(false);
  const [editingSpaceId, setEditingSpaceId] = useState<string | null>(null);

  // Hydrate API key from localStorage on mount.
  useEffect(() => {
    if (apiKey === null) {
      const k = getApiKey();
      if (k) setApiKey(k);
    }
  }, [apiKey, setApiKey]);

  // Prompt for API key on first sign-in if missing.
  useEffect(() => {
    if (user && !hasApiKey()) {
      setKeyOpen(true);
    }
  }, [user]);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <div className="flex flex-col items-center gap-3 text-fg-muted">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          <p className="text-sm">Loading GeminiHub…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <SignIn />;
  }

  function handleNewChat() {
    if (!user) return;
    const c = newConversation(user.uid, activeSpaceId, focusMode);
    upsertConversationLocal(c);
    setActiveConversationId(c.id);
    setSidebarOpen(false);
  }

  function openSpaceDialog(id: string | null) {
    setEditingSpaceId(id);
    setSpaceDialogOpen(true);
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-bg text-fg">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNewChat={handleNewChat}
        onOpenSettings={() => setSettingsOpen(true)}
        onManageSpace={openSpaceDialog}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-border bg-bg px-2 py-2 md:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="btn-ghost p-2"
            aria-label="Open menu"
          >
            <SidebarIcon size={18} />
          </button>
          <span className="text-sm font-semibold">GeminiHub</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setKeyOpen(true)}
              className="btn-ghost p-2"
              aria-label="API key"
            >
              <KeyIcon size={16} />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="btn-ghost p-2"
              aria-label="Settings"
            >
              <SettingsIcon size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden">
          <ChatView
            onOpenSettings={() => setSettingsOpen(true)}
            onConnectKey={() => setKeyOpen(true)}
          />
        </div>
      </div>

      <ApiKeyDialog
        open={keyOpen}
        onClose={() => setKeyOpen(false)}
        required={!hasApiKey()}
      />
      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <SpaceDialog
        open={spaceDialogOpen}
        spaceId={editingSpaceId}
        onClose={() => {
          setSpaceDialogOpen(false);
          setEditingSpaceId(null);
        }}
      />
    </div>
  );
}
