# GeminiHub

Full-stack AI chat with **React**, **TypeScript**, **Tailwind CSS**, **Firebase** (Google Sign-In + Cloud Firestore), and **Gemini 2.5 Pro** via `@google/generative-ai` with streaming.

## Features

- **Google Sign-In** via Firebase Authentication
- **Gemini API key** entered in the app and stored in **localStorage only** (never sent to your hosting backend)
- **Streaming** replies from `gemini-2.5-pro`
- **Spaces**: per-user workspaces with custom instructions (Firestore: `users/{uid}/spaces`)
- **Conversations** synced to Firestore (`users/{uid}/conversations` + `messages` subcollection)
- **Settings**: temperature, top-P, top-K, max tokens, safety thresholds, system prompt, theme, web search grounding
- **Focus modes**: Chat, Research, Code, Creative, Translate (stored per conversation)
- **Dark / light** theme with system preference
- **Markdown** + **syntax-highlighted** code blocks
- **Multimodal**: image + PDF attachments (inline to Gemini; large blobs may be omitted from Firestore sync to respect document size limits)
- **PWA** via `vite-plugin-pwa`
- **Responsive** layout with mobile sidebar

## Local development

```bash
cd gemini-hub
cp .env.example .env.local
# Fill VITE_FIREBASE_* from Firebase Console → Project settings → Your apps
npm install
npm run dev
```

Enable **Google** sign-in and **Firestore** in the Firebase console. Deploy Firestore rules:

```bash
npx firebase-tools@latest deploy --only firestore:rules --project YOUR_PROJECT_ID
```

## Gemini API key & Google integration

1. Create an API key in [Google AI Studio](https://aistudio.google.com/apikey).
2. Paste it in the in-app banner or **Settings** (stored locally).
3. In Firebase / Google Cloud, use the **Google integration** panel as documented for your workspace to link billing/API access if required.

## Deploy to Firebase App Hosting

1. Use a **Blaze** plan project if required for App Hosting.
2. From this directory:

   ```bash
   npx firebase-tools@latest use --add YOUR_PROJECT_ID
   npx firebase-tools@latest deploy --only firestore,apphosting
   ```

3. In **App Hosting** → your backend → **Environment**, set the `VITE_FIREBASE_*` variables to match your Firebase web app config (same as `.env.local`). Empty placeholders in `apphosting.yaml` are overridden by the console.

4. Adjust `apphosting.yaml` `runCommand` / `buildCommand` if your hosting setup differs.

## Project layout

- `src/App.tsx` — UI, chat, Firestore wiring
- `src/lib/gemini.ts` — Gemini streaming + grounding tools
- `src/lib/firestore.ts` — Spaces and conversations
- `firestore.rules` — user-scoped access

## License

MIT (adapt as needed for your organization).
