import type { LessonSummary, SyllabusWeek } from "../../types/learning";

export function buildSearchFacets(lessons: Pick<LessonSummary, "level" | "skill" | "durationMinutes">[]) {
  return {
    levels: [...new Set(lessons.map(lesson => lesson.level))].sort(),
    skills: [...new Set(lessons.map(lesson => lesson.skill))].sort(),
    durations: [...new Set(lessons.map(lesson => lesson.durationMinutes))].sort((a, b) => a - b),
  };
}

export function resolveSyllabus<T extends { slug: string }>(weeks: SyllabusWeek[], units: { lessons: T[] }[]) {
  const bySlug = new Map(units.flatMap(unit => unit.lessons.map(lesson => [lesson.slug, lesson] as const)));
  return [...weeks].sort((a, b) => a.week - b.week).map(week => ({
    ...week,
    lessons: week.lessonSlugs.map(slug => bySlug.get(slug)).filter(lesson => lesson !== undefined),
  }));
}
