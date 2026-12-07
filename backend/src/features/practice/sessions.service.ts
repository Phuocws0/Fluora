import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../db/prisma.js";
import { HttpError } from "../../http/errors.js";
import { readBody, readInt, readText, validationError } from "../../http/validation.js";
import { TOOL_CONTENT, TOOL_CONTENT_VERSION, WRITING_SAMPLE, isToolId } from "./tool-content.js";
import { compareDictation } from "./dictation.js";

const missing = () => new HttpError(404, "NOT_FOUND", "Practice record not found.");
function normalize(text: string) { return text.normalize("NFKC").toLowerCase().trim().replace(/[.!?]+$/, "").replace(/\s+/g, " "); }

export function evaluateTool(toolId: string, value: unknown) {
  if (!isToolId(toolId)) throw missing();
  const body = readBody(value, ["mode", "text", "word", "tense", "subject", "answer", "groups", "items", "start", "end", "destination", "score"]);
  const mode = readText(body, "mode", { max: 30 });
  if (!(TOOL_CONTENT[toolId].modes as readonly string[]).includes(mode)) throw validationError("Unsupported mode for this tool.");
  const only = (keys: string[]) => readBody(body, ["mode", ...keys]);
  const checked = (correct: boolean, expected: string) => ({ source: "curated_comparison", correct, expected, score: correct ? 100 : 0 });
  if (toolId === "listening") {
    if (mode === "dictation" || mode === "gap") {
      only(["text"]);
      const text = readText(body, "text", { max: 1000 });
      const expected = mode === "dictation" ? TOOL_CONTENT.listening.transcript : "the";
      const compared = compareDictation(text, expected);
      return { ...checked(compared.correct, expected), comparison: compared.comparison };
    }
    if (mode === "pairs") {
      only(["word", "answer"]);
      const word = readText(body, "word", { max: 20 }), answer = readText(body, "answer", { max: 20 });
      if (![word, answer].every(v => TOOL_CONTENT.listening.pairs.some(pair => pair.word === v))) throw validationError("Choose a word from this minimal pair.");
      return checked(word === answer, word);
    }
    only([]); return { source: "playback", transcript: TOOL_CONTENT.listening.conversation, score: null };
  }
  if (toolId === "pronunciation") {
    only(["score", "text"]);
    return { source: "self_assessment", score: readInt(body, "score", { min: 0, max: 100 }), transcript: readText(body, "text", { max: 1000 }), recordingStorage: "device_only" };
  }
  if (toolId === "grammar") {
    if (mode === "reference") { only([]); return { source: "reference", score: null }; }
    only(["tense", "subject", "answer"]);
    const tense = readText(body, "tense", { max: 10 }), subject = readText(body, "subject", { max: 20 }), answer = readText(body, "answer", { max: 20 });
    if (tense !== "present" && tense !== "past") throw validationError("Choose present or past.");
    const forms: Readonly<Record<string, string>> = TOOL_CONTENT.grammar.forms[tense];
    if (!Object.hasOwn(forms, subject)) throw validationError("Unknown subject.");
    return checked(normalize(answer) === forms[subject], forms[subject]);
  }
  if (toolId === "word-map") {
    if (mode === "collocation") { only(["answer"]); return checked(readText(body, "answer", { max: 100 }) === "a decision", "a decision"); }
    if (mode === "sort") {
      only(["groups"]);
      const words = TOOL_CONTENT["word-map"].sorting;
      const groups = readBody(body.groups, words.map(w => w.word));
      const correct = words.map(w => readText(groups, w.word, { max: 20 }) === w.category).every(Boolean);
      return { source: "curated_comparison", correct, score: correct ? 100 : 0, expected: words };
    }
    only([]); return { source: "reference", score: null };
  }
  if (toolId === "city") {
    only(["destination"]);
    const destination = readText(body, "destination", { max: 30 });
    if (!(TOOL_CONTENT.city.places as readonly string[]).includes(destination)) throw validationError("Unknown destination.");
    return { source: "curated_diagram", destination, instructions: TOOL_CONTENT.city.instructions, score: null };
  }
  if (toolId === "cafe") {
    only(["items"]);
    const items = body.items;
    if (!Array.isArray(items) || !items.length || items.length > 4 || new Set(items).size !== items.length || !items.every(v => typeof v === "string" && TOOL_CONTENT.cafe.menu.some(item => item.name === v))) throw validationError("Choose 1–4 distinct menu items.");
    return { source: "curated_menu", items, total: TOOL_CONTENT.cafe.menu.filter(item => items.includes(item.name)).reduce((sum, item) => sum + item.price, 0), currency: TOOL_CONTENT.cafe.currency, score: null };
  }
  if (toolId === "transit") {
    only(["start", "end"]);
    const stops = TOOL_CONTENT.transit.stops;
    const start = readText(body, "start", { max: 30 }), end = readText(body, "end", { max: 30 });
    const a = stops.findIndex(stop => stop.name === start), b = stops.findIndex(stop => stop.name === end);
    if (a < 0 || b <= a) throw validationError("Choose a destination after the starting stop.");
    return { source: "curated_timetable", departure: stops[a], arrival: stops[b], score: null };
  }
  throw validationError("Use writing drafts and version-bound reviews for writing results.");
}

export async function createSession(userId: string, toolId: string, contentVersion: number, input: unknown) {
  if (contentVersion !== TOOL_CONTENT_VERSION) throw new HttpError(409, "CONTENT_VERSION_MISMATCH", "Reload the current tool content before submitting.");
  const result = evaluateTool(toolId, input);
  // Only validated input is persisted; no client-supplied score is treated as automatic grading.
  const data = readBody(input, ["mode", "text", "word", "tense", "subject", "answer", "groups", "items", "start", "end", "destination", "score"]);
  return { session: await prisma.practiceSession.create({ data: { userId, toolId, contentVersion, input: data as Prisma.InputJsonObject, result } }) };
}
export async function listSessions(userId: string, toolId?: string, mode?: string, rawVersion?: string) {
  const filtered = toolId !== undefined || mode !== undefined || rawVersion !== undefined;
  if (filtered && (!toolId || !isToolId(toolId) || !mode || !(TOOL_CONTENT[toolId].modes as readonly string[]).includes(mode) || !rawVersion || !/^[1-9]\d{0,5}$/.test(rawVersion) || Number(rawVersion) > 100000))
    throw validationError("Provide a valid toolId, mode and contentVersion together.");
  return { sessions: await prisma.practiceSession.findMany({ where: { userId, ...(filtered ? {toolId, contentVersion: Number(rawVersion), input: {path: ["mode"], equals: mode}} : {}) }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 }) };
}
export async function getSession(userId: string, id: string) {
  const session = await prisma.practiceSession.findFirst({ where: { id, userId } });
  if (!session) throw missing();
  return { session };
}
export async function deleteSession(userId: string, id: string) {
  if (!(await prisma.practiceSession.deleteMany({ where: { id, userId } })).count) throw missing();
  return { deleted: true };
}
export async function listDrafts(userId: string) {
  return { drafts: await prisma.writingDraft.findMany({ where: { userId }, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 100 }) };
}
export async function getDraft(userId: string, id: string) {
  const draft = await prisma.writingDraft.findFirst({ where: { id, userId }, include: { versions: { orderBy: { version: "asc" } } } });
  if (!draft) throw missing();
  return { draft };
}
export async function createDraft(userId: string, title: string, text: string, clientDraftId?: string) {
  const replay = async () => {
    const draft = await prisma.writingDraft.findUnique({ where: { id: clientDraftId! }, include: { versions: { orderBy: { version: "asc" } } } });
    if (!draft || draft.userId !== userId) throw missing();
    if (draft.version !== 1 || draft.title !== title || draft.versions[0]?.text !== text) throw new HttpError(409, "VERSION_CONFLICT", "This draft creation already has different content. Reload the account draft.");
    return { draft };
  };
  try { return { draft: await prisma.writingDraft.create({ data: { ...(clientDraftId ? { id: clientDraftId } : {}), userId, title, versions: { create: { text, version: 1 } } }, include: { versions: true } }) }; }
  catch (cause) { if (clientDraftId && typeof cause === "object" && cause !== null && "code" in cause && cause.code === "P2002") return replay(); throw cause; }
}
export async function reviseDraft(userId: string, id: string, expectedVersion: number, text: string, title?: string) {
  return prisma.$transaction(async tx => {
    const row = await tx.writingDraft.findFirst({ where: { id, userId } });
    if (!row) throw missing();
    const updated = await tx.writingDraft.updateMany({ where: { id, userId, version: expectedVersion }, data: { version: { increment: 1 }, ...(title ? { title } : {}) } });
    if (!updated.count) throw new HttpError(409, "VERSION_CONFLICT", "Reload the latest draft before saving a revision.");
    const version = await tx.writingVersion.create({ data: { draftId: id, version: expectedVersion + 1, text } });
    return { version };
  });
}
export async function reviewDraft(userId: string, id: string, version: number, input: unknown) {
  const body = readBody(input, ["source", "rubric"]);
  const source = readText(body, "source", { max: 30 });
  const row = await prisma.writingVersion.findFirst({ where: { draftId: id, version, draft: { userId } } });
  if (!row) throw missing();
  let review;
  if (source === "guided_sample") {
    readBody(body, ["source"]);
    if (row.text !== WRITING_SAMPLE.text) throw new HttpError(409, "SAMPLE_MISMATCH", "Guided annotations apply only to the exact sample text.");
    review = { source, contentVersion: TOOL_CONTENT_VERSION, version, annotations: WRITING_SAMPLE.annotations, revision: WRITING_SAMPLE.revision };
  } else if (source === "self_assessment") {
    const rubric = readBody(body.rubric, TOOL_CONTENT.writing.rubric);
    const ratings = Object.fromEntries(TOOL_CONTENT.writing.rubric.map(key => [key, readInt(rubric, key, { min: 0, max: 4 })]));
    review = { source, version, rubric: ratings, score: Object.values(ratings).reduce((sum, n) => sum + n, 0), maximum: 16 };
  } else throw validationError("Review source must be guided_sample or self_assessment.");
  // Keep the original review immutable. A guided review can have one separately
  // saved self-assessment on that same version, rather than inventing a new text.
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${row.id}, 0))`;
    const current = await tx.writingVersion.findFirst({ where: { id: row.id, draft: { userId } } });
    if (!current) throw missing();
    const guided = current.review && typeof current.review === "object" && !Array.isArray(current.review) && current.review.source === "guided_sample";
    const companion = source === "self_assessment" && guided;
    const result = await tx.writingVersion.updateMany({
      where: { id: row.id, ...(companion ? { selfAssessment: { equals: Prisma.DbNull } } : { review: { equals: Prisma.DbNull } }) },
      data: companion ? { selfAssessment: review } : { review },
    });
    if (!result.count) throw new HttpError(409, "ALREADY_REVIEWED", "This writing version already has this review. Save a new revision to assess it again.");
    return { review };
  });
}
export async function deleteDraft(userId: string, id: string) {
  if (!(await prisma.writingDraft.deleteMany({ where: { id, userId } })).count) throw missing();
  return { deleted: true };
}

export async function answerComprehension(userId: string, storyId: string, value: unknown) {
  const body = readBody(value, ["contentVersion", "questionIndex", "optionIndex", "paragraphIndex"]);
  const contentVersion = readInt(body, "contentVersion", { min: 1, max: 100000 });
  const questionIndex = readInt(body, "questionIndex", { min: 0, max: 100 });
  const optionIndex = readInt(body, "optionIndex", { min: 0, max: 100 });
  const paragraphIndex = readInt(body, "paragraphIndex", { min: 0, max: 1000 });
  const story = await prisma.story.findFirst({ where: { id: storyId, isPublished: true } });
  if (!story) throw missing();
  if (contentVersion !== story.contentVersion) throw new HttpError(409, "CONTENT_VERSION_MISMATCH", "Reload the current story.");
  const content = readBody(story.content, ["paragraphs", "body", "text", "challenge", "comprehension"]);
  const questions = content.comprehension, paragraphs = content.paragraphs;
  if (!Array.isArray(questions) || !Array.isArray(paragraphs) || !questions[questionIndex] || !paragraphs[paragraphIndex]) throw validationError("Question or paragraph is outside this story.");
  const question = readBody(questions[questionIndex], ["question", "options"]);
  if (!Array.isArray(question.options) || typeof question.options[optionIndex] !== "string") throw validationError("Unknown comprehension option.");
  if (!Array.isArray(story.assessment) || !story.assessment[questionIndex]) throw new HttpError(409, "CONTENT_UNAVAILABLE", "No assessment is published for this question.");
  const key = readBody(story.assessment[questionIndex], ["optionIndex", "evidenceParagraphs", "explanation"]);
  const answerCorrect = optionIndex === key.optionIndex;
  const evidenceCorrect = Array.isArray(key.evidenceParagraphs) && key.evidenceParagraphs.includes(paragraphIndex);
  const result = { source: "curated_comprehension", answerCorrect, evidenceCorrect, correct: answerCorrect && evidenceCorrect, explanation: readText(key, "explanation", { max: 1000 }), score: answerCorrect && evidenceCorrect ? 100 : 0 };
  return { session: await prisma.practiceSession.create({ data: { userId, toolId: `story:${storyId}`, contentVersion, input: { questionIndex, optionIndex, paragraphIndex }, result } }) };
}
