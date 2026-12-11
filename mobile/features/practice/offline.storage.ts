import { Directory, File, Paths } from "expo-file-system";
import type { LessonOverview, CourseOverview, UnitOverview } from "../../types/learning";
import type { Story } from "./practice.types";

export type DownloadKind = "course" | "unit" | "lesson" | "story";
export type DownloadEntry = { id: string; targetId: string; title: string; kind: DownloadKind; status: "queued" | "downloading" | "completed" | "failed" | "cancelled"; progress: number; bytes: number; error: string | null; includeMedia: boolean; contentVersion?: number; revision: number };
export type OfflinePackage = { version: 1; owner: string; lessons: LessonOverview[]; story?: Story; course?: CourseOverview; unit?: UnitOverview; media: Record<string, string> };
export const STORAGE_LIMIT = 200 * 1024 * 1024;
function safe(value: string) { if (!/^[a-zA-Z0-9_-]{1,100}$/.test(value)) throw new Error("Invalid local storage key."); return value; }
function ownerDir(owner: string) { const dir = new Directory(Paths.document, "fluora-offline", safe(owner)); dir.create({ intermediates: true, idempotent: true }); return dir; }
function write(file: File, value: unknown) {
  if (!file.exists) file.create();
  file.writeSync(JSON.stringify(value));
}
export function packageDir(owner: string, id: string) { const dir = new Directory(ownerDir(owner), safe(id)); dir.create({ intermediates: true, idempotent: true }); return dir; }
export async function loadManifest(owner: string): Promise<DownloadEntry[]> {
  const library = ownerDir(owner);
  const file = new File(library, "manifest.json");
  if (!file.exists) return [];
  const parsed: unknown = JSON.parse(await file.text());
  if (!Array.isArray(parsed) || parsed.some(e =>
    !e || !["course", "unit", "lesson", "story"].includes(e.kind) ||
    typeof e.targetId !== "string" || e.id !== `${e.kind}-${e.targetId}` ||
    !["queued", "downloading", "completed", "failed", "cancelled"].includes(e.status) ||
    !Number.isFinite(e.bytes) || e.bytes < 0 || !Number.isFinite(e.progress) || e.progress < 0 || e.progress > 100
  )) throw new Error("Download index is damaged. Remove this account's local library to start again.");
  return (parsed as DownloadEntry[]).map(entry => {
    if (entry.status !== "completed") return entry;
    // Reconcile packages saved before writes completed synchronously.
    const directory = new Directory(library, safe(entry.id));
    if (!directory.exists || !new File(directory, "content.json").exists) {
      return { ...entry, status: "failed", progress: 0, bytes: 0, error: "Download files are missing. Tap Retry." };
    }
    return { ...entry, bytes: directory.size ?? entry.bytes };
  });
}
export function saveManifest(owner: string, entries: DownloadEntry[]) { write(new File(ownerDir(owner), "manifest.json"), entries); }
export function savePackage(owner: string, id: string, data: OfflinePackage) {
  const file = new File(packageDir(owner, id), "content.json"); write(file, data); return file.size;
}
export async function readPackage(owner: string, id: string): Promise<OfflinePackage> {
  const file = new File(ownerDir(owner), safe(id), "content.json");
  if (!file.exists) throw new Error("Download files are missing. Remove this item and download it again.");
  const data = JSON.parse(await file.text()) as OfflinePackage;
  if (!data || data.version !== 1 || data.owner !== owner || !Array.isArray(data.lessons) || !data.media || typeof data.media !== "object" || Array.isArray(data.media)) throw new Error("This download is incompatible. Download it again.");
  const target = data.story ? `story-${data.story.id}` : data.course ? `course-${data.course.id}` : data.unit ? `unit-${data.unit.id}` : data.lessons.length === 1 ? `lesson-${data.lessons[0]?.id}` : null;
  if (target !== id) throw new Error("Download content does not match this item. Download it again.");
  const folder = new Directory(ownerDir(owner), safe(id));
  for (const uri of Object.values(data.media)) {
    const name = typeof uri === "string" && uri.split("/").pop();
    if (!name || !/^media-\d+\.[a-zA-Z0-9]{1,5}$/.test(name)) throw new Error("Invalid downloaded media. Download it again.");
    const media = new File(folder, name);
    if (media.uri !== uri || !media.exists || media.size <= 0) throw new Error("Downloaded media is missing or empty. Download it again.");
  }
  return data;
}
export function removePackage(owner: string, id: string) { const dir = new Directory(ownerDir(owner), safe(id)); if (dir.exists) dir.delete(); }
export function clearLibrary(owner: string) { const dir = ownerDir(owner); dir.delete(); }
export async function readDraft(owner: string, key: string): Promise<unknown> { const file = new File(ownerDir(owner), `draft-${safe(key)}.json`); return file.exists ? JSON.parse(await file.text()) : null; }
export function writeDraft(owner: string, key: string, value: unknown) { write(new File(ownerDir(owner), `draft-${safe(key)}.json`), value); }
