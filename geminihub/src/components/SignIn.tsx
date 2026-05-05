import { useState } from 'react';
import { signInWithGoogle, isFirebaseConfigured } from '@/lib/firebase';
import { GoogleIcon, SparklesIcon } from './Icon';

export function SignIn() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const configured = isFirebaseConfigured();

  async function handleSignIn() {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg p-6">
      <div className="w-full max-w-md animate-fade-in">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-cyan-400 text-white shadow-lg">
            <SparklesIcon size={28} />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Welcome to GeminiHub</h1>
          <p className="mt-2 max-w-sm text-sm text-fg-muted">
            Your modern AI workspace powered by Gemini 2.5 Pro. Sign in with Google to
            sync your Spaces and conversations across devices.
          </p>
        </div>

        <div className="card p-6 shadow-xl">
          {!configured ? (
            <div className="rounded-lg border border-yellow-500/40 bg-yellow-500/10 p-3 text-sm text-yellow-700 dark:text-yellow-300">
              <strong>Firebase isn't configured.</strong>
              <p className="mt-1">
                Copy <code>.env.example</code> to <code>.env.local</code> and set your{' '}
                <code>VITE_FIREBASE_*</code> values, or deploy via Firebase App Hosting
                so they're injected automatically.
              </p>
            </div>
          ) : (
            <>
              <button
                onClick={handleSignIn}
                disabled={busy}
                className="btn-outline w-full justify-center py-3 text-base"
                type="button"
              >
                <GoogleIcon size={20} />
                <span>{busy ? 'Signing in…' : 'Continue with Google'}</span>
              </button>

              {error && (
                <p className="mt-3 text-sm text-danger" role="alert">
                  {error}
                </p>
              )}

              <p className="mt-6 text-center text-xs text-fg-subtle">
                We never store your Gemini API key on our servers — it stays on your
                device.
              </p>
            </>
          )}
        </div>

        <ul className="mt-8 grid grid-cols-2 gap-3 text-sm text-fg-muted">
          <li className="card p-3">
            <strong className="block text-fg">Spaces</strong>
            Pin custom AI personas to per-project workspaces.
          </li>
          <li className="card p-3">
            <strong className="block text-fg">Focus modes</strong>
            Chat, Research, Code, Creative & Translate.
          </li>
          <li className="card p-3">
            <strong className="block text-fg">Multimodal</strong>
            Drop in images and PDFs to ground replies.
          </li>
          <li className="card p-3">
            <strong className="block text-fg">Web grounding</strong>
            Toggle Google Search at any time.
          </li>
        </ul>
      </div>
    </div>
  );
}
