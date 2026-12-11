import type { ReadingProgress } from "./practice.types";

export type LocalProgress = ReadingProgress & { dirty: boolean; reset?: boolean };

export function resumePosition(saved: ReadingProgress | null, version: number, paragraphCount: number) {
  if (!saved || (saved.contentVersion != null && saved.contentVersion !== version)) return 0;
  return Math.max(0, Math.min(saved.position, Math.max(0, paragraphCount - 1)));
}

export function readingCondition(saved: LocalProgress) {
  if (!saved.contentVersion) throw new Error("This saved position has no story version. Open the current story to continue.");
  return { contentVersion: saved.contentVersion, expectedUpdatedAt: saved.updatedAt ?? null };
}

/** Called only after the learner chooses to apply a versionless pending position. */
export function recoverLegacyProgress(saved: LocalProgress, version: number, paragraphCount: number, updatedAt?: string): LocalProgress {
  if (!saved.dirty || saved.contentVersion != null) throw new Error("Only a versionless pending position can be recovered this way.");
  if (paragraphCount < 1) throw new Error("Open a readable current story before recovering your position.");
  return { ...saved, position: resumePosition(saved, version, paragraphCount), contentVersion: version, updatedAt, dirty: true };
}
