import type {
  WritingAssessment,
  WritingDraft,
  WritingVersion,
} from "../practice.types";
export type WritingBuffer = {
  draftId: string | null;
  selectedVersion: number | null;
  editBaseVersion: number | null;
  title: string;
  text: string;
  baseText: string;
  revision: string;
  rubric: Record<string, number>;
};
export const freshWritingBuffer = (text = ""): WritingBuffer => ({
  draftId: null,
  selectedVersion: null,
  editBaseVersion: null,
  title: "My writing",
  text,
  baseText: "",
  revision: "",
  rubric: {},
});
export function parseWritingBuffer(value: unknown): WritingBuffer {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("The local writing buffer is unreadable.");
  const row = value as Record<string, unknown>;
  // Earlier workspaces only recorded the selected version. Use it as the
  // conservative save baseline instead of accepting an unseen server version.
  const editBaseVersion = row.editBaseVersion === undefined ? row.selectedVersion : row.editBaseVersion;
  if (
    !(row.draftId === null || typeof row.draftId === "string") ||
    !(row.selectedVersion === null || Number.isInteger(row.selectedVersion)) ||
    !["title", "text", "baseText", "revision"].every(
      (key) => typeof row[key] === "string",
    ) ||
    !row.rubric ||
    typeof row.rubric !== "object" ||
    Array.isArray(row.rubric) ||
    Object.values(row.rubric).some(
      (score) => !Number.isInteger(score) || score < 0 || score > 4,
    )
  )
    throw new Error("The local writing buffer is unreadable.");
  const rubric = row.rubric as Record<string, number>;
  if (
    Object.keys(rubric).some(
      (key) => !["meaning", "grammar", "vocabulary", "flow"].includes(key),
    ) ||
    (row.draftId === null) !== (row.selectedVersion === null) ||
    (typeof row.selectedVersion === "number" && row.selectedVersion < 1) ||
    (typeof row.selectedVersion === "number"
      ? typeof editBaseVersion !== "number" || !Number.isInteger(editBaseVersion) || editBaseVersion < row.selectedVersion
      : editBaseVersion !== null) ||
    (row.text as string).length > 5000 ||
    (row.revision as string).length > 5000 ||
    (row.title as string).length > 120
  )
    throw new Error("The local writing buffer is unreadable.");
  return { ...row, editBaseVersion } as WritingBuffer;
}

export function writingSaveVersion(draft: WritingDraft, buffer: WritingBuffer) {
  if (draft.id !== buffer.draftId || buffer.editBaseVersion !== draft.version)
    throw new Error("A newer version was saved to your account. Open it or save your local text as a new copy.");
  return buffer.editBaseVersion;
}
export function boundWritingVersion(
  draft: WritingDraft | null,
  buffer: WritingBuffer,
): WritingVersion | null {
  if (!draft || draft.id !== buffer.draftId) return null;
  const version = draft.versions?.find(
    (row) => row.version === buffer.selectedVersion,
  );
  return version?.draftId === draft.id && version.text === buffer.text
    ? version
    : null;
}
export function versionAssessment(
  version: WritingVersion | null,
): WritingAssessment | null {
  const assessment =
    version?.selfAssessment ??
    (version?.review?.source === "self_assessment" ? version.review : null);
  return assessment?.version === version?.version ? assessment : null;
}
export function bufferForVersion(
  draft: WritingDraft,
  version: WritingVersion,
): WritingBuffer {
  return {
    draftId: draft.id,
    selectedVersion: version.version,
    editBaseVersion: draft.version,
    title: draft.title,
    text: version.text,
    baseText: version.text,
    revision: "",
    rubric: versionAssessment(version)?.rubric ?? {},
  };
}
