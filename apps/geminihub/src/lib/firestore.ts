import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";

import { db, isFirebaseConfigured } from "@/src/lib/firebase";
import type { ChatMessage, ConversationRecord, SpaceRecord } from "@/src/types/chat";

const spacesCollection = (userId: string) => collection(db!, "users", userId, "spaces");
const conversationsCollection = (userId: string) =>
  collection(db!, "users", userId, "conversations");

function ensureFirestore() {
  if (!isFirebaseConfigured || !db) {
    throw new Error("Firebase is not configured. Add NEXT_PUBLIC_FIREBASE_* values.");
  }
}

export function listenToSpaces(
  userId: string,
  callback: (spaces: SpaceRecord[]) => void,
) {
  ensureFirestore();
  return onSnapshot(
    query(spacesCollection(userId), orderBy("updatedAt", "desc")),
    (snapshot) => {
      callback(
        snapshot.docs.map(
          (space) =>
            ({
              id: space.id,
              ...space.data(),
            }) as SpaceRecord,
        ),
      );
    },
  );
}

export function listenToConversations(
  userId: string,
  callback: (conversations: ConversationRecord[]) => void,
) {
  ensureFirestore();
  return onSnapshot(
    query(conversationsCollection(userId), orderBy("updatedAt", "desc")),
    (snapshot) => {
      callback(
        snapshot.docs.map(
          (conversation) =>
            ({
              id: conversation.id,
              ...conversation.data(),
            }) as ConversationRecord,
        ),
      );
    },
  );
}

export async function createSpace(
  userId: string,
  space: Omit<SpaceRecord, "id">,
) {
  ensureFirestore();
  const docRef = await addDoc(spacesCollection(userId), {
    ...space,
    updatedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateSpace(
  userId: string,
  spaceId: string,
  updates: Partial<SpaceRecord>,
) {
  ensureFirestore();
  await updateDoc(doc(db!, "users", userId, "spaces", spaceId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteSpace(userId: string, spaceId: string) {
  ensureFirestore();
  await deleteDoc(doc(db!, "users", userId, "spaces", spaceId));
}

export async function createConversation(
  userId: string,
  conversation: Omit<ConversationRecord, "id">,
) {
  ensureFirestore();
  const docRef = await addDoc(conversationsCollection(userId), {
    ...conversation,
    updatedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateConversation(
  userId: string,
  conversationId: string,
  updates: Partial<ConversationRecord>,
) {
  ensureFirestore();
  await updateDoc(doc(db!, "users", userId, "conversations", conversationId), {
    ...updates,
    updatedAt: serverTimestamp(),
    lastMessagePreview:
      updates.messages?.at(-1)?.content?.slice(0, 180) ?? updates.lastMessagePreview,
  });
}

export async function deleteConversation(userId: string, conversationId: string) {
  ensureFirestore();
  await deleteDoc(doc(db!, "users", userId, "conversations", conversationId));
}

export async function saveMessage(
  userId: string,
  conversationId: string,
  message: ChatMessage,
) {
  ensureFirestore();
  const conversationRef = doc(db!, "users", userId, "conversations", conversationId);
  await updateDoc(conversationRef, {
    messages: [message],
    lastMessagePreview: message.content.slice(0, 180),
    updatedAt: serverTimestamp(),
  }).catch(async () => {
    const existing = {
      title: "New conversation",
      userId,
      spaceId: null,
      focusMode: "chat",
      messages: [message],
      lastMessagePreview: message.content.slice(0, 180),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await addDoc(conversationsCollection(userId), existing);
  });
}
