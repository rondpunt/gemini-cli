import { useEffect, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { setApiKey as persistApiKey } from '@/lib/gemini';
import { cn } from '@/lib/utils';
import {
  KeyIcon,
  MoonIcon,
  SettingsIcon,
  SparklesIcon,
  SunIcon,
  XIcon,
} from './Icon';
import type { ThemePreference, FocusMode } from '@/types';

interface Props {
  open: boolean;
  onClose: () => void;
}

const MODELS = [
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite' },
];

const FOCUS_LABELS: Record<FocusMode, string> = {
  chat: 'Chat',
  research: 'Research',
  code: 'Code',
  creative: 'Creative',
  translate: 'Translate',
};

export function SettingsPanel({ open, onClose }: Props) {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const apiKey = useAppStore((s) => s.apiKey);
  const setApiKey = useAppStore((s) => s.setApiKey);

  const [keyDraft, setKeyDraft] = useState(apiKey ?? '');

  useEffect(() => {
    if (open) setKeyDraft(apiKey ?? '');
  }, [open, apiKey]);

  if (!open) return null;

  function saveKey() {
    const trimmed = keyDraft.trim();
    persistApiKey(trimmed || null);
    setApiKey(trimmed || null);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-end bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-border bg-bg-elevated shadow-2xl">
        <header className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent">
              <SettingsIcon />
            </div>
            <div>
              <h2 className="text-base font-semibold">Settings</h2>
              <p className="text-xs text-fg-muted">Tune your GeminiHub experience.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost p-1.5"
            aria-label="Close settings"
          >
            <XIcon />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          <Section icon={<KeyIcon />} title="Gemini API key">
            <p className="mb-2 text-xs text-fg-muted">
              Your key is stored only in this browser's localStorage and used to call
              the Gemini API directly from your device.
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                spellCheck={false}
                autoComplete="off"
                placeholder="AIza…"
                className="input font-mono"
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
              />
              <button type="button" className="btn-primary" onClick={saveKey}>
                Save
              </button>
            </div>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-xs text-accent hover:underline"
            >
              Get a key →
            </a>
          </Section>

          <Section icon={<SparklesIcon />} title="Model">
            <select
              className="input"
              value={settings.model}
              onChange={(e) => updateSettings({ model: e.target.value })}
            >
              {MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </Section>

          <Section title="Default focus mode">
            <div className="grid grid-cols-5 gap-2">
              {(Object.keys(FOCUS_LABELS) as FocusMode[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => updateSettings({ defaultFocus: f })}
                  className={cn(
                    'rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors',
                    settings.defaultFocus === f
                      ? 'border-accent bg-accent/10 text-accent'
                      : 'border-border-strong text-fg-muted hover:bg-bg-subtle',
                  )}
                >
                  {FOCUS_LABELS[f]}
                </button>
              ))}
            </div>
          </Section>

          <Section title="Generation">
            <Slider
              label="Temperature"
              min={0}
              max={2}
              step={0.05}
              value={settings.temperature}
              onChange={(v) => updateSettings({ temperature: v })}
              hint="Higher = more creative; lower = more focused."
            />
            <Slider
              label="Top-P"
              min={0}
              max={1}
              step={0.01}
              value={settings.topP}
              onChange={(v) => updateSettings({ topP: v })}
              hint="Nucleus sampling threshold."
            />
            <Slider
              label="Max output tokens"
              min={256}
              max={32768}
              step={256}
              value={settings.maxOutputTokens}
              onChange={(v) => updateSettings({ maxOutputTokens: Math.round(v) })}
              format={(v) => `${Math.round(v).toLocaleString()} tokens`}
              hint="Cap on the length of each model response."
            />
          </Section>

          <Section title="System prompt">
            <textarea
              className="input-area min-h-[100px]"
              placeholder="Optional. e.g. Always reply in formal British English."
              value={settings.systemPrompt}
              onChange={(e) => updateSettings({ systemPrompt: e.target.value })}
            />
            <p className="mt-1 text-xs text-fg-muted">
              Applied alongside the focus-mode and Space instructions.
            </p>
          </Section>

          <Section title="Safety">
            <p className="mb-2 text-xs text-fg-muted">
              Toggle on to allow content in a category up to high-severity (Gemini will
              still block extreme content).
            </p>
            <SafetyToggleRow
              label="Harassment"
              checked={settings.safety.allowHarassment}
              onChange={(v) =>
                updateSettings({ safety: { ...settings.safety, allowHarassment: v } })
              }
            />
            <SafetyToggleRow
              label="Hate speech"
              checked={settings.safety.allowHateSpeech}
              onChange={(v) =>
                updateSettings({ safety: { ...settings.safety, allowHateSpeech: v } })
              }
            />
            <SafetyToggleRow
              label="Sexually explicit"
              checked={settings.safety.allowSexuallyExplicit}
              onChange={(v) =>
                updateSettings({
                  safety: { ...settings.safety, allowSexuallyExplicit: v },
                })
              }
            />
            <SafetyToggleRow
              label="Dangerous content"
              checked={settings.safety.allowDangerousContent}
              onChange={(v) =>
                updateSettings({
                  safety: { ...settings.safety, allowDangerousContent: v },
                })
              }
            />
          </Section>

          <Section title="Appearance">
            <div className="grid grid-cols-3 gap-2">
              <ThemeOption
                value="light"
                current={settings.theme}
                onChange={(t) => updateSettings({ theme: t })}
                Icon={SunIcon}
              />
              <ThemeOption
                value="dark"
                current={settings.theme}
                onChange={(t) => updateSettings({ theme: t })}
                Icon={MoonIcon}
              />
              <ThemeOption
                value="system"
                current={settings.theme}
                onChange={(t) => updateSettings({ theme: t })}
              />
            </div>
          </Section>
        </div>

        <footer className="border-t border-border px-5 py-3 text-center text-xs text-fg-subtle">
          Settings are saved automatically on this device.
        </footer>
      </div>
    </div>
  );
}

function Section(props: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        {props.icon && <span className="text-fg-muted">{props.icon}</span>}
        {props.title}
      </h3>
      {props.children}
    </section>
  );
}

function Slider(props: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  hint?: string;
  format?: (v: number) => string;
}) {
  return (
    <div className="mb-3">
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-fg-muted">{props.label}</span>
        <span className="font-mono text-fg">
          {props.format ? props.format(props.value) : props.value.toFixed(2)}
        </span>
      </div>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(parseFloat(e.target.value))}
        className="w-full accent-[rgb(var(--color-accent))]"
      />
      {props.hint && <p className="mt-1 text-[11px] text-fg-subtle">{props.hint}</p>}
    </div>
  );
}

function SafetyToggleRow(props: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="mb-1 flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 hover:bg-bg-subtle">
      <span className="text-sm text-fg">{props.label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={props.checked}
        onClick={() => props.onChange(!props.checked)}
        className={cn(
          'relative inline-flex h-5 w-9 items-center rounded-full transition-colors',
          props.checked ? 'bg-accent' : 'bg-border-strong',
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
            props.checked ? 'translate-x-4' : 'translate-x-0.5',
          )}
        />
      </button>
    </label>
  );
}

function ThemeOption(props: {
  value: ThemePreference;
  current: ThemePreference;
  onChange: (t: ThemePreference) => void;
  Icon?: typeof SunIcon;
}) {
  const active = props.value === props.current;
  const label =
    props.value === 'light' ? 'Light' : props.value === 'dark' ? 'Dark' : 'System';
  return (
    <button
      type="button"
      onClick={() => props.onChange(props.value)}
      className={cn(
        'flex flex-col items-center gap-1 rounded-lg border px-2 py-3 text-xs font-medium transition-colors',
        active
          ? 'border-accent bg-accent/10 text-accent'
          : 'border-border-strong text-fg-muted hover:bg-bg-subtle',
      )}
    >
      {props.Icon ? <props.Icon size={18} /> : <span aria-hidden>🖥</span>}
      {label}
    </button>
  );
}
