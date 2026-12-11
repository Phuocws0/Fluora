import { REFERENCE_VOCABULARY } from "./reference-vocabulary.js";
import { TOOL_REFERENCE_VOCABULARY } from "./tool-dictionary.js";
import { createHash } from "node:crypto";
import { ActivityError } from "../activity/activity.service.js";
import { prisma } from "../../db/prisma.js";
import { misconceptionRows, setMisconceptionDismissed } from "../activity/insights.service.js";

import { TOOL_CONTENT, TOOL_CONTENT_VERSION, isToolId } from "./tool-content.js";

type MistakeRow = Awaited<ReturnType<typeof misconceptionRows>>[number];
const recallInclude = { outcomes: { orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }], take: 3, select: { correct: true, createdAt: true } }, _count: { select: { outcomes: true } } };
function withRecall<T extends { outcomes: Array<{ correct: boolean; createdAt: Date }>; _count: { outcomes: number } }>(item: T) {
  const { outcomes, _count, ...details } = item;
  return { ...details, recall: { attempts: _count.outcomes, lastCorrect: outcomes[0]?.correct ?? null, lastReviewedAt: outcomes[0]?.createdAt ?? null, rememberedStreak: outcomes.findIndex(outcome => !outcome.correct) === -1 ? outcomes.length : outcomes.findIndex(outcome => !outcome.correct) } };
}

function asMistakeReview(userId: string, row: MistakeRow, nextReviewAt = new Date()) {
  return {
    id: row.exerciseId,
    userId,
    sourceExerciseId: row.exerciseId,
    front: row.prompt,
    back: row.explanation ?? `Review ${row.lesson.title}.`,
    kind: "mistake",
    mistakeCount: row.mistakeCount,
    dismissed: row.dismissed,
    nextReviewAt,
  };
}

export async function listSets(userId: string) {
  return { sets: await prisma.vocabularySet.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, include: { _count: { select: { cards: true } } } }) };
}

export async function createSet(userId: string, name: string) {
  return { set: await prisma.vocabularySet.create({ data: { userId, name } }) };
}

export async function getSet(userId: string, id: string) {
  const set = await prisma.vocabularySet.findFirst({ where: { id, userId }, include: { cards: { orderBy: { createdAt: "asc" } } } });
  if (!set) return null;
  const { cards, ...details } = set;
  return { set: details, cards };
}

export async function updateSet(userId: string, id: string, name: string) {
  const result = await prisma.vocabularySet.updateMany({ where: { id, userId }, data: { name } });
  return result.count ? { set: await prisma.vocabularySet.findUniqueOrThrow({ where: { id } }) } : null;
}

export async function deleteSet(userId: string, id: string) {
  const result = await prisma.vocabularySet.deleteMany({ where: { id, userId } });
  return result.count ? { deleted: true } : null;
}

export async function listCards(userId: string, setId: string) {
  const set = await prisma.vocabularySet.findFirst({ where: { id: setId, userId } });
  if (!set) return null;
  return { cards: await prisma.vocabularyCard.findMany({ where: { setId }, orderBy: { createdAt: "asc" } }) };
}

export async function createCard(userId: string, setId: string, input: { front: string; back: string; tag?: string; example?: string }) {
  const set = await prisma.vocabularySet.findFirst({ where: { id: setId, userId } });
  return set ? { card: await prisma.vocabularyCard.create({ data: { setId, ...input } }) } : null;
}

export async function getCard(userId: string, id: string) {
  const card = await prisma.vocabularyCard.findFirst({ where: { id, set: { is: { userId } } } });
  return card ? { card } : null;
}

export async function updateCard(userId: string, id: string, input: { front?: string; back?: string; tag?: string | null; example?: string | null }) {
  const result = await prisma.vocabularyCard.updateMany({ where: { id, set: { is: { userId } } }, data: input });
  return result.count ? { card: await prisma.vocabularyCard.findUniqueOrThrow({ where: { id } }) } : null;
}

export async function deleteCard(userId: string, id: string) {
  const result = await prisma.vocabularyCard.deleteMany({ where: { id, set: { is: { userId } } } });
  return result.count ? { deleted: true } : null;
}

export async function listStories() {
  return { stories: await prisma.story.findMany({ where: { isPublished: true }, orderBy: { title: "asc" }, select: { id: true, slug: true, title: true, kind: true } }) };
}

export async function getStory(id: string) {
  const story = await prisma.story.findFirst({ where: { id, isPublished: true }, select: { id: true, slug: true, title: true, kind: true, content: true, contentVersion: true, updatedAt: true, assessment: true } });
  if (!story) return null;
  const { assessment, ...published } = story;
  const gradedQuestions = Array.isArray(assessment) ? assessment.flatMap((key, index) => key ? [index] : []) : [];
  return { story: { ...published, gradedQuestions } };
}

export async function getReadingProgress(userId: string, storyId: string) {
  const story = await prisma.story.findFirst({ where: { id: storyId, isPublished: true }, select: { id: true } });
  if (!story) return null;
  return { progress: await prisma.readingProgress.findUnique({ where: { userId_storyId: { userId, storyId } } }) };
}

export type ReadingCondition = { contentVersion: number; expectedUpdatedAt: string | null };

export async function changeReadingProgress(userId: string, storyId: string, change: { position: number; completed?: boolean } | null, condition?: ReadingCondition) {
  return prisma.$transaction(async tx => {
    // Serialize progress changes with story publication and concurrent saves, including the first insert.
    const [story] = await tx.$queryRaw<{ contentVersion: number }[]>`
      SELECT "contentVersion" FROM stories WHERE id = ${storyId}::uuid AND "isPublished" FOR UPDATE`;
    if (!story) return null;
    if (condition && story.contentVersion !== condition.contentVersion) {
      throw new ActivityError(409, "CONTENT_VERSION_MISMATCH", "The story changed. Reopen the current version.");
    }
    const where = { userId_storyId: { userId, storyId } };
    const previous = await tx.readingProgress.findUnique({ where });
    if (condition && condition.expectedUpdatedAt !== (previous?.updatedAt.toISOString() ?? null)) {
      // A client may retry after a committed response was lost.
      if (!change && !previous) return { deleted: true };
      if (change && previous?.contentVersion === story.contentVersion && previous.position === change.position && previous.completed === change.completed) return { progress: previous };
      throw new ActivityError(409, "READING_PROGRESS_CONFLICT", "Your saved position changed on another device.");
    }
    if (!change) {
      await tx.readingProgress.deleteMany({ where: { userId, storyId } });
      return { deleted: true };
    }
    const updatedAt = new Date(Math.max(Date.now(), (previous?.updatedAt.getTime() ?? 0) + 1));
    const data = { ...change, contentVersion: story.contentVersion, updatedAt };
    const progress = await tx.readingProgress.upsert({ where, create: { userId, storyId, ...data }, update: data });
    return { progress };
  });
}

export async function listBookmarks(userId: string) {
  const bookmarks = await prisma.bookmark.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  const progress = await prisma.readingProgress.findMany({ where: { userId, storyId: { in: bookmarks.filter(mark => mark.targetType === "story").map(mark => mark.targetId) } }, select: { storyId: true, position: true, completed: true } });
  return { bookmarks: bookmarks.map(mark => ({ ...mark, readingProgress: mark.targetType === "story" ? progress.find(row => row.storyId === mark.targetId) ?? null : null })) };
}

export async function createBookmark(userId: string, targetType: "story" | "word", targetId: string) {
  if (targetType === "story") {
    const story = await prisma.story.findFirst({ where: { id: targetId, isPublished: true }, select: { id: true } });
    if (!story) return null;
  } else if (!dictionary.some((item) => item.word === targetId)) {
    return null;
  }
  const bookmark = await prisma.bookmark.create({ data: { userId, targetType, targetId } });
  return { bookmark };
}

export async function updateBookmark(userId: string, id: string, input: { note?: string | null; tag?: string | null }) {
  const result = await prisma.bookmark.updateMany({ where: { id, userId }, data: input });
  return result.count ? { bookmark: await prisma.bookmark.findUniqueOrThrow({ where: { id } }) } : null;
}

export async function deleteBookmark(userId: string, id: string) {
  const result = await prisma.bookmark.deleteMany({ where: { id, userId } });
  return result.count ? { deleted: true } : null;
}

const tools = [
  { id: "listening", title: "Listening practice", kind: "audio" },
  { id: "pronunciation", title: "Pronunciation practice", kind: "speaking" },
  { id: "writing", title: "Writing practice", kind: "writing" },
  { id: "grammar", title: "Grammar reference", kind: "reference" },
  { id: "word-map", title: "Word map", kind: "vocabulary" },
  { id: "city", title: "City directions", kind: "mission" },
  { id: "cafe", title: "Café ordering", kind: "mission" },
  { id: "transit", title: "Transit planning", kind: "mission" },
];

const dictionary = [...REFERENCE_VOCABULARY.map(({ word, definition, example }) => ({ word, definition, example })), ...TOOL_REFERENCE_VOCABULARY];

export function listTools() { return { tools }; }
export function getTool(toolId: string) {
  const tool = tools.find((entry) => entry.id === toolId);
  return tool && isToolId(toolId) ? { tool: { ...tool, contentVersion: TOOL_CONTENT_VERSION, content: TOOL_CONTENT[toolId], storage: { reference: "offline_snapshot", results: "account_server", recordings: "device_only" } } } : null;
}
export function lookupWord(query: string) {
  const entry = dictionary.find((item) => item.word === query.toLowerCase());
  return entry ? { entry } : null;
}

export async function getPractice(userId: string) {
  const [review, story] = await Promise.all([
    listReviewItems(userId),
    prisma.story.findFirst({ where: { isPublished: true }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
  ]);
  const reviewSuggestion = review.items[0]
    ? { kind: review.items[0].kind === "mistake" ? "mistake-review" : "vocabulary-review", id: review.items[0].id, title: review.items[0].front }
    : null;
  return {
    reviewDueCount: review.items.length,
    suggestions: [
      ...(reviewSuggestion ? [reviewSuggestion] : []),
      ...(story ? [{ kind: "story", id: story.id, title: story.title }] : []),
    ],
  };
}

export async function listReviewItems(userId: string, kind?: string, includeScheduled = false) {
  const now = new Date();
  const [customItems, rows] = await Promise.all([
    kind === "mistake" ? [] : prisma.reviewItem.findMany({ where: { userId, kind: "custom", ...(includeScheduled ? {} : { nextReviewAt: { lte: now } }) }, orderBy: { nextReviewAt: "asc" }, include: recallInclude }),
    kind === "custom" ? [] : misconceptionRows(userId),
  ]);
  const activeMistakes = rows.filter((row) => !row.dismissed);
  const savedMistakes = activeMistakes.length
    ? await prisma.reviewItem.findMany({
      where: { userId, kind: "mistake", sourceExerciseId: { in: activeMistakes.map((row) => row.exerciseId) } },
      include: recallInclude,
    })
    : [];
  const savedByExercise = new Map(savedMistakes.map((item) => [item.sourceExerciseId, item]));
  const mistakeItems = activeMistakes
    .filter((row) => includeScheduled || !savedByExercise.has(row.exerciseId) || savedByExercise.get(row.exerciseId)!.nextReviewAt <= now)
    .map((row) => {
      const saved = savedByExercise.get(row.exerciseId);
      return { ...asMistakeReview(userId, row, saved?.nextReviewAt ?? now), recall: saved ? withRecall(saved).recall : { attempts: 0, lastCorrect: null, lastReviewedAt: null } };
    });
  return { items: [...customItems.map(item => withRecall(item)), ...mistakeItems].sort((left, right) => left.nextReviewAt.getTime() - right.nextReviewAt.getTime()) };
}
export async function getReviewItem(userId: string, id: string) {
  const item = await prisma.reviewItem.findFirst({ where: { id, userId, kind: "custom" } });
  if (item) return { item };
  const mistake = (await misconceptionRows(userId)).find((row) => row.exerciseId === id && !row.dismissed);
  if (!mistake) return null;
  const saved = await prisma.reviewItem.findFirst({ where: { userId, kind: "mistake", sourceExerciseId: id }, select: { nextReviewAt: true } });
  return { item: asMistakeReview(userId, mistake, saved?.nextReviewAt ?? new Date()) };
}
export async function createReviewItem(userId: string, input: { front: string; back: string; kind: string }) {
  return { item: await prisma.reviewItem.create({ data: { userId, ...input } }) };
}
export async function updateReviewItem(userId: string, id: string, input: { front?: string; back?: string } | { dismissed: boolean }) {
  if ("dismissed" in input) {
    const result = await setMisconceptionDismissed(userId, id, input.dismissed);
    const saved = await prisma.reviewItem.findFirst({ where: { userId, kind: "mistake", sourceExerciseId: id }, select: { nextReviewAt: true } });
    return { item: asMistakeReview(userId, result.item, saved?.nextReviewAt ?? new Date()) };
  }
  const result = await prisma.reviewItem.updateMany({ where: { id, userId, kind: "custom" }, data: input });
  return result.count ? { item: await prisma.reviewItem.findUniqueOrThrow({ where: { id } }) } : null;
}
export async function deleteReviewItem(userId: string, id: string) {
  const result = await prisma.reviewItem.deleteMany({ where: { id, userId, kind: "custom" } });
  if (result.count) return { deleted: true };
  const mistake = (await misconceptionRows(userId)).find((row) => row.exerciseId === id && !row.dismissed);
  if (!mistake) return null;
  await setMisconceptionDismissed(userId, id, true);
  return { deleted: true };
}
export async function answerReviewItem(userId: string, id: string, correct: boolean, clientMutationId?: string) {
  let item = await prisma.reviewItem.findFirst({ where: { id, userId, kind: "custom" } });
  if (!item) {
    const mistake = (await misconceptionRows(userId)).find((row) => row.exerciseId === id && !row.dismissed);
    if (!mistake) return null;
    item = await prisma.reviewItem.upsert({
      where: { userId_sourceExerciseId: { userId, sourceExerciseId: id } },
      create: { userId, sourceExerciseId: id, front: mistake.prompt, back: mistake.explanation ?? `Review ${mistake.lesson.title}.`, kind: "mistake" },
      update: { front: mistake.prompt, back: mistake.explanation ?? `Review ${mistake.lesson.title}.` },
    });
  }
  const itemId = item.id;
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${itemId}, 0))`;
    if (clientMutationId) {
      const prior = await tx.reviewOutcome.findUnique({ where: { itemId_clientMutationId: { itemId, clientMutationId } } });
      if (prior) {
        if (prior.correct !== correct) throw new ActivityError(409, "CONFLICT", "Retry the original recall result or start a new review.");
        return { result: { correct: prior.correct }, nextReviewAt: prior.nextReviewAt };
      }
    }
    const nextReviewAt = new Date(Date.now() + (correct ? 24 * 60 : 10) * 60 * 1000);
    await tx.reviewOutcome.create({ data: { itemId, correct, nextReviewAt, clientMutationId } });
    await tx.reviewItem.update({ where: { id: itemId }, data: { nextReviewAt } });
    return { result: { correct }, nextReviewAt };
  });
}

export async function importCards(userId: string, setId: string, rows: Array<{ front: string; back: string; tag?: string; example?: string }>, clientMutationId?: string) {
  const requestHash = createHash("sha256").update(JSON.stringify([setId, rows])).digest("hex");
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId + ":vocabulary-import"}, 0))`;
    const set = await tx.vocabularySet.findFirst({ where: { id: setId, userId } });
    if (!set) return null;
    if (clientMutationId) {
      const prior = await tx.vocabularyImportIntent.findUnique({ where: { userId_clientMutationId: { userId, clientMutationId } } });
      if (prior) {
        if (prior.requestHash !== requestHash) throw new ActivityError(409, "CONFLICT", "This import attempt already belongs to a different selection.");
        const cards = await tx.vocabularyCard.findMany({ where: { id: { in: prior.cardIds }, setId } });
        return { importedCount: prior.cardIds.length, cards, replayed: true };
      }
    }
    const cards = [];
    for (const row of rows) cards.push(await tx.vocabularyCard.create({ data: { setId, ...row } }));
    if (clientMutationId) await tx.vocabularyImportIntent.create({ data: { userId, setId, clientMutationId, requestHash, cardIds: cards.map(card => card.id) } });
    return { importedCount: cards.length, cards, replayed: false };
  });
}
