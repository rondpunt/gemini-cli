# GeminiHub

A modern, full-stack AI workspace built on **Gemini 2.5 Pro**, **Firebase Authentication**,
and **Cloud Firestore**, deployed on **Firebase App Hosting**.

GeminiHub gives every user their own private workspace with **Spaces**
(prompt-tuned workspaces), **focus modes** (Chat / Research / Code / Creative /
Translate), **multimodal uploads** (images + PDFs), **web search grounding**, full
generation controls, and beautiful Markdown + syntax-highlighted answers — all
backed by a per-user Firestore tree. The app is a Progressive Web App, fully
responsive, and ships with light + dark themes.

> **Privacy:** your Gemini API key never leaves your browser. All Gemini calls
> go directly from your device to Google's Generative Language API.

## Features

- **Sign in with Google** via Firebase Auth.
- **Bring-your-own Gemini API key** stored in `localStorage` only.
- **Streaming Gemini 2.5 Pro chat** via `@google/generative-ai`.
- **Spaces** — workspaces with custom system instructions and a default focus
  mode, scoped per user in Firestore (`users/{uid}/spaces/{spaceId}`).
- **Focus modes** — Chat, Research, Code, Creative, Translate, each with a
  curated system prompt.
- **Web Search grounding** — toggle Google Search as a Gemini tool; sources are
  rendered under the model's reply.
- **Multimodal uploads** — drag-and-drop or click to attach images (PNG, JPEG,
  WebP, HEIC, GIF) or PDFs up to 8 MB each.
- **Settings panel** — model, temperature, top-p, max tokens, system prompt,
  per-category safety toggles, theme.
- **Markdown + syntax highlighting** for assistant responses.
- **Light, dark, and system themes** with no flash on load.
- **Progressive Web App** — installable, offline shell, Workbox-powered.
- **Mobile responsive** with a slide-in sidebar and one-handed input.
- **Conversation persistence** — every conversation is saved to
  `users/{uid}/conversations/{conversationId}` and synced across devices in real
  time.

## Tech stack

| Layer       | Tech                                                     |
| ----------- | -------------------------------------------------------- |
| UI          | React 18, TypeScript, Tailwind CSS, Zustand              |
| AI          | `@google/generative-ai` (browser SDK, streaming)          |
| Auth        | Firebase Authentication (Google provider)                 |
| Database    | Cloud Firestore (with offline persistence)                |
| Build       | Vite 5, `vite-plugin-pwa`                                 |
| Deployment  | Firebase App Hosting                                      |

## Project structure

```
geminihub/
├── apphosting.yaml          # Firebase App Hosting build/run config
├── firebase.json            # Firebase project config (rules + apphosting)
├── firestore.rules          # Per-user data isolation rules
├── index.html
├── public/                  # Static assets (icons, favicon)
├── src/
│   ├── App.tsx              # App shell, layout, dialog orchestration
│   ├── main.tsx
│   ├── index.css
│   ├── components/          # UI components
│   │   ├── ApiKeyDialog.tsx
│   │   ├── ChatInput.tsx
│   │   ├── ChatView.tsx
│   │   ├── Icon.tsx
│   │   ├── MessageBubble.tsx
│   │   ├── SettingsPanel.tsx
│   │   ├── Sidebar.tsx
│   │   ├── SignIn.tsx
│   │   └── SpaceDialog.tsx
│   ├── hooks/               # React hooks (auth, theme, sync)
│   ├── lib/                 # Firebase, Firestore, Gemini, utils, markdown
│   ├── store/               # Zustand store
│   └── types/
└── vite.config.ts
```

## Local development

### Prerequisites

- Node.js **20+**
- A Firebase project with **Authentication → Google provider** enabled
- A **Cloud Firestore** database (Native mode)
- A **Gemini API key** from <https://aistudio.google.com/apikey>

### 1. Install

```bash
cd geminihub
npm install
```

### 2. Configure Firebase

Copy `.env.example` to `.env.local` and paste your Firebase web app config:

```bash
cp .env.example .env.local
```

```dotenv
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123:web:abc
```

You can find these values in the Firebase console under **Project settings →
General → Your apps → Web app → Config**.

### 3. Run

```bash
npm run dev
```

Open <http://localhost:5173>, sign in with Google, paste your Gemini API key
when prompted, and start chatting.

## Firestore data model

Everything is scoped under the signed-in user's `uid`:

```
users/{uid}
  spaces/{spaceId}
    name: string
    emoji: string
    description: string
    instructions: string
    defaultFocus: "chat" | "research" | "code" | "creative" | "translate"
    createdAt: number
    updatedAt: number

  conversations/{conversationId}
    spaceId: string           // "default" or a spaceId from /spaces
    title: string
    focusMode: FocusMode
    messages: ChatMessage[]   // role, content, attachments (metadata only)
    createdAt: number
    updatedAt: number
```

Attachment binary data is **never** persisted to Firestore — only filenames,
MIME types, and sizes. This keeps documents small and within Firestore's 1 MiB
per-document limit.

## Deploying to Firebase App Hosting

GeminiHub deploys as a single static SPA built with Vite and served by
Firebase App Hosting.

### One-time setup

1. Install the Firebase CLI: `npm install -g firebase-tools`
2. `firebase login`
3. From the `geminihub` directory: `firebase use --add` and pick your project.
4. Deploy Firestore rules: `firebase deploy --only firestore:rules`
5. Create an App Hosting backend (in the Firebase console or via
   `firebase apphosting:backends:create`) and connect it to your Git
   repository's `geminihub` folder as the root.

### Configure environment variables

Edit `apphosting.yaml` and replace each `REPLACE_ME` with your real Firebase
web config values. These are public, browser-safe identifiers — App Hosting
injects them at build time so the bundled JS can talk to the right Firebase
project.

### Deploy

Push to the connected branch (typically `main`) — App Hosting will
automatically build (`npm run build`) and roll out a new revision.

For a manual one-off deploy:

```bash
npm run build
firebase deploy --only apphosting
```

### Configure Firebase Authentication

In the Firebase console:

1. **Authentication → Sign-in method → Google → Enable**.
2. Add your App Hosting domain (e.g. `geminihub--your-project.web.app`) and
   `localhost` to **Authorized domains**.

## Adding the Gemini API integration

GeminiHub uses each end-user's **personal Gemini API key**, which they paste
into the in-app dialog on first launch. The key is held in `localStorage` and
sent **directly** from the user's browser to
`https://generativelanguage.googleapis.com` — it never touches our servers and
is not stored in Firestore.

If you'd rather provision a shared Gemini key via the Firebase console's
**Built-in Google integrations** panel (e.g. Google AI for Firebase / Gemini
extension), simply set `VITE_GEMINI_API_KEY` in `apphosting.yaml` and adapt
`src/lib/gemini.ts` to fall back to `import.meta.env.VITE_GEMINI_API_KEY` when
the user hasn't set their own — but the BYO-key model is recommended for cost
isolation and per-user safety controls.

## Scripts

| Command            | Description                              |
| ------------------ | ---------------------------------------- |
| `npm run dev`      | Start the Vite dev server                |
| `npm run build`    | Type-check and build for production      |
| `npm run preview`  | Serve the production build               |
| `npm run typecheck`| Run TypeScript type-check only           |

## License

MIT
