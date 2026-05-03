import type { ChatMessage, ChatPart } from "../types";

const MAX_INLINE_CHARS = 800_000;

function summarizeParts(parts: ChatPart[]): ChatPart[] {
  return parts.map((p) => {
    if (!p.inlineData) return p;
    const len = p.inlineData.data?.length ?? 0;
    if (len <= MAX_INLINE_CHARS) return p;
    return {
      text: `[Attachment omitted: ${p.inlineData.mimeType}, ${Math.round(len / 1024)} KB — too large for cloud sync]`,
    };
  });
}

/** Persist-safe messages for Firestore (size limits). */
export function forFirestorePersist(messages: ChatMessage[]): ChatMessage[] {
  return messages.map((m) => ({
    ...m,
    parts: summarizeParts(m.parts),
  }));
}
