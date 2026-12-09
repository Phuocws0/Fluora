export type WordComparison = {
  expected: string | null;
  actual: string | null;
  status: "match" | "replace" | "missing" | "extra";
};

function words(text: string): string[] {
  return (
    text
      .normalize("NFKC")
      .toLocaleLowerCase("en")
      .replace(/’/g, "'")
      .match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu) ?? []
  );
}

/** Minimum word edits keep omissions and insertions aligned with the rest of the sentence. */
export function compareDictation(actualText: string, expectedText: string) {
  const actual = words(actualText),
    expected = words(expectedText);
  const costs = Array.from(
    { length: expected.length + 1 },
    () => new Uint16Array(actual.length + 1),
  );
  for (let i = 0; i <= expected.length; i++) costs[i][0] = i;
  for (let j = 0; j <= actual.length; j++) costs[0][j] = j;
  for (let i = 1; i <= expected.length; i++)
    for (let j = 1; j <= actual.length; j++) {
      costs[i][j] = Math.min(
        costs[i - 1][j - 1] + (expected[i - 1] === actual[j - 1] ? 0 : 1),
        costs[i - 1][j] + 1,
        costs[i][j - 1] + 1,
      );
    }
  const comparison: WordComparison[] = [];
  let i = expected.length,
    j = actual.length;
  while (i || j) {
    if (
      i &&
      j &&
      costs[i][j] ===
        costs[i - 1][j - 1] + (expected[i - 1] === actual[j - 1] ? 0 : 1)
    ) {
      comparison.push({
        expected: expected[i - 1],
        actual: actual[j - 1],
        status: expected[i - 1] === actual[j - 1] ? "match" : "replace",
      });
      i--;
      j--;
    } else if (i && costs[i][j] === costs[i - 1][j] + 1) {
      comparison.push({
        expected: expected[i - 1],
        actual: null,
        status: "missing",
      });
      i--;
    } else {
      comparison.push({
        expected: null,
        actual: actual[j - 1],
        status: "extra",
      });
      j--;
    }
  }
  return {
    correct: expected.length > 0 && costs[expected.length][actual.length] === 0,
    comparison: comparison.reverse(),
  };
}
