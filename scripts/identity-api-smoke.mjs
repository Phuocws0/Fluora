// Issue #78 identity/settings/privacy HTTP acceptance against a disposable PostgreSQL database.
//
// Starts the built backend against a fresh, uniquely named database, registers two accounts, and
// exercises strict settings round-trips, defaults/reset, capability metadata, avatar validation,
// owner/session isolation, verification/reset token lifecycle (parsed from `[dev-mail]` log lines),
// reset/change-password session invalidation, export sanitization, and cascading account deletion.
// It never touches the configured project database and removes its temporary database in `finally`.
//
// Usage (server role can create databases, PostgreSQL reachable):
//   npm run build && DATABASE_URL=postgresql://... node scripts/identity-api-smoke.mjs
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { once } from "node:events";
import { spawn, spawnSync } from "node:child_process";
import { closeSync, existsSync, openSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(new URL("../backend/package.json", import.meta.url));
const { Client } = require("pg");
const { parse } = require("dotenv");

const local = existsSync(join(root, ".env")) ? parse(readFileSync(join(root, ".env"))) : {};
const original = new URL(process.env.DATABASE_URL || local.DATABASE_URL || "postgresql://localhost:5432/fluora");
// Prisma timestamp columns represent UTC, including PostgreSQL-generated defaults.
original.searchParams.set("options", "-c timezone=UTC");
assert(["localhost", "127.0.0.1"].includes(original.hostname), "This acceptance test creates a disposable DB and only runs against a local PostgreSQL server.");

const database = `fluora_identity_test_${process.pid}_${Date.now()}`;
const target = new URL(original);
target.pathname = `/${database}`;
const env = { ...process.env, DATABASE_URL: target.href, TUTOR_PROVIDER: "local", LLM_API_KEY: "", NODE_ENV: "test" };
const logPath = join(root, "scripts", `.identity-log-${process.pid}.txt`);

const admin = new Client({ connectionString: original.href });
let db, server, base, checks = 0;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function deployMigrations() {
  const result = spawnSync(process.execPath, [join(root, "node_modules/prisma/build/index.js"), "migrate", "deploy", "--config", "backend/prisma.config.ts"], { cwd: root, env, encoding: "utf8", timeout: 120000 });
  if (result.status !== 0) {
    const sensitive = [original.href, target.href, decodeURIComponent(original.password ?? ""), database].filter(Boolean);
    let output = String(result.stderr || result.stdout || result.error || "");
    for (const value of sensitive) output = output.split(value).join("[redacted]");
    throw new Error(`Fresh migrations failed: ${output.slice(-1800)}`);
  }
}

async function call(token, method, path, body, expected = 200) {
  const response = await fetch(`${base}/api${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await response.json().catch(() => ({}));
  checks++;
  assert.equal(response.status, expected, `${method} ${path}: HTTP ${response.status}, ${data.error?.code ?? ""}`);
  if (response.status >= 400) {
    assert.deepEqual(Object.keys(data), ["error"]);
    assert.deepEqual(Object.keys(data.error).sort(), ["code", "message"]);
    assert.doesNotMatch(JSON.stringify(data), /passwordHash|tokenHash|googleSubject|PrismaClient|stackTrace/);
  }
  return data;
}

async function register(label) {
  const email = `${label}-${randomUUID().slice(0,8)}@example.invalid`;
  const password = `pw-${randomUUID()}`;
  const { token } = await call(null, "POST", "/auth/register", {
    email,
    password,
    displayName: label,
    termsVersion: TERMS_VERSION,
    privacyVersion: PRIVACY_VERSION,
  }, 201);
  const me = await call(token, "GET", "/users/me");
  return { email, password, token, id: me.user.id };
}

/** Reads the newest raw token of a purpose logged by the local demo for the given email. */
function devMailToken(email, purpose) {
  const text = readFileSync(logPath, "utf8");
  const lines = text.split(/\r?\n/).filter((line) => line.includes(`[dev-mail] ${purpose} for ${email}:`));
  assert.ok(lines.length > 0, `expected a [dev-mail] ${purpose} line for ${email}`);
  return lines.at(-1).split(": ").at(-1).trim();
}

const NEW_CONSENT_FLAGS = [
  "notifyFriendActivity",
  "notifyPromotionalNews",
  "notifyWeeklySummaryEmail",
  "useChatsForPersonalization",
  "includePersonalDetails",
];
const LEGACY_NOTIFICATION_FLAGS = ["notifyFriendRequests", "notifyRewards", "notifyReminders"];
const TERMS_VERSION = "fluora-terms-demo-v1";
const PRIVACY_VERSION = "fluora-privacy-demo-v1";

async function stopBackend() {
  if (!server) return;
  const child = server;
  if (child.exitCode === null && child.signalCode === null) {
    const ended = once(child, "exit");
    child.kill("SIGTERM");
    await Promise.race([ended, sleep(3000)]);
    if (child.exitCode === null && child.signalCode === null) {
      child.kill("SIGKILL");
      await ended;
    }
  }
  server = undefined;
}

async function startBackend() {
  const listener = createServer();
  listener.listen(0, "127.0.0.1");
  await once(listener, "listening");
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  const out = openSync(logPath, "a");
  try {
    server = spawn(process.execPath, ["backend/dist/server.js"], { cwd: root, env: { ...env, PORT: String(port) }, stdio: ["ignore", out, out] });
  } finally {
    closeSync(out);
  }
  base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error("Acceptance backend exited before becoming ready.");
    try { if ((await fetch(`${base}/health`)).ok) return; } catch { /* still starting */ }
    await sleep(100);
  }
  throw new Error("Acceptance backend did not become ready");
}

await admin.connect();
let a, b;
try {
  await admin.query(`CREATE DATABASE "${database}"`);
  deployMigrations();

  db = new Client({ connectionString: target.href });
  await db.connect();

  // Apply the actual historical migrations in a transaction-isolated schema, insert an old
  // settings row, then apply the actual new SQL. Rollback leaves the HTTP database untouched.
  await db.query('BEGIN');
  try {
    await db.query('CREATE SCHEMA identity_upgrade_probe');
    await db.query('SET LOCAL search_path TO identity_upgrade_probe');
    const migrations = join(root, "backend/prisma/migrations");
    const upgrade = "20261202000000_identity_preferences";
    const usernameUpgrade = "20261204000000_issue67_username_legal_consent";
    for (const name of readdirSync(migrations).sort()) {
      const sql = join(migrations, name, "migration.sql");
      if (name !== upgrade && name !== usernameUpgrade && existsSync(sql)) await db.query(readFileSync(sql, "utf8"));
    }
    const oldId = randomUUID();
    await db.query('INSERT INTO "User" (id,email,"displayName","updatedAt") VALUES ($1,$2,$3,NOW())', [oldId, "upgrade@example.invalid", "Minh Nguyễn"]);
    await db.query(`INSERT INTO user_settings ("userId","appLanguage","notifyFriendRequests","reminderDays","onboardingCompletedAt","updatedAt")
      VALUES ($1,'vi',false,ARRAY[1,3],NOW(),NOW())`, [oldId]);
    await db.query(readFileSync(join(migrations, upgrade, "migration.sql"), "utf8"));
    await db.query(readFileSync(join(migrations, usernameUpgrade, "migration.sql"), "utf8"));
    const oldRow = (await db.query('SELECT * FROM user_settings WHERE "userId"=$1', [oldId])).rows[0];
    for (const key of NEW_CONSENT_FLAGS) assert.equal(oldRow[key], false, `${key} backfills false on an existing row`);
    assert.equal(oldRow.appLanguage, "vi");
    assert.equal(oldRow.notifyFriendRequests, false);
    assert.deepEqual(oldRow.reminderDays, [1,3]);
    assert.ok(oldRow.onboardingCompletedAt);
    const upgradedUser = (await db.query('SELECT username,"termsAcceptedVersion","privacyAcceptedVersion","profileSetupCompleted" FROM "User" WHERE id=$1', [oldId])).rows[0];
    assert.match(upgradedUser.username, /^learner_[a-z0-9_.-]+_[a-f0-9]{32}$/);
    assert.equal(upgradedUser.termsAcceptedVersion, null, "legacy accounts are not assigned fabricated consent");
    assert.equal(upgradedUser.privacyAcceptedVersion, null, "legacy accounts are not assigned fabricated consent");
    assert.equal(upgradedUser.profileSetupCompleted, true, "legacy accounts do not get blocked by the new profile setup");
  } finally {
    await db.query('ROLLBACK');
  }
  console.log("Historical-schema migration preserves existing settings and backfills all five opt-ins false.");
  await startBackend();

  const noConsentEmail = `no-consent-${randomUUID().slice(0,8)}@example.invalid`;
  await call(null, "POST", "/auth/register", { email: noConsentEmail, password: "no-consent-pass-123", displayName: "No Consent" }, 400);
  await call(null, "POST", "/auth/register", { email: noConsentEmail, password: "no-consent-pass-123", displayName: "No Consent", termsVersion: "old-terms", privacyVersion: "old-privacy" }, 400);

  a = await register("identity-a");
  b = await register("identity-b");

  const support = "/support/requests";
  const evidence = "data:image/jpeg;base64,/9j/2Q==";
  const ticket = (await call(a.token, "POST", support, {
    message: "Attachment on Android", screenshot: evidence, deviceDetails: { platform: "android" },
  }, 201)).request;
  const ticketPath = support + "/" + ticket.id;
  const summaries = (await call(a.token, "GET", support + "?view=summary")).requests;
  assert.deepEqual(summaries, [{
    id: ticket.id, message: ticket.message, status: "open", createdAt: ticket.createdAt, updatedAt: ticket.updatedAt,
  }]);
  assert.equal((await call(a.token, "GET", support)).requests[0].screenshot, evidence);
  assert.deepEqual((await call(b.token, "GET", support + "?view=summary")).requests, []);
  await call(b.token, "GET", ticketPath, undefined, 404);
  await call(null, "GET", ticketPath, undefined, 401);
  await call(a.token, "GET", support + "/bad-id", undefined, 400);

  const registeredUser = await call(a.token, "GET", "/users/me");
  assert.match(registeredUser.user.username, /^identity-a_[a-f0-9]{12}$/);
  assert.equal(registeredUser.user.profileSetupCompleted, false, "new accounts must complete frame 80 before normal app entry");
  await call(a.token, "PATCH", "/users/me", { profileSetupCompleted: true }, 400);
  const storedConsent = (await db.query('SELECT "termsAcceptedVersion","privacyAcceptedVersion","termsAcceptedAt","privacyAcceptedAt" FROM "User" WHERE id=$1', [a.id])).rows[0];
  assert.deepEqual(storedConsent, {
    termsAcceptedVersion: TERMS_VERSION,
    privacyAcceptedVersion: PRIVACY_VERSION,
    termsAcceptedAt: storedConsent.termsAcceptedAt,
    privacyAcceptedAt: storedConsent.privacyAcceptedAt,
  });
  assert.ok(storedConsent.termsAcceptedAt instanceof Date);
  assert.ok(storedConsent.privacyAcceptedAt instanceof Date);

  const completedSetup = await call(a.token, "PATCH", "/users/me", {
    displayName: "Identity A",
    username: "Learner_A",
    motivation: "people",
    profileSetupCompleted: true,
  });
  assert.equal(completedSetup.user.username, "learner_a");
  assert.equal(completedSetup.user.profileSetupCompleted, true);
  assert.equal(completedSetup.settings.motivation, "people");
  await call(b.token, "PATCH", "/users/me", { username: "LEARNER_A" }, 409);
  await call(b.token, "PATCH", "/users/me", { username: "ab" }, 400);
  assert.equal((await call(b.token, "GET", "/users/me")).user.profileSetupCompleted, false);

  const bank = await call(null, "GET", "/placement/questions");
  assert.equal(bank.version, 1, "omitted version keeps existing mobile clients on the legacy bank");
  const question = bank.questions.find(item => item.id === "vocab-1");
  assert.equal("answer" in question || "explanation" in question, false);
  const correct = { questionId: question.id, optionId: "a" };
  const wrong = { questionId: question.id, optionId: "b" };
  assert.deepEqual(await call(null, "POST", "/placement/check", wrong), { correct: false });
  assert.deepEqual(await call(null, "POST", "/placement/check", correct), { correct: true, explanation: "A bakery sells bread." });
  await call(null, "POST", "/placement/check", { ...correct, optionId: "missing" }, 400);
  const submission = { submissionId: bank.submissionId, answers: [wrong] };
  const guestScore = await call(null, "POST", "/placement/attempts", submission);
  assert.equal(guestScore.attemptId, null);
  const [scoreA, replayA] = await Promise.all([
    call(a.token, "POST", "/placement/attempts", submission, 201),
    call(a.token, "POST", "/placement/attempts", submission, 201),
  ]);
  assert.deepEqual(scoreA, replayA);
  assert.deepEqual(scoreA.skillBaseline, guestScore.skillBaseline);
  await call(a.token, "POST", "/placement/attempts", { ...submission, answers: [correct] }, 409);
  const scoreB = await call(b.token, "POST", "/placement/attempts", { ...submission, answers: [correct] }, 201);
  assert.notEqual(scoreB.attemptId, scoreA.attemptId);
  assert.deepEqual((await call(b.token, "GET", "/placement/attempts")).attempts.map(item => item.id), [scoreB.attemptId]);

  const figmaBank = await call(null, "GET", "/placement/questions?version=2");
  assert.equal(figmaBank.version, 2);
  assert.equal(figmaBank.questions.length, 5);
  assert.equal(figmaBank.questions[0].prompt, "She ___ a student.");
  assert.deepEqual(figmaBank.questions[0].options.map(option => option.label), ["am", "is", "are", "be"]);
  assert.equal("answer" in figmaBank.questions[0] || "explanation" in figmaBank.questions[0], false);
  const figmaAnswers = [
    { questionId: "grammar-v2-1", optionId: "b" },
    { questionId: "grammar-v2-2", optionId: "c" },
    { questionId: "grammar-v2-3", optionId: "a" },
    { questionId: "grammar-v2-4", optionId: "b" },
    { questionId: "grammar-v2-5", optionId: "c" },
  ];
  assert.deepEqual(await call(null, "POST", "/placement/check", figmaAnswers[0]), {
    correct: true,
    explanation: "Use “is” with the singular subject “she.”",
  });
  await call(a.token, "POST", "/placement/attempts", {
    submissionId: figmaBank.submissionId,
    questionSetVersion: 1,
    answers: [figmaAnswers[0]],
  }, 400);
  const figmaSubmission = {
    submissionId: figmaBank.submissionId,
    questionSetVersion: 2,
    answers: figmaAnswers,
  };
  const figmaGuestScore = await call(null, "POST", "/placement/attempts", figmaSubmission);
  assert.equal(figmaGuestScore.level, "B2");
  assert.deepEqual(figmaGuestScore.skillBaseline, [{ skill: "grammar", score: 100, correct: 5, total: 5 }]);
  const [figmaScoreA, figmaReplayA] = await Promise.all([
    call(a.token, "POST", "/placement/attempts", figmaSubmission, 201),
    call(a.token, "POST", "/placement/attempts", figmaSubmission, 201),
  ]);
  assert.equal(figmaScoreA.level, figmaGuestScore.level);
  assert.deepEqual(figmaScoreA.skillBaseline, figmaGuestScore.skillBaseline);
  assert.deepEqual(figmaReplayA, figmaScoreA);
  assert.equal((await db.query('SELECT "questionSetVersion" FROM placement_attempts WHERE id=$1', [figmaScoreA.attemptId])).rows[0].questionSetVersion, 2);
  assert.deepEqual((await call(b.token, "GET", "/placement/attempts")).attempts.map(item => item.id), [scoreB.attemptId]);

  const wrongLogin = await call(null, "POST", "/auth/login", { email: a.email, password: "wrong-password-123" }, 401);
  const unknownLogin = await call(null, "POST", "/auth/login", { email: `unknown-${randomUUID().slice(0,8)}@example.invalid`, password: "wrong-password-123" }, 401);
  assert.deepEqual(wrongLogin, unknownLogin, "login errors must not enumerate accounts");
  assert.equal((await call(a.token, "GET", "/users/me")).user.emailVerified, false, "unverified accounts can sign in during local demo");
  const hashes = (await db.query('SELECT "tokenHash" FROM sessions WHERE "userId"=$1', [a.id])).rows;
  assert.equal(hashes.some(row => row.tokenHash === a.token), false, "raw bearer is not stored in DB");
  assert.equal(hashes.every(row => /^[a-f0-9]{64}$/.test(row.tokenHash)), true);

  // --- Migration defaults: new and upgraded rows default the new consents to false. ----------
  const firstRead = await call(a.token, "GET", "/users/me/settings");
  for (const key of NEW_CONSENT_FLAGS) assert.equal(firstRead.settings[key], false, `${key} defaults false for a new account`);
  for (const key of LEGACY_NOTIFICATION_FLAGS) assert.equal(firstRead.settings[key], true, `${key} keeps its legacy default`);
  assert.equal(firstRead.capabilities.settings.notifyFriendActivity, "implemented");
  assert.equal(firstRead.capabilities.settings.notifyFriendRequests, "implemented");
  assert.equal(firstRead.capabilities.features.rawVoiceUpload, "unsupported");
  assert.equal(firstRead.capabilities.features.rawChatTranscriptSharing, "unsupported");
  assert.equal(firstRead.capabilities.features.progressStorage, "implemented");
  assert.equal(firstRead.capabilities.features.progressSharing, "implemented");

  // Check live migrated column defaults and NOT NULL constraints.
  const cols = (await db.query(
    `SELECT column_name, column_default, is_nullable FROM information_schema.columns
     WHERE table_schema='public' AND table_name='user_settings' AND column_name = ANY($1)`,
    [NEW_CONSENT_FLAGS],
  )).rows;
  assert.equal(cols.length, NEW_CONSENT_FLAGS.length, "all new consent columns exist");
  for (const col of cols) {
    assert.equal(col.is_nullable, "NO", `${col.column_name} must be NOT NULL`);
    assert.match(String(col.column_default), /false/i, `${col.column_name} must default false`);
  }

  // --- Strict round-trip of every new field plus legacy fields. ------------------------------
  const patch = {
    textSize: "extra_large", reducedMotion: true, captions: true, focusMode: true,
    lowBandwidth: true, wellbeingTimerMinutes: 15,
    notifyFriendActivity: true,
    notifyPromotionalNews: true,
    notifyWeeklySummaryEmail: true,
    useChatsForPersonalization: true,
    includePersonalDetails: true,
    notifyFriendRequests: false,
    progressVisibility: "public",
    courseLanguage: "vi",
    startingLevel: "B2",
    onboardingCompleted: true,
    floCompanion: "flo",
  };
  const profileEdit = { displayName: "Profile acceptance", username: "profile77fixture", bio: "A test learner", avatarUrl: "https://example.invalid/avatar.png" };
  await call(a.token, "PATCH", "/users/me", profileEdit);
  const updated = await call(a.token, "PATCH", "/users/me/settings", patch);
  for (const [key, value] of Object.entries(patch)) assert.deepEqual(updated.settings[key], value, `${key} round-trips`);
  assert.equal(updated.settings.onboardingCompleted, true);
  const reread = await call(a.token, "GET", "/users/me/settings");
  for (const [key, value] of Object.entries(patch)) assert.deepEqual(reread.settings[key], value, `${key} persists`);

  // Actually stop the process, restart against the same DB, and reuse the old bearer.
  await stopBackend();
  await startBackend();
  assert.equal((await call(a.token, "GET", ticketPath)).request.screenshot, evidence);
  assert.equal((await call(a.token, "PATCH", ticketPath, { screenshot: null })).request.screenshot, null);
  assert.equal((await call(a.token, "GET", ticketPath)).request.message, ticket.message);
  await call(a.token, "DELETE", ticketPath);
  await call(a.token, "GET", ticketPath, undefined, 404);
  const restoredProfile = (await call(a.token, "GET", "/users/me")).user;
  for (const [key, value] of Object.entries(profileEdit)) assert.equal(restoredProfile[key], value);
  assert.notEqual((await call(b.token, "GET", "/users/me")).user.username, profileEdit.username);
  const restarted = await call(a.token, "GET", "/users/me/settings");
  assert.deepEqual(await call(a.token, "POST", "/placement/attempts", submission, 201), scoreA);
  assert.deepEqual(await call(a.token, "POST", "/placement/attempts", figmaSubmission, 201), figmaScoreA);
  assert.deepEqual((await call(a.token, "GET", "/placement/attempts")).attempts.map(item => item.id).sort(), [scoreA.attemptId, figmaScoreA.attemptId].sort());
  for (const [key, value] of Object.entries(patch)) assert.deepEqual(restarted.settings[key], value, `${key} survives restart`);
  console.log("Backend restart preserves settings, onboarding and the existing bearer session.");

  // --- Atomic validation: an invalid field rejects the whole body and writes nothing. --------
  for (const key of NEW_CONSENT_FLAGS) {
    for (const invalid of ["yes", 1, null]) await call(a.token, "PATCH", "/users/me/settings", { [key]: invalid }, 400);
  }
  await call(a.token, "PATCH", "/users/me/settings", { notifyPromotionalNews: false, includePersonalDetails: 1 }, 400);
  await call(a.token, "PATCH", "/users/me/settings", { notifyFriendActivity: false, unknownField: true }, 400);
  await call(a.token, "PATCH", "/users/me/settings", { progressVisibility: "everyone" }, 400);
  await call(a.token, "PATCH", "/users/me/settings", { onboardingCompleted: false }, 400);
  await call(a.token, "PATCH", "/users/me/settings", { reminderEnabled: true }, 400);
  await call(a.token, "PATCH", "/users/me/settings", { unknownField: true }, 400);
  await call(a.token, "PATCH", "/users/me/settings", { includePersonalDetails: 1 }, 400);
  await call(a.token, "PATCH", "/users/me/settings", {}, 400);
  const afterInvalid = await call(a.token, "GET", "/users/me/settings");
  assert.equal(afterInvalid.settings.notifyFriendActivity, true, "invalid write must not partially apply");
  assert.equal(afterInvalid.settings.notifyPromotionalNews, true);

  // --- Reset restores new consents to false but keeps onboarding answers. ---------------------
  const reset = await call(a.token, "DELETE", "/users/me/settings");
  for (const key of NEW_CONSENT_FLAGS) assert.equal(reset.settings[key], false, `${key} resets to false`);
  assert.equal(reset.settings.notifyFriendRequests, true, "legacy notification default restored");
  assert.equal(reset.settings.progressVisibility, "friends");
  assert.equal(reset.settings.courseLanguage, "vi", "courseLanguage is preserved across reset");
  assert.equal(reset.settings.startingLevel, "B2", "startingLevel is preserved across reset");
  assert.equal(reset.settings.onboardingCompleted, true);
  assert.equal(reset.settings.floCompanion, null);
  await call(a.token, "PATCH", "/users/me/settings", { reminderEnabled: true, reminderTime: "19:30", reminderDays: [3,1], timezone: "Asia/Ho_Chi_Minh" });
  assert.deepEqual((await call(a.token, "GET", "/users/me/settings")).settings.reminderDays, [1,3]);
  await call(a.token, "PATCH", "/users/me/settings", { reminderTime: null }, 400);
  await call(a.token, "PATCH", "/users/me/settings", { reminderEnabled: false });

  // --- Distinct friend-request notification vs friend activity. ------------------------------
  const both = await call(a.token, "PATCH", "/users/me/settings", { notifyFriendRequests: false, notifyFriendActivity: true });
  assert.equal(both.settings.notifyFriendRequests, false);
  assert.equal(both.settings.notifyFriendActivity, true);

  // --- Avatar validation. --------------------------------------------------------------------
  const okAvatar = await call(a.token, "PATCH", "/users/me", { avatarUrl: "https://example.com/avatar.png" });
  assert.equal(okAvatar.user.avatarUrl, "https://example.com/avatar.png");
  assert.equal((await call(a.token, "PATCH", "/users/me", { avatarUrl: null })).user.avatarUrl, null);
  await call(a.token, "PATCH", "/users/me", { avatarUrl: "javascript:alert(1)" }, 400);
  await call(a.token, "PATCH", "/users/me", { avatarUrl: "data:image/png;base64,AAAA" }, 400);
  await call(a.token, "PATCH", "/users/me", { avatarUrl: "https://example.com/\na.png" }, 400);

  // --- Public user shape never leaks credentials. --------------------------------------------
  const me = await call(a.token, "GET", "/users/me");
  assert.equal(typeof me.user.hasPassword, "boolean");
  for (const secret of ["passwordHash", "tokenHash", "googleSubject"]) assert.equal(secret in me.user, false, `${secret} must not be exposed`);

  // --- Owner isolation: settings and sessions are per-account. -------------------------------
  const bSettings = await call(b.token, "GET", "/users/me/settings");
  assert.equal(bSettings.settings.notifyPromotionalNews, false, "second account keeps its own defaults");
  assert.equal(bSettings.settings.courseLanguage, null);
  const aSessions = await call(a.token, "GET", "/users/me/sessions");
  const bSession = (await call(b.token, "GET", "/users/me/sessions")).sessions[0];
  await call(a.token, "DELETE", `/users/me/sessions/${bSession.id}`, undefined, 404);
  assert.equal((await call(a.token, "GET", "/users/me/sessions")).sessions.length, aSessions.sessions.length);

  // --- Cross-account discoverability, progress consent, and chat ownership. -------------------
  await call(a.token, "PATCH", "/users/me/settings", { discoverable: false, progressVisibility: "private" });
  assert.equal((await call(b.token, "GET", `/users/search?q=${encodeURIComponent(a.email)}`)).users.length, 0);
  await call(b.token, "GET", `/users/${a.id}`, undefined, 403);
  await call(a.token, "PATCH", "/users/me/settings", { discoverable: true });
  assert.equal((await call(b.token, "GET", `/users/${a.id}`)).user.progress, null);
  await call(a.token, "PATCH", "/users/me/settings", { progressVisibility: "public" });
  assert.ok((await call(b.token, "GET", `/users/${a.id}`)).user.progress);
  await call(a.token, "PATCH", "/users/me/settings", { progressVisibility: "friends" });
  assert.equal((await call(b.token, "GET", `/users/${a.id}`)).user.progress, null);
  const friendRequest = (await call(b.token, "POST", "/friend-requests", { userId: a.id }, 201)).request;
  assert.equal((await call(a.token, "GET", "/notifications")).notifications.length, 0, "friend activity opt-in must not override disabled friend-request notifications");
  await call(a.token, "PATCH", `/friend-requests/${friendRequest.id}`, { action: "accept" });
  assert.ok((await call(b.token, "GET", `/users/${a.id}`)).user.progress, "friends visibility permits accepted friends");
  assert.equal((await call(b.token, "GET", "/leaderboard?scope=friends")).entries.some(e => e.user.id === a.id), true);
  await call(a.token, "PATCH", "/users/me/settings", { progressVisibility: "private" });
  assert.equal((await call(b.token, "GET", `/users/${a.id}`)).user.progress, null);
  assert.equal((await call(b.token, "GET", "/leaderboard?scope=friends")).entries.some(e => e.user.id === a.id), false);
  await call(a.token, "PATCH", "/users/me/settings", { saveTutorHistory: false });
  const chat = (await call(a.token, "POST", "/tutor/chats", {}, 201)).chat;
  assert.equal(chat.saved, false);
  await call(a.token, "PATCH", `/tutor/chats/${chat.id}`, { saved: true }, 409);
  await call(b.token, "GET", `/tutor/chats/${chat.id}`, undefined, 404);
  await call(a.token, "PATCH", "/users/me/settings", { saveTutorHistory: true });
  await call(a.token, "PATCH", `/tutor/chats/${chat.id}`, { saved: true });
  await call(a.token, "PATCH", "/users/me/settings", { rawVoiceUpload: true }, 400);
  await call(a.token, "PATCH", "/users/me/settings", { shareChatTranscripts: true }, 400);

  // --- Verification resend invalidates the older token; wrong-purpose and reused rejected. ---
  const oldVerify = devMailToken(a.email, "email_verification");
  // An email-verification token cannot be used as a password-reset token (wrong purpose, not consumed).
  await call(null, "POST", "/auth/password/reset", { token: oldVerify, newPassword: "wrong-purpose-123" }, 400);
  await call(a.token, "POST", "/auth/verify-email/resend", {});
  const newVerify = devMailToken(a.email, "email_verification");
  assert.notEqual(oldVerify, newVerify);
  await call(null, "POST", "/auth/verify-email", { token: oldVerify }, 410);
  await call(null, "POST", "/auth/verify-email", { token: newVerify });
  await call(null, "POST", "/auth/verify-email", { token: newVerify }, 410);
  await call(null, "POST", "/auth/verify-email", { token: "not-a-token" }, 400);
  // An already-verified account cannot request another verification email.
  await call(a.token, "POST", "/auth/verify-email/resend", {}, 409);

  // Verification and reset expiry use real DB expiry rather than fake client clocks.
  const bVerify = devMailToken(b.email, "email_verification");
  await db.query(`UPDATE auth_tokens SET "expiresAt"=(CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - interval '1 minute' WHERE "userId"=$1 AND purpose='email_verification'`, [b.id]);
  await call(null, "POST", "/auth/verify-email", { token: bVerify }, 410);
  await call(null, "POST", "/auth/password/forgot", { email: b.email });
  const expiredReset = devMailToken(b.email, "password_reset");
  await db.query(`UPDATE auth_tokens SET "expiresAt"=(CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - interval '1 minute' WHERE "userId"=$1 AND purpose='password_reset'`, [b.id]);
  await call(null, "POST", "/auth/password/reset", { token: expiredReset, newPassword: "expired-password-123" }, 410);

  // --- Forgot-password does not enumerate accounts. ------------------------------------------
  const unknownForgot = await call(null, "POST", "/auth/password/forgot", { email: `nobody-${randomUUID()}@example.invalid` });
  assert.deepEqual(unknownForgot, { accepted: true });

  const secondBDevice = await call(null, "POST", "/auth/login", { email: b.email, password: b.password });

  // --- Password reset token is single-use, including under concurrent requests. --------------
  await call(null, "POST", "/auth/password/forgot", { email: b.email });
  const resetToken = devMailToken(b.email, "password_reset");
  const concurrent = await Promise.all([
    fetch(`${base}/api/auth/password/reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: resetToken, newPassword: "new-password-123" }),
      signal: AbortSignal.timeout(20000),
    }),
    fetch(`${base}/api/auth/password/reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: resetToken, newPassword: "new-password-123" }),
      signal: AbortSignal.timeout(20000),
    }),
  ]);
  const statuses = concurrent.map((response) => response.status).sort();
  checks += 2;
  assert.deepEqual(statuses, [200, 410], "exactly one concurrent reset may consume the token");
  // Reset signs out every session.
  await call(b.token, "GET", "/users/me", undefined, 401);
  await call(secondBDevice.token, "GET", "/users/me", undefined, 401);
  await call(null, "POST", "/auth/login", { email: b.email, password: b.password }, 401);
  const relogin = await call(null, "POST", "/auth/login", { email: b.email, password: "new-password-123" });
  assert.equal(typeof relogin.token, "string");
  b.token = relogin.token;

  // --- Change password keeps the current session and signs out other devices. ----------------
  const otherDevice = await call(null, "POST", "/auth/login", { email: a.email, password: a.password, deviceName: "other" });
  await call(a.token, "PATCH", "/users/me/password", { currentPassword: a.password, newPassword: "changed-password-123" });
  await call(otherDevice.token, "GET", "/users/me", undefined, 401);
  await call(a.token, "GET", "/users/me");
  const reloginA = await call(null, "POST", "/auth/login", { email: a.email, password: "changed-password-123" });
  a.token = reloginA.token;

  // --- Owner-scoped session revoke and expired bearer. ---------------------------------------
  const revokedDevice = await call(null, "POST", "/auth/login", { email: a.email, password: "changed-password-123", deviceName: "revoke-me" });
  const sessions = (await call(a.token, "GET", "/users/me/sessions")).sessions;
  const target2 = sessions.find((s) => !s.current && s.deviceName === "revoke-me");
  assert.ok(target2, "expected a second revocable session");
  await call(a.token, "DELETE", `/users/me/sessions/${target2.id}`);
  await call(revokedDevice.token, "GET", "/users/me", undefined, 401);
  const logoutDevice = await call(null, "POST", "/auth/login", { email: a.email, password: "changed-password-123" });
  await call(logoutDevice.token, "POST", "/auth/logout", {});
  await call(logoutDevice.token, "GET", "/users/me", undefined, 401);
  await call(a.token, "GET", "/users/me");
  assert.equal((await call(a.token, "GET", "/users/me/sessions")).sessions.some((s) => s.id === target2.id), false);
  await call("not-a-real-session", "GET", "/users/me", undefined, 401);
  await db.query(`UPDATE sessions SET "expiresAt"=(CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - interval '1 minute' WHERE "userId"=(SELECT id FROM "User" WHERE email=$1)`, [a.email]);
  await call(a.token, "GET", "/users/me", undefined, 401);
  const reloginA2 = await call(null, "POST", "/auth/login", { email: a.email, password: "changed-password-123" });
  a.token = reloginA2.token;

  // --- Export sanitization. ------------------------------------------------------------------
  await call(a.token, "PATCH", "/users/me/settings", { notifyWeeklySummaryEmail: true, includePersonalDetails: true });
  const job = await call(a.token, "POST", "/users/me/data-exports", {}, 201);
  const exported = await call(a.token, "GET", `/users/me/data-exports/${job.exportId}/download`);
  await call(b.token, "GET", `/users/me/data-exports/${job.exportId}/download`, undefined, 404);
  for (const field of ["enrollments", "placementAttempts", "answers", "lessonCompletions", "plannerEntries",
    "learningEvidence", "missionCompletions", "misconceptionStates", "writingDrafts", "practiceSessions",
    "supportRequests", "vocabularySets", "reviewItems", "bookmarks", "readingProgress", "dataExportRequests",
    "sentFriendRequests", "receivedFriendRequests", "notifications", "groupMemberships", "groupPosts",
    "groupComments", "challengeParticipations", "hostedRooms", "roomParticipations", "roomMessages",
    "pollVotes", "peerReviewComments", "planTasks", "whiteboardNotes", "questClaims", "achievements", "redemptions",
    "walletTransactions", "leagueMemberships", "weeklySummaryDeliveries", "tutorConversations", "tutorNotes"]) {
    assert.ok(Array.isArray(exported.user[field]), `export includes the learner's ${field} collection`);
  }
  for (const forbidden of ["sessions", "authTokens", "vocabularyImports", "passwordHash", "googleSubject"]) {
    assert.equal(Object.hasOwn(exported.user, forbidden), false);
  }
  const serialized = JSON.stringify(exported);
  for (const secret of ["passwordHash", "tokenHash", "googleSubject", a.password, "changed-password-123"]) {
    assert.equal(serialized.includes(secret), false, `export must omit ${secret}`);
  }
  const currentSettings = (await call(a.token, "GET", "/users/me/settings")).settings;
  for (const key of NEW_CONSENT_FLAGS) assert.equal(exported.user.settings[key], currentSettings[key], `${key} is exported accurately`);
  assert.equal(exported.user.settings.notifyWeeklySummaryEmail, true, "export reflects current preferences");
  assert.equal(exported.user.settings.includePersonalDetails, true);
  assert.equal(exported.user.email.toLowerCase(), a.email.toLowerCase());

  const cancelled = await call(a.token, "POST", "/users/me/data-exports", {}, 201);
  assert.equal((await call(a.token, "GET", "/users/me/data-exports/" + cancelled.exportId)).export.status, cancelled.status);
  await call(b.token, "DELETE", "/users/me/data-exports/" + cancelled.exportId, undefined, 404);
  await call(a.token, "DELETE", "/users/me/data-exports/" + cancelled.exportId);
  await call(a.token, "GET", "/users/me/data-exports/" + cancelled.exportId + "/download", undefined, 404);
  // --- Account deletion validates the confirmation and cascades preferences. -----------------
  await call(a.token, "DELETE", "/users/me", { confirmEmail: "wrong@example.invalid" }, 400);
  await call(a.token, "DELETE", "/users/me", { confirmEmail: a.email });
  for (const table of ["user_settings", "sessions", "auth_tokens", "data_export_requests", "tutor_conversations"]) {
    const remaining = (await db.query(`SELECT count(*)::int AS n FROM "${table}" WHERE "userId"=$1`, [a.id])).rows[0];
    assert.equal(remaining.n, 0, `account deletion cascades ${table}`);
  }
  assert.equal((await call(b.token, "GET", "/users/me")).user.id, b.id, "other account survives deletion");
  await call(a.token, "GET", "/users/me", undefined, 401);
  a = undefined;

  await call(b.token, "DELETE", "/users/me", { confirmEmail: b.email });
  b = undefined;

  console.log(`Issue #78 identity acceptance passed: ${checks} real HTTP checks against a disposable PostgreSQL database.`);
} finally {
  await stopBackend();
  if (db) await db.end();
  await admin.query(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`);
  await admin.end();
  rmSync(logPath, { force: true });
  console.log("Disposable identity-acceptance database removed; the configured project database was not touched.");
}
