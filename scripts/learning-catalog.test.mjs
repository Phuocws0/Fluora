import assert from "node:assert/strict";
import test from "node:test";
import { buildSearchFacets, resolveSyllabus } from "../mobile/features/learning/learning-catalog.ts";

test("search facets include all published levels and sort duration numerically", () => {
  assert.deepEqual(buildSearchFacets([
    { level: "B1", skill: "writing", durationMinutes: 12 },
    { level: "A1", skill: "reading", durationMinutes: 8 },
    { level: "A1", skill: "reading", durationMinutes: 8 },
    { level: "A2", skill: "writing", durationMinutes: 10 },
  ]), { levels: ["A1", "A2", "B1"], skills: ["reading", "writing"], durations: [8, 10, 12] });
});

test("weekly lesson links follow the syllabus order and omit missing slugs", () => {
  const lessons = [{ id: "lesson-one", slug: "one" }, { id: "lesson-two", slug: "two" }];
  assert.deepEqual(resolveSyllabus([
    { week: 2, title: "Follow up", deliverable: "Email", lessonSlugs: ["two", "absent", "one"] },
    { week: 1, title: "Introduction", deliverable: "Pitch", lessonSlugs: ["one"] },
  ], [{ lessons }]).map(({ week, lessons }) => [week, lessons.map(lesson => lesson.id)]),
  [[1, ["lesson-one"]], [2, ["lesson-two", "lesson-one"]]]);
});
