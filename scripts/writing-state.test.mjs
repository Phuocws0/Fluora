import assert from "node:assert/strict";
import test from "node:test";
import {
  boundWritingVersion,
  bufferForVersion,
  freshWritingBuffer,
  parseWritingBuffer,
  versionAssessment,
  writingSaveVersion,
} from "../mobile/features/practice/language-tools/writing-state.ts";
import { TOOL_CONTENT } from "../backend/src/features/practice/tool-content.ts";
import {
  writingContent,
  grammarContent,
  wordMapContent,
  cityContent,
  cafeContent,
  transitContent,
} from "../mobile/features/practice/language-tools/content.ts";
const review = {
  source: "self_assessment",
  version: 1,
  rubric: { meaning: 3, grammar: 2, vocabulary: 4, flow: 3 },
  score: 12,
  maximum: 16,
};
const version = {
  id: "version-a1",
  draftId: "A",
  version: 1,
  text: "My personal draft A",
  review,
  selfAssessment: null,
};
const draft = {
  id: "A",
  title: "Draft A",
  version: 2,
  versions: [
    version,
    {
      ...version,
      id: "version-a2",
      version: 2,
      text: "Changed draft A",
      review: null,
    },
  ],
};
test("changing source text, document or version invalidates old writing feedback", () => {
  const buffer = bufferForVersion(draft, version);
  assert.equal(versionAssessment(boundWritingVersion(draft, buffer)).score, 12);
  for (const changed of [
    { ...buffer, text: "Different personal draft B" },
    { ...buffer, draftId: "B" },
    { ...buffer, selectedVersion: 2 },
    { ...buffer, text: "" },
  ])
    assert.equal(boundWritingVersion(draft, changed), null);
  const second = bufferForVersion(draft, draft.versions[1]);
  assert.equal(versionAssessment(boundWritingVersion(draft, second)), null);
  assert.equal(boundWritingVersion(null, buffer), null);
});
test("a same-version companion rubric does not replace its guided review", () => {
  const guided = {
    source: "guided_sample",
    version: 1,
    annotations: [],
    revision: "Guided revision",
    contentVersion: 1,
  };
  const bound = { ...version, review: guided, selfAssessment: review };
  assert.equal(versionAssessment(bound), review);
  assert.equal(bound.review, guided);
  assert.equal(
    versionAssessment({ ...bound, selfAssessment: { ...review, version: 99 } }),
    null,
  );
});
test("local workspace can be restored without attaching sample corrections or an account draft", () => {
  const local = freshWritingBuffer("Unsent private text");
  assert.deepEqual(
    parseWritingBuffer(JSON.parse(JSON.stringify(local))),
    local,
  );
  assert.equal(boundWritingVersion(draft, local), null);
  for (const invalid of [
    null,
    { ...local, rubric: { grammar: 5 } },
    { ...local, rubric: { invented: 4 } },
    { ...local, draftId: "A", selectedVersion: null },
  ])
    assert.throws(() => parseWritingBuffer(invalid));
});
test("restored edits cannot silently replace a newer account revision", () => {
  const earlier = { ...draft, version: 1, versions: [version] };
  const oldBuffer = { ...bufferForVersion(earlier, version), text: "Unsaved edits based on version one" };
  const restored = parseWritingBuffer(JSON.parse(JSON.stringify(oldBuffer)));
  assert.equal(writingSaveVersion(earlier, restored), 1);
  assert.throws(() => writingSaveVersion(draft, restored), /A newer version/);

  const legacy = { ...oldBuffer };
  delete legacy.editBaseVersion;
  assert.throws(() => writingSaveVersion(draft, parseWritingBuffer(legacy)), /A newer version/);

  const intentionallyOpened = bufferForVersion(draft, version);
  assert.equal(intentionallyOpened.selectedVersion, 1);
  assert.equal(writingSaveVersion(draft, intentionallyOpened), 2);
});
test("language compositions consume actual curated contract data and reject malformed input", () => {
  const writing = writingContent(TOOL_CONTENT.writing);
  assert.equal(writing.sample.text, TOOL_CONTENT.writing.sample.text);
  assert.deepEqual(
    writing.sample.annotations.map((row) =>
      writing.sample.text.slice(row.start, row.end),
    ),
    ["go", "buy"],
  );
  assert.equal(grammarContent(TOOL_CONTENT.grammar).forms.past.I, "was");
  assert.equal(wordMapContent(TOOL_CONTENT["word-map"]).family[0].word, "act");
  assert(cityContent(TOOL_CONTENT.city).places.includes("Station"));
  assert.equal(
    cafeContent(TOOL_CONTENT.cafe).menu.find((row) => row.name === "Tea").price,
    2,
  );
  assert.equal(transitContent(TOOL_CONTENT.transit).stops.at(-1).time, "09:27");
  assert.throws(() =>
    writingContent({
      ...TOOL_CONTENT.writing,
      sample: {
        ...TOOL_CONTENT.writing.sample,
        annotations: [
          {
            start: 500,
            end: 999,
            replacement: "x",
            explanation: "wrong range",
          },
        ],
      },
    }),
  );
  assert.throws(() =>
    cafeContent({ ...TOOL_CONTENT.cafe, menu: [{ name: "Tea", price: NaN }] }),
  );
});
