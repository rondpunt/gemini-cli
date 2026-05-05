# GeminiHub

GeminiHub is a full-stack AI chat workspace built with Next.js, React, TypeScript, Tailwind CSS, Firebase Authentication, and Cloud Firestore.

## Features

- Google Sign-In with Firebase Authentication
- User-owned Gemini API key stored in `localStorage`
- Gemini 2.5 Pro chat with streaming responses
- Spaces with custom AI instructions per signed-in user
- Firestore-backed conversation and workspace persistence
- Focus modes: Chat, Research, Code, Creative, Translate
- Markdown and code highlighting
- Image and PDF attachment support
- Web search grounding toggle
- Dark and light theme
- Mobile responsive layout and PWA metadata

## Local development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the environment template:

   ```bash
   cp .env.example .env.local
   ```

3. Fill in the Firebase web app config values from the Firebase console.

4. Enable Google sign-in in Firebase Authentication.

5. Create a Cloud Firestore database in production or test mode, then deploy the included security rules.

6. Start the app:

   ```bash
   npm run dev
   ```

## Firebase setup

### Authentication

- Enable **Google** as a sign-in provider in Firebase Authentication.

### Firestore data model

GeminiHub stores user-scoped data in:

- `users/{userId}/spaces/{spaceId}`
- `users/{userId}/conversations/{conversationId}`

### Security rules

Deploy the repo-level `firestore.rules` file:

```bash
npx -y firebase-tools@latest deploy --only firestore:rules
```

## App Hosting

This repo is configured for Firebase App Hosting using:

- `firebase.json` with `rootDir: "apps/geminihub"`
- `apps/geminihub/apphosting.yaml`

The app intentionally keeps the Gemini API key on the client only. Because of that:

- do **not** add a server-side Gemini secret for user chats
- users paste their own Gemini key in the settings panel
- the key is stored only in `localStorage`

## Google / Gemini integration note

There is no dedicated App Hosting config block required for this app's Gemini usage because model requests run directly from the client with the user's own API key.

Recommended platform setup:

- Use Firebase Authentication and Firestore in the Firebase console
- If desired, enable Gemini-related project capabilities from the Firebase / Google AI setup flows for future expansion
- Keep the current chat flow client-side to preserve user-owned key handling

## Deploy

From the repository root:

```bash
npx -y firebase-tools@latest deploy
```

For App Hosting backends connected to GitHub, point the backend root directory to:

```text
apps/geminihub
```
