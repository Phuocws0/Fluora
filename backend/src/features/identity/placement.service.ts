import { prisma } from "../../db/prisma.js";
import { createHash, randomUUID } from "node:crypto";
import { HttpError } from "../../http/errors.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { PLACEMENT_QUESTIONS, PLACEMENT_SKILLS, PLACEMENT_VERSION, type PlacementSkill } from "./placement.questions.js";

export type PlacementAnswer = { questionId: string; optionId: string };
export type SkillScore = { skill: PlacementSkill; score: number; correct: number; total: number };
export type PlacementResult = { level: string; skillBaseline: SkillScore[] };

/** Public question bank; answer keys are removed. */
export function listQuestions() {
  return {
    version: PLACEMENT_VERSION,
    submissionId: randomUUID(),
    questions: PLACEMENT_QUESTIONS.map(({ answer: _answer, explanation: _explanation, ...question }) => question),
  };
}

export function isKnownAnswer(answer: PlacementAnswer): "ok" | "unknown_question" | "unknown_option" {
  const question = PLACEMENT_QUESTIONS.find((item) => item.id === answer.questionId);
  if (!question) return "unknown_question";
  return question.options.some((option) => option.id === answer.optionId) ? "ok" : "unknown_option";
}

function levelFor(percent: number): string {
  if (percent < 40) return "A1";
  if (percent < 60) return "A2";
  if (percent < 80) return "B1";
  return "B2";
}

/** Demo heuristic from the #3 plan: unanswered questions count as incorrect; the level caps at B2. */
export function score(answers: PlacementAnswer[]): PlacementResult {
  const chosen = new Map(answers.map((answer) => [answer.questionId, answer.optionId]));
  const skillBaseline = PLACEMENT_SKILLS.map((skill) => {
    const questions = PLACEMENT_QUESTIONS.filter((question) => question.skill === skill);
    const correct = questions.filter((question) => chosen.get(question.id) === question.answer).length;
    return { skill, score: Math.round((100 * correct) / questions.length), correct, total: questions.length };
  });
  const correct = skillBaseline.reduce((sum, item) => sum + item.correct, 0);
  return { level: levelFor((100 * correct) / PLACEMENT_QUESTIONS.length), skillBaseline };
}

export async function submitAttempt(userId: string | undefined, answers: PlacementAnswer[], submissionId?: string) {
  const result = score(answers);
  if (!userId) return { attemptId: null, ...result };

  const data = {
      userId,
      questionSetVersion: PLACEMENT_VERSION,
      answers: answers as Prisma.InputJsonValue,
      level: result.level,
      skillBaseline: result.skillBaseline as Prisma.InputJsonValue,
  };
  if (!submissionId) {
    const attempt = await prisma.placementAttempt.create({ data, select: { id: true } });
    return { attemptId: attempt.id, ...result };
  }

  // Account-scoped UUIDv8. The primary key also serializes concurrent retries.
  const hash = createHash("sha256").update(userId + "/" + submissionId.toLowerCase()).digest();
  hash[6] = (hash[6] & 0x0f) | 0x80;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.toString("hex", 0, 16);
  const id = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
  const inserted = await prisma.placementAttempt.createMany({ data: { ...data, id }, skipDuplicates: true });
  if (inserted.count) return { attemptId: id, ...result };

  const previous = await prisma.placementAttempt.findFirstOrThrow({ where: { id, userId } });
  const previousAnswers = previous.answers as PlacementAnswer[];
  if (previousAnswers.length !== answers.length || !answers.every(a =>
    previousAnswers.some(p => p.questionId === a.questionId && p.optionId === a.optionId))) {
    throw new HttpError(409, "PLACEMENT_CONFLICT", "This placement submission was already used with different answers.");
  }
  return { attemptId: id, level: previous.level, skillBaseline: parseSkillScores(previous.skillBaseline) };
}

export async function listAttempts(userId: string) {
  const attempts = await prisma.placementAttempt.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { id: true, level: true, skillBaseline: true, questionSetVersion: true, createdAt: true },
  });
  return { attempts };
}

function parseSkillScores(value: Prisma.JsonValue): SkillScore[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (item === null || typeof item !== "object" || Array.isArray(item)) return [];
    const { skill, score: points, correct, total } = item as Record<string, unknown>;
    if (typeof skill !== "string" || typeof points !== "number" || typeof correct !== "number" || typeof total !== "number") return [];
    return [{ skill: skill as PlacementSkill, score: points, correct, total }];
  });
}

/** Latest stored placement for the skill-baseline fallback (#27). */
export async function latestPlacementBaseline(userId: string): Promise<{ level: string; skills: SkillScore[] } | null> {
  const attempt = await prisma.placementAttempt.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { level: true, skillBaseline: true },
  });
  return attempt ? { level: attempt.level, skills: parseSkillScores(attempt.skillBaseline) } : null;
}
