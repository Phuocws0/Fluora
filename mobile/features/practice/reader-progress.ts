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
