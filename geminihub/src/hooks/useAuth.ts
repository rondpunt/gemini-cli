import { useEffect } from 'react';
import { isFirebaseConfigured, subscribeAuth } from '@/lib/firebase';
import { useAppStore } from '@/store/useAppStore';

/** Subscribes to Firebase auth changes and mirrors them in the store. */
export function useAuthSync(): void {
  const setUser = useAppStore((s) => s.setUser);
  const setAuthReady = useAppStore((s) => s.setAuthReady);

  useEffect(() => {
    if (!isFirebaseConfigured()) {
      setUser(null);
      setAuthReady(true);
      return;
    }
    const unsub = subscribeAuth((u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, [setUser, setAuthReady]);
}
