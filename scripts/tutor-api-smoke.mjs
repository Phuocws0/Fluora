// Real HTTP/PostgreSQL acceptance. Only a uniquely named disposable local database is changed.
import assert from "node:assert/strict";
import { TERMS_VERSION, PRIVACY_VERSION } from "../backend/src/features/identity/legal.ts";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { once } from "node:events";
import { spawn, spawnSync } from "node:child_process";
import { openSync, closeSync, readFileSync, readdirSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
mkdirSync(join(root, "docs/qa"), { recursive: true });
const require = createRequire(new URL("../backend/package.json", import.meta.url));
const { Client } = require("pg");
const original = new URL(process.env.DATABASE_URL);
assert(["localhost", "127.0.0.1"].includes(original.hostname), "Only local disposable PostgreSQL is supported");
// Prisma timestamp columns and the SQL expiry fixture both represent UTC.
original.searchParams.set("options", "-c timezone=UTC");
const database = `fluora_tutor_test_${process.pid}_${Date.now()}`;
const target = new URL(original); target.pathname = `/${database}`;
const env = { ...process.env, DATABASE_URL: target.href, NODE_ENV: "test", NOTIFICATION_JOBS_ENABLED: "false", LLM_API_KEY: "synthetic-test-key", LLM_MODEL: "synthetic-test-model" };
let admin = new Client({ connectionString: original.href });
let db, server, base, checks = 0;
const payloads = []; // Synthetic fixture data only, never printed or written to a report.
let mode = "ok", waiting = [];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const completion = response => response.end(JSON.stringify({ choices: [{ message: { content: "A fresh synthetic explanation from the test gateway." }, finish_reason: "stop" }] }));
const gateway = createServer(async (request, response) => {
  let text = ""; for await (const chunk of request) text += chunk;
  assert.equal(request.url, "/v1/chat/completions");
  payloads.push(JSON.parse(text));
  if (mode === "hold") waiting.push(response);
  else if (mode === "fail") { response.writeHead(429); response.end("private-upstream-diagnostic"); }
  else completion(response);
});
gateway.listen(0, "127.0.0.1"); await once(gateway, "listening");
env.LLM_BASE_URL = `http://127.0.0.1:${gateway.address().port}/v1`;
const release = () => { mode = "ok"; for (const response of waiting.splice(0)) completion(response); };
async function held(n = 1) {
  for (let i = 0; i < 150; i++) { if (waiting.length >= n) return; await sleep(20); }
  throw new Error("Gateway barrier did not receive the expected requests");
}
function run(args, stage) {
  const result = spawnSync(process.execPath, args, { cwd: root, env, encoding: "utf8", timeout: 120000 });
  // Do not surface upstream payloads, database URLs or credentials in failure output.
  assert.equal(result.status, 0, `${stage} failed (see local task logs)`);
}
async function stopBackend() {
  if (!server || server.exitCode !== null) return;
  const ended = once(server, "exit"); server.kill(); await ended; server = undefined;
}
async function startBackend(provider = "openai", overrides = {}) {
  const portProbe = createServer(); portProbe.listen(0, "127.0.0.1"); await once(portProbe, "listening");
  const port = portProbe.address().port; await new Promise(resolve => portProbe.close(resolve));
  const fd = openSync(join(root, "docs/qa/issue-82-http-backend.log"), "a");
  try { server = spawn(process.execPath, ["backend/dist/server.js"], { cwd: root, env: { ...env, PORT: String(port), TUTOR_PROVIDER: provider, ...overrides }, stdio: ["ignore", fd, fd] }); }
  finally { closeSync(fd); }
  base = `http://127.0.0.1:${port}/api`;
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error("Acceptance backend exited early");
    try { if ((await fetch(base.replace("/api", "/health"))).ok) return; } catch { /* starting */ }
    await sleep(100);
  }
  throw new Error("Acceptance backend did not start");
}
async function raw(token, method, path, body, timeoutMs = 20000) {
  const response = await fetch(base + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(timeoutMs) });
  const data = await response.json(); checks++;
  if (!response.ok) {
    assert.deepEqual(Object.keys(data), ["error"]);
    assert.doesNotMatch(JSON.stringify(data), /synthetic-test-key|private-upstream-diagnostic|passwordHash|PrismaClient|stackTrace/);
  }
  return { status: response.status, data };
}
async function call(token, method, path, body, expected = 200) {
  const result = await raw(token, method, path, body);
  assert.equal(result.status, expected, `${method} ${path}: ${result.status} ${result.data.error?.code ?? ""}`);
  return result.data;
}
async function register(name) {
  const email = `${name}-${randomUUID()}@example.invalid`;
  const login = await call(null, "POST", "/auth/register", { email, password: "SyntheticTutorOnly42!", displayName: name, termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION }, 201);
  const me = await call(login.token, "GET", "/users/me");
  return { id: me.user.id, email, token: login.token };
}
const chatPath = chat => `/tutor/chats/${chat.id}`;
const send = (token, chat, message, extra = {}) => call(token, "POST", chatPath(chat) + "/messages", { message, ...extra }, 201);

await admin.connect();
try {
  await admin.query(`CREATE DATABASE "${database}"`);
  run(["node_modules/prisma/build/index.js", "migrate", "deploy", "--config", "backend/prisma.config.ts"], "Fresh migration");
  run(["--import", "tsx", "backend/src/db/seed.ts"], "Seed1");
  run(["--import", "tsx", "backend/src/db/seed.ts"], "Seed2");
  db = new Client({ connectionString: target.href }); await db.connect();
  // Apply the migration to a populated historical schema, without resetting the configured DB.
  await db.query("BEGIN");
  try {
    await db.query("CREATE SCHEMA tutor_upgrade_probe; SET LOCAL search_path TO tutor_upgrade_probe");
    for (const name of readdirSync(join(root, "backend/prisma/migrations")).sort()) {
      if (name === "migration_lock.toml" || name === "20261203030000_tutor_release") continue;
      await db.query(readFileSync(join(root, "backend/prisma/migrations", name, "migration.sql"), "utf8"));
    }
    for (const table of ["User", "user_settings", "tutor_scenarios", "tutor_conversations", "tutor_messages", "tutor_notes"]) {
      const columns = (await db.query("SELECT column_name FROM information_schema.columns WHERE table_schema='tutor_upgrade_probe' AND table_name=$1 ORDER BY ordinal_position", [table])).rows.map(row => `"${row.column_name}"`).join(",");
      await db.query(`INSERT INTO "${table}" (${columns}) SELECT ${columns} FROM public."${table}"`);
    }
    const before = (await db.query("SELECT id,body FROM tutor_messages ORDER BY id")).rows;
    await db.query(readFileSync(join(root, "backend/prisma/migrations/20261203030000_tutor_release/migration.sql"), "utf8"));
    assert.deepEqual((await db.query("SELECT id,body FROM tutor_messages ORDER BY id")).rows, before);
    assert.equal((await db.query('SELECT count(*)::int n FROM tutor_notes WHERE "sourceMessageVersion" IS NOT NULL')).rows[0].n, 0);
  } finally { await db.query("ROLLBACK"); }
  await startBackend();
  const a = await register("PROFILE_SENTINEL_A"), b = await register("PROFILE_SENTINEL_B");
  const capability = await call(a.token, "GET", "/users/me/settings");
  assert.equal(capability.capabilities.settings.useChatsForPersonalization, "implemented");
  assert.equal(capability.capabilities.settings.includePersonalDetails, "implemented");
  await call(null, "GET", "/tutor/status", undefined, 401);
  const chat = (await call(a.token, "POST", "/tutor/chats", {}, 201)).chat;
  const first = await send(a.token, chat, "HISTORY_SENTINEL_A");
  for (let mask = 0; mask < 8; mask++) {
    const flags = { saveTutorHistory: !!(mask & 1), useChatsForPersonalization: !!(mask & 2), includePersonalDetails: !!(mask & 4) };
    await call(a.token, "PATCH", "/users/me/settings", flags);
    const start = (await call(a.token, "POST", "/tutor/chats", {}, 201)).chat;
    assert.equal(start.saved, flags.saveTutorHistory);
    await send(a.token, chat, `synthetic grammar question ${mask}`, { context: { kind: "grammar" } });
    const payload = payloads.at(-1), serialized = JSON.stringify(payload);
    assert.equal(payload.messages.length > 2, flags.useChatsForPersonalization);
    assert.equal(serialized.includes("PROFILE_SENTINEL_A"), flags.includePersonalDetails);
    for (const forbidden of [a.email, b.email, "PROFILE_SENTINEL_B", "passwordHash", "saveTutorHistory", "includePersonalDetails"]) assert(!serialized.includes(forbidden));
    if (!flags.useChatsForPersonalization) assert(!serialized.includes("HISTORY_SENTINEL_A"));
  }
  await call(a.token, "DELETE", "/users/me/settings");
  await send(a.token, chat, "after reset");
  assert.equal(payloads.at(-1).messages.length, 2);
  assert(!JSON.stringify(payloads.at(-1)).includes("PROFILE_SENTINEL_A"));
  const key = randomUUID();
  const turn = await send(a.token, chat, "idempotent synthetic question", { clientMutationId: key });
  const callsBeforeStale = payloads.length;
  await call(a.token, "POST", chatPath(chat) + "/messages", { message: "stale view", expectedVersion: 1 }, 409);
  await call(a.token, "PATCH", chatPath(chat), { title: "stale title", expectedVersion: 1 }, 409);
  assert.equal(payloads.length, callsBeforeStale);
  const beforeReplay = payloads.length;
  const replay = await send(a.token, chat, "idempotent synthetic question", { clientMutationId: key, expectedVersion: 1 });
  assert.equal(replay.replayed, true); assert.equal(replay.userMessage.id, turn.userMessage.id); assert.equal(payloads.length, beforeReplay);
  await call(a.token, "POST", chatPath(chat) + "/messages", { message: "other question", clientMutationId: key }, 409);
  const note = (await call(a.token, "POST", "/tutor/notes", { chatId: chat.id, messageId: turn.tutorMessage.id, sourceMessageVersion: 1, phrase: "phrase", pattern: "pattern" }, 201)).note;
  assert.equal(note.sourceChanged, false);
  const sourcePath = `/tutor/notes/${note.id}/source`;
  const initialSource = await call(a.token, "GET", sourcePath);
  assert.deepEqual(initialSource, { source: { id: turn.tutorMessage.id, content: turn.tutorMessage.body, version: 1 }, sourceChanged: false });
  await call(b.token, "GET", sourcePath, undefined, 404);
  const edited = await call(a.token, "PATCH", chatPath(chat) + `/messages/${turn.userMessage.id}`, { message: "edited synthetic question" });
  assert.equal(edited.tutorMessage.id, turn.tutorMessage.id); assert.equal(edited.tutorMessage.version, 2);
  assert.equal((await call(a.token, "GET", `/tutor/notes/${note.id}`)).note.sourceChanged, true);
  const changedSource = await call(a.token, "GET", sourcePath);
  assert.equal(changedSource.sourceChanged, true);
  assert(changedSource.source.version > initialSource.source.version);
  await call(a.token, "POST", "/tutor/notes", { chatId: chat.id, messageId: turn.tutorMessage.id, sourceMessageVersion: 1, phrase: "stale", pattern: "pattern" }, 409);
  await call(a.token, "POST", chatPath(chat) + "/messages", { message: "idempotent synthetic question", clientMutationId: key }, 409);
  const doomed = await send(a.token, chat, "will be deleted", { clientMutationId: randomUUID() });
  await call(a.token, "DELETE", chatPath(chat) + `/messages/${doomed.userMessage.id}`);
  // A retained intent cannot recreate its deleted message.
  const tombstone = (await db.query('SELECT "clientMutationId" FROM tutor_send_intents WHERE "messageId" IS NULL AND "conversationId"=$1', [chat.id])).rows[0];
  await call(a.token, "POST", chatPath(chat) + "/messages", { message: "will be deleted", clientMutationId: tombstone.clientMutationId }, 409);
  await call(b.token, "GET", chatPath(chat), undefined, 404);
  await call(b.token, "POST", "/tutor/notes", { chatId: chat.id, messageId: first.tutorMessage.id, phrase: "foreign", pattern: "no" }, 404);
  await call(b.token, "GET", `/tutor/notes/${note.id}`, undefined, 404);
  // Hold two actual outbound calls so they necessarily race the same conversation revision.
  for (const sameKey of [false, true]) {
    const c = (await call(a.token, "POST", "/tutor/chats", {}, 201)).chat;
    mode = "hold"; const k = randomUUID();
    const req = i => raw(a.token, "POST", chatPath(c) + "/messages", { message: "parallel", clientMutationId: sameKey ? k : randomUUID() });
    const pending = [req(0), req(1)]; await held(2); release();
    const results = await Promise.all(pending);
    assert.deepEqual(results.map(r => r.status).sort(), sameKey ? [201, 201] : [201, 409]);
    assert.equal((await db.query('SELECT count(*)::int n FROM tutor_messages WHERE "conversationId"=$1', [c.id])).rows[0].n, 2);
  }
  // Changes while inference is held cannot save stale private input or resurrect history.
  for (const action of ["consent", "delete", "clear", "edit_send"]) {
    const c = (await call(a.token, "POST", "/tutor/chats", {}, 201)).chat;
    const initial = await send(a.token, c, "before barrier");
    mode = "hold";
    const pending = raw(a.token, "POST", chatPath(c) + "/messages", { message: "held synthetic question" });
    await held();
    if (action === "consent") await call(a.token, "PATCH", "/users/me/settings", { includePersonalDetails: true });
    else if (action === "delete") await call(a.token, "DELETE", chatPath(c));
    else if (action === "clear") await call(a.token, "DELETE", "/tutor/chats", { confirm: true });
    else { mode = "ok"; await call(a.token, "PATCH", chatPath(c) + `/messages/${initial.userMessage.id}`, { message: "concurrent edit" }); }
    release(); const result = await pending;
    assert.equal(result.status, action === "delete" || action === "clear" ? 404 : 409);
    if (action === "clear") { const kept = (await call(a.token, "GET", `/tutor/notes/${note.id}`)).note; assert.equal(kept.messageId, null); assert.equal(kept.chatId, null); }
    const count = (await db.query('SELECT count(*)::int n FROM tutor_messages WHERE "conversationId"=$1', [c.id])).rows[0].n;
    assert.equal(count, action === "delete" || action === "clear" ? 0 : 2);
  }
  const scenario = (await call(a.token, "GET", "/tutor/role-plays")).scenarios[0];
  const role = (await call(a.token, "POST", "/tutor/chats", { scenarioId: scenario.id }, 201)).chat;
  const hint = await call(a.token, "GET", chatPath(role) + "/hints?step=1");
  assert.equal(hint.chatVersion, role.version); assert.equal(hint.turnKey, role.currentTurn.key);
  const roleReply = await send(a.token, role, role.currentTurn.choices[0].label);
  assert.equal(roleReply.feedback.source, "curated_roleplay"); assert.equal(roleReply.feedback.criterion, "exact_choice"); assert.equal(roleReply.feedback.rubricVersion, "roleplay-v1"); assert.equal(roleReply.feedback.score, undefined);
  const retryRole = (await call(a.token, "POST", "/tutor/chats", { scenarioId: scenario.id }, 201)).chat;
  mode = "hold";
  const attempts = [raw(a.token, "POST", chatPath(retryRole) + "/messages", { message: "zzzz unsupported" }), raw(a.token, "POST", chatPath(retryRole) + "/messages", { message: "zzzz unsupported" })];
  await held(2); release(); assert.deepEqual((await Promise.all(attempts)).map(r => r.status).sort(), [201, 409]);
  const revisedRole = await call(a.token, "PATCH", chatPath(role) + `/messages/${roleReply.userMessage.id}`, { message: "zzzz unsupported" });
  assert.equal(revisedRole.feedback.verdict, "try_again"); assert.equal(revisedRole.chat.currentTurn.key, role.currentTurn.key);
  const advancedRole = await send(a.token, role, role.currentTurn.choices[0].label);
  assert.equal(advancedRole.chat.version, revisedRole.chat.version + 1);
  const permissionPage = await call(a.token, "GET", chatPath(role) + "?limit=2");
  const olderRolePage = await call(a.token, "GET", chatPath(role) + `?cursor=${permissionPage.nextCursor}`);
  assert.equal(olderRolePage.messages.find(m => m.id === roleReply.userMessage.id).canEdit, false);
  await call(a.token, "PATCH", chatPath(role) + `/messages/${roleReply.userMessage.id}`, { message: "old turn" }, 409);
  await call(a.token, "DELETE", chatPath(role) + `/messages/${roleReply.userMessage.id}`, undefined, 409);
  await call(a.token, "DELETE", chatPath(role) + `/messages/${advancedRole.userMessage.id}`);
  assert.equal((await call(a.token, "GET", chatPath(role))).chat.currentTurn.key, role.currentTurn.key);
  const exercise = (await db.query("SELECT id FROM exercises WHERE type='multiple_choice' ORDER BY id LIMIT 1")).rows[0];
  const contextChat = (await call(a.token, "POST", "/tutor/chats", {}, 201)).chat;
  const nCalls = payloads.length;
  const help = await send(a.token, contextChat, "help", { context: { kind: "exercise", exerciseId: exercise.id } });
  assert.equal(payloads.length, nCalls); assert.equal(help.tutorMessage.provenance.source, "curated_exercise_hint");
  await call(a.token, "POST", chatPath(contextChat) + "/messages", { message: "help", context: { kind: "mistake", answerId: randomUUID() } }, 404);
  await call(a.token, "POST", chatPath(contextChat) + "/messages", { message: "help", context: { kind: "grammar", exerciseId: exercise.id } }, 400);
  const option = (await db.query('SELECT id FROM exercise_options WHERE "exerciseId"=$1 ORDER BY id LIMIT 1', [exercise.id])).rows[0];
  await call(a.token, "POST", `/exercises/${exercise.id}/answers`, { answer: { kind: "choice", optionId: option.id } }, 201);
  const answer = (await db.query('SELECT id FROM user_answers WHERE "userId"=$1 AND "exerciseId"=$2 ORDER BY "createdAt" DESC LIMIT 1', [a.id, exercise.id])).rows[0];
  const mistake = await send(a.token, contextChat, "explain my submitted answer", { context: { kind: "mistake", answerId: answer.id } });
  assert.equal(mistake.feedback.source, "submitted_answer"); assert.equal(mistake.feedback.referenceId, answer.id);
  await call(b.token, "POST", "/tutor/chats", {}, 201).then(async own => {
    await call(b.token, "POST", chatPath(own.chat) + "/messages", { message: "foreign answer", context: { kind: "mistake", answerId: answer.id } }, 404);
    await call(b.token, "POST", chatPath(own.chat) + "/messages", { message: "foreign feedback", context: { kind: "explain", messageId: mistake.tutorMessage.id } }, 404);
  });
  const explanation = await send(a.token, contextChat, "more detail", { context: { kind: "explain", messageId: mistake.tutorMessage.id } });
  assert.equal(explanation.tutorMessage.provenance.contextKind, "explain");
  const nonCurated = await send(a.token, contextChat, "before failed edit");
  mode = "fail";
  const beforeFailure = (await call(a.token, "GET", chatPath(contextChat))).messages;
  await call(a.token, "POST", chatPath(contextChat) + "/messages", { message: "gateway fails" }, 503);
  await call(a.token, "PATCH", chatPath(contextChat) + `/messages/${nonCurated.userMessage.id}`, { message: "gateway fails" }, 503);
  assert.deepEqual((await call(a.token, "GET", chatPath(contextChat))).messages, beforeFailure);
  mode = "ok";
  // Keep the gateway silent until the real provider deadline elapses, then retry the same intent.
  const timeoutBody = { message: "retry after provider timeout", clientMutationId: randomUUID() };
  mode = "hold";
  const timedOut = await raw(a.token, "POST", chatPath(contextChat) + "/messages", timeoutBody, 75000);
  assert.equal(timedOut.status, 503);
  release();
  assert.deepEqual((await call(a.token, "GET", chatPath(contextChat))).messages, beforeFailure);
  const retried = await send(a.token, contextChat, timeoutBody.message, { clientMutationId: timeoutBody.clientMutationId });
  const replayed = await send(a.token, contextChat, timeoutBody.message, { clientMutationId: timeoutBody.clientMutationId });
  assert.equal(replayed.tutorMessage.id, retried.tutorMessage.id);
  assert.equal((await call(a.token, "GET", chatPath(contextChat))).messages.length, beforeFailure.length + 2);
  // A failing second insert must roll back the learner message AND conversation revision.
  const beforeRollback = await call(a.token, "GET", chatPath(contextChat));
  await db.query(`CREATE FUNCTION qa_tutor_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.role='tutor' AND NEW."conversationId"='${contextChat.id}'::uuid THEN RAISE EXCEPTION 'synthetic private failure'; END IF; RETURN NEW; END $$`);
  await db.query('CREATE TRIGGER qa_tutor_failure BEFORE INSERT ON tutor_messages FOR EACH ROW EXECUTE FUNCTION qa_tutor_failure()');
  try { await call(a.token, "POST", chatPath(contextChat) + "/messages", { message: "PRIVATE_INPUT_MARKER" }, 503); }
  finally { await db.query('DROP TRIGGER qa_tutor_failure ON tutor_messages; DROP FUNCTION qa_tutor_failure()'); }
  const afterRollback = await call(a.token, "GET", chatPath(contextChat));
  assert.equal(afterRollback.chat.version, beforeRollback.chat.version); assert.deepEqual(afterRollback.messages, beforeRollback.messages);
  const expiring = await register("expiry-fixture");
  const expiringChat = (await call(expiring.token, "POST", "/tutor/chats", {}, 201)).chat;
  mode = "hold"; const inFlightDeletion = raw(expiring.token, "POST", chatPath(expiringChat) + "/messages", { message: "account deletion while waiting" });
  await held(); await call(expiring.token, "DELETE", "/users/me", { confirmEmail: expiring.email }); release();
  assert.equal((await inFlightDeletion).status, 404);
  await call(a.token, "PATCH", "/users/me/settings", { saveTutorHistory: false });
  const temporary = (await call(a.token, "POST", "/tutor/chats", {}, 201)).chat;
  await db.query('UPDATE tutor_conversations SET "lastActivityAt"=$2 WHERE id=$1', [temporary.id, new Date(Date.now() - 61 * 60_000).toISOString()]);
  await call(a.token, "GET", chatPath(temporary), undefined, 404);
  await call(a.token, "PATCH", "/users/me/settings", { saveTutorHistory: true });
  // Equal timestamps must not skip rows, even after deleting the cursor boundary.
  const notes = [];
  for (let i = 0; i < 5; i++) notes.push((await call(a.token, "POST", "/tutor/notes", { phrase: `page${i}`, pattern: "same time" }, 201)).note.id);
  await db.query('UPDATE tutor_notes SET "createdAt"=$1 WHERE id=ANY($2::uuid[])', [new Date("2026-01-01"), notes]);
  let cursor, seen = [];
  do { const page = await call(a.token, "GET", `/tutor/notes?limit=2${cursor ? `&cursor=${cursor}` : ""}`); seen.push(...page.notes.map(n => n.id)); cursor = page.nextCursor; } while (cursor);
  assert.equal(new Set(seen).size, seen.length); for (const id of notes) assert(seen.includes(id));
  const pageOne = await call(a.token, "GET", "/tutor/notes?limit=2&before=2026-01-02T00:00:00.000Z");
  const boundary = pageOne.notes.at(-1).id;
  await call(a.token, "DELETE", `/tutor/notes/${boundary}`);
  let remaining = pageOne.notes.filter(n => n.id !== boundary).map(n => n.id), continuation = pageOne.nextCursor;
  while (continuation) { const page = await call(a.token, "GET", `/tutor/notes?limit=2&cursor=${continuation}`); remaining.push(...page.notes.map(n => n.id)); continuation = page.nextCursor; }
  assert.equal(new Set(remaining).size, 4); for (const id of notes.filter(id => id !== boundary)) assert(remaining.includes(id));
  const tiedChats = [];
  for (let i = 0; i < 4; i++) tiedChats.push((await call(a.token, "POST", "/tutor/chats", {}, 201)).chat.id);
  await db.query('UPDATE tutor_conversations SET "createdAt"=$1 WHERE id=ANY($2::uuid[])', [new Date("2026-01-01"), tiedChats]);
  let olderChats = [], chatCursor;
  do { const page = await call(a.token, "GET", `/tutor/chats?limit=2${chatCursor ? `&cursor=${chatCursor}` : "&before=2026-01-02T00:00:00.000Z"}`); olderChats.push(...page.chats.map(c => c.id)); chatCursor = page.nextCursor; } while (chatCursor);
  assert.equal(new Set(olderChats).size, 4); for (const id of tiedChats) assert(olderChats.includes(id));
  const exportJob = await call(a.token, "POST", "/users/me/data-exports", {}, 201);
  const exported = await call(a.token, "GET", `/users/me/data-exports/${exportJob.exportId}/download`);
  assert(exported.user.tutorConversations.some(c => Number.isInteger(c.version) && c.messages.some(m => m.provenance && Number.isInteger(m.version))));
  assert(!JSON.stringify(exported).includes("requestHash")); assert(!JSON.stringify(exported).includes("passwordHash"));
  await call(b.token, "GET", `/users/me/data-exports/${exportJob.exportId}/download`, undefined, 404);
  const savedRole = (await call(b.token, "POST", "/tutor/chats", { scenarioId: scenario.id }, 201)).chat;
  const originalTurn = await send(b.token, savedRole, savedRole.currentTurn.choices[0].label);
  assert(originalTurn.feedback.verdict);
  const source = originalTurn.tutorMessage;
  const linkedNote = (await call(b.token, "POST", "/tutor/notes", {
    chatId: savedRole.id, messageId: source.id, sourceMessageVersion: source.version,
    phrase: "A saved café phrase", pattern: "Polite request",
  }, 201)).note;
  const editedTurn = await call(b.token, "PATCH", chatPath(savedRole) + "/messages/" + originalTurn.userMessage.id, { message: "I am not sure." });
  assert.equal(editedTurn.tutorMessage.id, source.id);
  const regenerated = await call(b.token, "PATCH", chatPath(savedRole) + "/messages/" + originalTurn.userMessage.id, { message: "I am not sure." });
  assert.equal(regenerated.tutorMessage.replyToId, originalTurn.userMessage.id);
  assert(regenerated.tutorMessage.version > editedTurn.tutorMessage.version);
  await stopBackend();
  const pgContainer = process.env.FLUORA_TEST_POSTGRES_CONTAINER;
  if (pgContainer) {
    assert(pgContainer.startsWith("fluora-82-"), "Only a task-owned test PostgreSQL may restart");
    await db.end(); db = undefined; await admin.end();
    assert.equal(spawnSync("docker", ["restart", pgContainer], { timeout: 30000, encoding: "utf8" }).status, 0);
    for (let i = 0; i < 50; i++) { const probe = new Client({ connectionString: target.href }); try { await probe.connect(); db = probe; break; } catch { await probe.end().catch(() => {}); await sleep(200); } }
    assert(db);
    admin = new Client({ connectionString: original.href }); await admin.connect();
  }
  await startBackend("off");
  assert.equal((await call(a.token, "GET", "/tutor/status")).available, false);
  const reopened = await call(b.token, "GET", chatPath(savedRole));
  const restoredReply = reopened.messages.find(message => message.id === source.id);
  assert.equal(restoredReply.replyToId, originalTurn.userMessage.id);
  assert.equal(restoredReply.version, regenerated.tutorMessage.version);
  const restoredNote = (await call(b.token, "GET", "/tutor/notes/" + linkedNote.id)).note;
  assert.equal(restoredNote.messageId, restoredReply.id);
  assert.equal(restoredNote.sourceChanged, true);
  await call(a.token, "GET", "/tutor/notes/" + linkedNote.id, undefined, 404);
  await call(b.token, "DELETE", "/tutor/chats", { confirm: true });
  await call(b.token, "GET", chatPath(savedRole), undefined, 404);
  await call(b.token, "GET", `/tutor/notes/${linkedNote.id}/source`, undefined, 404);
  const detached = (await call(b.token, "GET", "/tutor/notes/" + linkedNote.id)).note;
  assert.equal(detached.chatId, null);
  assert.equal(detached.messageId, null);
  assert.equal(detached.phrase, linkedNote.phrase);
  const offChat = (await call(a.token, "POST", "/tutor/chats", {}, 201)).chat;
  await call(a.token, "POST", chatPath(offChat) + "/messages", { message: "off" }, 503);
  assert.equal((await call(a.token, "GET", chatPath(offChat))).messages.length, 0);
  assert((await call(a.token, "GET", "/tutor/notes")).notes.length >= 4);
  await stopBackend(); await startBackend("openai", { LLM_API_KEY: "" });
  assert.equal((await call(a.token, "GET", "/tutor/status")).available, false);
  await call(a.token, "POST", chatPath(offChat) + "/messages", { message: "unconfigured" }, 503);
  await stopBackend(); await startBackend("local");
  const localReply = await send(a.token, offChat, "present tense", { context: { kind: "grammar" } });
  assert.equal(localReply.tutorMessage.provenance.source, "local_rules");
  const logged = readFileSync(join(root, "docs/qa/issue-82-http-backend.log"), "utf8");
  assert(!logged.includes("PRIVATE_INPUT_MARKER")); assert(!logged.includes("private-upstream-diagnostic"));
  await call(a.token, "DELETE", "/users/me", { confirmEmail: a.email });
  assert.equal((await db.query('SELECT count(*)::int n FROM tutor_conversations WHERE "userId"=$1', [a.id])).rows[0].n, 0);
  assert.equal((await call(b.token, "GET", "/users/me")).user.id, b.id);
  console.log(`Tutor acceptance passed: ${checks} real HTTP checks, consent outbound matrix, concurrent barriers, migration upgrade, retry tombstones, source versions, TTL, cursor, export/delete and restart assertions.`);
} finally {
  release(); await stopBackend();
  gateway.closeAllConnections(); await new Promise(resolve => gateway.close(resolve));
  if (db) await db.end();
  await admin.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>pg_backend_pid()", [database]);
  await admin.query(`DROP DATABASE IF EXISTS "${database}"`); await admin.end();
}
