import assert from "node:assert/strict";
import { TERMS_VERSION, PRIVACY_VERSION } from "../backend/src/features/identity/legal.ts";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
import { readingCondition, recoverLegacyProgress } from "../mobile/features/practice/reader-progress.ts";
import { listeningContent, pronunciationContent } from "../mobile/features/practice/audio-tools/audio-content.ts";
const base = process.env.FLUORA_API_URL ?? "http://localhost:4000";
let checks = 0;
async function request(method, path, body, token, expected = null) {
  const response = await fetch(`${base}/api${path}`, { method, headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  if (expected === null) assert.ok(response.ok, `${method} ${path}: unexpected ${response.status}`);
  else assert.equal(response.status, expected, `${method} ${path}`);
  checks++;
  return response.json();
}
async function client(token) {
  const code = ts.transpileModule(await readFile(new URL("../mobile/features/practice/practice.service.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const context = vm.createContext({ URL });
  const module = new vm.SourceTextModule(code, { context });
  const bound = expected => { if (expected !== undefined && expected !== token) throw new Error("Session changed before request."); };
  const api = {
    getJson: (path, expected) => { bound(expected); return request("GET", path, undefined, token); },
    postJson: (path, body, _timeout, expected) => { bound(expected); return request("POST", path, body, token); },
    patchJson: (path, body, _timeout, expected) => { bound(expected); return request("PATCH", path, body, token); },
    putJson: (path, body, expected) => { bound(expected); return request("PUT", path, body, token); },
    deleteJson: (path, body, expected) => { bound(expected); return request("DELETE", path, body, token); },
  };
  api.apiBaseUrl = base;
  await module.link(() => new vm.SyntheticModule(Object.keys(api), function () { for (const [key, value] of Object.entries(api)) this.setExport(key, value); }, { context }));
  await module.evaluate(); return module.namespace.practiceApi;
}
const users = [];
try {
  for (let i = 0; i < 2; i++) {
    const email = `practice-smoke-${randomUUID()}@example.invalid`;
    const auth = await request("POST", "/auth/register", { email, password: randomUUID(), displayName: "Practice smoke", termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION });
    assert.equal(typeof auth.token, "string"); users.push({ email, token: auth.token });
  }
  const [a, b] = await Promise.all(users.map(u => client(u.token)));
  const deck = (await a.createDeck("Smoke deck")).set;
  await request("GET", `/vocabulary/sets/${deck.id}`, undefined, users[1].token, 404);
  assert.equal((await a.renameDeck(deck.id, "Renamed deck")).set.name, "Renamed deck");
  const card = (await a.createCard(deck.id, { front: "hello", back: "a greeting", tag: "greetings", example: "Hello, Mia." })).card;
  assert.equal((await a.updateCard(card.id, { front: "morning", back: "early part of the day", tag: null, example: null })).card.tag, null);
  await request("POST", `/vocabulary/sets/${deck.id}/cards`, { front: "", back: "invalid" }, users[0].token, 400);
  const rows = [{ term: "name", meaning: "a word identifying someone" }, { term: "", meaning: "invalid" }, { term: "hello", meaning: "a greeting" }];
  const preview = await a.preview("sample.csv", rows, { front: "term", back: "meaning" });
  assert.equal(preview.validRows.length, 2); assert.equal(preview.errors[0].row, 2);
  // Approve only the first valid row. The invalid row and unapproved valid row stay out.
  assert.equal((await a.import(deck.id, [preview.validRows[0]], { front: "front", back: "back" })).importedCount, 1);
  assert.equal((await a.deck(deck.id)).cards.length, 2);
  await request("POST", "/vocabulary/import", { destinationSetId: deck.id, rows, mapping: { front: "term", back: "meaning" } }, users[0].token, 400);
  await request("POST", "/vocabulary/import", { destinationSetId: deck.id, rows: [preview.validRows[0]], mapping: { front: "front", back: "back" } }, users[1].token, 404);
  await a.deleteCard(card.id);
  const review = (await a.createReview("hello", "a greeting")).item;
  const rated = await a.answerReview(review.id, true);
  assert.ok(new Date(rated.nextReviewAt).getTime() > Date.now() + 23 * 60 * 60 * 1000);
  assert.ok(!(await a.reviews()).some(item => item.id === review.id));
  assert.ok((await a.reviews(undefined, true)).some(item => item.id === review.id));
  await request("GET", "/practice/review-items?includeScheduled=invalid", undefined, users[0].token, 400);
  assert.equal((await a.updateReview(review.id, "edited", "answer")).item.front, "edited");
  await request("PATCH", `/practice/review-items/${review.id}`, { front: "not yours" }, users[1].token, 404);
  await a.deleteReview(review.id);
  const stories = await a.stories(); assert.ok(stories.some(s => s.kind === "article")); assert.ok(stories.some(s => s.kind === "dialogue"));
  const story = await a.story(stories[0].id); assert.ok(Array.isArray(story.content.paragraphs));
  assert.equal(await a.reading(story.id), null);
  await a.saveReading(story.id, 1, false); assert.equal((await a.reading(story.id)).position, 1);
  await a.saveReading(story.id, 2, true); assert.equal((await a.reading(story.id)).completed, true);
  await a.resetReading(story.id); assert.equal(await a.reading(story.id), null);
  const mark = (await a.bookmark("story", story.id)).bookmark;
  assert.equal((await a.editBookmark(mark.id, "read again", "story")).bookmark.note, "read again");
  assert.equal((await b.bookmarks()).length, 0);
  await request("DELETE", `/bookmarks/${mark.id}`, undefined, users[1].token, 404);
  await a.removeBookmark(mark.id);
  assert.equal((await a.dictionary("hello")).word, "hello");
  await request("GET", "/dictionary?query=unknown-word", undefined, users[0].token, 404);
  const wordMark = (await a.bookmark("word", "hello")).bookmark; await a.removeBookmark(wordMark.id);
  const tools = await a.tools(); assert.equal(tools.length, 8); assert.equal((await a.tool("writing")).kind, "writing");
  const listening = await a.tool("listening");
  const listeningData = listeningContent(listening.content);
  const failedDictation = (await a.saveToolSession("listening", listening.contentVersion, { mode: "dictation", text: "the" }, users[0].token)).session;
  assert.equal(failedDictation.result.correct, false);
  assert.equal(failedDictation.result.comparison.filter(row => row.status === "missing").length, 6);
  const fullDictation = (await a.saveToolSession("listening", listening.contentVersion, { mode: "dictation", text: listeningData.transcript }, users[0].token)).session;
  assert.equal(fullDictation.result.correct, true);
  assert(fullDictation.result.comparison.every(row => row.status === "match"));
  await request("GET", `/practice/sessions/${fullDictation.id}`, undefined, users[1].token, 404);
  const pronunciation = await a.tool("pronunciation");
  const pronunciationData = pronunciationContent(pronunciation.content);
  const reflection = (await a.saveToolSession("pronunciation", pronunciation.contentVersion, { mode: "studio", text: pronunciationData.phrase, score: 85 }, users[0].token)).session;
  assert.equal(reflection.result.source, "self_assessment");
  assert.equal(reflection.result.recordingStorage, "device_only");
  const writingTool = await a.tool("writing");
  const writing = await a.createWritingDraft("Mobile writing", writingTool.content.sample.text, users[0].token, randomUUID());
  await a.reviewWritingDraft(writing.id, 1, { source: "guided_sample" }, users[0].token);
  await a.reviewWritingDraft(writing.id, 1, { source: "self_assessment", rubric: { meaning: 4, grammar: 2, vocabulary: 3, flow: 3 } }, users[0].token);
  const savedWriting = await a.writingDraft(writing.id, users[0].token);
  assert.equal(savedWriting.versions[0].review.source, "guided_sample");
  assert.equal(savedWriting.versions[0].selfAssessment.score, 12);
  await a.reviseWritingDraft(writing.id, 1, "My own different draft.", "Mobile writing", users[0].token);
  const revisedWriting = await a.writingDraft(writing.id, users[0].token);
  assert.equal(revisedWriting.versions[1].review, null);
  assert.equal(revisedWriting.versions[1].selfAssessment, null);
  assert.equal((await b.writingDrafts(users[1].token)).length, 0);
  await request("GET", `/writing-drafts/${writing.id}`, undefined, users[1].token, 404);
  await a.deleteWritingDraft(writing.id, users[0].token);
  for (const [toolId, input] of [
    ["grammar", { mode: "verbs", tense: "past", subject: "I", answer: "was" }],
    ["word-map", { mode: "sort", groups: { bread: "Food", apple: "Food", station: "Places", park: "Places" } }],
    ["word-map", { mode: "collocation", answer: "a decision" }],
    ["word-map", { mode: "family" }],
    ["city", { mode: "directions", destination: "Station" }],
    ["cafe", { mode: "order", items: ["Tea", "Sandwich"] }],
    ["transit", { mode: "journey", start: "Home", end: "Station" }],
  ]) {
    const current = await a.tool(toolId);
    const saved = (await a.saveToolSession(toolId, current.contentVersion, input, users[0].token)).session;
    assert((await a.toolSessions(users[0].token)).some(row => row.id === saved.id));
    const filtered = await a.toolSessions(users[0].token, {toolId, mode: input.mode, contentVersion: current.contentVersion});
    assert.equal(filtered[0].id, saved.id);
    assert(filtered.every(row => row.toolId === toolId && row.input.mode === input.mode && row.contentVersion === current.contentVersion));
    if (saved.result.correct !== undefined) assert.equal(saved.result.correct, true);
    if (toolId === "cafe") assert.equal(saved.result.total, 7);
    if (toolId === "transit") assert.equal(saved.result.arrival.name, "Station");
  }
  assert.equal((await b.toolSessions(users[1].token)).length, 0);
  await request("POST", "/practice/sessions", { toolId: "pronunciation", contentVersion: pronunciation.contentVersion, input: { mode: "studio", text: pronunciationData.phrase, score: 85, audioUri: "file:///private/voice.m4a" } }, users[0].token, 400);
  const challengeStory = stories.find(s => s.slug === "first-conversation"); assert.ok(challengeStory);
  const beforeReading = await request("GET", "/progress", undefined, users[0].token);
  const published = await a.story(challengeStory.id);
  assert.ok(published.gradedQuestions.includes(0));
  assert.equal("assessment" in published, false);
  const media = await fetch(published.content.paragraphs[0].audioUrl);
  assert.equal(media.status, 200);
  assert.ok((await media.arrayBuffer()).byteLength > 0);
  const correct = await a.checkComprehension(published.id, published.contentVersion, 0, 0, 1);
  assert.equal(correct.answerCorrect, true);
  assert.equal(correct.evidenceCorrect, true);
  const wrongEvidence = await a.checkComprehension(published.id, published.contentVersion, 0, 0, 2);
  assert.equal(wrongEvidence.evidenceCorrect, false);
  const first = { contentVersion: published.contentVersion, expectedUpdatedAt: null };
  const saved = (await a.saveReading(published.id, 1, false, first)).progress;
  assert.equal(saved.contentVersion, published.contentVersion);
  assert.equal((await a.saveReading(published.id, 1, false, first)).progress.updatedAt, saved.updatedAt);
  const progressPath = `/stories/${published.id}/progress`;
  for (const method of ["PUT", "DELETE"]) {
    const change = method === "PUT" ? { position: 2, completed: false } : {};
    const stale = await request(method, progressPath, { ...change, ...first }, users[0].token, 409);
    assert.equal(stale.error.code, "READING_PROGRESS_CONFLICT");
    const changed = await request(method, progressPath, { ...change, ...first, contentVersion: published.contentVersion + 1 }, users[0].token, 409);
    assert.equal(changed.error.code, "CONTENT_VERSION_MISMATCH");
  }
  assert.equal((await a.reading(published.id)).position, 1);
  assert.equal(await b.reading(published.id), null);
  await a.resetReading(published.id, { ...first, expectedUpdatedAt: saved.updatedAt });
  const outcomes = await Promise.all([1, 2].map(position => fetch(`${base}/api${progressPath}`, {
    method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${users[0].token}` },
    body: JSON.stringify({ position, completed: false, ...first }),
  })));
  assert.deepEqual(outcomes.map(response => response.status).sort(), [200, 409]);
  checks += outcomes.length;
  const currentProgress = await a.reading(published.id);
  const legacy = JSON.parse(JSON.stringify({ position: 0, completed: false, dirty: true }));
  const recovered = recoverLegacyProgress(legacy, published.contentVersion, published.content.paragraphs.length, currentProgress.updatedAt);
  await a.saveReading(published.id, recovered.position, recovered.completed, readingCondition(recovered));
  assert.equal((await a.reading(published.id)).position, 0, "Explicit legacy recovery reaches PostgreSQL");
  assert.throws(() => recoverLegacyProgress({ ...legacy, contentVersion: published.contentVersion + 1 }, published.contentVersion, 3), /versionless/);
  const afterReading = await request("GET", "/progress", undefined, users[0].token);
  assert.equal(afterReading.xp, beforeReading.xp);
  assert.equal(afterReading.completedLessons, beforeReading.completedLessons);
  const challenge = published.content.challenge;
  let wrong;
  for (const option of challenge.options) {
    const result = await request("POST", `/exercises/${challenge.exerciseId}/answers`, { answer: { kind: "choice", optionId: option.id } }, users[0].token);
    if (!result.isCorrect) { wrong = option; break; }
  }
  assert.ok(wrong);
  await request("POST", `/exercises/${challenge.exerciseId}/answers`, { answer: { kind: "choice", optionId: wrong.id } }, users[0].token);
  assert.ok((await a.reviews("mistake")).some(item => item.id === challenge.exerciseId));
  const historyBefore = await request("GET", `/lessons/${challenge.lessonId}/answers`, undefined, users[0].token);
  await request("PATCH", `/practice/review-items/${challenge.exerciseId}`, { front: "cannot edit history" }, users[0].token, 404);
  await a.deleteReview(challenge.exerciseId); assert.ok(!(await a.reviews("mistake")).some(item => item.id === challenge.exerciseId));
  await request("PATCH", `/practice/review-items/${challenge.exerciseId}`, { dismissed: false }, users[0].token);
  const historyAfter = await request("GET", `/lessons/${challenge.lessonId}/answers`, undefined, users[0].token);
  assert.equal(historyBefore.answers.length, historyAfter.answers.length);
  await a.deleteDeck(deck.id); assert.equal((await a.decks()).length, 0);
  assert.equal(typeof (await a.summary()).reviewDueCount, "number");
  console.log(`Practice FE service + PostgreSQL smoke: ${checks} HTTP checks passed.`);
} finally {
  for (const user of users) await request("DELETE", "/users/me", { confirmEmail: user.email }, user.token);
  console.log("Disposable smoke accounts removed.");
}
