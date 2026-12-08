import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
import { test } from "node:test";

async function load(path, imports) {
  const context = vm.createContext({});
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const module = new vm.SourceTextModule(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText, { context });
  await module.link(name => {
    const exports = imports[name]; assert(exports, `Unexpected import ${name}`);
    return new vm.SyntheticModule(Object.keys(exports), function () { for (const [key, value] of Object.entries(exports)) this.setExport(key, value); }, { context });
  });
  await module.evaluate(); return module.namespace;
}
async function intents(store) {
  return load("../mobile/features/tutor/send-intent.ts", {
    "expo-crypto": { randomUUID, CryptoDigestAlgorithm: { SHA256: "sha256" }, digestStringAsync: async (_, input) => createHash("sha256").update(input).digest("hex") },
    "expo-secure-store": { getItemAsync: async key => store.get(key) ?? null, setItemAsync: async (key, value) => store.set(key, value), deleteItemAsync: async key => store.delete(key) },
  });
}
test("tutor retry survives a client restart without persisting private prompt text", async () => {
  const store = new Map(); const first = await intents(store); let key;
  await assert.rejects(first.sendWithIntent("owned-chat-A", "private synthetic text", async id => { key = id; throw new Error("response lost"); }));
  assert(!JSON.stringify([...store]).includes("private synthetic text"));
  const restarted = await intents(store);
  await restarted.sendWithIntent("owned-chat-B", "private synthetic text", async id => assert.notEqual(id, key));
  await restarted.sendWithIntent("owned-chat-A", "private synthetic text", async id => assert.equal(id, key));
  assert.equal(store.size, 0);
  await restarted.sendWithIntent("owned-chat-A", "private synthetic text", async id => assert.notEqual(id, key));
});
test("tutor cannot submit when intent storage fails; changed input is a new intent", async () => {
  const broken = { get: () => null, set: () => { throw new Error("storage full"); }, delete() {} };
  let submitted = false;
  await assert.rejects((await intents(broken)).sendWithIntent("chat", "text", async () => { submitted = true; }));
  assert.equal(submitted, false);
  const api = await intents(new Map()); let old;
  await assert.rejects(api.sendWithIntent("chat", "text1", async key => { old = key; throw new Error("offline"); }));
  await api.sendWithIntent("chat", "text2", async key => assert.notEqual(key, old));
});
test("Tutor adapter sends typed context/revision/key and preserves feedback, source and cursor DTOs", async () => {
  const calls = [];
  const chat = { id: "chat", title: "Test", saved: true, version: 8, expiresAt: null, scenario: null, currentTurn: null };
  const message = { id: "reply", role: "tutor", body: "text", createdAt: "2026-12-03", version: 2, replyToId: "learner", context: null, provenance: { source: "llm", contextKind: "mistake", rubricVersion: "exercise-result-v1" }, feedback: { verdict: "try_again", explanation: "rule", correction: null, source: "submitted_answer", criterion: "recorded_answer_result", rubricVersion: "exercise-result-v1" } };
  const json = object => JSON.parse(JSON.stringify(object));
  const module = await load("../mobile/features/tutor/tutor.service.ts", {
    "../../services/api": {
      postJson: async (url, body, timeout) => { calls.push({ url, body: json(body), timeout }); return { chat, userMessage: { ...message, id: "learner", role: "learner", feedback: null }, tutorMessage: message, feedback: message.feedback }; },
      getJson: async url => { calls.push({ url }); return url.includes("/notes") ? { notes: [], nextCursor: "notes2" } : url.includes("chats/") ? { chat, messages: [message], nextCursor: "page2" } : { chats: [chat], nextCursor: "chats2" }; },
      patchJson: async (url, body) => { calls.push({ url, body: json(body) }); return url.includes("/chats/") ? { chat: { ...chat, version: chat.version + 1, title: body.title ?? chat.title, saved: body.saved ?? chat.saved } } : {}; }, deleteJson: async () => ({}),
    },
    "./send-intent": { sendWithIntent: async (_id, _input, submit) => submit("synthetic-uuid") },
  });
  const result = await module.tutorApi.send("chat", "Explain", { learningContext: { kind: "mistake", answerId: "owned-answer" }, expectedVersion: 7 });
  assert.deepEqual(calls[0], { url: "/tutor/chats/chat/messages", body: { message: "Explain", context: { kind: "mistake", answerId: "owned-answer" }, clientMutationId: "synthetic-uuid", expectedVersion: 7 }, timeout: 75000 });
  assert.equal(result.chat.version, 8); assert.equal(result.tutorMessage.version, 2);
  assert.equal(result.feedback.source, "submitted_answer"); assert.equal(result.tutorMessage.provenance.source, "llm");
  const page = await module.tutorApi.chat("chat", "opaque+cursor");
  assert.equal(page.nextCursor, "page2"); assert(calls.at(-1).url.endsWith("cursor=opaque%2Bcursor"));
  assert.equal((await module.tutorApi.chats("older")).nextCursor, "chats2");
  assert.equal((await module.tutorApi.notes("older")).nextCursor, "notes2");
  const renamed = await module.tutorApi.rename("chat", "Renamed", 8);
  assert.deepEqual(calls.at(-1).body, { title: "Renamed", expectedVersion: 8 });
  assert.equal(renamed.chat.title, "Renamed");
  assert.equal(renamed.chat.version, 9);
  const saved = await module.tutorApi.setChatSaving("chat", false, 8);
  assert.deepEqual(calls.at(-1).body, { saved: false, expectedVersion: 8 });
  assert.equal(saved.chat.saveHistory, false);
  assert.equal(saved.chat.version, 9);
});
async function stateModule() {
  return load("../mobile/features/tutor/tutor-state.ts", {});
}
test("tutor send preserves pagination and appends one deduped pair", async () => {
  const { appendSendResult } = await stateModule();
  const base = {
    chat: { id: "c", title: "t", saveHistory: true, version: 4 },
    messages: [{ id: "m1", role: "user", content: "hi", createdAt: "2026-12-03" }],
    nextCursor: "older-page-2",
  };
  const detail = appendSendResult(base, {
    userMessage: { id: "m2", role: "user", content: "again", createdAt: "2026-12-03" },
    tutorMessage: { id: "r2", role: "tutor", content: "reply", createdAt: "2026-12-03" },
    chat: { ...base.chat, version: 5 },
    nextTurn: null,
  });
  assert.equal(detail.nextCursor, "older-page-2");
  assert.equal(JSON.stringify(detail.messages.map(m => m.id)), JSON.stringify(["m1", "m2", "r2"]));
  assert.equal(detail.chat.version, 5);
});

test("tutor send dedupes an existing message id without duplicating it", async () => {
  const { appendSendResult } = await stateModule();
  const existing = { id: "m2", role: "user", content: "again", createdAt: "2026-12-03" };
  const detail = appendSendResult(
    { chat: { id: "c", title: "t", saveHistory: true, version: 1 }, messages: [existing], nextCursor: null },
    { userMessage: existing, tutorMessage: { id: "r2", role: "tutor", content: "reply", createdAt: "2026-12-03" }, chat: { id: "c", title: "t", saveHistory: true, version: 2 } },
  );
  assert.equal(JSON.stringify(detail.messages.map(m => m.id)), JSON.stringify(["m2", "r2"]));
});

test("tutor rename applies the bumped chat version without dropping messages or pagination", async () => {
  const { applyChatMetadata } = await stateModule();
  const detail = {
    chat: { id: "c", title: "Old", saveHistory: true, version: 7 },
    messages: [{ id: "m1", role: "user", content: "x", createdAt: "2026-12-03" }],
    nextCursor: "page-3",
  };
  const next = applyChatMetadata(detail, { id: "c", title: "Renamed", saveHistory: true, version: 8 });
  assert.equal(next.chat.title, "Renamed");
  assert.equal(next.chat.version, 8);
  assert.equal(next.nextCursor, "page-3");
  assert.equal(JSON.stringify(next.messages.map(m => m.id)), JSON.stringify(["m1"]));
});

test("Tutor API failures propagate instead of silently selecting preview data", async () => {
  const error = Object.assign(new Error("Unavailable"), { status: 503 });
  const fail = async () => { throw error; };
  const module = await load("../mobile/features/tutor/tutor.service.ts", {
    "../../services/api": { postJson: fail, getJson: fail, patchJson: fail, deleteJson: fail },
    "./send-intent": { sendWithIntent: async (_id, _input, submit) => submit("key") },
  });
  await assert.rejects(module.tutorApi.send("chat", "question"), e => e.status === 503);
});

test("two open screens cannot overwrite the same chat's pending send intent", async () => {
  const store = new Map();
  const client = await intents(store);
  let finish;
  const wait = new Promise(resolve => { finish = resolve; });
  const first = client.sendWithIntent("a", "first", () => wait);
  await assert.rejects(client.sendWithIntent("a", "second", assert.fail), /already being sent/);
  await client.sendWithIntent("b", "independent", async () => "done");
  finish("reply");
  assert.equal(await first, "reply");
  assert.equal(store.size, 0);
});

test("a lost reply reloads later turns and survives a second network interruption", async () => {
  const storage = new Map();
  const client = await intents(storage);
  const keys = [];
  const chat = { id: "c", version: 4, title: "Restored", saved: true, status: "active" };
  const msg = id => ({ id, role: "tutor", body: id, version: 1 });
  let reads = 0;
  const { tutorApi } = await load("../mobile/features/tutor/tutor.service.ts", {
    "./send-intent": client,
    "../../services/api": {
      postJson: async (_, input) => {
        keys.push(input.clientMutationId);
        if (keys.length === 1) throw Error("lost after commit");
        return { chat, userMessage: msg("original"), tutorMessage: msg("reply"), replayed: true };
      },
      getJson: async () => {
        if (++reads === 1) throw Error("refresh interrupted");
        return { chat, messages: [msg("other device"), msg("reply"), msg("original")], nextCursor: "older" };
      },
      deleteJson() {}, patchJson() {},
    },
  });
  const send = () => tutorApi.send("c", "practice");
  await assert.rejects(send(), /lost after commit/);
  await assert.rejects(send(), /refresh interrupted/);
  const result = await send();
  assert.equal(new Set(keys).size, 1);
  assert.equal(storage.size, 0);
  const { appendSendResult } = await stateModule();
  const restored = appendSendResult({ chat: { id: "c", version: 1 }, messages: [] }, result);
  assert.deepEqual(Array.from(restored.messages, m => m.content), ["original", "reply", "other device"]);
  assert.equal(restored.nextCursor, "older");
});
