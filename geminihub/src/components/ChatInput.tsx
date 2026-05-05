import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import {
  fileToBase64,
  formatBytes,
  isAcceptedAttachment,
  MAX_ATTACHMENT_SIZE,
  uid,
} from '@/lib/utils';
import {
  FileIcon,
  GlobeIcon,
  ImageIcon,
  PaperclipIcon,
  SendIcon,
  StopIcon,
  XIcon,
} from './Icon';
import type { Attachment } from '@/types';
import { cn } from '@/lib/utils';

interface Props {
  onSend: (text: string, attachments: Attachment[]) => void | Promise<void>;
  onStop: () => void;
  disabledReason?: string | null;
}

export function ChatInput({ onSend, onStop, disabledReason }: Props) {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const streaming = useAppStore((s) => s.streaming);

  const [value, setValue] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 240)}px`;
  }, [value]);

  async function handleFiles(files: FileList | File[]) {
    setError(null);
    const list = Array.from(files);
    const newAtts: Attachment[] = [];
    for (const f of list) {
      if (!isAcceptedAttachment(f)) {
        setError(`Unsupported file type: ${f.name}`);
        continue;
      }
      if (f.size > MAX_ATTACHMENT_SIZE) {
        setError(`${f.name} exceeds ${formatBytes(MAX_ATTACHMENT_SIZE)} limit.`);
        continue;
      }
      try {
        const data = await fileToBase64(f);
        newAtts.push({
          id: uid(),
          name: f.name,
          mimeType: f.type,
          data,
          size: f.size,
        });
      } catch {
        setError(`Could not read ${f.name}.`);
      }
    }
    if (newAtts.length) {
      setAttachments((prev) => [...prev, ...newAtts]);
    }
  }

  function send() {
    const text = value.trim();
    if (!text && attachments.length === 0) return;
    if (disabledReason) return;
    onSend(text, attachments);
    setValue('');
    setAttachments([]);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }

  return (
    <div
      className={cn(
        'mx-auto w-full max-w-3xl rounded-2xl border border-border bg-bg-elevated p-2 shadow-lg transition-colors',
        dragOver && 'border-accent ring-2 ring-accent/30',
      )}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files?.length) {
          void handleFiles(e.dataTransfer.files);
        }
      }}
    >
      {disabledReason && (
        <div className="mb-2 rounded-lg border border-yellow-500/40 bg-yellow-500/10 px-3 py-2 text-xs text-yellow-700 dark:text-yellow-300">
          {disabledReason}
        </div>
      )}

      {!!attachments.length && (
        <div className="mb-2 flex flex-wrap gap-2">
          {attachments.map((a) => (
            <div
              key={a.id}
              className="flex items-center gap-2 rounded-lg border border-border bg-bg-subtle px-2 py-1.5 text-xs"
            >
              {a.mimeType.startsWith('image/') ? (
                <ImageIcon size={14} />
              ) : (
                <FileIcon size={14} />
              )}
              <span className="max-w-[160px] truncate">{a.name}</span>
              <span className="text-fg-subtle">{formatBytes(a.size)}</span>
              <button
                type="button"
                onClick={() => removeAttachment(a.id)}
                aria-label={`Remove ${a.name}`}
                className="text-fg-subtle hover:text-danger"
              >
                <XIcon size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="mb-2 px-2 text-xs text-danger" role="alert">
          {error}
        </p>
      )}

      <textarea
        ref={textareaRef}
        rows={1}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask GeminiHub anything…  (Shift+Enter for newline, drop files to attach)"
        className="w-full resize-none rounded-lg bg-transparent px-2 py-2 text-[15px] leading-relaxed text-fg placeholder:text-fg-subtle focus:outline-none"
        aria-label="Message"
      />

      <div className="flex items-center justify-between gap-2 px-1 pt-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-ghost p-1.5 text-fg-muted hover:text-fg"
            title="Attach image or PDF"
            aria-label="Attach"
          >
            <PaperclipIcon size={16} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            hidden
            accept="image/png,image/jpeg,image/webp,image/heic,image/heif,image/gif,application/pdf"
            onChange={(e) => {
              if (e.target.files) void handleFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => updateSettings({ webSearchEnabled: !settings.webSearchEnabled })}
            className={cn(
              'flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-medium transition-colors',
              settings.webSearchEnabled
                ? 'border-accent bg-accent/10 text-accent'
                : 'border-border-strong text-fg-muted hover:bg-bg-subtle',
            )}
            title="Toggle Google Search grounding"
          >
            <GlobeIcon size={13} />
            Web search
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden text-[11px] text-fg-subtle sm:inline">
            {settings.model}
          </span>
          {streaming ? (
            <button
              type="button"
              onClick={onStop}
              className="btn-outline px-3 py-2"
              title="Stop generating"
            >
              <StopIcon size={14} />
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={send}
              disabled={(!value.trim() && attachments.length === 0) || !!disabledReason}
              className="btn-primary px-3 py-2"
              title="Send"
              aria-label="Send"
            >
              <SendIcon size={14} />
              Send
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
