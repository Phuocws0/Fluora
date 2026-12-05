import assert from "node:assert/strict";
import { test } from "node:test";
import * as placementQuestions from "../backend/dist/features/identity/placement.questions.js";
import { findQuestion, isKnownAnswer, score } from "../backend/dist/features/identity/placement.service.js";

test("the legacy placement bank remains available for saved version 1 drafts", () => {
  const bank = placementQuestions.getPlacementQuestionSet(1);

  assert.equal(bank.version, 1);
  assert.equal(bank.questions.length, 10);
  assert.equal(bank.questions[0].id, "vocab-1");
});

test("Figma placement version 2 starts with the five-question sentence exercise", () => {
  const bank = placementQuestions.getPlacementQuestionSet(2);

  assert.equal(bank.version, 2);
  assert.equal(bank.questions.length, 5);
  assert.equal(bank.questions[0].prompt, "She ___ a student.");
  assert.deepEqual(bank.questions[0].options.map(option => option.label), ["am", "is", "are", "be"]);
});

test("the public answer checker can resolve questions from both supported versions", () => {
  assert.equal(findQuestion("grammar-v2-1").prompt, "She ___ a student.");
  assert.equal(isKnownAnswer({ questionId: "grammar-v2-1", optionId: "b" }), "ok");
  assert.equal(isKnownAnswer({ questionId: "grammar-v2-1", optionId: "missing" }), "unknown_option");
  assert.equal(isKnownAnswer({ questionId: "not-a-question", optionId: "a" }), "unknown_question");
});

test("version 2 placement scores only its grammar skill and keeps the CEFR thresholds", () => {
  const correctAnswers = [
    { questionId: "grammar-v2-1", optionId: "b" },
    { questionId: "grammar-v2-2", optionId: "c" },
    { questionId: "grammar-v2-3", optionId: "a" },
    { questionId: "grammar-v2-4", optionId: "b" },
    { questionId: "grammar-v2-5", optionId: "c" },
  ];

  assert.deepEqual(score(correctAnswers, 2), {
    level: "B2",
    skillBaseline: [{ skill: "grammar", score: 100, correct: 5, total: 5 }],
  });
  assert.deepEqual(score([{ questionId: "grammar-v2-1", optionId: "b" }], 2), {
    level: "A1",
    skillBaseline: [{ skill: "grammar", score: 20, correct: 1, total: 5 }],
  });
});

test("unsupported placement versions are not silently treated as another question bank", () => {
  assert.equal(placementQuestions.getPlacementQuestionSet(3), undefined);
});
