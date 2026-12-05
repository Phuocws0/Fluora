import type { ChatDetail, LearningContext, TutorService } from "./tutor.types";

export function attachedContext(exerciseId?: string, answerId?: string): LearningContext | undefined {
  if (typeof exerciseId === "string" && exerciseId.trim() && !answerId) return { kind: "exercise", exerciseId };
  if (typeof answerId === "string" && answerId.trim() && !exerciseId) return { kind: "mistake", answerId };
}

export async function readNoteSource(service: Pick<TutorService, "chat">, chatId: string, messageId: string) {
  const detail: ChatDetail = await service.chat(chatId);
  const seen = new Set<string>();
  const messages = new Map(detail.messages.map(m => [m.id, m]));
  let cursor = detail.nextCursor;
  while (!messages.has(messageId) && cursor && !seen.has(cursor)) {
    seen.add(cursor);
    const older = await service.chat(chatId, cursor);
    if (older.chat.version !== detail.chat.version) throw new Error("The conversation changed. Reopen the source.");
    for (const m of older.messages) messages.set(m.id, m);
    cursor = older.nextCursor;
  }
  const message = messages.get(messageId);
  if (!message) throw new Error("The original message is no longer available.");
  return message;
}
