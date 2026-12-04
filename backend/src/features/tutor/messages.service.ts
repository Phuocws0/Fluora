import { createHash } from "node:crypto";
import { prisma } from "../../db/prisma.js";
import { isMissingRecord } from "../../db/prisma-errors.js";
import { Prisma } from "../../generated/prisma/client.js";
import { HttpError } from "../../http/errors.js";
import { DEFAULT_CHAT_TITLE, assertVersion, chatNotFound, chatSelect, claimChatVersion, loadChat, messageSelect, purgeExpiredChats, toChat, toMessage, type ChatRow } from "./chats.service.js";
import { assertContextAllowed, parseStoredContext, resolveContext, type ContextInput } from "./context.js";
import { assertSamePolicy, lockPolicy, tutorPolicy } from "./consent.js";
import { askTutor, type TutorReply } from "./provider/provider.js";
import { findTurn, parseTurns, type RolePlayTurn } from "./role-play.js";

const HISTORY_LIMIT = 10;
const completedError = () => new HttpError(409, "ROLE_PLAY_COMPLETED", "This role-play is finished. Start a new one to practise again.");
const intentConflict = () => new HttpError(409, "IDEMPOTENCY_CONFLICT", "This request key was already used for another tutor message.");
const removedIntent = () => new HttpError(409, "TUTOR_INTENT_CHANGED", "This message was changed or removed. Refresh the conversation.");
const chatTurns = (chat: ChatRow) => chat.scenario ? parseTurns(chat.scenario.turns) : null;

type TurnPlan = { turn: RolePlayTurn; nextTurnKey: string | null; completed: boolean };
function planTurn(turn: RolePlayTurn, reply: TutorReply): TurnPlan {
  const choice = reply.choiceKey ? turn.choices.find(item => item.key === reply.choiceKey) : undefined;
  return choice ? { turn, nextTurnKey: choice.next, completed: choice.next === null } : { turn, nextTurnKey: turn.key, completed: false };
}
const feedbackJson = (reply: TutorReply) => reply.feedback ? reply.feedback as Prisma.InputJsonObject : Prisma.DbNull;
const contextJson = (context: ContextInput | null) => context ? context as Prisma.InputJsonObject : Prisma.DbNull;
function provenance(reply: TutorReply, context: ContextInput | null) {
  return { source: reply.source ?? "local_rules", contextKind: context?.kind ?? "question", rubricVersion: reply.feedback?.rubricVersion ?? null };
}
function turnUpdate(plan: TurnPlan | null) {
  return plan ? { currentTurnKey: plan.nextTurnKey, status: plan.completed ? "completed" : "active" } : {};
}
function resultOf(userMessage: Prisma.TutorMessageGetPayload<{ select: typeof messageSelect }>, tutorMessage: Prisma.TutorMessageGetPayload<{ select: typeof messageSelect }>, chat: ChatRow) {
  const dto = toChat(chat);
  return { userMessage: toMessage(userMessage), tutorMessage: toMessage(tutorMessage), feedback: toMessage(tutorMessage).feedback, nextTurn: dto.currentTurn, chat: dto };
}
async function writeOrNotFound<T>(write: () => Promise<T>): Promise<T> {
  try { return await write(); } catch (error) {
    if (isMissingRecord(error) || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003")) throw chatNotFound();
    throw error;
  }
}

async function askForChat(chat: ChatRow, userId: string, message: string, context: ContextInput | null, before?: Date, answeredTurnKey?: string | null) {
  const policy = await tutorPolicy(userId);
  const turns = chatTurns(chat);
  const turnKey = answeredTurnKey ?? chat.currentTurnKey;
  const turn = chat.kind === "role_play" && !context && turns && turnKey ? findTurn(turns, turnKey) : null;
  const resolved = await resolveContext(userId, { id: chat.id, turns }, context);
  const rows = policy.useChatsForPersonalization ? await prisma.tutorMessage.findMany({
    where: { conversationId: chat.id, ...(before ? { createdAt: { lt: before } } : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: HISTORY_LIMIT, select: { role: true, body: true },
  }) : [];
  // Re-read immediately before outbound; completion is checked again under a settings lock.
  assertSamePolicy(policy, await tutorPolicy(userId));
  const reply = await askTutor({
    mode: turn ? "role_play" : context?.kind === "explain" ? "explain" : "chat", message,
    history: rows.reverse().map(row => ({ role: row.role === "tutor" ? "tutor" : "learner", body: row.body })),
    context: resolved, personalDetails: policy.details,
    rolePlay: turn && turns && chat.scenario ? { turn, turns, closingLine: chat.scenario.closingLine } : null,
  });
  if (reply.feedback && turn) reply.feedback = {
    ...reply.feedback, source: "curated_roleplay", rubricVersion: "roleplay-v1",
    criterion: reply.feedback.verdict === "correct" ? "exact_choice" : reply.feedback.verdict === "almost" ? "keyword_match" : "no_match",
    referenceId: chat.scenario!.id, turnKey: turn.key,
  };
  else if (reply.feedback && context?.kind === "mistake") reply.feedback = {
    ...reply.feedback, source: "submitted_answer", rubricVersion: "exercise-result-v1", criterion: "recorded_answer_result", referenceId: context.answerId,
  };
  return { reply, plan: turn ? planTurn(turn, reply) : null, policy };
}

// A completed intent is replayable without calling the provider. Deletion leaves a tombstone.
async function replay(userId: string, chat: ChatRow, key: string | undefined, hash: string) {
  if (!key) return null;
  const intent = await prisma.tutorSendIntent.findUnique({
    where: { conversationId_clientMutationId: { conversationId: chat.id, clientMutationId: key } },
    include: { message: { select: { ...messageSelect, reply: { select: messageSelect } } } },
  });
  if (!intent) return null;
  if (intent.requestHash !== hash) throw intentConflict();
  if (!intent.message?.reply || intent.message.version !== 1) throw removedIntent();
  const current = await loadChat(userId, chat.id);
  const { reply, ...learner } = intent.message;
  return { ...resultOf(learner, reply, current), replayed: true };
}
export async function sendMessage(userId: string, chatId: string, input: { message: string; context: ContextInput | null; clientMutationId?: string; expectedVersion?: number }) {
  await purgeExpiredChats(userId);
  const chat = await loadChat(userId, chatId);
  assertContextAllowed(chat.kind, input.context);
  const hash = createHash("sha256").update(JSON.stringify([input.message, input.context?.kind ?? null, input.context?.exerciseId ?? null, input.context?.answerId ?? null, input.context?.messageId ?? null])).digest("hex");
  const prior = await replay(userId, chat, input.clientMutationId, hash);
  if (prior) return prior;
  assertVersion(chat, input.expectedVersion);
  if (chat.kind === "role_play" && !input.context && chat.status !== "active") throw completedError();
  const { reply, plan, policy } = await askForChat(chat, userId, input.message, input.context);
  try {
    return await writeOrNotFound(() => prisma.$transaction(async tx => {
      assertSamePolicy(policy, await lockPolicy(tx, userId));
      const last = await tx.tutorMessage.findFirst({ where: { conversationId: chat.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { createdAt: true } });
      const now = Math.max(Date.now(), (last?.createdAt.getTime() ?? 0) + 1);
      await claimChatVersion(tx, chat, userId, {
        ...turnUpdate(plan), lastActivityAt: new Date(now + 1),
        ...(chat.kind === "chat" && chat._count.messages === 0 && chat.title === DEFAULT_CHAT_TITLE ? { title: input.message.slice(0, 60) } : {}),
      });
      const userMessage = await tx.tutorMessage.create({ data: { conversationId: chat.id, role: "learner", body: input.message, context: contextJson(input.context), turnKey: plan?.turn.key ?? null, createdAt: new Date(now) }, select: messageSelect });
      const tutorMessage = await tx.tutorMessage.create({ data: { conversationId: chat.id, role: "tutor", body: reply.body, feedback: feedbackJson(reply), provenance: provenance(reply, input.context), turnKey: plan ? plan.nextTurnKey ?? plan.turn.key : null, replyToId: userMessage.id, createdAt: new Date(now + 1) }, select: messageSelect });
      if (input.clientMutationId) await tx.tutorSendIntent.create({ data: { conversationId: chat.id, clientMutationId: input.clientMutationId, requestHash: hash, messageId: userMessage.id } });
      return { ...resultOf(userMessage, tutorMessage, await tx.tutorConversation.findUniqueOrThrow({ where: { id: chat.id }, select: chatSelect })), replayed: false };
    }));
  } catch (error) {
    if (error instanceof HttpError && error.code === "TURN_CHANGED") {
      const raced = await replay(userId, chat, input.clientMutationId, hash);
      if (raced) return raced;
    }
    throw error;
  }
}

async function loadEditableMessage(chat: ChatRow, messageId: string) {
  const message = await prisma.tutorMessage.findFirst({ where: { id: messageId, conversationId: chat.id }, select: { id: true, role: true, context: true, turnKey: true, createdAt: true, version: true, reply: { select: { id: true } } } });
  if (!message) throw new HttpError(404, "NOT_FOUND", "Message not found.");
  if (message.role !== "learner") throw new HttpError(403, "LEARNER_MESSAGES_ONLY", "Only your own messages can be edited or deleted; Flo's replies follow them.");
  if (chat.kind === "role_play") {
    const latest = await prisma.tutorMessage.findFirst({ where: { conversationId: chat.id, role: "learner" }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { id: true } });
    if (latest?.id !== message.id) throw new HttpError(409, "NOT_LATEST_TURN", "In a role-play, only your latest reply can be changed.");
  }
  return message;
}

export async function updateMessage(userId: string, chatId: string, messageId: string, input: { message: string; expectedVersion?: number }) {
  await purgeExpiredChats(userId);
  const chat = await loadChat(userId, chatId);
  assertVersion(chat, input.expectedVersion);
  const message = await loadEditableMessage(chat, messageId);
  const context = parseStoredContext(message.context);
  const { reply, plan, policy } = await askForChat(chat, userId, input.message, context, message.createdAt, message.turnKey);
  return writeOrNotFound(() => prisma.$transaction(async tx => {
    assertSamePolicy(policy, await lockPolicy(tx, userId));
    await claimChatVersion(tx, chat, userId, turnUpdate(plan));
    const userMessage = await tx.tutorMessage.update({ where: { id: message.id }, data: { body: input.message, editedAt: new Date(), version: { increment: 1 } }, select: messageSelect });
    const data = { body: reply.body, feedback: feedbackJson(reply), provenance: provenance(reply, context), turnKey: plan ? plan.nextTurnKey ?? plan.turn.key : null };
    const tutorMessage = message.reply
      ? await tx.tutorMessage.update({ where: { id: message.reply.id }, data: { ...data, version: { increment: 1 }, editedAt: new Date() }, select: messageSelect })
      : await tx.tutorMessage.create({ data: { ...data, conversationId: chat.id, role: "tutor", replyToId: message.id, createdAt: new Date(message.createdAt.getTime() + 1) }, select: messageSelect });
    return resultOf(userMessage, tutorMessage, await tx.tutorConversation.findUniqueOrThrow({ where: { id: chat.id }, select: chatSelect }));
  }));
}

export async function deleteMessage(userId: string, chatId: string, messageId: string, expectedVersion?: number) {
  await purgeExpiredChats(userId);
  const chat = await loadChat(userId, chatId);
  assertVersion(chat, expectedVersion);
  const message = await loadEditableMessage(chat, messageId);
  await writeOrNotFound(() => prisma.$transaction(async tx => {
    // Claim first, so latest-turn checks cannot race a concurrent append/edit.
    await claimChatVersion(tx, chat, userId, chat.kind === "role_play" && message.turnKey ? { currentTurnKey: message.turnKey, status: "active" } : {});
    await tx.tutorMessage.delete({ where: { id: message.id } });
  }));
  return { deleted: true };
}

export async function getHint(userId: string, chatId: string, step: number) {
  await purgeExpiredChats(userId);
  const chat = await loadChat(userId, chatId);
  const turns = chatTurns(chat);
  if (chat.kind !== "role_play" || !turns) throw new HttpError(409, "NOT_ROLE_PLAY", "Hints here are for role-plays. Use the lesson hint button for exercises.");
  if (chat.status !== "active" || !chat.currentTurnKey) throw completedError();
  const turn = findTurn(turns, chat.currentTurnKey);
  return { step, text: turn.hints[step - 1], lastStep: step === turn.hints.length, turnKey: turn.key, chatVersion: chat.version, source: "curated_roleplay", rubricVersion: "roleplay-v1" };
}
