import type { Request, Response } from "express";
import { currentUserId } from "../../http/auth.js";
import { readBody, readUuidParam, validationError } from "../../http/validation.js";
import { getPlacementQuestionSet, PLACEMENT_VERSION } from "./placement.questions.js";
import * as placement from "./placement.service.js";

function readQuestionSetVersion(version: unknown): number {
  const parsed = version === undefined ? PLACEMENT_VERSION : Number(version);
  if (!Number.isInteger(parsed) || !getPlacementQuestionSet(parsed)) {
    throw validationError("questionSetVersion must be 1 or 2.");
  }
  return parsed;
}

function readAnswer(value: unknown): placement.PlacementAnswer {
  const answer = readBody(value, ["questionId", "optionId"]);
  if (typeof answer.questionId !== "string" || typeof answer.optionId !== "string") {
    throw validationError("An answer needs questionId and optionId strings.");
  }
  return { questionId: answer.questionId, optionId: answer.optionId };
}

function readAnswers(answers: unknown, version = PLACEMENT_VERSION): placement.PlacementAnswer[] {
  const set = getPlacementQuestionSet(version);
  if (!set || !Array.isArray(answers) || answers.length === 0 || answers.length > set.questions.length) {
    throw validationError(`answers must list 1 to ${set?.questions.length ?? 0} answers for this question set.`);
  }

  const seen = new Set<string>();
  return answers.map((item, index) => {
    const parsed = readAnswer(item);
    const question = set.questions.find(item => item.id === parsed.questionId);
    const check = !question ? "unknown_question" : question.options.some(option => option.id === parsed.optionId) ? "ok" : "unknown_option";
    if (check === "unknown_question") throw validationError(`answers[${index}] has an unknown questionId for version ${version}.`);
    if (check === "unknown_option") throw validationError(`answers[${index}] has an option that does not belong to its question.`);
    if (seen.has(parsed.questionId)) throw validationError(`answers[${index}] repeats question ${parsed.questionId}.`);
    seen.add(parsed.questionId);
    return parsed;
  });
}

export function getQuestions(request: Request, response: Response): void {
  response.set("Cache-Control", "no-store");
  response.json(placement.listQuestions(readQuestionSetVersion(request.query.version)));
}

export function checkAnswer(request: Request, response: Response): void {
  const answer = readAnswer(request.body);
  const check = placement.isKnownAnswer(answer);
  if (check === "unknown_question") throw validationError("The questionId is not supported.");
  if (check === "unknown_option") throw validationError("The optionId does not belong to this question.");
  const question = placement.findQuestion(answer.questionId)!;
  response.json(answer.optionId === question.answer
    ? { correct: true, explanation: question.explanation } : { correct: false });
}

/** Session is optional: placement can run before registration and is then not stored. */
export async function submitAttempt(request: Request, response: Response): Promise<void> {
  const body = readBody(request.body, ["answers", "submissionId", "questionSetVersion"]);
  const questionSetVersion = readQuestionSetVersion(body.questionSetVersion);
  const answers = readAnswers(body.answers, questionSetVersion);
  const submissionId = body.submissionId === undefined ? undefined : readUuidParam(body.submissionId, "submissionId");
  const userId = response.locals.userId;
  const result = await placement.submitAttempt(userId, answers, submissionId, questionSetVersion);
  response.status(userId ? 201 : 200).json(result);
}

export async function listAttempts(_request: Request, response: Response): Promise<void> {
  response.json(await placement.listAttempts(currentUserId(response)));
}
