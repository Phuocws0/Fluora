export type Paragraph = { index: number; speaker?: string; audioUrl?: string; imageUrl?: string; text: string; quote?: boolean };
export type Comprehension = { index: number; optionIndices: number[]; question: string; options: string[] };
export type ReadingContent = { paragraphs: Paragraph[]; questions: Comprehension[]; challenge: { lessonId: string; exerciseId?: string } | null };
function object(value: unknown): Record<string, unknown> | null { return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null; }
export function parseReading(value: unknown): ReadingContent {
  const content = object(value);
  const raw = content?.paragraphs ?? content?.body ?? content?.text;
  const paragraphs = (typeof raw === "string" ? raw.split(/\n+/) : Array.isArray(raw) ? raw : []).flatMap((row, index): Paragraph[] => {
    if (typeof row === "string") return [{ index, text: row }];
    const p = object(row);
    if (!p || typeof p.text !== "string") return [];
    return [{
      index, text: p.text, quote: p.quote === true,
      speaker: typeof p.speaker === "string" ? p.speaker : undefined,
      audioUrl: typeof p.audioUrl === "string" ? p.audioUrl : undefined,
      imageUrl: typeof p.imageUrl === "string" ? p.imageUrl : undefined,
    }];
  });
  const questions = (Array.isArray(content?.comprehension) ? content.comprehension : []).flatMap((raw, index): Comprehension[] => {
    const row = object(raw);
    return row && typeof row.question === "string" && Array.isArray(row.options) ? [{ index, optionIndices: row.options.flatMap((v, i) => typeof v === "string" ? [i] : []), question: row.question, options: row.options.filter((v): v is string => typeof v === "string") }] : [];
  });
  const challenge = object(content?.challenge);
  return { paragraphs, questions, challenge: challenge && typeof challenge.lessonId === "string" ? { lessonId: challenge.lessonId, ...(typeof challenge.exerciseId === "string" ? { exerciseId: challenge.exerciseId } : {}) } : null };
}
