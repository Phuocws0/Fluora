import type { PlannerEntry } from "../../../types/learning";
export function validPlannerDate(value: string) {
  const date = new Date(value + "T00:00:00Z");
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}
export function plannerWeek(date: string, offset = 0) {
  const start = new Date(date + "T00:00:00Z");
  start.setUTCDate(
    start.getUTCDate() - ((start.getUTCDay() + 6) % 7) + offset * 7,
  );
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(start);
    day.setUTCDate(day.getUTCDate() + i);
    return day.toISOString().slice(0, 10);
  });
}
export function plannerSlot(time: string) {
  const hour = Number(time.slice(0, 2));
  return hour < 10 ? 0 : hour < 14 ? 1 : hour < 18 ? 2 : hour < 20 ? 3 : 4;
}
export function entriesInSlot(
  entries: PlannerEntry[],
  date: string,
  slot: number,
) {
  return entries.filter((e) => e.date === date && plannerSlot(e.time) === slot);
}
