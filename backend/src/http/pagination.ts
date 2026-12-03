import { isUuid, readQueryText, validationError } from "./validation.js";
export type PageQuery = { before?: Date; cursorId?: string; limit: number };
export function readPageQuery(query: unknown): PageQuery {
  const cursor = readQueryText(query, "cursor", { max: 200 });
  const rawBefore = readQueryText(query, "before", { max: 40 });
  const rawLimit = readQueryText(query, "limit", { max: 3 });
  if (cursor && rawBefore) throw validationError("Use cursor or before, not both.");
  const limit = rawLimit === undefined ? 20 : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw validationError("limit must be a whole number from 1 to 50.");
  if (cursor) {
    try {
      const value: unknown = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
      if (!Array.isArray(value) || value.length !== 2 || typeof value[0] !== "string" || !isUuid(value[1])) throw new Error();
      const before = new Date(value[0]);
      if (!Number.isFinite(before.getTime()) || before.toISOString() !== value[0]) throw new Error();
      return { before, cursorId: value[1], limit };
    } catch { throw validationError("cursor must be a valid pagination cursor."); }
  }
  if (rawBefore) {
    const before = new Date(rawBefore);
    if (!Number.isFinite(before.getTime())) throw validationError("before must be an ISO 8601 date-time.");
    return { before, limit };
  }
  return { limit };
}
export function createdBefore(page: PageQuery) {
  if (!page.before) return {};
  return page.cursorId ? { OR: [{ createdAt: { lt: page.before } }, { createdAt: page.before, id: { lt: page.cursorId } }] } : { createdAt: { lt: page.before } };
}
export function toPage<T extends { id: string; createdAt: Date }>(rows: T[], page: PageQuery) {
  const items = rows.slice(0,page.limit);
  const last = rows.length > page.limit ? items.at(-1) : undefined;
  return { items, nextBefore: last?.createdAt.toISOString() ?? null, nextCursor: last ? Buffer.from(JSON.stringify([last.createdAt.toISOString(),last.id])).toString("base64url") : null };
}
