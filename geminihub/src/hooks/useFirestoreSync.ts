import { useEffect } from 'react';
import { useAppStore, DEFAULT_SPACE_ID } from '@/store/useAppStore';
import {
  subscribeConversations,
  subscribeSpaces,
} from '@/lib/firestore';
import type { Space } from '@/types';

/** Subscribes the local store to the user's Firestore data once they log in. */
export function useFirestoreSync(): void {
  const user = useAppStore((s) => s.user);
  const setSpaces = useAppStore((s) => s.setSpaces);
  const setConversations = useAppStore((s) => s.setConversations);
  const activeSpaceId = useAppStore((s) => s.activeSpaceId);
  const setActiveSpaceId = useAppStore((s) => s.setActiveSpaceId);

  useEffect(() => {
    if (!user) {
      setSpaces([]);
      setConversations([]);
      return;
    }

    const unsubSpaces = subscribeSpaces(user.uid, (spaces) => {
      // Always inject the implicit "Default" space at the front so users have
      // somewhere to chat without first creating a Space.
      const defaultSpace: Space = {
        id: DEFAULT_SPACE_ID,
        userId: user.uid,
        name: 'Default',
        emoji: '✨',
        description: 'Your general purpose workspace.',
        createdAt: 0,
        updatedAt: 0,
      };
      setSpaces([defaultSpace, ...spaces.filter((s) => s.id !== DEFAULT_SPACE_ID)]);
      // If the active space was deleted, fall back to default.
      if (
        activeSpaceId !== DEFAULT_SPACE_ID &&
        !spaces.find((s) => s.id === activeSpaceId)
      ) {
        setActiveSpaceId(DEFAULT_SPACE_ID);
      }
    });

    const unsubConvs = subscribeConversations(user.uid, (convs) => {
      setConversations(convs);
    });

    return () => {
      unsubSpaces();
      unsubConvs();
    };
  }, [user, setSpaces, setConversations, activeSpaceId, setActiveSpaceId]);
}
