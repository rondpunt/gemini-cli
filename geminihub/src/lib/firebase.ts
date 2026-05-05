/**
 * Firebase bootstrap.
 *
 * The configuration is read from Vite environment variables prefixed with
 * `VITE_FIREBASE_*`. When deploying to Firebase App Hosting, the `apphosting.yaml`
 * file injects these at build time. For local development, copy `.env.example`
 * to `.env.local` and fill in your Firebase project values.
 *
 * Auth + Firestore are initialized lazily so that the app still loads (in a
 * "demo" mode) even when Firebase configuration is missing — useful while
 * iterating locally before connecting to a project.
 */
import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as fbSignOut,
  onAuthStateChanged,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

function readConfig(): FirebaseConfig | null {
  const env = import.meta.env;
  const cfg: FirebaseConfig = {
    apiKey: env.VITE_FIREBASE_API_KEY ?? '',
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
    projectId: env.VITE_FIREBASE_PROJECT_ID ?? '',
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
    appId: env.VITE_FIREBASE_APP_ID ?? '',
  };
  if (!cfg.apiKey || !cfg.projectId || !cfg.appId || !cfg.authDomain) {
    return null;
  }
  return cfg;
}

let _app: FirebaseApp | null = null;
let _auth: Auth | null = null;
let _db: Firestore | null = null;
let _initError: string | null = null;

export function isFirebaseConfigured(): boolean {
  return readConfig() !== null;
}

export function getFirebaseError(): string | null {
  return _initError;
}

function ensureApp(): FirebaseApp | null {
  if (_app) return _app;
  const cfg = readConfig();
  if (!cfg) return null;
  try {
    _app = initializeApp(cfg);
    return _app;
  } catch (err) {
    _initError = err instanceof Error ? err.message : String(err);
    return null;
  }
}

export function getAuthClient(): Auth | null {
  if (_auth) return _auth;
  const app = ensureApp();
  if (!app) return null;
  _auth = getAuth(app);
  return _auth;
}

export function getDb(): Firestore | null {
  if (_db) return _db;
  const app = ensureApp();
  if (!app) return null;
  try {
    _db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    _db = getFirestore(app);
  }
  return _db;
}

export async function signInWithGoogle(): Promise<User | null> {
  const auth = getAuthClient();
  if (!auth) throw new Error('Firebase is not configured.');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOut(): Promise<void> {
  const auth = getAuthClient();
  if (!auth) return;
  await fbSignOut(auth);
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  const auth = getAuthClient();
  if (!auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, cb);
}
