import type { ChatDetail, LearningContext, TutorService } from "./tutor.types";

export function attachedContext(exerciseId?: string, answerId?: string): LearningContext | undefined {
  if (typeof exerciseId === "string" && exerciseId.trim() && !answerId) return { kind: "exercise", exerciseId };
  if (typeof answerId === "string" && answerId.trim() && !exerciseId) return { kind: "mistake", answerId };
}

export async function readNoteSource(service: Pick<TutorService, "chat">, chatId: string, messageId: string) {
  const detail: ChatDetail = await service.chat(chatId);
  const seen = new Set<string>();
  let message = detail.messages.find(item => item.id === messageId);
  let cursor = detail.nextCursor;
  while (!message && cursor && !seen.has(cursor)) {
    seen.add(cursor);
    const older = await service.chat(chatId, cursor);
    if (older.chat.version !== detail.chat.version) throw new Error("The conversation changed. Reopen the source.");
    message = older.messages.find(item => item.id === messageId);
    cursor = older.nextCursor;
  }
  if (!message) throw new Error("The original message is no longer available.");
  return message;
}

/** Rebuild each list from its newest page, including only the pages opened by the learner. */
export async function loadTutorPages<K extends "chats" | "notes", T extends { id: string }>(
  key: K,
  load: (cursor?: string) => Promise<Record<K, T[]> & { nextCursor?: string | null }>,
  depth: number,
) {
  const items = new Map<string, T>();
  const seen = new Set<string>();
  let cursor: string | undefined;
  for (let index = 0; index < depth; index++) {
    const page = await load(cursor);
    for (const item of page[key]) {
      if (!items.has(item.id)) items.set(item.id, item);
    }
    cursor = page.nextCursor ?? undefined;
    if (!cursor || seen.has(cursor)) return { items: [...items.values()], nextCursor: null };
    seen.add(cursor);
  }
  return { items: [...items.values()], nextCursor: cursor ?? null };
}
