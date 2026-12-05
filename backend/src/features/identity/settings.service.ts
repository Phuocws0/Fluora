import { mailSettings } from "../community/mail-config.js";
import { prisma } from "../../db/prisma.js";
import type { Prisma, UserSettings } from "../../generated/prisma/client.js";
import { HttpError } from "../../http/errors.js";

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const PROGRESS_VISIBILITY = ["public", "friends", "private"] as const;
export const TEXT_SIZES = ["default", "large", "extra_large"] as const;

export type ProgressVisibility = (typeof PROGRESS_VISIBILITY)[number];

export type LearnerSettings = Omit<UserSettings, "userId" | "onboardingCompletedAt"> & { onboardingCompleted: boolean };

/** Writable columns validated by the controller. `onboardingCompletedAt` is set separately. */
export type SettingsUpdate = Omit<Prisma.UserSettingsUncheckedUpdateInput, "userId" | "updatedAt" | "onboardingCompletedAt">;

/** Column defaults restored by `DELETE /users/me/settings`. Onboarding fields are kept (#3 plan §5.3). */
const RESETTABLE_DEFAULTS = {
  appLanguage: "en",
  motivation: null,
  dailyGoalMinutes: null,
  dailyTimeBudgetMinutes: null,
  learningPromise: null,
  reminderEnabled: false,
  reminderTime: null,
  reminderDays: [],
  timezone: null,
  notifyFriendRequests: true,
  notifyRewards: true,
  notifyReminders: true,
  notifyFriendActivity: false,
  notifyPromotionalNews: false,
  notifyWeeklySummaryEmail: false,
  useChatsForPersonalization: false,
  includePersonalDetails: false,
  floCompanion: null,
  progressVisibility: "friends",
  discoverable: true,
  saveTutorHistory: true,
  textSize: "default",
  reducedMotion: false,
  captions: false,
  focusMode: false,
  lowBandwidth: false,
  wellbeingTimerMinutes: null,
} satisfies SettingsUpdate;

function toLearnerSettings(row: UserSettings): LearnerSettings {
  const { userId: _userId, onboardingCompletedAt, ...settings } = row;
  return { ...settings, onboardingCompleted: onboardingCompletedAt !== null };
}

/** Returns the learner's settings row, creating it with defaults when it is missing. */
async function ensureRow(userId: string, client: Prisma.TransactionClient | typeof prisma = prisma): Promise<UserSettings> {
  return client.userSettings.upsert({ where: { userId }, create: { userId }, update: {} });
}

export async function getSettings(userId: string): Promise<LearnerSettings> {
  return toLearnerSettings(await ensureRow(userId));
}

export async function updateSettings(userId: string, input: SettingsUpdate, completeOnboarding: boolean): Promise<LearnerSettings> {
  const row = await prisma.$transaction(async (tx) => {
    const current = await ensureRow(userId, tx);
    const reminderEnabled = input.reminderEnabled === undefined ? current.reminderEnabled : input.reminderEnabled;
    const reminderTime = input.reminderTime === undefined ? current.reminderTime : input.reminderTime;
    if (reminderEnabled === true && !reminderTime) {
      throw new HttpError(400, "VALIDATION_ERROR", "reminderTime is required when reminderEnabled is true.");
    }

    return tx.userSettings.update({
      where: { userId },
      data: {
        ...input,
        ...(completeOnboarding && current.onboardingCompletedAt === null ? { onboardingCompletedAt: new Date() } : {}),
      },
    });
  });

  return toLearnerSettings(row);
}

export async function resetSettings(userId: string): Promise<LearnerSettings> {
  await ensureRow(userId);
  return toLearnerSettings(await prisma.userSettings.update({ where: { userId }, data: RESETTABLE_DEFAULTS }));
}

export type PrivacySettings = {
  discoverable: boolean;
  progressVisibility: ProgressVisibility;
  saveTutorHistory: boolean;
  useChatsForPersonalization: boolean;
  includePersonalDetails: boolean;
};

const DEFAULT_PRIVACY: PrivacySettings = {
  discoverable: true,
  progressVisibility: "friends",
  saveTutorHistory: true,
  useChatsForPersonalization: false,
  includePersonalDetails: false,
};

/**
 * Capability/availability contract for the settings store/share matrix.
 *
 * A persisted consent flag and an implemented capability are different things. This contract tells
 * the client what the backend actually does today so a stored preference is never presented as
 * active delivery, prompt enforcement, or data sharing.
 *
 * - `implemented`: the backend behavior the flag currently controls exists.
 * - `stored_only`: the preference is saved but its downstream behavior is owned by another domain
 *   (#81 notification delivery, #82 LLM consent enforcement, #83 final export integration) and is
 *   not active in #78. The client must not claim delivery/enforcement.
 * - `unsupported`: the function is deliberately not offered (no raw voice upload, no raw
 *   chat/transcript sharing); the field is not writable success and never pretends to work.
 */
export type CapabilityStatus = "implemented" | "stored_only" | "unsupported";

export type Capabilities = {
  settings: {
    notifyFriendRequests: CapabilityStatus;
    notifyRewards: CapabilityStatus;
    notifyReminders: CapabilityStatus;
    notifyFriendActivity: CapabilityStatus;
    notifyPromotionalNews: CapabilityStatus;
    notifyWeeklySummaryEmail: CapabilityStatus;
    useChatsForPersonalization: CapabilityStatus;
    includePersonalDetails: CapabilityStatus;
    progressVisibility: CapabilityStatus;
    discoverable: CapabilityStatus;
    saveTutorHistory: CapabilityStatus;
  };
  features: {
    progressStorage: CapabilityStatus;
    progressSharing: CapabilityStatus;
    aiChatStorage: CapabilityStatus;
    rawVoiceUpload: CapabilityStatus;
    rawChatTranscriptSharing: CapabilityStatus;
  };
  notes: string[];
};

/**
 * The store/share matrix as implemented in this demo.
 *
 * - Progress storage is essential account learning history, not an on/off switch; the preference
 *   that controls visibility is `progressVisibility`.
 * - AI chat storage uses `saveTutorHistory` with temporary retention for unsaved chats.
 *   `useChatsForPersonalization` and `includePersonalDetails` are separate opt-ins and do not
 *   authorize sharing transcripts publicly.
 * - Voice recordings stay device-local; there is no raw audio upload path.
 */
export function getCapabilities(): Capabilities {
  return {
    settings: {
      notifyFriendRequests: "implemented",
      notifyRewards: "implemented",
      notifyReminders: "implemented",
      notifyFriendActivity: "implemented",
      notifyPromotionalNews: "implemented",
      notifyWeeklySummaryEmail: mailSettings().configured ? "implemented" : "stored_only",
      useChatsForPersonalization: "implemented",
      includePersonalDetails: "implemented",
      progressVisibility: "implemented",
      discoverable: "implemented",
      saveTutorHistory: "implemented",
    },
    features: {
      progressStorage: "implemented",
      progressSharing: "implemented",
      aiChatStorage: "implemented",
      rawVoiceUpload: "unsupported",
      rawChatTranscriptSharing: "unsupported",
    },
    notes: [
      "Friend activity is independent of friend requests and uses consent-aware in-app lesson/achievement events.",
      "Promotional news is in-app; weekly email requires configured local SMTP preview. Check /notifications/delivery for actual submission status.",
      "Tutor inference independently gates same-chat history and whitelisted personal details using current consent; saved history does not authorize either.",
      "Voice recordings stay on the device; raw audio upload and raw chat/transcript sharing are not supported.",
    ],
  };
}

function asVisibility(value: string): ProgressVisibility {
  return (PROGRESS_VISIBILITY as readonly string[]).includes(value) ? (value as ProgressVisibility) : "friends";
}

/** Privacy choices for several learners. Learners without a settings row get the defaults. */
export async function getPrivacySettings(userIds: string[]): Promise<Map<string, PrivacySettings>> {
  const rows = await prisma.userSettings.findMany({
    where: { userId: { in: [...new Set(userIds)] } },
    select: {
      userId: true,
      discoverable: true,
      progressVisibility: true,
      saveTutorHistory: true,
      useChatsForPersonalization: true,
      includePersonalDetails: true,
    },
  });
  const byId = new Map(rows.map((row) => [row.userId, { ...row, progressVisibility: asVisibility(row.progressVisibility) }]));
  return new Map(userIds.map((id) => [id, byId.get(id) ?? DEFAULT_PRIVACY]));
}

export type NotificationPreferences = Pick<
  UserSettings,
  "notifyFriendRequests" | "notifyFriendActivity" | "notifyPromotionalNews" | "notifyWeeklySummaryEmail"
  | "notifyRewards" | "notifyReminders" | "reminderEnabled" | "reminderTime" | "reminderDays" | "timezone"
>;

export async function getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  const row = await ensureRow(userId);
  return {
    notifyFriendRequests: row.notifyFriendRequests,
    notifyFriendActivity: row.notifyFriendActivity,
    notifyPromotionalNews: row.notifyPromotionalNews,
    notifyWeeklySummaryEmail: row.notifyWeeklySummaryEmail,
    notifyRewards: row.notifyRewards,
    notifyReminders: row.notifyReminders,
    reminderEnabled: row.reminderEnabled,
    reminderTime: row.reminderTime,
    reminderDays: row.reminderDays,
    timezone: row.timezone,
  };
}

export function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
