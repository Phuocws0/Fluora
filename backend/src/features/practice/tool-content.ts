/** Versioned reference content shared by online tools and offline snapshots. Keys stay server-side. */
export const TOOL_CONTENT_VERSION = 2;
export const WRITING_SAMPLE = {
  text: "Yesterday I go to the market and buy a fresh apple.",
  revision: "Yesterday I went to the market and bought a fresh apple.",
  annotations: [
    { start: 12, end: 14, replacement: "went", explanation: "Use past tense with yesterday." },
    { start: 33, end: 36, replacement: "bought", explanation: "Keep both actions in the past tense." },
  ],
};
export const TOOL_CONTENT = {
  listening: { modes: ["pairs", "dictation", "gap", "conversation"], audio: { source: "bundled_pcm", bundleVersion: 1, language: "en-US", rates: [0.75, 1, 1.25] }, transcript: "I usually take the train to work.", gapPrompt: "I usually take ___ train to work.", pairs: [{ word: "ship", phoneme: "/ɪ/" }, { word: "sheep", phoneme: "/iː/" }], conversation: [{ speaker: "A", text: "Excuse me." }, { speaker: "B", text: "Sure! How can I help you?" }] },
  pronunciation: { modes: ["sounds", "rhythm", "studio"], audio: { source: "bundled_pcm", bundleVersion: 1, language: "en-US" }, phrase: "I would like some tea.", phonemes: [{ sound: "/θ/", word: "thought", guidance: "Place your tongue between your teeth and release air gently." }], rhythm: [{ text: "I", stressed: false }, { text: "would", stressed: false }, { text: "LIKE", stressed: true }, { text: "some tea", stressed: false }], recordingStorage: "device_only", scoreSource: "self_assessment" },
  writing: { modes: ["canvas", "annotated", "compare", "rubric"], prompt: "Describe your favorite place.", sample: WRITING_SAMPLE, rubric: ["meaning", "grammar", "vocabulary", "flow"], scoreRange: [0, 4], reviewSources: ["guided_sample", "self_assessment"] },
  grammar: { modes: ["reference", "verbs"], matrix: [{ tense: "present", example: "I work.", meaning: "Routine", form: "S + verb", timeWord: "every day" }, { tense: "past", example: "I worked.", meaning: "Finished action", form: "S + past verb", timeWord: "yesterday" }, { tense: "future", example: "I will work.", meaning: "Future plan", form: "S + will + verb", timeWord: "tomorrow" }], verb: "be", forms: { present: { I: "am", you: "are", "he / she": "is", we: "are", they: "are" }, past: { I: "was", you: "were", "he / she": "was", we: "were", they: "were" } } },
  "word-map": { modes: ["map", "sort", "collocation", "family"], root: "travel", relations: ["ticket", "journey", "hotel", "arrive"], sorting: [{ word: "bread", category: "Food" }, { word: "station", category: "Places" }, { word: "apple", category: "Food" }, { word: "park", category: "Places" }], collocation: { stem: "make", choices: ["a decision", "a homework", "a sunshine"] }, family: [{ word: "act", kind: "verb" }, { word: "action", kind: "noun" }, { word: "active", kind: "adjective" }, { word: "activate", kind: "verb" }] },
  city: { modes: ["directions"], places: ["Café", "Market", "Station"], instructions: "Turn left, then go straight.", locationSource: "curated_diagram" },
  cafe: { modes: ["order"], currency: "USD", menu: [{ name: "Coffee", price: 3 }, { name: "Tea", price: 2 }, { name: "Sandwich", price: 5 }, { name: "Fruit bowl", price: 4 }] },
  transit: { modes: ["journey"], stops: [{ name: "Home", time: "09:05" }, { name: "Central Square", time: "09:12" }, { name: "Museum", time: "09:19" }, { name: "Station", time: "09:27" }], timetableSource: "curated_outbound_journey" },
} as const;
export type ToolId = keyof typeof TOOL_CONTENT;
export function isToolId(value: string): value is ToolId { return Object.hasOwn(TOOL_CONTENT, value); }
