import type { Request, Response } from "express";
import { currentSessionId, currentUserId } from "../../http/auth.js";
import { HttpError } from "../../http/errors.js";
import {
  readBody,
  readEmail,
  readNullableHttpUrl,
  readNullableText,
  readOptionalText,
  readOptionalBoolean,
  readOptionalEnum,
  readPassword,
  readUuidParam,
  requireSomeField,
} from "../../http/validation.js";
import * as accountService from "./account.service.js";
import * as settingsService from "./settings.service.js";
import { listSessions, revokeSession } from "./session.service.js";

export async function getMe(_request: Request, response: Response): Promise<void> {
  response.json({ user: await accountService.getUser(currentUserId(response)) });
}

export async function updateMe(request: Request, response: Response): Promise<void> {
  const body = readBody(request.body, ["displayName", "username", "bio", "avatarUrl", "motivation", "profileSetupCompleted"]);
  requireSomeField(body);

  const displayName = readOptionalText(body, "displayName", { max: 50 });
  const username = readOptionalText(body, "username", { min: 3, max: 50 });
  if (username !== undefined && !/^[a-z0-9_.-]+$/i.test(username)) {
    throw new HttpError(400, "VALIDATION_ERROR", "username may contain only letters, numbers, dots, underscores and hyphens.");
  }
  const bio = readNullableText(body, "bio", 160);
  const avatarUrl = readNullableHttpUrl(body, "avatarUrl", 500);
  const motivation = readOptionalEnum(body, "motivation", ["people", "career", "explore", "curiosity"] as const);
  const profileSetupCompleted = readOptionalBoolean(body, "profileSetupCompleted");
  if (profileSetupCompleted === false) throw new HttpError(400, "VALIDATION_ERROR", "profileSetupCompleted can only be set to true.");
  if (profileSetupCompleted === true && (displayName === undefined || username === undefined || motivation === undefined)) {
    throw new HttpError(400, "VALIDATION_ERROR", "Completing profile setup requires displayName, username and motivation.");
  }

  const user = await accountService.updateProfile(currentUserId(response), {
    ...(displayName !== undefined ? { displayName } : {}),
    ...(username !== undefined ? { username: username.toLowerCase() } : {}),
    ...(bio !== undefined ? { bio } : {}),
    ...(avatarUrl !== undefined ? { avatarUrl } : {}),
    ...(motivation !== undefined ? { motivation } : {}),
    ...(profileSetupCompleted !== undefined ? { profileSetupCompleted } : {}),
  });
  response.json({ user, ...(motivation !== undefined ? { settings: await settingsService.getSettings(currentUserId(response)) } : {}) });
}

export async function changePassword(request: Request, response: Response): Promise<void> {
  const body = readBody(request.body, ["currentPassword", "newPassword"]);
  const newPassword = readPassword(body, "newPassword", 8);
  const currentPassword = body.currentPassword === undefined ? undefined : readPassword(body, "currentPassword", 1);

  await accountService.changePassword(currentUserId(response), currentSessionId(response), {
    newPassword,
    ...(currentPassword !== undefined ? { currentPassword } : {}),
  });
  response.json({ updated: true });
}

export async function getSessions(_request: Request, response: Response): Promise<void> {
  response.json({ sessions: await listSessions(currentUserId(response), currentSessionId(response)) });
}

export async function deleteSession(request: Request, response: Response): Promise<void> {
  const sessionId = readUuidParam(request.params.sessionId, "sessionId");

  if (!(await revokeSession(currentUserId(response), sessionId))) {
    throw new HttpError(404, "NOT_FOUND", "Session not found.");
  }
  response.json({ revoked: true });
}

export async function deleteMe(request: Request, response: Response): Promise<void> {
  const body = readBody(request.body, ["confirmEmail"]);
  await accountService.deleteAccount(currentUserId(response), readEmail(body, "confirmEmail"));
  response.json({ deleted: true });
}
