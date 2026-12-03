import { getJson, patchJson, postJson } from "../../services/api";
import type { PlacementFeedback } from "./placement-checkpoint";
import type {
  LearnerSettings,
  PlacementAttemptResult,
  PlacementQuestionsResponse,
} from "./onboarding.types";

export async function getPlacementQuestions(): Promise<PlacementQuestionsResponse> {
  return getJson<PlacementQuestionsResponse>("/placement/questions");
}

export function getDeviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export async function submitPlacementAttempt(
  answers: Array<{ questionId: string; optionId: string }>,
  submissionId?: string,
  expectedSessionToken?: string | null,
): Promise<PlacementAttemptResult> {
  return postJson<PlacementAttemptResult>("/placement/attempts", { answers, submissionId }, undefined, expectedSessionToken);
}

export function checkPlacementAnswer(questionId: string, optionId: string): Promise<PlacementFeedback> {
  return postJson<PlacementFeedback>("/placement/check", { questionId, optionId });
}

export async function getLearnerSettings(): Promise<LearnerSettings> {
  const result = await getJson<{ settings: LearnerSettings }>("/users/me/settings");
  return result.settings;
}

export async function updateLearnerSettings(
  changes: Partial<LearnerSettings> & { onboardingCompleted?: boolean },
  expectedSessionToken?: string,
): Promise<LearnerSettings> {
  const result = await patchJson<{ settings: LearnerSettings }>("/users/me/settings", changes, undefined, expectedSessionToken);
  return result.settings;
}
