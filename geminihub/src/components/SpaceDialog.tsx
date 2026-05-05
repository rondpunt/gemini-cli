import { useEffect, useState } from 'react';
import { useAppStore, DEFAULT_SPACE_ID } from '@/store/useAppStore';
import { upsertSpace, deleteSpace } from '@/lib/firestore';
import { uid } from '@/lib/utils';
import type { FocusMode, Space } from '@/types';
import { FolderIcon, TrashIcon, XIcon } from './Icon';

interface Props {
  open: boolean;
  spaceId: string | null;
  onClose: () => void;
}

const EMOJIS = ['✨', '📁', '🧪', '🚀', '💡', '🎨', '📚', '🛠️', '🧠', '🌐', '💻', '📝'];

const FOCUS_OPTIONS: FocusMode[] = ['chat', 'research', 'code', 'creative', 'translate'];

export function SpaceDialog({ open, spaceId, onClose }: Props) {
  const user = useAppStore((s) => s.user);
  const spaces = useAppStore((s) => s.spaces);
  const setActiveSpaceId = useAppStore((s) => s.setActiveSpaceId);

  const editing = spaceId ? spaces.find((s) => s.id === spaceId) : null;

  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [defaultFocus, setDefaultFocus] = useState<FocusMode>('chat');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setEmoji(editing?.emoji ?? '✨');
    setDescription(editing?.description ?? '');
    setInstructions(editing?.instructions ?? '');
    setDefaultFocus(editing?.defaultFocus ?? 'chat');
  }, [open, editing]);

  if (!open || !user) return null;

  async function handleSave() {
    if (!user) return;
    if (!name.trim()) return;
    setBusy(true);
    try {
      const now = Date.now();
      const space: Space = {
        id: editing?.id ?? uid(),
        userId: user.uid,
        name: name.trim(),
        emoji,
        description: description.trim(),
        instructions: instructions.trim(),
        defaultFocus,
        createdAt: editing?.createdAt ?? now,
        updatedAt: now,
      };
      await upsertSpace(space);
      setActiveSpaceId(space.id);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!user || !editing) return;
    if (editing.id === DEFAULT_SPACE_ID) return;
    const ok = window.confirm(
      `Delete "${editing.name}"? Conversations in this space will not be deleted.`,
    );
    if (!ok) return;
    setBusy(true);
    try {
      await deleteSpace(user.uid, editing.id);
      setActiveSpaceId(DEFAULT_SPACE_ID);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg animate-slide-up rounded-2xl border border-border bg-bg-elevated p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent">
              <FolderIcon />
            </div>
            <div>
              <h2 className="text-lg font-semibold">
                {editing ? 'Edit Space' : 'New Space'}
              </h2>
              <p className="text-sm text-fg-muted">
                Spaces let you scope conversations with custom AI instructions.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost -mr-2 -mt-2 p-1.5"
            aria-label="Close"
          >
            <XIcon />
          </button>
        </div>

        <div className="grid grid-cols-[auto_1fr] gap-4">
          <div>
            <label className="label">Icon</label>
            <div className="grid grid-cols-4 gap-1.5">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEmoji(e)}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border text-lg transition-colors ${
                    e === emoji
                      ? 'border-accent bg-accent/10'
                      : 'border-border-strong hover:bg-bg-subtle'
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Name</label>
            <input
              className="input"
              placeholder="Marketing research"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
            <label className="label mt-3">Description</label>
            <input
              className="input"
              placeholder="Optional"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </div>

        <label className="label mt-4">Custom AI instructions</label>
        <textarea
          className="input-area min-h-[120px]"
          placeholder="e.g. You are an expert in B2B SaaS marketing. Always respond with concise, actionable insights and cite primary sources."
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
        />
        <p className="mt-1 text-xs text-fg-muted">
          Appended to every prompt in this Space, after the focus mode and your global
          system prompt.
        </p>

        <label className="label mt-4">Default focus mode</label>
        <div className="grid grid-cols-5 gap-2">
          {FOCUS_OPTIONS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setDefaultFocus(f)}
              className={`rounded-lg border px-2 py-1.5 text-xs font-medium capitalize ${
                defaultFocus === f
                  ? 'border-accent bg-accent/10 text-accent'
                  : 'border-border-strong text-fg-muted hover:bg-bg-subtle'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-between gap-2">
          {editing && (
            <button
              type="button"
              className="btn-ghost text-danger"
              onClick={handleDelete}
              disabled={busy}
            >
              <TrashIcon size={14} />
              Delete
            </button>
          )}
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              className="btn-outline"
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={handleSave}
              disabled={busy || !name.trim()}
            >
              {editing ? 'Save changes' : 'Create Space'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
