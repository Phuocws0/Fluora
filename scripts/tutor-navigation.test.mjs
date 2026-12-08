import assert from "node:assert/strict";
import test from "node:test";
import { attachedContext, readNoteSource } from "../mobile/features/tutor/tutor-navigation.ts";

test("lesson help carries exactly the exercise or the submitted answer", () => {
  assert.deepEqual(attachedContext("ex-12"), {kind: "exercise", exerciseId: "ex-12"});
  assert.deepEqual(attachedContext(undefined, "ans-2"), {kind: "mistake", answerId: "ans-2"});
  for (const args of [[], ["ex", "answer"], [" "], [["first", "second"]]]) {
    assert.equal(attachedContext(...args), undefined);
  }
});

test("a saved note resolves its own source across pages", async () => {
  const calls = [];
  const api = { chat: async (id, cursor) => {
    calls.push([id, cursor]);
    return {chat: {id, version: 2}, messages: [{id: cursor ? "source" : "recent"}], nextCursor: cursor ? null : "p2"};
  }};
  assert.deepEqual(await readNoteSource(api, "my-chat", "source"), {id: "source"});
  assert.deepEqual(calls, [["my-chat", undefined], ["my-chat", "p2"]]);
});

test("an expired or removed source never opens a substitute reply", async () => {
  let calls = 0;
  const api = { chat: async () => { calls++; return {chat: {version: 1}, messages: [{id: "other"}], nextCursor: "repeated"}; }};
  await assert.rejects(readNoteSource(api, "chat", "missing"), /no longer available/);
  assert.equal(calls, 2);
  await assert.rejects(readNoteSource({chat: async () => { throw Error("Chat not found"); }}, "foreign", "id"), /not found/);
});

test("refresh is required if the source changes while loading older messages", async () => {
  let version = 0;
  const api = {chat: async () => ({chat: {version: ++version}, messages: [], nextCursor: "older"})};
  await assert.rejects(readNoteSource(api, "chat", "older-id"), /conversation changed/);
});

test("editing a preview note keeps its reply link and clearing history preserves its text", async () => {
  const { createTutorPreview } = await import("../mobile/features/tutor/tutor.preview.ts");
  const service = createTutorPreview();
  const { chat } = await service.createChat();
  const { tutorMessage } = await service.send(chat.id, "A practice question");
  await service.saveNote({ chatId: chat.id, messageId: tutorMessage.id, phrase: "First", pattern: "Example" });
  const [original] = (await service.notes()).notes;
  await service.editNote(original.id, { phrase: "Edited", pattern: "Example" });
  const [edited] = (await service.notes()).notes;
  assert.equal((await readNoteSource(service, edited.chatId, edited.messageId)).id, tutorMessage.id);
  await service.clearHistory();
  const [retained] = (await service.notes()).notes;
  assert.equal(retained.phrase, "Edited");
  assert.equal(retained.chatId, null);
  assert.equal(retained.messageId, null);
  assert.equal((await service.chats()).chats.length, 0);
});

test("history pagination retains one row per chat and stops on a repeated cursor", async () => {
  const { loadTutorPages } = await import("../mobile/features/tutor/tutor-navigation.ts");
  const calls = [];
  const result = await loadTutorPages("chats", async cursor => {
    calls.push(cursor);
    return cursor ? { chats: [{ id: "a", title: "Older" }, { id: "b" }], nextCursor: "again" }
      : { chats: [{ id: "a", title: "Renamed" }], nextCursor: "again" };
  }, 5);
  assert.deepEqual(calls, [undefined, "again"]);
  assert.deepEqual(result, { items: [{ id: "a", title: "Renamed" }, { id: "b" }], nextCursor: null });
});
