import { prisma } from "../../db/prisma.js";
import { validationError } from "../../http/validation.js";

function dateKey(value: Date) { return value.toISOString().slice(0, 10); }
export function calendarRange(end?: string, rawDays?: string) {
  const days = rawDays === undefined ? 91 : Number(rawDays);
  if (!Number.isInteger(days) || days < 1 || days > 366) throw validationError("days must be between 1 and 366.");
  const last = end === undefined ? new Date() : new Date(`${end}T00:00:00.000Z`);
  if (Number.isNaN(last.getTime()) || (end !== undefined && (!/^\d{4}-\d{2}-\d{2}$/.test(end) || dateKey(last) !== end))) throw validationError("end must be a valid YYYY-MM-DD UTC date.");
  last.setUTCHours(0, 0, 0, 0);
  const start = new Date(last); start.setUTCDate(start.getUTCDate() - days + 1);
  const until = new Date(last); until.setUTCDate(until.getUTCDate() + 1);
  return { start, until, days };
}

export async function calendar(userId: string, end?: string, rawDays?: string) {
  const { start, until, days: length } = calendarRange(end, rawDays);
  const window = { gte: start, lt: until };
  const [completions, answers, reviews, reading] = await Promise.all([
    prisma.lessonCompletion.findMany({ where: { userId, completedAt: window }, select: { completedAt: true, xpEarned: true } }),
    prisma.userAnswer.findMany({ where: { userId, createdAt: window }, select: { createdAt: true } }),
    prisma.reviewOutcome.findMany({ where: { item: { userId }, createdAt: window }, select: { createdAt: true } }),
    prisma.readingProgress.findMany({ where: { userId, completed: true, updatedAt: window }, select: { updatedAt: true } }),
  ]);
  const days = Array.from({ length }, (_, index) => {
    const date = new Date(start); date.setUTCDate(date.getUTCDate() + index);
    return { date: dateKey(date), completedLessons: 0, xp: 0, answers: 0, reviews: 0, storiesCompleted: 0, studyMinutes: null };
  });
  const byDate = new Map(days.map(row => [row.date, row]));
  for (const row of completions) { const day = byDate.get(dateKey(row.completedAt))!; day.completedLessons++; day.xp += row.xpEarned; }
  for (const row of answers) byDate.get(dateKey(row.createdAt))!.answers++;
  for (const row of reviews) byDate.get(dateKey(row.createdAt))!.reviews++;
  for (const row of reading) byDate.get(dateKey(row.updatedAt))!.storiesCompleted++;
  return { timezone: "UTC", startsAt: start, endsAt: until, days, source: "persisted_activity", durationSource: null };
}
