import { useMemo, useState } from 'react';
import { useAppStore, DEFAULT_SPACE_ID } from '@/store/useAppStore';
import { deleteConversation as fbDeleteConversation } from '@/lib/firestore';
import { signOut } from '@/lib/firebase';
import {
  CodeIcon,
  FolderIcon,
  GlobeIcon,
  LanguageIcon,
  LogoutIcon,
  MessageIcon,
  PaletteIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  SparklesIcon,
  TrashIcon,
  XIcon,
} from './Icon';
import { cn, formatRelativeTime } from '@/lib/utils';
import type { FocusMode } from '@/types';

const FOCUS_OPTIONS: { id: FocusMode; label: string; Icon: typeof MessageIcon }[] = [
  { id: 'chat', label: 'Chat', Icon: MessageIcon },
  { id: 'research', label: 'Research', Icon: GlobeIcon },
  { id: 'code', label: 'Code', Icon: CodeIcon },
  { id: 'creative', label: 'Creative', Icon: PaletteIcon },
  { id: 'translate', label: 'Translate', Icon: LanguageIcon },
];

interface Props {
  open: boolean;
  onClose: () => void;
  onNewChat: () => void;
  onOpenSettings: () => void;
  onManageSpace: (spaceId: string | null) => void;
}

export function Sidebar({ open, onClose, onNewChat, onManageSpace }: Props) {
  const user = useAppStore((s) => s.user);
  const spaces = useAppStore((s) => s.spaces);
  const conversations = useAppStore((s) => s.conversations);
  const activeSpaceId = useAppStore((s) => s.activeSpaceId);
  const setActiveSpaceId = useAppStore((s) => s.setActiveSpaceId);
  const activeConversationId = useAppStore((s) => s.activeConversationId);
  const setActiveConversationId = useAppStore((s) => s.setActiveConversationId);
  const focusMode = useAppStore((s) => s.focusMode);
  const setFocusMode = useAppStore((s) => s.setFocusMode);
  const removeConvLocal = useAppStore((s) => s.removeConversationLocal);

  const [filter, setFilter] = useState('');

  const visibleConversations = useMemo(() => {
    return conversations
      .filter((c) => c.spaceId === activeSpaceId || (activeSpaceId === DEFAULT_SPACE_ID && !spaces.some((s) => s.id === c.spaceId)))
      .filter((c) =>
        filter ? c.title.toLowerCase().includes(filter.toLowerCase()) : true,
      );
  }, [conversations, activeSpaceId, spaces, filter]);

  async function handleDelete(id: string) {
    if (!user) return;
    const ok = window.confirm('Delete this conversation? This cannot be undone.');
    if (!ok) return;
    removeConvLocal(id);
    if (activeConversationId === id) setActiveConversationId(null);
    await fbDeleteConversation(user.uid, id);
  }

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-border bg-bg-subtle transition-transform md:static md:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-cyan-400 text-white">
              <SparklesIcon size={16} />
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight">GeminiHub</p>
              <p className="text-[11px] leading-tight text-fg-subtle">
                Powered by Gemini 2.5 Pro
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn-ghost -mr-2 p-1.5 md:hidden"
            onClick={onClose}
            aria-label="Close sidebar"
          >
            <XIcon />
          </button>
        </div>

        <div className="px-3">
          <button
            type="button"
            onClick={onNewChat}
            className="btn-primary w-full justify-center"
          >
            <PlusIcon />
            New chat
          </button>
        </div>

        <div className="mt-5 px-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              Spaces
            </span>
            <button
              type="button"
              onClick={() => onManageSpace(null)}
              className="text-fg-subtle hover:text-fg"
              aria-label="Create space"
            >
              <PlusIcon size={14} />
            </button>
          </div>
          <ul className="space-y-0.5">
            {spaces.map((s) => {
              const active = s.id === activeSpaceId;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    className={cn(
                      'group flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors',
                      active
                        ? 'bg-accent/10 text-accent'
                        : 'text-fg-muted hover:bg-bg hover:text-fg',
                    )}
                    onClick={() => setActiveSpaceId(s.id)}
                  >
                    <span className="text-base leading-none" aria-hidden>
                      {s.emoji ?? '📁'}
                    </span>
                    <span className="flex-1 truncate">{s.name}</span>
                    {s.id !== DEFAULT_SPACE_ID && (
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label={`Edit ${s.name}`}
                        className="opacity-0 transition-opacity group-hover:opacity-100"
                        onClick={(e) => {
                          e.stopPropagation();
                          onManageSpace(s.id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            onManageSpace(s.id);
                          }
                        }}
                      >
                        <PencilIcon size={13} />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="mt-5 px-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              Focus mode
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {FOCUS_OPTIONS.map(({ id, label, Icon }) => {
              const active = focusMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFocusMode(id)}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-[10px] font-medium transition-colors',
                    active
                      ? 'bg-accent/10 text-accent'
                      : 'text-fg-muted hover:bg-bg hover:text-fg',
                  )}
                  title={label}
                >
                  <Icon size={16} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex min-h-0 flex-1 flex-col px-3">
          <div className="mb-2 flex items-center gap-2 px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              Conversations
            </span>
          </div>
          <div className="relative mb-2">
            <SearchIcon
              size={14}
              className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-fg-subtle"
            />
            <input
              type="search"
              placeholder="Search…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="input py-1.5 pl-7 text-xs"
            />
          </div>
          <ul className="-mx-1 flex-1 space-y-0.5 overflow-y-auto px-1">
            {visibleConversations.length === 0 && (
              <li className="px-2 py-3 text-center text-xs text-fg-subtle">
                No conversations yet.
              </li>
            )}
            {visibleConversations.map((c) => {
              const active = c.id === activeConversationId;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setActiveConversationId(c.id)}
                    className={cn(
                      'group flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition-colors',
                      active
                        ? 'bg-accent/10 text-accent'
                        : 'text-fg-muted hover:bg-bg hover:text-fg',
                    )}
                  >
                    <FolderIcon size={14} className="mt-0.5 shrink-0 opacity-70" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm leading-tight">{c.title}</p>
                      <p className="text-[10px] text-fg-subtle">
                        {formatRelativeTime(c.updatedAt)}
                      </p>
                    </div>
                    <span
                      role="button"
                      tabIndex={0}
                      aria-label="Delete conversation"
                      className="opacity-0 transition-opacity group-hover:opacity-100"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(c.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          handleDelete(c.id);
                        }
                      }}
                    >
                      <TrashIcon size={13} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="border-t border-border p-3">
          <div className="flex items-center gap-3">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt=""
                className="h-8 w-8 rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/20 text-xs font-semibold text-accent">
                {(user?.displayName ?? user?.email ?? '?').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {user?.displayName ?? 'Signed in'}
              </p>
              <p className="truncate text-[11px] text-fg-subtle">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={() => signOut()}
              aria-label="Sign out"
              className="btn-ghost p-1.5 text-fg-muted hover:text-danger"
              title="Sign out"
            >
              <LogoutIcon size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
