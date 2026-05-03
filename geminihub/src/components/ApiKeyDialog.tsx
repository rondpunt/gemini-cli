import { useEffect, useState } from 'react';
import { setApiKey as persistApiKey } from '@/lib/gemini';
import { useAppStore } from '@/store/useAppStore';
import { KeyIcon, XIcon } from './Icon';

interface Props {
  open: boolean;
  onClose: () => void;
  required?: boolean;
}

export function ApiKeyDialog({ open, onClose, required }: Props) {
  const apiKey = useAppStore((s) => s.apiKey);
  const setApiKey = useAppStore((s) => s.setApiKey);
  const [value, setValue] = useState(apiKey ?? '');

  useEffect(() => {
    if (open) setValue(apiKey ?? '');
  }, [open, apiKey]);

  if (!open) return null;

  function save() {
    const trimmed = value.trim();
    persistApiKey(trimmed || null);
    setApiKey(trimmed || null);
    onClose();
  }

  function clear() {
    persistApiKey(null);
    setApiKey(null);
    setValue('');
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !required) onClose();
      }}
    >
      <div className="w-full max-w-lg animate-slide-up rounded-2xl border border-border bg-bg-elevated p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent">
              <KeyIcon />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Connect your Gemini API key</h2>
              <p className="text-sm text-fg-muted">
                Stored only on this device — never sent to our servers.
              </p>
            </div>
          </div>
          {!required && (
            <button
              type="button"
              onClick={onClose}
              className="btn-ghost -mr-2 -mt-2 p-1.5"
              aria-label="Close"
            >
              <XIcon />
            </button>
          )}
        </div>

        <label className="label" htmlFor="api-key-input">
          API Key
        </label>
        <input
          id="api-key-input"
          className="input font-mono"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder="AIza…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save();
          }}
        />

        <div className="mt-3 rounded-lg border border-border bg-bg-subtle p-3 text-xs text-fg-muted">
          <p className="mb-1">
            <strong className="text-fg">How to get a key:</strong> Visit{' '}
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="text-accent underline-offset-2 hover:underline"
            >
              aistudio.google.com/apikey
            </a>
            , sign in, click <em>Create API key</em>, and paste it above.
          </p>
          <p>
            All Gemini calls are made directly from your browser to Google's
            Generative Language API — your key never touches our infrastructure.
          </p>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          {apiKey && (
            <button type="button" className="btn-ghost text-danger" onClick={clear}>
              Remove key
            </button>
          )}
          {!required && (
            <button type="button" className="btn-outline" onClick={onClose}>
              Cancel
            </button>
          )}
          <button type="button" className="btn-primary" onClick={save}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
