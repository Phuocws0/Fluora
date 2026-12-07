import type { WritingAnnotation } from "../practice.types";
export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Reference content is unavailable. Reload this tool.");
  return value as Record<string, unknown>;
}
export function text(value: unknown): string {
  if (typeof value !== "string" || !value.trim())
    throw new Error("Reference text is unavailable.");
  return value;
}
function rows(value: unknown): unknown[] {
  if (!Array.isArray(value) || !value.length)
    throw new Error("Reference examples are unavailable.");
  return value;
}
export type WritingContent = {
  prompt: string;
  sample: { text: string; revision: string; annotations: WritingAnnotation[] };
  rubric: string[];
};
export function writingContent(value: unknown): WritingContent {
  const data = record(value),
    sample = record(data.sample),
    source = text(sample.text);
  const annotations = rows(sample.annotations).map((value) => {
    const row = record(value);
    if (
      !Number.isInteger(row.start) ||
      !Number.isInteger(row.end) ||
      (row.start as number) < 0 ||
      (row.end as number) <= (row.start as number) ||
      (row.end as number) > source.length
    )
      throw new Error("Annotation positions are invalid.");
    return {
      start: row.start as number,
      end: row.end as number,
      replacement: text(row.replacement),
      explanation: text(row.explanation),
    };
  });
  return {
    prompt: text(data.prompt),
    sample: { text: source, revision: text(sample.revision), annotations },
    rubric: rows(data.rubric).map(text),
  };
}
export type GrammarContent = {
  verb: string;
  matrix: Array<{
    tense: string;
    example: string;
    meaning: string;
    form: string;
    timeWord: string;
  }>;
  forms: Record<string, Record<string, string>>;
};
export function grammarContent(value: unknown): GrammarContent {
  const data = record(value);
  return {
    verb: text(data.verb),
    matrix: rows(data.matrix).map((value) => {
      const row = record(value);
      return {
        tense: text(row.tense),
        example: text(row.example),
        meaning: text(row.meaning),
        form: text(row.form),
        timeWord: text(row.timeWord),
      };
    }),
    forms: Object.fromEntries(
      Object.entries(record(data.forms)).map(([tense, value]) => [
        tense,
        Object.fromEntries(
          Object.entries(record(value)).map(([subject, value]) => [
            subject,
            text(value),
          ]),
        ),
      ]),
    ),
  };
}
export type WordMapContent = {
  root: string;
  relations: string[];
  sorting: Array<{ word: string; category: string }>;
  collocation: { stem: string; choices: string[] };
  family: Array<{ word: string; kind: string }>;
};
export function wordMapContent(value: unknown): WordMapContent {
  const data = record(value),
    collocation = record(data.collocation);
  return {
    root: text(data.root),
    relations: rows(data.relations).map(text),
    sorting: rows(data.sorting).map((value) => {
      const row = record(value);
      return { word: text(row.word), category: text(row.category) };
    }),
    collocation: {
      stem: text(collocation.stem),
      choices: rows(collocation.choices).map(text),
    },
    family: rows(data.family).map((value) => {
      const row = record(value);
      return { word: text(row.word), kind: text(row.kind) };
    }),
  };
}
export type CityContent = { places: string[]; instructions: string };
export function cityContent(value: unknown): CityContent {
  const data = record(value);
  return {
    places: rows(data.places).map(text),
    instructions: text(data.instructions),
  };
}
export type CafeContent = {
  currency: string;
  menu: Array<{ name: string; price: number }>;
};
export function cafeContent(value: unknown): CafeContent {
  const data = record(value);
  return {
    currency: text(data.currency),
    menu: rows(data.menu).map((value) => {
      const row = record(value);
      if (
        typeof row.price !== "number" ||
        !Number.isFinite(row.price) ||
        row.price < 0
      )
        throw new Error("Menu prices are unavailable.");
      return { name: text(row.name), price: row.price };
    }),
  };
}
export type TransitContent = { stops: Array<{ name: string; time: string }> };
export function transitContent(value: unknown): TransitContent {
  return {
    stops: rows(record(value).stops).map((value) => {
      const row = record(value);
      return { name: text(row.name), time: text(row.time) };
    }),
  };
}
