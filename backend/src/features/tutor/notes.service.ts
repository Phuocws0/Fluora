import { prisma } from "../../db/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { HttpError } from "../../http/errors.js";
import { createdBefore, toPage, type PageQuery } from "../../http/pagination.js";
import { loadChat, purgeExpiredChats } from "./chats.service.js";

export type NoteInput = { chatId?: string; messageId?: string; sourceMessageVersion?: number; phrase: string; pattern: string; personalExample?: string | null };
export type NoteUpdate = { phrase?: string; pattern?: string; personalExample?: string | null };

const noteSelect = {
  id: true,
  phrase: true,
  pattern: true,
  personalExample: true,
  conversationId: true,
  messageId: true,
  sourceMessageVersion: true,
  message: { select: { version: true } },
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.TutorNoteSelect;

type NoteRow = Prisma.TutorNoteGetPayload<{ select: typeof noteSelect }>;

function toNote({ conversationId, message, ...note }: NoteRow) {
  return { ...note, chatId: conversationId, sourceChanged: message && note.sourceMessageVersion !== null ? message.version !== note.sourceMessageVersion : null };
}

function noteNotFound(): HttpError {
  return new HttpError(404, "NOT_FOUND", "Note not found.");
}

async function loadNote(userId: string, noteId: string): Promise<NoteRow> {
  const note = await prisma.tutorNote.findFirst({ where: { id: noteId, userId }, select: noteSelect });
  if (!note) throw noteNotFound();
  return note;
}

export async function listNotes(userId: string, page: PageQuery) {
  await purgeExpiredChats(userId);
  const rows = await prisma.tutorNote.findMany({
    where: { userId, ...createdBefore(page) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: page.limit + 1,
    select: noteSelect,
  });
  const result = toPage(rows, page);
  return { notes: result.items.map(toNote), nextBefore: result.nextBefore, nextCursor: result.nextCursor };
}

export async function createNote(userId: string, input: NoteInput) {
  await purgeExpiredChats(userId);
  const { chatId, messageId, sourceMessageVersion, ...fields } = input;
  if (messageId && !chatId) throw new HttpError(400, "VALIDATION_ERROR", "chatId is required when messageId is given.");
  if (sourceMessageVersion !== undefined && !messageId) throw new HttpError(400, "VALIDATION_ERROR", "messageId is required for a source version.");
  if (chatId) await loadChat(userId, chatId);
  const note = await prisma.$transaction(async tx => {
    if (chatId) {
      await tx.$queryRaw`SELECT id FROM tutor_conversations WHERE id = ${chatId}::uuid FOR UPDATE`;
      if (!(await tx.tutorConversation.findFirst({ where: { id: chatId, userId }, select: { id: true } }))) throw new HttpError(404, "NOT_FOUND", "Chat not found.");
    }
    const message = messageId ? await tx.tutorMessage.findFirst({ where: { id: messageId, conversationId: chatId }, select: { version: true } }) : null;
    if (messageId && !message) throw new HttpError(404, "NOT_FOUND", "Message not found.");
    if (sourceMessageVersion !== undefined && message?.version !== sourceMessageVersion) throw new HttpError(409, "TUTOR_SOURCE_CHANGED", "This reply changed. Refresh it before saving a note.");
    return tx.tutorNote.create({
      data: { userId, ...fields, conversationId: chatId ?? null, messageId: messageId ?? null, sourceMessageVersion: message?.version ?? null },
      select: noteSelect,
    });
  });
  return { note: toNote(note) };
}

export async function getNote(userId: string, noteId: string) {
  await purgeExpiredChats(userId);
  return { note: toNote(await loadNote(userId, noteId)) };
}

export async function getNoteSource(userId: string, noteId: string) {
  await purgeExpiredChats(userId);
  const note = await prisma.tutorNote.findFirst({
    where: { id: noteId, userId, message: { conversation: { userId } } },
    select: {
      conversationId: true, sourceMessageVersion: true,
      message: { select: { id: true, body: true, version: true, conversationId: true } },
    },
  });
  if (!note?.message || note.conversationId !== note.message.conversationId) {
    throw new HttpError(404, "NOT_FOUND", "The original message is no longer available.");
  }
  const { id, body, version } = note.message;
  return { source: { id, content: body, version },
    sourceChanged: note.sourceMessageVersion !== null && note.sourceMessageVersion !== version };
}

export async function updateNote(userId: string, noteId: string, input: NoteUpdate) {
  await loadNote(userId, noteId);
  const note = await prisma.tutorNote.update({ where: { id: noteId }, data: input, select: noteSelect });
  return { note: toNote(note) };
}

export async function deleteNote(userId: string, noteId: string) {
  const result = await prisma.tutorNote.deleteMany({ where: { id: noteId, userId } });
  if (result.count === 0) throw noteNotFound();
  return { deleted: true };
}
