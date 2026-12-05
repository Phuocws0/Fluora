import { createHash } from "node:crypto";
import { prisma } from "../../db/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { HttpError } from "../../http/errors.js";
import { LEVELS } from "../identity/settings.service.js";

export type TutorPolicy = {
  saveTutorHistory: boolean;
  useChatsForPersonalization: boolean;
  includePersonalDetails: boolean;
  details: { displayName: string | null; startingLevel: string | null; courseLanguage: string | null } | null;
  signature: string;
};

/** No whole User/settings object can cross the provider boundary. */
export async function tutorPolicy(userId: string, client: Prisma.TransactionClient | typeof prisma = prisma): Promise<TutorPolicy> {
  const user = await client.user.findUnique({ where: { id: userId }, select: { displayName: true } });
  if (!user) throw new HttpError(404, "NOT_FOUND", "Learner not found.");
  let settings = await client.userSettings.findUnique({ where: { userId } });
  if (!settings) settings = await client.userSettings.upsert({ where: { userId }, create: { userId }, update: {} });
  const details = settings.includePersonalDetails ? {
    displayName: user.displayName,
    startingLevel: LEVELS.find(level => level === settings.startingLevel) ?? null,
    courseLanguage: settings.courseLanguage,
  } : null;
  const flags = {
    saveTutorHistory: settings.saveTutorHistory,
    useChatsForPersonalization: settings.useChatsForPersonalization,
    includePersonalDetails: settings.includePersonalDetails,
  };
  const signature = createHash("sha256").update(JSON.stringify([flags, details, settings.updatedAt])).digest("hex");
  return { ...flags, details, signature };
}

export function assertSamePolicy(before: TutorPolicy, after: TutorPolicy): void {
  if (before.signature !== after.signature) throw new HttpError(409, "TUTOR_CONSENT_CHANGED", "Your tutor preferences changed. Refresh and send again.");
}

/** Settings writes acquire this same PostgreSQL row lock; never hold it during inference. */
export async function lockPolicy(tx: Prisma.TransactionClient, userId: string): Promise<TutorPolicy> {
  await tx.$queryRaw`SELECT "userId" FROM user_settings WHERE "userId" = ${userId}::uuid FOR UPDATE`;
  return tutorPolicy(userId, tx);
}
