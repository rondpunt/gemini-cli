import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import type { ChatMessage, ConversationMeta, FocusMode, Space } from "../types";

function spacesCol(db: Firestore, uid: string) {
  return collection(db, "users", uid, "spaces");
}

function conversationsCol(db: Firestore, uid: string) {
  return collection(db, "users", uid, "conversations");
}

function messagesCol(db: Firestore, uid: string, conversationId: string) {
  return collection(db, "users", uid, "conversations", conversationId, "messages");
}

export async function listSpaces(db: Firestore, uid: string): Promise<Space[]> {
  const snap = await getDocs(query(spacesCol(db, uid), orderBy("updatedAt", "desc")));
  return snap.docs.map((d) => spaceFromDoc(d.id, d.data()));
}

export function subscribeSpaces(
  db: Firestore,
  uid: string,
  cb: (spaces: Space[]) => void,
): Unsubscribe {
  const q = query(spacesCol(db, uid), orderBy("updatedAt", "desc"));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => spaceFromDoc(d.id, d.data())));
  });
}

function spaceFromDoc(id: string, data: Record<string, unknown>): Space {
  return {
    id,
    name: String(data.name ?? "Space"),
    instructions: String(data.instructions ?? ""),
    createdAt: tsToMs(data.createdAt),
    updatedAt: tsToMs(data.updatedAt),
  };
}

function tsToMs(v: unknown): number {
  if (v && typeof v === "object" && "toMillis" in v && typeof (v as Timestamp).toMillis === "function") {
    return (v as Timestamp).toMillis();
  }
  if (typeof v === "number") return v;
  return Date.now();
}

export async function createSpace(db: Firestore, uid: string, name: string, instructions: string) {
  const ref = doc(spacesCol(db, uid));
  await setDoc(ref, {
    name,
    instructions,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateSpace(
  db: Firestore,
  uid: string,
  id: string,
  patch: Partial<Pick<Space, "name" | "instructions">>,
) {
  await updateDoc(doc(db, "users", uid, "spaces", id), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteSpace(db: Firestore, uid: string, id: string) {
  await deleteDoc(doc(db, "users", uid, "spaces", id));
}

export async function listConversations(db: Firestore, uid: string): Promise<ConversationMeta[]> {
  const snap = await getDocs(
    query(conversationsCol(db, uid), orderBy("updatedAt", "desc"), limit(100)),
  );
  return snap.docs.map((d) => convFromDoc(d.id, d.data()));
}

export function subscribeConversations(
  db: Firestore,
  uid: string,
  cb: (items: ConversationMeta[]) => void,
): Unsubscribe {
  const q = query(conversationsCol(db, uid), orderBy("updatedAt", "desc"), limit(100));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => convFromDoc(d.id, d.data())));
  });
}

function convFromDoc(id: string, data: Record<string, unknown>): ConversationMeta {
  return {
    id,
    title: String(data.title ?? "Chat"),
    spaceId: data.spaceId === null || data.spaceId === undefined ? null : String(data.spaceId),
    focusMode: (data.focusMode as FocusMode) ?? "chat",
    updatedAt: tsToMs(data.updatedAt),
    createdAt: tsToMs(data.createdAt),
  };
}

export async function createConversation(
  db: Firestore,
  uid: string,
  title: string,
  spaceId: string | null,
  focusMode: FocusMode,
): Promise<string> {
  const ref = doc(conversationsCol(db, uid));
  await setDoc(ref, {
    title,
    spaceId,
    focusMode,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateConversationMeta(
  db: Firestore,
  uid: string,
  id: string,
  patch: Partial<Pick<ConversationMeta, "title" | "spaceId" | "focusMode">>,
) {
  await updateDoc(doc(db, "users", uid, "conversations", id), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteConversation(db: Firestore, uid: string, id: string) {
  const msgs = await getDocs(messagesCol(db, uid, id));
  const batch = writeBatch(db);
  msgs.docs.forEach((m) => batch.delete(m.ref));
  batch.delete(doc(db, "users", uid, "conversations", id));
  await batch.commit();
}

export async function appendMessages(
  db: Firestore,
  uid: string,
  conversationId: string,
  messages: ChatMessage[],
) {
  const col = messagesCol(db, uid, conversationId);
  for (const m of messages) {
    await addDoc(col, {
      role: m.role,
      parts: m.parts,
      clientCreatedAt: m.createdAt,
      createdAt: serverTimestamp(),
    });
  }
  await updateDoc(doc(db, "users", uid, "conversations", conversationId), {
    updatedAt: serverTimestamp(),
  });
}

export function subscribeMessages(
  db: Firestore,
  uid: string,
  conversationId: string,
  cb: (messages: ChatMessage[]) => void,
): Unsubscribe {
  const q = query(messagesCol(db, uid, conversationId), orderBy("clientCreatedAt", "asc"));
  return onSnapshot(q, (snap) => {
    const list: ChatMessage[] = snap.docs.map((d) => {
      const data = d.data() as {
        role: "user" | "model";
        parts: ChatMessage["parts"];
        clientCreatedAt?: number;
      };
      return {
        id: d.id,
        role: data.role,
        parts: data.parts ?? [],
        createdAt: typeof data.clientCreatedAt === "number" ? data.clientCreatedAt : Date.now(),
      };
    });
    cb(list);
  });
}
