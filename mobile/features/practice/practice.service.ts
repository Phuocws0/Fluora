import { apiBaseUrl, deleteJson, getJson, patchJson, postJson, putJson } from "../../services/api";
import type { ReadingCondition, ComprehensionResult, Bookmark, CardInput, Deck, DictionaryEntry, ImportMapping, ImportPreview, ImportRow, PracticeSummary, ReadingProgress, ReviewItem, Story, StorySummary, Tool, ToolSession, WordCard, WritingDraft, WritingReview, WritingVersion } from "./practice.types";

export const practiceApi = {
  summary: () => getJson<PracticeSummary>("/practice"),
  tools: async () => (await getJson<{ tools: Tool[] }>("/study-tools")).tools,
  tool: async (id: string) => (await getJson<{ tool: Tool }>(`/study-tools/${encodeURIComponent(id)}`)).tool,
  saveToolSession: (toolId: string, contentVersion: number, input: Record<string, unknown>, token: string | null) => postJson<{ session: ToolSession }>("/practice/sessions", { toolId, contentVersion, input }, undefined, token),
  toolSessions: async (token: string, filter?: {toolId: string; mode: string; contentVersion: number}) => (await getJson<{ sessions: ToolSession[] }>(`/practice/sessions${filter ? `?toolId=${encodeURIComponent(filter.toolId)}&mode=${encodeURIComponent(filter.mode)}&contentVersion=${filter.contentVersion}` : ""}`, token)).sessions,
  writingDrafts: async (token: string) => (await getJson<{ drafts: WritingDraft[] }>("/writing-drafts", token)).drafts,
  writingDraft: async (id: string, token: string) => (await getJson<{ draft: WritingDraft }>(`/writing-drafts/${id}`, token)).draft,
  createWritingDraft: async (title: string, text: string, token: string, clientDraftId?: string) => (await postJson<{ draft: WritingDraft }>("/writing-drafts", { title, text, clientDraftId }, undefined, token)).draft,
  reviseWritingDraft: async (id: string, expectedVersion: number, text: string, title: string, token: string) => (await postJson<{ version: WritingVersion }>(`/writing-drafts/${id}/versions`, { expectedVersion, text, title }, undefined, token)).version,
  reviewWritingDraft: async (id: string, version: number, input: { source: "guided_sample" } | { source: "self_assessment"; rubric: Record<string, number> }, token: string) => (await postJson<{ review: WritingReview }>(`/writing-drafts/${id}/reviews`, { version, ...input }, undefined, token)).review,
  deleteWritingDraft: (id: string, token: string) => deleteJson<{ deleted: boolean }>(`/writing-drafts/${id}`, undefined, token),
  dictionary: async (word: string, token?: string) => (await getJson<{ entry: DictionaryEntry }>(`/dictionary?query=${encodeURIComponent(word.trim())}`, token)).entry,
  decks: async () => (await getJson<{ sets: Deck[] }>("/vocabulary/sets")).sets,
  deck: (id: string) => getJson<{ set: Deck; cards: WordCard[] }>(`/vocabulary/sets/${id}`),
  createDeck: (name: string) => postJson<{ set: Deck }>("/vocabulary/sets", { name }),
  renameDeck: (id: string, name: string) => patchJson<{ set: Deck }>(`/vocabulary/sets/${id}`, { name }),
  deleteDeck: (id: string) => deleteJson<{ deleted: boolean }>(`/vocabulary/sets/${id}`),
  createCard: (id: string, input: CardInput) => postJson<{ card: WordCard }>(`/vocabulary/sets/${id}/cards`, input),
  updateCard: (id: string, input: CardInput) => patchJson<{ card: WordCard }>(`/vocabulary/cards/${id}`, input),
  deleteCard: (id: string) => deleteJson<{ deleted: boolean }>(`/vocabulary/cards/${id}`),
  preview: (filename: string, rows: ImportRow[], mapping: ImportMapping) => postJson<ImportPreview>("/vocabulary/import/preview", { filename, rows, mapping }),
  import: (destinationSetId: string, rows: ImportRow[], mapping: ImportMapping, clientMutationId?: string, token?: string | null) => postJson<{ importedCount: number }>("/vocabulary/import", { destinationSetId, rows, mapping, clientMutationId }, undefined, token),
  reviews: async (kind?: string, includeScheduled = false) => (await getJson<{ items: ReviewItem[] }>(`/practice/review-items?includeScheduled=${includeScheduled}${kind ? `&kind=${kind}` : ""}`)).items,
  createReview: (front: string, back: string) => postJson<{ item: ReviewItem }>("/practice/review-items", { front, back, kind: "custom" }),
  updateReview: (id: string, front: string, back: string) => patchJson<{ item: ReviewItem }>(`/practice/review-items/${id}`, { front, back }),
  deleteReview: (id: string) => deleteJson<{ deleted: boolean }>(`/practice/review-items/${id}`),
  answerReview: (id: string, correct: boolean, clientMutationId?: string, token?: string | null) => postJson<{ result: { correct: boolean }; nextReviewAt: string }>(`/practice/review-items/${id}/answers`, { correct, clientMutationId }, undefined, token),
  stories: async () => (await getJson<{ stories: StorySummary[] }>("/stories")).stories,
  story: async (id: string) => {
    const { story } = await getJson<{ story: Story }>(`/stories/${id}`);
    const content = story.content;
    if (typeof content !== "object" || !content || !("paragraphs" in content) || !Array.isArray(content.paragraphs)) return story;
    const paragraphs = content.paragraphs.map(row => {
      if (typeof row?.audioUrl === "string" && row.audioUrl.startsWith("/media/stories/")) {
        return { ...row, audioUrl: new URL(row.audioUrl, apiBaseUrl).href };
      }
      return row;
    });
    return { ...story, content: { ...content, paragraphs } };
  },
  checkComprehension: async (id: string, contentVersion: number, questionIndex: number, optionIndex: number, paragraphIndex: number) =>
    (await postJson<{ session: { result: ComprehensionResult } }>(`/stories/${id}/comprehension`, { contentVersion, questionIndex, optionIndex, paragraphIndex })).session.result,
  reading: async (id: string) => (await getJson<{ progress: ReadingProgress | null }>(`/stories/${id}/progress`)).progress,
  saveReading: (id: string, position: number, completed: boolean, condition?: ReadingCondition, token?: string | null) => putJson<{ progress: ReadingProgress }>(`/stories/${id}/progress`, { position, completed, ...condition }, token),
  resetReading: (id: string, condition?: ReadingCondition, token?: string | null) => deleteJson<{ deleted: boolean }>(`/stories/${id}/progress`, condition, token),
  bookmarks: async (token?: string) => (await getJson<{ bookmarks: Bookmark[] }>("/bookmarks", token)).bookmarks,
  bookmark: (targetType: "story" | "word", targetId: string, token?: string) => postJson<{ bookmark: Bookmark }>("/bookmarks", { targetType, targetId }, undefined, token),
  editBookmark: (id: string, note: string | null, tag: string | null) => patchJson<{ bookmark: Bookmark }>(`/bookmarks/${id}`, { note, tag }),
  removeBookmark: (id: string, token?: string) => deleteJson<{ deleted: boolean }>(`/bookmarks/${id}`, undefined, token),
};
