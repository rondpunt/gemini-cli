import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { getFirebase, googleProvider } from "../lib/firebase";
import { AuthCtx } from "./auth-context-value";
import type { AuthState } from "./auth-context-internal-types";

export type { AuthState };

export function AuthProvider({ children }: { children: ReactNode }) {
  const fb = getFirebase();
  const firebaseReady = fb !== null;
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!fb) {
      setLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(fb.auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsub();
  }, [fb]);

  const signInGoogle = useCallback(async () => {
    const f = getFirebase();
    if (!f) throw new Error("Firebase not configured");
    await signInWithPopup(f.auth, googleProvider);
  }, []);

  const logOut = useCallback(async () => {
    const f = getFirebase();
    if (!f) return;
    await signOut(f.auth);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      firebaseReady,
      signInGoogle,
      logOut,
    }),
    [user, loading, firebaseReady, signInGoogle, logOut],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
