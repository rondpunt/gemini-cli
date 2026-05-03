import { useMemo, useState } from 'react';
import { renderMarkdown } from '@/lib/markdown';
import { cn, formatBytes } from '@/lib/utils';
import { CheckIcon, CopyIcon, FileIcon, GlobeIcon, ImageIcon } from './Icon';
import type { ChatMessage } from '@/types';

interface Props {
  message: ChatMessage;
  userPhoto?: string | null;
  userInitial: string;
}

export function MessageBubble({ message, userPhoto, userInitial }: Props) {
  const isUser = message.role === 'user';
  const html = useMemo(
    () => (message.content ? renderMarkdown(message.content) : ''),
    [message.content],
  );
  const [copied, setCopied] = useState(false);

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }

  return (
    <div
      className={cn(
        'group flex w-full gap-3 px-1 sm:px-4',
        isUser ? 'justify-end' : 'justify-start',
      )}
    >
      {!isUser && (
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-cyan-400 text-white">
          <span className="text-xs font-bold">G</span>
        </div>
      )}

      <div
        className={cn(
          'relative flex max-w-[85%] flex-col gap-2 rounded-2xl px-4 py-3 sm:max-w-[75%]',
          isUser
            ? 'bg-accent text-accent-fg'
            : 'border border-border bg-bg-elevated text-fg',
          message.error && 'border-danger/40 bg-danger/10 text-fg',
        )}
      >
        {!!message.attachments?.length && (
          <div className="flex flex-wrap gap-2">
            {message.attachments.map((a) => (
              <div
                key={a.id}
                className={cn(
                  'flex items-center gap-2 rounded-lg border px-2 py-1.5 text-xs',
                  isUser
                    ? 'border-white/30 bg-white/10'
                    : 'border-border bg-bg-subtle',
                )}
              >
                {a.mimeType.startsWith('image/') ? (
                  <ImageIcon size={14} />
                ) : (
                  <FileIcon size={14} />
                )}
                <span className="max-w-[180px] truncate">{a.name}</span>
                <span className="opacity-70">{formatBytes(a.size)}</span>
              </div>
            ))}
          </div>
        )}

        {message.content || message.pending ? (
          <div className={cn('prose-chat', isUser && 'text-accent-fg')}>
            {isUser ? (
              <p className="whitespace-pre-wrap break-words">{message.content}</p>
            ) : (
              <div dangerouslySetInnerHTML={{ __html: html }} />
            )}
            {message.pending && (
              <span className="ml-1 inline-block h-3 w-1.5 animate-pulse rounded-sm bg-current align-middle" />
            )}
          </div>
        ) : null}

        {!!message.groundingChunks?.length && (
          <div className="mt-1 border-t border-border pt-2">
            <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-fg-muted">
              <GlobeIcon size={12} />
              Sources
            </p>
            <ul className="space-y-1">
              {message.groundingChunks.slice(0, 6).map((g, i) => (
                <li key={i} className="text-xs">
                  <a
                    href={g.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="text-accent hover:underline"
                  >
                    {g.title || g.uri}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {message.error && (
          <p className="text-xs text-danger">⚠ {message.error}</p>
        )}

        {!isUser && message.content && !message.pending && (
          <button
            type="button"
            onClick={copyMessage}
            className="absolute -right-1 -top-1 rounded-md border border-border bg-bg-elevated p-1 text-fg-muted opacity-0 shadow-sm transition-opacity hover:text-fg group-hover:opacity-100"
            aria-label="Copy"
          >
            {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
          </button>
        )}
      </div>

      {isUser && (
        <div className="mt-0.5 h-8 w-8 shrink-0 overflow-hidden rounded-lg bg-bg-subtle">
          {userPhoto ? (
            <img
              src={userPhoto}
              alt=""
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-fg-muted">
              {userInitial}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
