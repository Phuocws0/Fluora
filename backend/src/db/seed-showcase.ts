import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "./prisma.js";
import { REFERENCE_VOCABULARY } from "../features/practice/reference-vocabulary.js";
import { TOOL_CONTENT, TOOL_CONTENT_VERSION } from "../features/practice/tool-content.js";
import { evaluateTool } from "../features/practice/sessions.service.js";

/** Additive fixtures for the named synthetic presenter, never arbitrary learners. */
export async function seedShowcasePractice(userId: string, idFor: (key: string) => string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
  if (user.email !== "demo.showcase@fluora.local") throw new Error("Showcase enrichment requires the dedicated demo account.");
  const now = new Date();
  const atDay = (offset: number) => new Date(now.getTime() + offset * 86400000);
  const courses = await prisma.course.findMany({ where: { isPublished: true }, orderBy: { order: "asc" } });
  const selected = await prisma.enrollment.findFirst({ where: { userId, selected: true } });
  for (const [index, course] of courses.entries()) {
    const path = await prisma.learningPath.findFirst({ where: { courseId: course.id, isPublished: true }, orderBy: { order: "asc" } });
    await prisma.enrollment.upsert({ where: { userId_courseId: { userId, courseId: course.id } },
      create: { id: idFor(`showcase:enrollment:${course.slug}`), userId, courseId: course.id, pathId: path?.id, selected: !selected && index === 0 }, update: {} });
  }

  // New, learned, mastered and missed recall all come from actual outcome rows.
  // Existing text, answers and rescheduled dates are preserved on reruns.
  for (const [index, word] of REFERENCE_VOCABULARY.slice(0,24).entries()) {
    const id = idFor(`showcase:expanded-review:${word.word}`);
    const state = index % 4;
    await prisma.reviewItem.upsert({ where: { id }, create: { id, userId, front: word.word, back: word.translation, nextReviewAt: atDay(state === 0 || state === 3 ? -1 : state === 1 ? 1 : 7) }, update: {} });
    const outcomes = state === 0 ? [] : state === 1 ? [true] : state === 2 ? [true, true, true] : [true, false];
    for (const [attempt, correct] of outcomes.entries()) {
      const outcomeId = idFor(`showcase:expanded-recall:${word.word}:${attempt}`);
      await prisma.reviewOutcome.upsert({ where: { id: outcomeId }, create: { id: outcomeId, itemId: id, correct, createdAt: atDay(attempt - outcomes.length) }, update: {} });
    }
  }

  for (let offset=0; offset<7; offset++) {
    const id = idFor(`showcase:weekly-plan:${offset}`);
    const date = atDay(offset).toISOString().slice(0,10);
    await prisma.plannerEntry.upsert({ where: { id }, create: { id, userId, date, time: offset%2 ? "19:30" : "08:00", durationMinutes: 15 + (offset%3)*5, label: ["Review useful expressions", "Listen and write a sentence", "Read and collect new words", "Practise a short conversation", "Review grammar in context", "Study with the group", "Reflect and plan next week"][offset] }, update: { date } });
  }

  const completed = await prisma.lessonCompletion.findMany({ where: { userId }, select: { lessonId: true } });
  const completedIds = new Set(completed.map(row => row.lessonId));
  for (const mission of await prisma.mission.findMany()) {
    if (!mission.requiredLessonId || !completedIds.has(mission.requiredLessonId)) continue;
    await prisma.missionCompletion.upsert({ where: { userId_missionId: { userId, missionId: mission.id } }, create: { id: idFor(`showcase:mission:${mission.slug}`), userId, missionId: mission.id }, update: {} });
  }

  const samples: Array<{ key: string; toolId: string; input: Prisma.InputJsonObject }> = [
    { key: "dictation-retry", toolId: "listening", input: { mode: "dictation", text: "I take the train to work." } },
    { key: "dictation-correct", toolId: "listening", input: { mode: "dictation", text: TOOL_CONTENT.listening.transcript } },
    { key: "grammar-present", toolId: "grammar", input: { mode: "verbs", tense: "present", subject: "I", answer: "am" } },
    { key: "collocation", toolId: "word-map", input: { mode: "collocation", answer: "a decision" } },
    { key: "city", toolId: "city", input: { mode: TOOL_CONTENT.city.modes[0], destination: TOOL_CONTENT.city.places[0] } },
    { key: "cafe", toolId: "cafe", input: { mode: TOOL_CONTENT.cafe.modes[0], items: [TOOL_CONTENT.cafe.menu[0]!.name] } },
    { key: "transit", toolId: "transit", input: { mode: TOOL_CONTENT.transit.modes[0], start: TOOL_CONTENT.transit.stops[0]!.name, end: TOOL_CONTENT.transit.stops[1]!.name } },
  ];
  for (const [index, sample] of samples.entries()) {
    const id = idFor(`showcase:practice:${sample.key}`);
    const result = evaluateTool(sample.toolId, sample.input) as Prisma.InputJsonObject;
    await prisma.practiceSession.upsert({ where: { id }, create: { id, userId, toolId: sample.toolId, contentVersion: TOOL_CONTENT_VERSION, input: sample.input, result, createdAt: atDay(-index) }, update: {} });
  }

  const stories = await prisma.story.findMany({ where: { isPublished: true }, orderBy: { slug: "asc" } });
  for (const [index, story] of stories.slice(3).entries()) {
    const paragraphs = (story.content as Prisma.JsonObject).paragraphs;
    const position = index === 0 && Array.isArray(paragraphs) ? Math.min(1, Math.max(0, paragraphs.length-1)) : 0;
    await prisma.readingProgress.upsert({ where: { userId_storyId: { userId, storyId: story.id } }, create: { userId, storyId: story.id, contentVersion: story.contentVersion, position, completed: false }, update: {} });
    await prisma.bookmark.upsert({ where: { userId_targetType_targetId: { userId, targetType: "story", targetId: story.id } }, create: { userId, targetType: "story", targetId: story.id, note: "Continue this reading in the next study session.", tag: "next-session" }, update: {} });
  }
}
