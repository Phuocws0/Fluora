import assert from "node:assert/strict";
import test from "node:test";
import { readLivePages } from "../mobile/features/community/live-pages.ts";

test("a moving boundary preserves the head row and its latest read state", async () => {
  const head = { items: [{ id: "a", read: true }], nextBefore: "older", unreadCount: 4 };
  const older = { items: [{ id: "a", read: false }, { id: "b", read: false }], nextBefore: null, unreadCount: 5 };
  const result = await readLivePages(async cursor => cursor ? older : head, 2);
  assert.deepEqual(result, { ...head, pagesRead: 2, nextBefore: null, items: [head.items[0], older.items[1]] });
});

test("a repeated cursor ends pagination without issuing a duplicate GET", async () => {
  const calls = [];
  const result = await readLivePages(async cursor => {
    calls.push(cursor);
    return { items: [{ id: cursor ?? "head" }], nextBefore: cursor === "a" ? "b" : "a" };
  }, 12);
  assert.deepEqual(calls, [undefined, "a", "b"]);
  assert.equal(result.nextBefore, null);
  assert.equal(result.pagesRead, 3);
});

test("a failure partway through cannot publish a partial feed", async () => {
  const load = async cursor => {
    if (cursor) throw new Error("network unavailable");
    return { items: [{ id: "a" }], nextBefore: "older" };
  };
  assert.equal((await readLivePages(load, 1)).nextBefore, "older");
  await assert.rejects(readLivePages(load, 2), /network unavailable/);
});
