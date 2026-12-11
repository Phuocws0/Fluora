import type { Chat, ChatDetail, SendResult, TutorMessage } from "./tutor.types";

/**
 * Merge an accepted send result into the open chat.
 *
 * Pagination is preserved on purpose: the loaded pages are the newest messages
 * and `nextCursor` only points at older pages, which are unaffected by appending
 * newest messages. Dropping it here would hide "Load older messages" in a long chat.
 */
export function appendSendResult(detail: ChatDetail, result: SendResult): ChatDetail {
  if (result.restoredChat) return result.restoredChat;
  const tutorMessage: TutorMessage = {
    ...result.tutorMessage,
    feedback: result.tutorMessage.feedback ?? result.feedback,
  };
  const messages = [...new Map([...detail.messages, result.userMessage, tutorMessage].map(item => [item.id, item])).values()];
  const latestLearnerMessageId = [...messages].reverse().find(item => item.role === "user")?.id;
  return {
    ...detail,
    chat: { ...detail.chat, ...(result.chat ?? {}), nextTurn: result.nextTurn ?? null },
    messages: messages.map(item =>
      detail.chat.scenarioId && item.role === "user"
        ? { ...item, canEdit: item.id === latestLearnerMessageId, canDelete: item.id === latestLearnerMessageId }
        : item,
    ),
  };
}

/**
 * Apply a chat-metadata update (rename / save toggle) from the API DTO while
 * keeping the loaded messages and pagination. The new chat carries the bumped
 * `version`, so the next send/hint/edit no longer uses a stale revision.
 */
export function applyChatMetadata(detail: ChatDetail, chat: Chat): ChatDetail {
  return { ...detail, chat };
}
