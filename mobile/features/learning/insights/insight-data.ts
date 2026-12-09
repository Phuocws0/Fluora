import type { SkillBaselineResult } from "../../../types/learning";
export type ActivityDay = {
  date: string;
  completedLessons: number;
  xp: number;
  answers: number;
  reviews: number;
  storiesCompleted: number;
  studyMinutes: number | null;
};
export type ActivityCalendar = {
  timezone: "UTC";
  startsAt: string;
  endsAt: string;
  days: ActivityDay[];
};
export function hasActivity(day: ActivityDay) {
  return (
    day.completedLessons + day.answers + day.reviews + day.storiesCompleted > 0
  );
}
export function calendarWeeks(days: ActivityDay[]) {
  return Array.from({ length: Math.ceil(days.length / 7) }, (_, i) =>
    days.slice(i * 7, i * 7 + 7),
  );
}
export function baselineAxes(data: SkillBaselineResult) {
  return ["listening", "speaking", "writing", "reading"].map((skill) => {
    const axis = data.axes.find((a) => a.skill === skill);
    return {
      skill,
      value:
        axis?.available && axis.confidence !== null
          ? Math.max(0, Math.min(100, axis.confidence))
          : null,
    };
  });
}
export function confidenceBand(value: number | null) {
  return value === null
    ? null
    : Math.min(3, Math.floor(Math.max(0, value) / 25));
}
