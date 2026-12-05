import type { PlacementAttemptResult, PlacementQuestionsResponse } from "./onboarding.types";

export type PlacementFeedback = { correct: false } | { correct: true; explanation: string };

export type PlacementCheckpoint = {
  open: boolean;
  phase: "intro" | "questions" | "result";
  version: number;
  submissionId: string;
  questionId: string;
  choices: Record<string, string>;
  firstAnswers: Record<string, string>;
  feedback: PlacementFeedback | null;
  result: PlacementAttemptResult | null;
};

export function getPlacementVersionForCheckpoint(saved?: Pick<PlacementCheckpoint, "version">): number {
  return saved?.version === 1 ? 1 : 2;
}

function validChoices(bank: PlacementQuestionsResponse, choices: Record<string, string>) {
  if (!choices || typeof choices !== "object" || Array.isArray(choices)) return false;
  return Object.entries(choices).every(([id, option]) =>
    bank.questions.find(question => question.id === id)?.options.some(item => item.id === option));
}

function validResult(result: PlacementAttemptResult | null) {
  return result && ["A1", "A2", "B1", "B2", "C1", "C2"].includes(result.level) &&
    (result.attemptId === null || typeof result.attemptId === "string") &&
    Array.isArray(result.skillBaseline) && result.skillBaseline.every(row =>
      row && typeof row.skill === "string" && Number.isFinite(row.score) &&
      Number.isInteger(row.correct) && Number.isInteger(row.total));
}

export function restorePlacement(bank: PlacementQuestionsResponse, saved?: PlacementCheckpoint): PlacementCheckpoint {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (saved && saved.version === bank.version && ["intro", "questions", "result"].includes(saved.phase) &&
      typeof saved.submissionId === "string" && uuid.test(saved.submissionId) &&
      bank.questions.some(question => question.id === saved.questionId) &&
      validChoices(bank, saved.choices) && validChoices(bank, saved.firstAnswers) &&
      (saved.feedback === null || (saved.phase === "questions" && saved.firstAnswers[saved.questionId] &&
        (saved.feedback?.correct === false || (saved.feedback?.correct === true && typeof saved.feedback.explanation === "string")))) &&
      (saved.phase !== "result" || validResult(saved.result))) {
    return { ...saved, open: true };
  }
  return { open: true, phase: "intro", version: bank.version, submissionId: bank.submissionId,
    questionId: bank.questions[0].id, choices: {}, firstAnswers: {}, feedback: null, result: null };
}

export function applyFeedback(state: PlacementCheckpoint, feedback: PlacementFeedback): PlacementCheckpoint {
  const firstAnswers = state.firstAnswers[state.questionId] ? state.firstAnswers :
    { ...state.firstAnswers, [state.questionId]: state.choices[state.questionId] };
  return { ...state, feedback, firstAnswers };
}
