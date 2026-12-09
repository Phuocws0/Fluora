import type { ExerciseAnswerPayload, ExerciseAnswerResult } from "../../../types/learning";

export const SPEAKING_SCORES = [65, 85, 100] as const;
export type LessonFeedback = ExerciseAnswerResult & { offline?: boolean };
export type FeedbackTone = "correct" | "incorrect" | "offline";

export function speakingAnswer(score: number): Extract<ExerciseAnswerPayload, { kind: "speaking" }> {
  return { kind: "speaking", transcript: "", score };
}

export function canCheckAnswer(input: { hasProvidedAnswer: boolean; submitting: boolean; feedback: LessonFeedback | null }): boolean {
  return input.hasProvidedAnswer && !input.submitting && !input.feedback;
}

export function feedbackTone(feedback: LessonFeedback): FeedbackTone {
  return feedback.offline ? "offline" : feedback.isCorrect ? "correct" : "incorrect";
}

export function offlineFeedback(message: string): LessonFeedback {
  return { isCorrect: false, feedback: message, score: 0, offline: true };
}

export function formatAudioTime(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

export function formatRecordingTime(milliseconds: number): string {
  return formatAudioTime(Math.round((Number.isFinite(milliseconds) ? milliseconds : 0) / 1000));
}

export function captionsAllowedFor(type: string): boolean {
  return type !== "dictation" && type !== "speaking";
}

export function estimatedLessonXp(exerciseCount: number): number {
  return 10 + Math.max(0, Math.floor(exerciseCount)) * 2;
}

export function transcriptToggleAllowedFor(type: string): boolean {
  return type === "listening_choice";
}

export function answerHistorySummary(
  answer: unknown,
  choiceOptions?: ReadonlyArray<{ id: string; label: string }>,
): string {
  if (!answer || typeof answer !== "object") return "Answer recorded.";
  const data = answer as Record<string, unknown>;
  if (data.kind === "sentence_tiles" && Array.isArray(data.tokens)) {
    return data.tokens.filter((token): token is string => typeof token === "string").join(" ");
  }
  if ((data.kind === "transcript_gap" || data.kind === "dictation") && typeof data.text === "string") return data.text;
  if (data.kind === "matching" && Array.isArray(data.pairs)) {
    return data.pairs.map(pair => {
      const item = pair && typeof pair === "object" ? pair as Record<string, unknown> : {};
      return `${String(item.left ?? "")} → ${String(item.right ?? "")}`;
    }).join("; ");
  }
  if (data.kind === "speaking") {
    const score = typeof data.score === "number" ? data.score : 0;
    return `Self-rated ${score}/100; no transcript recorded.`;
  }
  if (data.kind === "choice") {
    const optionId = typeof data.optionId === "string" ? data.optionId : "";
    return choiceOptions?.find(option => option.id === optionId)?.label ?? "Choice answer recorded.";
  }
  return "Answer recorded.";
}
