/** Curated words used by the approved inline dictionary and word-map references.
 * Kept separate from seeded deck fixtures so extending lookup does not rewrite learner decks. */
export const TOOL_REFERENCE_VOCABULARY = [
  {
    word: "lively",
    phonetic: "/ˈlaɪv.li/",
    definition: "Full of activity and energy.",
    example: "The neighborhood café is always lively in the morning.",
  },
  {
    word: "travel",
    definition: "To go from one place to another.",
    example: "We travel by train.",
  },
  {
    word: "journey",
    definition: "An act of travelling from one place to another.",
    example: "The journey takes an hour.",
  },
  {
    word: "hotel",
    definition: "A place where people pay to stay while travelling.",
    example: "Our hotel is near the station.",
  },
  {
    word: "arrive",
    definition: "To reach a place at the end of a journey.",
    example: "We arrive at nine.",
  },
  {
    word: "act",
    definition: "To do something or take action.",
    example: "We should act now.",
  },
  {
    word: "action",
    definition: "Something that a person does.",
    example: "Take action today.",
  },
  {
    word: "active",
    definition: "Doing things or taking part in an activity.",
    example: "She leads an active life.",
  },
  {
    word: "activate",
    definition: "To make something start working.",
    example: "Press the button to activate it.",
  },
] as const;
