import { prisma } from "../../db/prisma.js";
import { isUniqueViolation } from "../../db/prisma-errors.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { HttpError } from "../../http/errors.js";
import { releaseOwnedGroups } from "../groups/groups.service.js";
import { hashPassword, verifyPassword } from "./credentials.js";

export const publicUserSelect = {
  id: true,
  email: true,
  displayName: true,
  username: true,
  profileSetupCompleted: true,
  bio: true,
  avatarUrl: true,
  emailVerifiedAt: true,
  passwordHash: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

type PublicUserRow = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

export type PublicUser = {
  id: string;
  email: string;
  displayName: string | null;
  username: string;
  profileSetupCompleted: boolean;
  bio: string | null;
  avatarUrl: string | null;
  emailVerified: boolean;
  hasPassword: boolean;
  createdAt: Date;
};

/** Converts a user row to the API shape. Credential columns are reduced to booleans. */
export function toPublicUser(row: PublicUserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    username: row.username,
    profileSetupCompleted: row.profileSetupCompleted,
    bio: row.bio,
    avatarUrl: row.avatarUrl,
    emailVerified: row.emailVerifiedAt !== null,
    hasPassword: row.passwordHash !== null,
    createdAt: row.createdAt,
  };
}

function sessionGone(): HttpError {
  return new HttpError(401, "UNAUTHORIZED", "A valid session is required.");
}

export async function getUser(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect });
  if (!user) throw sessionGone();
  return toPublicUser(user);
}

export type ProfileUpdate = { displayName?: string; username?: string; bio?: string | null; avatarUrl?: string | null; profileSetupCompleted?: boolean; motivation?: string };

export async function updateProfile(userId: string, input: ProfileUpdate): Promise<PublicUser> {
  try {
    const { motivation, ...userData } = input;
    const result = await prisma.user.update({
      where: { id: userId },
      data: { ...userData, ...(motivation !== undefined ? { settings: { upsert: { create: { motivation }, update: { motivation } } } } : {}) },
      select: publicUserSelect,
    });
    return toPublicUser(result);
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, "USERNAME_TAKEN", "That username is already in use.");
    throw error;
  }
}

/**
 * Changes the password and signs out every other device. Google-only accounts (no password yet)
 * may set one without `currentPassword`.
 */
export async function changePassword(
  userId: string,
  currentSessionId: string,
  input: { currentPassword?: string; newPassword: string },
): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user) throw sessionGone();

  if (user.passwordHash !== null) {
    if (input.currentPassword === undefined) {
      throw new HttpError(400, "VALIDATION_ERROR", "currentPassword is required.");
    }
    if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
      throw new HttpError(401, "INVALID_CREDENTIALS", "The current password is incorrect.");
    }
  }

  const passwordHash = await hashPassword(input.newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.session.deleteMany({ where: { userId, id: { not: currentSessionId } } }),
  ]);
}

/**
 * Deletes the account after the learner retypes their email. Owned groups and hosted rooms are
 * handed over first, then every user-owned row is removed by the `User` cascade.
 */
export async function deleteAccount(userId: string, confirmEmail: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user) throw sessionGone();
  if (user.email.toLowerCase() !== confirmEmail.toLowerCase()) {
    throw new HttpError(400, "CONFIRMATION_MISMATCH", "The confirmation email does not match this account.");
  }

  await prisma.$transaction(async (tx) => {
    await releaseOwnedGroups(userId, tx);
    await tx.user.delete({ where: { id: userId } });
  });
}
