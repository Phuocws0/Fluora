import assert from "node:assert/strict";
import test from "node:test";
import { restorePlacement, applyFeedback, getPlacementVersionForCheckpoint } from "../mobile/features/onboarding/placement-checkpoint.ts";

const bank = {
  version: 1, submissionId: "dd95ce60-4570-4a28-8d18-853b1b6af6a6",
  questions: ["q1", "q2"].map(id => ({ id, options: [{ id: "a" }, { id: "b" }] })),
};
const fresh = () => restorePlacement(bank, undefined);

test("a new placement starts with the Figma question set while a saved checkpoint keeps its version", () => {
  assert.equal(getPlacementVersionForCheckpoint(), 2);
  assert.equal(getPlacementVersionForCheckpoint({ version: 1 }), 1);
  assert.equal(getPlacementVersionForCheckpoint({ version: 2 }), 2);
  assert.equal(getPlacementVersionForCheckpoint({ version: 9 }), 2);
});

test("version 1 checkpoints retain their original answer and submission after the Figma bank is introduced", () => {
  const saved = { ...fresh(), phase: "questions", questionId: "q2", choices: { q1: "b", q2: "a" }, firstAnswers: { q1: "a" } };
  const restored = restorePlacement({ ...bank, submissionId: "38117dd4-6328-4aa9-9bc5-34438a452529" }, saved);
  assert.equal(restored.version, 1);
  assert.equal(restored.questionId, "q2");
  assert.deepEqual(restored.choices, { q1: "b", q2: "a" });
  assert.equal(restored.submissionId, bank.submissionId);
});

test("placement resumes the same question, options and submission across reloads", () => {
  const saved = { ...fresh(), phase: "questions", questionId: "q2", choices: { q1: "b", q2: "a" }, firstAnswers: { q1: "a" } };
  const resume = restorePlacement({ ...bank, submissionId: "38117dd4-6328-4aa9-9bc5-34438a452529" }, saved);
  assert.deepEqual(resume, saved);
});

test("a changed question set or invalid saved choice starts the current version", () => {
  const saved = { ...fresh(), phase: "questions", firstAnswers: { q1: "unknown" } };
  assert.deepEqual(restorePlacement(bank, saved), fresh());
  assert.deepEqual(restorePlacement(bank, { ...saved, version: 0 }), fresh());
});

test("retrying a wrong answer keeps the original response for placement scoring", () => {
  const selected = { ...fresh(), phase: "questions", choices: { q1: "b" } };
  const wrong = applyFeedback(selected, { correct: false });
  const right = applyFeedback({ ...wrong, choices: { q1: "a" } }, { correct: true, explanation: "Correct." });
  assert.equal(right.firstAnswers.q1, "b");
  assert.equal(right.choices.q1, "a");
  assert.equal(right.feedback.correct, true);
  assert.deepEqual(restorePlacement(bank, right), right);
});

test("reopening a completed test restores its actual result and rejects a malformed one", () => {
  const result = { attemptId: null, level: "A1", skillBaseline: [{ skill: "reading", score: 50, total: 2, correct: 1 }] };
  const saved = { ...fresh(), open: false, phase: "result", result };
  assert.deepEqual(restorePlacement(bank, saved), { ...saved, open: true });
  assert.deepEqual(restorePlacement(bank, { ...saved, result: { ...result, level: "unknown" } }), fresh());
});
