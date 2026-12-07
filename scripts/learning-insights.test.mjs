import assert from "node:assert/strict";
import test from "node:test";
import {
  baselineAxes,
  confidenceBand,
  calendarWeeks,
  hasActivity,
} from "../mobile/features/learning/insights/insight-data.ts";
import {
  validPlannerDate,
  plannerWeek,
  plannerSlot,
  entriesInSlot,
} from "../mobile/features/learning/planner/planner-data.ts";

test("missing radar axes remain unknown and a measured zero is not missing", () => {
  const axes = baselineAxes({
    axes: [
      { skill: "listening", available: true, confidence: 0 },
      { skill: "speaking", available: false, confidence: null },
    ],
    skills: [],
    level: null,
    source: "placement",
  });
  assert.deepEqual(
    axes.map((axis) => axis.value),
    [0, null, null, null],
  );
  assert.equal(confidenceBand(0), 0);
  assert.equal(confidenceBand(100), 3);
  assert.equal(confidenceBand(null), null);
});
test("calendar keeps all 91 API dates in order and counts real non-XP activity", () => {
  const days = Array.from({ length: 91 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 8, 8 + i)).toISOString().slice(0, 10),
    completedLessons: 0,
    xp: 0,
    answers: 0,
    reviews: i === 90 ? 1 : 0,
    storiesCompleted: 0,
    studyMinutes: null,
  }));
  const weeks = calendarWeeks(days);
  assert.equal(weeks.length, 13);
  assert.deepEqual(weeks.flat(), days);
  assert.equal(hasActivity(days[0]), false);
  assert.equal(hasActivity(days[90]), true);
});
test("planner dates reject rolled-over days and weeks cross the year boundary", () => {
  assert.equal(validPlannerDate("2026-02-29"), false);
  assert.equal(validPlannerDate("2028-02-29"), true);
  assert.equal(validPlannerDate("2026-13-01"), false);
  assert.deepEqual(plannerWeek("2027-01-01"), [
    "2026-12-28",
    "2026-12-29",
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
    "2027-01-02",
    "2027-01-03",
  ]);
});
test("planner slots retain multiple sessions and do not include another date", () => {
  const entries = [
    { id: "a", date: "2026-12-07", time: "18:30" },
    { id: "b", date: "2026-12-07", time: "19:00" },
    { id: "c", date: "2026-12-08", time: "18:00" },
  ];
  assert.equal(plannerSlot("19:59"), 3);
  assert.equal(plannerSlot("20:00"), 4);
  assert.deepEqual(
    entriesInSlot(entries, "2026-12-07", 3).map((row) => row.id),
    ["a", "b"],
  );
});
