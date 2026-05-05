/**
 * Firestore data access layer for GeminiHub.
 *
 * Data model
 *   users/{userId}/spaces/{spaceId}
 *   users/{userId}/conversations/{conversationId}
 *
 * Conversations store a denormalized array of `messages` for read simplicity.
 * Attachment binary data is stripped before persisting (kept only in memory).
 */
import {
  collection,
  doc,
  deleteDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  serverTimestamp,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDb } from './firebase';
import type { Conversation, Space, ChatMessage } from '@/types';

function stripAttachments(msg: ChatMessage): ChatMessage {
  if (!msg.attachments?.length) return msg;
  return {
    ...msg,
    attachments: msg.attachments.map((a) => ({
      id: a.id,
      name: a.name,
      mimeType: a.mimeType,
      size: a.size,
      // Replace heavy data with empty string so the message metadata persists.
      data: '',
    })),
  };
}

function spacesCol(userId: string) {
  const db = getDb();
  return db ? collection(db, 'users', userId, 'spaces') : null;
}

function conversationsCol(userId: string) {
  const db = getDb();
  return db ? collection(db, 'users', userId, 'conversations') : null;
}

export function subscribeSpaces(
  userId: string,
  cb: (spaces: Space[]) => void,
): Unsubscribe {
  const col = spacesCol(userId);
  if (!col) {
    cb([]);
    return () => {};
  }
  const q = query(col, orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const spaces = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Space));
      cb(spaces);
    },
    () => cb([]),
  );
}

export async function upsertSpace(space: Space): Promise<void> {
  const db = getDb();
  if (!db) return;
  const ref = doc(db, 'users', space.userId, 'spaces', space.id);
  await setDoc(
    ref,
    {
      ...space,
      updatedAt: Date.now(),
      _serverUpdatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function deleteSpace(userId: string, spaceId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await deleteDoc(doc(db, 'users', userId, 'spaces', spaceId));
}

export function subscribeConversations(
  userId: string,
  cb: (conversations: Conversation[]) => void,
): Unsubscribe {
  const col = conversationsCol(userId);
  if (!col) {
    cb([]);
    return () => {};
  }
  const q = query(col, orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Conversation));
      cb(list);
    },
    () => cb([]),
  );
}

export async function saveConversation(conv: Conversation): Promise<void> {
  const db = getDb();
  if (!db) return;
  const ref = doc(db, 'users', conv.userId, 'conversations', conv.id);
  await setDoc(
    ref,
    {
      ...conv,
      messages: conv.messages.map(stripAttachments),
      updatedAt: Date.now(),
      _serverUpdatedAt: serverTimestamp(),
    },
    { merge: false },
  );
}

export async function deleteConversation(
  userId: string,
  conversationId: string,
): Promise<void> {
  const db = getDb();
  if (!db) return;
  await deleteDoc(doc(db, 'users', userId, 'conversations', conversationId));
}

export async function deleteAllConversations(userId: string): Promise<void> {
  const db = getDb();
  const col = conversationsCol(userId);
  if (!db || !col) return;
  // Best-effort batch delete using current snapshot; safe for typical usage volumes.
  const batch = writeBatch(db);
  const unsub = onSnapshot(col, (snap) => {
    snap.docs.forEach((d) => batch.delete(d.ref));
  });
  // Allow a microtask for the snapshot to fire then commit.
  await new Promise((r) => setTimeout(r, 50));
  unsub();
  await batch.commit();
}
