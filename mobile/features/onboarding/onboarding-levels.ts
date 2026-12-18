/** Visible levels are the same CEFR values saved in learner settings and placement results. */
export const ONBOARDING_LEVELS = [
  { id: "A1", label: "A1", desc: "Beginner", caption: "New" },
  { id: "A2", label: "A2", desc: "Elementary", caption: "Basics" },
  { id: "B1", label: "B1", desc: "Intermediate", caption: "Talks" },
  { id: "B2", label: "B2", desc: "Upper intermediate", caption: "Ideas" },
  { id: "C1", label: "C1", desc: "Advanced", caption: "Fluent" },
  { id: "C2", label: "C2", desc: "Proficient", caption: "Mastery" },
] as const;
