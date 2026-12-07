import type { ReviewItem } from "./practice.types";

export type ReviewWindow = "today" | "1" | "3" | "7" | "later";
export const reviewWindows = [
  { id: "today", label: "Today", detail: "Due today, including overdue" },
  { id: "1", label: "+1 day", detail: "Tomorrow" },
  { id: "3", label: "+3 days", detail: "In 2–3 days" },
  { id: "7", label: "+7 days", detail: "In 4–7 days" },
  { id: "later", label: "Later", detail: "More than 7 days" },
] as const;

export function reviewWindow(
  nextReviewAt: string,
  now = new Date(),
): ReviewWindow | null {
  const due = new Date(nextReviewAt);
  if (!Number.isFinite(due.getTime())) return null;
  const day = (d: Date) =>
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const offset = (day(due) - day(now)) / 86400000;
  return offset <= 0
    ? "today"
    : offset === 1
      ? "1"
      : offset <= 3
        ? "3"
        : offset <= 7
          ? "7"
          : "later";
}

export function recallState(
  item: ReviewItem,
): "new" | "review" | "learned" | "mastered" {
  if (!item.recall?.attempts) return "new";
  if (!item.recall.lastCorrect) return "review";
  // A display filter for self-assessment, not an inferred language proficiency score.
  return (item.recall.rememberedStreak ?? 0) >= 3 ? "mastered" : "learned";
}
