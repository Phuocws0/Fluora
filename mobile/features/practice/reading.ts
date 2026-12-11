export type Paragraph = { sourceIndex: number; audioUrl?: string; speaker?: string; text: string; quote?: boolean };
export type Comprehension = { sourceIndex: number; optionIndices: number[]; question: string; options: string[] };
export type ReadingContent = { paragraphs: Paragraph[]; questions: Comprehension[]; challenge: { lessonId: string; exerciseId: string } | null };
function object(value: unknown): Record<string, unknown> | null { return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null; }
export function parseReading(value: unknown): ReadingContent {
  const content = object(value);
  const raw = content?.paragraphs ?? content?.body ?? content?.text;
  const paragraphs = (typeof raw === "string" ? raw.split(/\n+/) : Array.isArray(raw) ? raw : []).flatMap((row, sourceIndex): Paragraph[] => {
    if (typeof row === "string") return [{ sourceIndex, text: row }];
    const p = object(row);
    return p && typeof p.text === "string" ? [{ sourceIndex, text: p.text, quote: p.quote === true, ...(typeof p.audioUrl === "string" ? { audioUrl: p.audioUrl } : {}), ...(typeof p.speaker === "string" ? { speaker: p.speaker } : {}) }] : [];
  });
  const questions = (Array.isArray(content?.comprehension) ? content.comprehension : []).flatMap((raw, sourceIndex): Comprehension[] => {
    const row = object(raw);
    return row && typeof row.question === "string" && Array.isArray(row.options) ? [{ sourceIndex, optionIndices: row.options.flatMap((v, index) => typeof v === "string" ? [index] : []), question: row.question, options: row.options.filter((v): v is string => typeof v === "string") }] : [];
  });
  const challenge = object(content?.challenge);
  const lessonId = challenge?.lessonId;
  const exerciseId = challenge?.exerciseId;
  const hasTarget = typeof lessonId === "string" && lessonId.trim() !== "" &&
    typeof exerciseId === "string" && exerciseId.trim() !== "";
  return { paragraphs, questions, challenge: hasTarget ? { lessonId, exerciseId } : null };
}
