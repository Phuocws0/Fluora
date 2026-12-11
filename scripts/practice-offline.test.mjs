import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { parseImport } from "../mobile/features/practice/import.ts";
import { readingCondition, recoverLegacyProgress, resumePosition } from "../mobile/features/practice/reader-progress.ts";
import { parseReading } from "../mobile/features/practice/reading.ts";

test("CSV imports preserve quoted commas, quotes, CRLF and multiline fields", () => {
  const rows = parseImport('\uFEFFterm,meaning,example\r\nhello,"a greeting, politely","He said ""hello""."\r\nname,identity,"line one\nline two"');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].meaning, "a greeting, politely");
  assert.equal(rows[0].example, 'He said "hello".');
  assert.equal(rows[1].example, "line one\nline two");
});
test("CSV/JSON validation rejects ambiguous headers, malformed quotes and oversized imports", () => {
  assert.throws(() => parseImport("word,word\na,b"), /distinct/);
  assert.throws(() => parseImport('front,back\n"unclosed,value'), /unclosed/);
  assert.throws(() => parseImport('front,back\n"hello"extra,greeting'), /closing CSV quote/);
  assert.throws(() => parseImport("front,back\na,b,c"), /expected/);
  assert.throws(() => parseImport(JSON.stringify([{ term: 1, meaning: "text" }])), /text values/);
  assert.throws(() => parseImport(JSON.stringify(Array.from({ length: 501 }, () => ({ a: "a", b: "b" })))), /500/);
  assert.throws(() => parseImport("a".repeat(1024 * 1024 + 1)), /1 MB/);
  assert.equal(parseImport('[{"front":"hello","back":"greeting"}]')[0].front, "hello");
});
test("reader parses article, dialogue, quote and challenge content without assuming answer keys", () => {
  const parsed = parseReading({ paragraphs: ["An article.", { speaker: "Mia", text: "Hello." }, { text: "A quote.", quote: true }, null], comprehension: [{ question: "Who speaks?", options: ["Mia", 123] }], challenge: { lessonId: "lesson-1", exerciseId: "exercise-1" } });
  assert.equal(parsed.paragraphs.length, 3);
  assert.equal(parsed.paragraphs[1].speaker, "Mia");
  assert.equal(parsed.paragraphs[2].quote, true);
  assert.deepEqual(parsed.questions[0].options, ["Mia"]);
  assert.deepEqual(parsed.challenge, { lessonId: "lesson-1", exerciseId: "exercise-1" });
  assert.equal(parseReading({ challenge: { lessonId: "lesson-1" } }).challenge, null);
  assert.equal(parseReading(null).paragraphs.length, 0);
});

async function offlineRuntime({ holdMedia = false, mediaStatus = 200, mediaBody = "local-audio-data", writeError } = {}) {
  const files = new Map(), directories = new Set();
  const transfers = [];
  const path = (...segments) => segments.map(p => typeof p === "string" ? p : p.uri).join("/").replace(/\/{2,}/g, "/");
  class Directory {
    constructor(...segments) { this.uri = path(...segments); }
    get exists() { return directories.has(this.uri); }
    get size() {
      return [...files].filter(([name]) => name.startsWith(`${this.uri}/`))
        .reduce((total, [, value]) => total + Buffer.byteLength(value), 0);
    }
    create() { directories.add(this.uri); }
    delete() { for (const key of files.keys()) if (key.startsWith(`${this.uri}/`)) files.delete(key); for (const key of directories) if (key === this.uri || key.startsWith(`${this.uri}/`)) directories.delete(key); }
  }
  class File {
    constructor(...segments) { this.uri = path(...segments); }
    get exists() { return files.has(this.uri); }
    get size() { return Buffer.byteLength(files.get(this.uri) ?? ""); }
    create() { files.set(this.uri, ""); }
    async write(value) {
      await new Promise(resolve => setImmediate(resolve));
      this.writeSync(value);
    }
    writeSync(value) { if (writeError && this.uri.endsWith("/content.json")) throw new Error(writeError); assert.ok(this.exists, "create a file before writing"); files.set(this.uri, value); }
    async text() { if (!this.exists) throw new Error("missing file"); return files.get(this.uri); }
    delete() { files.delete(this.uri); }
  }
  function createDownloadResumable(_url, uri, _options, onProgress) {
    let finish;
    const transfer = {
      cancelled: false,
      async cancelAsync() { this.cancelled = true; finish?.(undefined); },
      async downloadAsync() {
        const destination = new File(uri);
        destination.create(); destination.writeSync(mediaBody);
        onProgress({ totalBytesWritten: destination.size, totalBytesExpectedToWrite: destination.size });
        return holdMedia ? new Promise(resolve => { finish = resolve; }) : { uri, status: mediaStatus };
      },
    };
    transfers.push(transfer);
    return transfer;
  }
  class ApiError extends Error { constructor(message, status) { super(message); this.status = status; } }
  let getLesson = async id => ({ id, title: id, exercises: [{ id: "exercise", type: "listening_choice", content: { audioUrl: "https://example.test/prompt.mp3" } }] });
  const learning = {
    getCourse: async id => ({ id, title: "Course", units: [{ id: "unit", lessons: [{ id: "lesson-1" }, { id: "lesson-2" }] }] }),
    getUnit: async id => ({ id, title: "Unit", lessons: [{ id: "lesson-1" }] }),
    getLesson: id => getLesson(id),
  };
  const context = vm.createContext({ URL, Date, Map, Set, Error });
  const cache = new Map();
  async function load(name) {
    if (cache.has(name)) return cache.get(name);
    const source = await readFile(new URL(`../mobile/features/practice/${name}.ts`, import.meta.url), "utf8");
    const module = new vm.SourceTextModule(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText, { context });
    cache.set(name, module);
    await module.link(async specifier => {
      if (specifier === "./offline.storage") return load("offline.storage");
      const exports = specifier === "expo-file-system" ? { File, Directory, Paths: { document: "/documents" } }
        : specifier === "expo-file-system/legacy" ? { createDownloadResumable }
        : specifier.includes("learning.service") ? learning
        : specifier.includes("practice.service") ? { practiceApi: { story: async id => ({ id, title: "Story", kind: "article", contentVersion: 3, content: { paragraphs: [{ text: "Saved story", audioUrl: "https://example.test/story.mp3" }] } }) } }
        : { ApiError };
      return new vm.SyntheticModule(Object.keys(exports), function () { for (const [key, value] of Object.entries(exports)) this.setExport(key, value); }, { context });
    });
    return module;
  }
  const downloads = await load("downloads"); await downloads.evaluate();
  const storage = cache.get("offline.storage").namespace;
  return { api: downloads.namespace, storage, files, transfers, setLesson: value => { getLesson = value; } };
}
test("private writing workspaces restore after navigation and do not cross account boundaries", async () => {
  const { storage } = await offlineRuntime();
  const workspace = { draftId: "owned-draft", selectedVersion: 2, title: "Private title", text: "An unsent local revision", baseText: "Saved version two", revision: "", rubric: {} };
  storage.writeDraft("alice", "writing-workspace", workspace);
  assert.equal(await storage.readDraft("bob", "writing-workspace"), null);
  assert.deepEqual(JSON.parse(JSON.stringify(await storage.readDraft("alice", "writing-workspace"))), workspace);
  storage.writeDraft("bob", "writing-workspace", { ...workspace, text: "Bob's separate buffer" });
  assert.equal((await storage.readDraft("alice", "writing-workspace")).text, "An unsent local revision");
});
async function until(api, owner, predicate) {
  const current = () => api.downloadSnapshot(owner);
  if (predicate(current())) return;
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { unsubscribe(); reject(new Error("Queue did not reach the expected state.")); }, 3000);
    const unsubscribe = api.subscribeDownloads(() => { if (predicate(current())) { clearTimeout(timer); unsubscribe(); resolve(); } });
  });
}
test("downloads persist course content and media, expose real progress, and isolate account libraries", async () => {
  const { api, storage, files } = await offlineRuntime();
  const states = [];
  const unsub = api.subscribeDownloads(() => states.push(api.downloadSnapshot("alice")[0]?.status));
  await api.addDownload("alice", "course", "course-1", "English", true);
  await until(api, "alice", entries => entries[0]?.status === "completed"); unsub();
  assert.ok(states.includes("queued")); assert.ok(states.includes("downloading"));
  const entry = api.downloadSnapshot("alice")[0]; assert.equal(entry.progress, 100); assert.ok(entry.bytes > 0);
  const lesson = await api.offlineLesson("alice", "lesson-1"); assert.ok(lesson.exercises[0].content.audioUrl.startsWith("/documents/fluora-offline/alice/"));
  assert.equal(await api.offlineLesson("bob", "lesson-1"), null);
  assert.ok((await storage.readPackage("alice", entry.id)).lessons.length === 2);
  await api.cancelDownload("alice", entry.id, true);
  assert.equal(api.downloadSnapshot("alice").length, 0);
  assert.ok(![...files.keys()].some(key => key.includes("course-course-1/")));
});
test("cancelled in-flight downloads cannot resurrect files; retry keeps the new revision", async () => {
  const { api, files, setLesson } = await offlineRuntime();
  let release;
  setLesson(() => new Promise(resolve => { release = resolve; }));
  await api.addDownload("alice", "lesson", "one", "Lesson", false);
  await until(api, "alice", entries => entries[0]?.status === "downloading");
  await api.cancelDownload("alice", "lesson-one");
  assert.equal(api.downloadSnapshot("alice")[0].status, "cancelled");
  release({ id: "one", exercises: [] });
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(![...files.keys()].some(key => key.includes("lesson-one/content.json")));
  setLesson(async id => ({ id, exercises: [] }));
  await api.retryDownload("alice", "lesson-one");
  await until(api, "alice", entries => entries[0]?.status === "completed");
  assert.equal(api.downloadSnapshot("alice")[0].revision, 2);
});
test("text-only downloads report written bytes and omit uncached media", async () => {
  const { api, storage, files } = await offlineRuntime();
  await api.addDownload("alice", "lesson", "one", "Lesson", false);
  await until(api, "alice", entries => entries[0]?.status === "completed");
  const [entry] = api.downloadSnapshot("alice");
  const content = files.get("/documents/fluora-offline/alice/lesson-one/content.json");
  assert.ok(content, "a completed download is already written");
  assert.equal(entry.bytes, Buffer.byteLength(content));
  storage.saveManifest("alice", [{ ...entry, bytes: 0 }]);
  assert.equal((await storage.loadManifest("alice"))[0].bytes, entry.bytes);
  const lesson = await api.offlineLesson("alice", "one");
  assert.equal(lesson.exercises[0].content.audioUrl, undefined);
});
test("media transfers report bytes and stop when cancelled or cleared", async () => {
  const { api, files, transfers } = await offlineRuntime({ holdMedia: true });
  for (const clear of [false, true]) {
    await api.addDownload("alice", "lesson", "one", "Lesson", true);
    await until(api, "alice", entries => entries[0]?.bytes > 0);
    if (clear) await api.eraseDownloads("alice");
    else await api.cancelDownload("alice", "lesson-one");
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(transfers.at(-1).cancelled, true);
    assert.ok(![...files.keys()].some(key => key.includes("lesson-one/")));
    assert.equal(api.downloadSnapshot("alice")[0]?.status, clear ? undefined : "cancelled");
  }
});
test("media HTTP errors do not create a completed offline package", async () => {
  const { api, files } = await offlineRuntime({ mediaStatus: 404 });
  await api.addDownload("alice", "lesson", "one", "Lesson", true);
  await until(api, "alice", entries => entries[0]?.status === "failed");
  assert.match(api.downloadSnapshot("alice")[0].error, /HTTP 404/);
  assert.ok(![...files.keys()].some(key => key.includes("lesson-one/")));
});
test("failed jobs can retry, interrupted jobs recover as failed, and corrupt libraries can be cleared", async () => {
  const { api, storage, files, setLesson } = await offlineRuntime();
  setLesson(async () => { throw new Error("Connection lost"); });
  await api.addDownload("alice", "lesson", "one", "Lesson", false);
  await until(api, "alice", entries => entries[0]?.status === "failed");
  assert.match(api.downloadSnapshot("alice")[0].error, /Connection/);
  setLesson(async id => ({ id, exercises: [] }));
  await api.retryDownload("alice", "lesson-one"); await until(api, "alice", entries => entries[0]?.status === "completed");
  storage.saveManifest("bob", [{ id: "lesson-two", targetId: "two", kind: "lesson", status: "downloading", progress: 40, bytes: 0, revision: 1 }]);
  await api.initializeDownloads("bob"); assert.equal(api.downloadSnapshot("bob")[0].status, "failed");
  files.set("/documents/fluora-offline/corrupt/manifest.json", "invalid-json");
  await assert.rejects(api.initializeDownloads("corrupt"));
  await api.eraseDownloads("corrupt"); await api.initializeDownloads("corrupt");
  assert.equal(api.downloadSnapshot("corrupt").length, 0);
  assert.equal(api.downloadSnapshot("alice")[0].status, "completed");
  await assert.rejects(api.initializeDownloads("../outside"), /Invalid local/);
});

test("offline session snapshots only restore for the matching token and logout removes them", async () => {
  const values = new Map();
  const secure = { getItemAsync: async key => values.get(key) ?? null, setItemAsync: async (key, value) => { values.set(key, value); }, deleteItemAsync: async key => { values.delete(key); } };
  const context = vm.createContext({});
  const source = await readFile(new URL("../mobile/services/session.ts", import.meta.url), "utf8");
  const module = new vm.SourceTextModule(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText, { context });
  await module.link(specifier => {
    const exports = specifier === "react-native" ? { Platform: { OS: "android" } } : secure;
    return new vm.SyntheticModule(Object.keys(exports), function () { for (const [key, value] of Object.entries(exports)) this.setExport(key, value); }, { context });
  });
  await module.evaluate(); const api = module.namespace;
  await api.saveAccessToken("token-a");
  await api.saveSessionSnapshot({ token: "token-a", user: { id: "alice", email: "alice@example.invalid" }, settings: null });
  assert.equal((await api.loadSessionSnapshot("token-a")).user.id, "alice");
  assert.equal(await api.loadSessionSnapshot("token-b"), null);
  await api.clearAccessToken();
  assert.equal(await api.getAccessToken(), null);
  assert.equal(await api.loadSessionSnapshot("token-a"), null);
});

test("opening a damaged completed story enables retry and never opens a substitute", async () => {
  const { api, files } = await offlineRuntime();
  await api.addDownload("alice", "story", "one", "Story", false);
  await until(api, "alice", entries => entries[0]?.status === "completed");
  const path = "/documents/fluora-offline/alice/story-one/content.json";
  const original = JSON.parse(files.get(path));
  for (const bad of [{ ...original, story: { ...original.story, id: "other" } },
    { ...original, story: { ...original.story, contentVersion: 4 } }, { ...original, version: 2 }, { ...original, owner: "bob" }, null]) {
    if (bad) files.set(path, JSON.stringify(bad)); else files.delete(path);
    await assert.rejects(api.offlineStory("alice", "one"));
    assert.equal(api.downloadSnapshot("alice")[0].status, "failed");
    await api.retryDownload("alice", "story-one");
    await until(api, "alice", entries => entries[0]?.status === "completed");
    assert.equal((await api.offlineStory("alice", "one")).id, "one");
  }
});

test("ready media must exist inside its own package", async () => {
  const { api, files } = await offlineRuntime();
  await api.addDownload("alice", "lesson", "one", "Lesson", true);
  await until(api, "alice", entries => entries[0]?.status === "completed");
  const entry = api.downloadSnapshot("alice")[0];
  files.delete("/documents/fluora-offline/alice/lesson-one/media-0.mp3");
  await assert.rejects(api.openDownload("alice", entry), /media is missing/);
  assert.equal(api.downloadSnapshot("alice")[0].status, "failed");
});

test("a successful HTTP response with empty media never marks the package ready", async () => {
  const { api } = await offlineRuntime({ mediaBody: "" });
  await api.addDownload("alice", "lesson", "one", "Lesson", true);
  await until(api, "alice", entries => entries[0]?.status === "failed");
  assert.equal(api.downloadSnapshot("alice")[0].bytes, 0);
  assert.equal(await api.offlineLesson("alice", "one"), null);
});

test("offline reading keeps the story version and last server revision through retry", () => {
  const draft = { completed: false, position: 2, dirty: true, contentVersion: 3, updatedAt: "2026-01-01T00:00:00.000Z" };
  assert.deepEqual(readingCondition(draft), { contentVersion: 3, expectedUpdatedAt: draft.updatedAt });
  assert.equal(resumePosition(draft, 3, 5), 2);
  assert.equal(resumePosition(draft, 4, 5), 0);
  assert.throws(() => readingCondition({ ...draft, contentVersion: undefined }), /no story version/);
});

test("legacy pending reading survives restart until explicit recovery; known stale versions stay protected", async () => {
  const { storage } = await offlineRuntime();
  const legacy = { position: 2, completed: false, dirty: true };
  storage.writeDraft("alice", "reading-one", legacy);
  const restored = JSON.parse(JSON.stringify(await storage.readDraft("alice", "reading-one")));
  assert.deepEqual(restored, legacy);
  assert.throws(() => readingCondition(restored), /no story version/);
  const recovered = recoverLegacyProgress(restored, 3, 5, "2026-12-11T01:00:00.000Z");
  assert.equal(recovered.position, 2);
  assert.deepEqual(readingCondition(recovered), { contentVersion: 3, expectedUpdatedAt: "2026-12-11T01:00:00.000Z" });
  assert.deepEqual(JSON.parse(JSON.stringify(await storage.readDraft("alice", "reading-one"))), legacy, "Preparing recovery must not discard the pending record");
  assert.throws(() => recoverLegacyProgress({ ...legacy, contentVersion: 2 }, 3, 5), /versionless/);
  assert.throws(() => recoverLegacyProgress(legacy, 3, 0), /readable/);
  assert.equal(recoverLegacyProgress({ ...legacy, position: 100 }, 3, 5).position, 4);
  assert.equal(await storage.readDraft("bob", "reading-one"), null);
});

test("grading uses published indices even with filtered entries or duplicate choices", () => {
  const parsed = parseReading({ paragraphs: [null, "Evidence"], comprehension: [null,
    { question: "Which?", options: [123, "Same", "Same"] }] });
  assert.equal(parsed.paragraphs[0].sourceIndex, 1);
  assert.equal(parsed.questions[0].sourceIndex, 1);
  assert.deepEqual(parsed.questions[0].optionIndices, [1, 2]);
});

test("story packages use local media only and text-only stories never start a transfer", async () => {
  const { api, transfers } = await offlineRuntime();
  await api.addDownload("alice", "story", "one", "Story", false);
  await until(api, "alice", entries => entries[0]?.status === "completed");
  assert.equal(transfers.length, 0);
  assert.equal((await api.offlineStory("alice", "one")).content.paragraphs[0].audioUrl, undefined);
  await api.addDownload("bob", "story", "one", "Story", true);
  await until(api, "bob", entries => entries[0]?.status === "completed");
  assert.equal(transfers.length, 1);
  assert.match((await api.offlineStory("bob", "one")).content.paragraphs[0].audioUrl, /bob\/story-one\/media-0.mp3$/);
});

test("a package write failure leaves no ready content or partial files", async () => {
  for (const writeError of ["Storage full", "Permission denied"]) {
    const { api, files } = await offlineRuntime({ writeError });
    await api.addDownload("alice", "story", "one", "Story", true);
    await until(api, "alice", entries => entries[0]?.status === "failed");
    assert.equal(api.downloadSnapshot("alice")[0].bytes, 0);
    assert.equal(await api.offlineStory("alice", "one"), null);
    assert.ok(![...files.keys()].some(key => key.includes("/story-one/")));
  }
});

test("a removed package is marked failed when the device library is reopened", async () => {
  const { api, storage, files } = await offlineRuntime();
  await api.addDownload("alice", "story", "one", "Story", true);
  await until(api, "alice", entries => entries[0]?.status === "completed");
  files.delete("/documents/fluora-offline/alice/story-one/content.json");
  const [entry] = await storage.loadManifest("alice");
  assert.equal(entry.status, "failed");
  assert.equal(entry.progress, 0);
  assert.match(entry.error, /Retry/);
});

test("a malformed queue row cannot be opened as another download", async () => {
  const { storage } = await offlineRuntime();
  storage.saveManifest("alice", [{ id: "story-one", targetId: "other", kind: "story", status: "completed", bytes: 100, progress: 100 }]);
  await assert.rejects(storage.loadManifest("alice"), /index is damaged/);
});
