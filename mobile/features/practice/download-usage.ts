import type { DownloadEntry } from "./offline.storage";

export function completedDownloadBytes(entries: ReadonlyArray<Pick<DownloadEntry, "status" | "bytes">>): number {
  return entries.reduce((total, entry) => entry.status === "completed" ? total + entry.bytes : total, 0);
}
