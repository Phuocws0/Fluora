import assert from "node:assert/strict";
import test from "node:test";
import {
  reviewWindow,
  recallState,
} from "../mobile/features/practice/review-schedule.ts";
import { parseImport } from "../mobile/features/practice/import.ts";

test("review timeline partitions actual UTC dates without dropping overdue or later items", () => {
  const now = new Date("2026-12-07T23:59:59Z");
  const dates = [
    "2026-12-01T00:00Z",
    "2026-12-07T23:59Z",
    "2026-12-08T00:00Z",
    "2026-12-09T12:00Z",
    "2026-12-10T23:59Z",
    "2026-12-11T00:00Z",
    "2026-12-14T23:59Z",
    "2026-12-15T00:00Z",
  ];
  assert.deepEqual(
    dates.map((date) => reviewWindow(date, now)),
    ["today", "today", "1", "3", "3", "7", "7", "later"],
  );
  assert.equal(reviewWindow("invalid", now), null);
  assert.equal(
    reviewWindow("2027-01-01T00:00Z", new Date("2026-12-31T23:00Z")),
    "1",
  );
});

test("recall filters require saved outcomes and a real consecutive remembered streak", () => {
  assert.equal(recallState({}), "new");
  assert.equal(
    recallState({
      recall: { attempts: 10, lastCorrect: false, rememberedStreak: 0 },
    }),
    "review",
  );
  assert.equal(
    recallState({
      recall: { attempts: 10, lastCorrect: true, rememberedStreak: 1 },
    }),
    "learned",
  );
  assert.equal(
    recallState({
      recall: { attempts: 3, lastCorrect: true, rememberedStreak: 3 },
    }),
    "mastered",
  );
});

test("native import parser retains BOM, Unicode, quoted delimiters and multiline meaning", () => {
  const rows = parseImport(
    '\uFEFFword,meaning\r\n"café, sữa","line one\nline two"\r\n旅,journey',
  );
  assert.deepEqual(rows, [
    { word: "café, sữa", meaning: "line one\nline two" },
    { word: "旅", meaning: "journey" },
  ]);
  assert.throws(() => parseImport('[{"word":"x","meaning":3}]'));
  assert.throws(() => parseImport('word,meaning\n"unclosed,quote'));
  assert.throws(() => parseImport("x".repeat(1024 * 1024 + 1)));
  assert.throws(() => parseImport("旅".repeat(350000)), /1 MB/);
  assert.throws(() =>
    parseImport(
      JSON.stringify(
        Array.from({ length: 501 }, () => ({ word: "x", meaning: "y" })),
      ),
    ),
  );
});
