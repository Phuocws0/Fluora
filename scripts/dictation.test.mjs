import assert from "node:assert/strict";
import test from "node:test";
import { compareDictation } from "../backend/src/features/practice/dictation.ts";

const expected = "I usually take the train to work.";
test("whole-sentence dictation rejects a lone gap answer and requires all words in order", () => {
  for (const answer of [
    "the",
    "",
    "  ",
    "I usually take train to work",
    "I take usually the train to work",
    "I usually take the train to work work",
  ])
    assert.equal(compareDictation(answer, expected).correct, false, answer);
  assert.equal(compareDictation(" THE ", "the").correct, true);
});
test("comparison tolerates case, punctuation, Unicode normalization and whitespace", () => {
  assert.equal(
    compareDictation("  I USUALLY\n take the train, to work! ", expected)
      .correct,
    true,
  );
  assert.equal(
    compareDictation("Ｉ usually take the train to work", expected).correct,
    true,
  );
  assert.equal(compareDictation("I don’t know", "I don't know.").correct, true);
  assert.equal(compareDictation("I dont know", "I don't know.").correct, false);
});
test("word alignment distinguishes replacement, missing and extra words without shifting the suffix", () => {
  const rows = compareDictation(
    "I usually take a train to work",
    expected,
  ).comparison;
  assert.deepEqual(
    rows.filter((row) => row.status !== "match"),
    [{ expected: "the", actual: "a", status: "replace" }],
  );
  assert.equal(rows.at(-1).status, "match");
  assert.deepEqual(
    compareDictation(
      "I usually take train to work",
      expected,
    ).comparison.filter((row) => row.status !== "match"),
    [{ expected: "the", actual: null, status: "missing" }],
  );
  assert.deepEqual(
    compareDictation(
      "I usually take the fast train to work",
      expected,
    ).comparison.filter((row) => row.status !== "match"),
    [{ expected: null, actual: "fast", status: "extra" }],
  );
});
test("comparison handles repeated words and punctuation-only answers without inventing a match", () => {
  const result = compareDictation("the the train", "the train");
  assert.equal(result.correct, false);
  assert.equal(
    result.comparison.filter((row) => row.status === "extra").length,
    1,
  );
  assert.equal(compareDictation("...?!", "the").correct, false);
  assert.equal(compareDictation("", "").correct, false);
});
