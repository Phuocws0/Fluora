export type ListeningContent = {
  audio: { source: "bundled_pcm"; language: string; rates: number[] };
  transcript: string;
  gapPrompt: string;
  pairs: Array<{ word: string; phoneme: string }>;
  conversation: Array<{ speaker: string; text: string }>;
};
export type PronunciationContent = {
  audio: { source: "bundled_pcm"; language: string };
  phrase: string;
  phonemes: Array<{ sound: string; word: string; guidance: string }>;
  rhythm: Array<{ text: string; stressed: boolean }>;
};
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Tool content is unavailable. Reload and try again.");
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  if (typeof value !== "string" || !value.trim())
    throw new Error("Tool text is unavailable. Reload and try again.");
  return value;
}
function list(value: unknown): unknown[] {
  if (!Array.isArray(value) || !value.length)
    throw new Error("Tool examples are unavailable. Reload and try again.");
  return value;
}
function deviceVoice(value: unknown): {
  source: "bundled_pcm";
  language: string;
} {
  const audio = record(value);
  if (audio.source !== "bundled_pcm" || audio.bundleVersion !== 1 || audio.language !== "en-US")
    throw new Error(
      "This audio source is not supported by the reference-audio player.",
    );
  return { source: "bundled_pcm", language: text(audio.language) };
}
export function listeningContent(value: unknown): ListeningContent {
  const content = record(value);
  return {
    audio: {
      ...deviceVoice(content.audio),
      rates: list(record(content.audio).rates).map((value) => {
        if (
          typeof value !== "number" ||
          !Number.isFinite(value) ||
          value < 0.1 ||
          value > 2
        )
          throw new Error("Playback rates are unavailable.");
        return value;
      }),
    },
    transcript: text(content.transcript),
    gapPrompt: text(content.gapPrompt),
    pairs: list(content.pairs).map((value) => {
      const row = record(value);
      return { word: text(row.word), phoneme: text(row.phoneme) };
    }),
    conversation: list(content.conversation).map((value) => {
      const row = record(value);
      return { speaker: text(row.speaker), text: text(row.text) };
    }),
  };
}
export function pronunciationContent(value: unknown): PronunciationContent {
  const content = record(value);
  return {
    audio: deviceVoice(content.audio),
    phrase: text(content.phrase),
    phonemes: list(content.phonemes).map((value) => {
      const row = record(value);
      return {
        sound: text(row.sound),
        word: text(row.word),
        guidance: text(row.guidance),
      };
    }),
    rhythm: list(content.rhythm).map((value) => {
      const row = record(value);
      if (typeof row.stressed !== "boolean")
        throw new Error("Rhythm guidance is unavailable.");
      return { text: text(row.text), stressed: row.stressed };
    }),
  };
}
