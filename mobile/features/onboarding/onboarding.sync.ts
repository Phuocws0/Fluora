import { getPlacementQuestions, getDeviceTimeZone, submitPlacementAttempt, updateLearnerSettings } from "./onboarding.service";
import { clearOnboardingDraft, loadOnboardingDraft, saveOnboardingDraft } from "./onboarding.storage";
import type { OnboardingDraft } from "./onboarding.types";

/** Persist the replay identifier before the POST. A lost response can then be retried safely. */
export async function syncOnboardingDraft(owner: string, sessionToken: string, draft: OnboardingDraft) {
  const previous = await loadOnboardingDraft(owner);
  let current = draft;
  if (draft.placementAttempt?.attemptId === null && draft.placementAnswers?.length) {
    // Older completed guest drafts were created with the original v1 bank.
    const questionSetVersion = draft.placementQuestionSetVersion ?? 1;
    // A retry from the same mounted wizard may still hold the original guest result.
    const saved = previous?.draft;
    const samePlacement = saved && (draft.placementSubmissionId
      ? draft.placementSubmissionId === saved.placementSubmissionId
      : JSON.stringify(saved.placementAnswers) === JSON.stringify(draft.placementAnswers));
    const submissionId = draft.placementSubmissionId || (samePlacement && saved.placementSubmissionId)
      || (await getPlacementQuestions(questionSetVersion)).submissionId;
    current = { ...draft, placementSubmissionId: submissionId, placementQuestionSetVersion: questionSetVersion };
    await saveOnboardingDraft(owner, { step: 8, draft: current });
    const attempt = samePlacement && saved.placementAttempt?.attemptId
      ? saved.placementAttempt
      : await submitPlacementAttempt(draft.placementAnswers, submissionId, sessionToken, questionSetVersion);
    current = { ...current, placementAttempt: attempt };
  }
  await saveOnboardingDraft(owner, { step: 8, draft: current });
  const settings = await updateLearnerSettings({
    appLanguage: current.appLanguage,
    courseLanguage: current.courseLanguage,
    motivation: current.motivation,
    startingLevel: current.startingLevel,
    dailyGoalMinutes: current.dailyGoalMinutes,
    dailyTimeBudgetMinutes: current.dailyTimeBudgetMinutes,
    learningPromise: current.learningPromise,
    reminderEnabled: current.reminderEnabled,
    reminderTime: current.reminderTime,
    reminderDays: current.reminderDays,
    timezone: current.timezone || getDeviceTimeZone(),
    floCompanion: current.floCompanion,
    onboardingCompleted: true,
  }, sessionToken);
  await clearOnboardingDraft(owner);
  return settings;
}
