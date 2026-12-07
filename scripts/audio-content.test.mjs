import assert from "node:assert/strict";
import test from "node:test";
import { TOOL_CONTENT } from "../backend/src/features/practice/tool-content.ts";
import {
  listeningContent,
  pronunciationContent,
} from "../mobile/features/practice/audio-tools/audio-content.ts";

test("audio tools consume versioned server references and their actual playback language/rates", () => {
  const listening = listeningContent(TOOL_CONTENT.listening);
  assert.equal(listening.transcript, TOOL_CONTENT.listening.transcript);
  assert.equal(listening.audio.source, "bundled_pcm");
  assert.deepEqual(listening.audio.rates, [0.75, 1, 1.25]);
  assert.equal(
    pronunciationContent(TOOL_CONTENT.pronunciation).phrase,
    TOOL_CONTENT.pronunciation.phrase,
  );
});
test("missing or unsupported audio references fail visibly rather than selecting sample fallback data", () => {
  for (const content of [
    null,
    {},
    { ...TOOL_CONTENT.listening, pairs: [] },
    {
      ...TOOL_CONTENT.listening,
      audio: { source: "recorded_audio", language: "en", rates: [1] },
    },
    {
      ...TOOL_CONTENT.listening,
      audio: { source: "bundled_pcm", bundleVersion: 1, language: "en", rates: [NaN] },
    },
  ])
    assert.throws(() => listeningContent(content));
  assert.throws(() =>
    pronunciationContent({
      ...TOOL_CONTENT.pronunciation,
      rhythm: [{ text: "word", stressed: "yes" }],
    }),
  );
});
