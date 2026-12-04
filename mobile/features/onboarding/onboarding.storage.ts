import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import type { OnboardingDraft } from "./onboarding.types";

export type OnboardingStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type OnboardingProgress = {
  step: OnboardingStep;
  draft: OnboardingDraft;
  destination?: "home" | "register";
};

// The former unscoped key could contain any learner's data and has no safe owner.
function storageKey(owner: string | null): string {
  return owner === null ? "fluora.onboarding.guest" : `fluora.onboarding.user.${owner}`;
}

let pendingWrite: Promise<void> = Promise.resolve();
const webProgress = new Map<string, string>();

function writeInOrder(write: () => Promise<void>): Promise<void> {
  const operation = pendingWrite.then(write);
  pendingWrite = operation.catch(() => {});
  return operation;
}

export function saveOnboardingDraft(owner: string | null, progress: OnboardingProgress): Promise<void> {
  const key = storageKey(owner);
  const value = JSON.stringify(progress);
  return writeInOrder(async () => {
    if (Platform.OS === "web") webProgress.set(key, value);
    else await SecureStore.setItemAsync(key, value);
  });
}

export async function loadOnboardingDraft(owner: string | null): Promise<OnboardingProgress | null> {
  await pendingWrite;
  const key = storageKey(owner);
  const raw = Platform.OS === "web" ? webProgress.get(key) : await SecureStore.getItemAsync(key);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<OnboardingProgress> | null;
    const draft = value?.draft;
    if (!value?.step || !Number.isInteger(value.step) || value.step < 1 || value.step > 8 ||
        !draft || !["en", "vi"].includes(draft.appLanguage) || typeof draft.learningPromise !== "string" ||
        !Array.isArray(draft.reminderDays) || !draft.reminderDays.every(Number.isInteger) ||
        typeof draft.dailyGoalMinutes !== "number" || typeof draft.dailyTimeBudgetMinutes !== "number" ||
        (draft.placementQuestionSetVersion !== undefined && ![1, 2].includes(draft.placementQuestionSetVersion)) ||
        typeof draft.courseLanguage !== "string" || typeof draft.timezone !== "string") return null;
    return { step: value.step, draft, destination: value.destination };
  } catch {
    return null;
  }
}

export function clearOnboardingDraft(owner: string | null): Promise<void> {
  const key = storageKey(owner);
  return writeInOrder(async () => {
    if (Platform.OS === "web") webProgress.delete(key);
    else await SecureStore.deleteItemAsync(key);
  });
}
