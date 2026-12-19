import assert from "node:assert/strict";
import { checkAssignedBackend } from "./assigned-backend-checks.mjs";
import { checkLearningInsights } from "./learning-insights-checks.mjs";
import { checkPracticeCollections } from "./practice-collections-checks.mjs";
import { checkWritingTools } from "./writing-tools-checks.mjs";
import { randomUUID } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { connect, createServer } from "node:net";
import { once } from "node:events";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(new URL("../backend/package.json", import.meta.url));
const prismaCli = require.resolve("prisma/build/index.js");
const { Client } = require("pg");
const { parse } = require("dotenv");
const local = existsSync(`${root}/.env`) ? parse(readFileSync(`${root}/.env`)) : {};
const original = new URL(process.env.DATABASE_URL || local.DATABASE_URL || "postgresql://localhost:5432/fluora");
// Prisma timestamp columns represent UTC, including PostgreSQL-generated defaults.
original.searchParams.set("options", "-c timezone=UTC");
assert(["localhost", "127.0.0.1"].includes(original.hostname), "Seed acceptance creates a disposable DB and only runs against a local PostgreSQL server.");
const database = `fluora_seed_test_${process.pid}_${Date.now()}`;
const target = new URL(original); target.pathname = `/${database}`;
const password = "SeedAcceptanceOnly42!";
const upgradeMode = process.env.FLUORA_TEST_UPGRADE;
assert(upgradeMode === undefined || upgradeMode === "1" || upgradeMode === "main", "Upgrade mode must be 1 (7f37e27), main (e87c3f2), or unset");
const baselineRef = upgradeMode === "main" ? "e87c3f238a840f76041af8af7ba3187c39fc3882" : "7f37e273b7ffda1e7a336a558c038fede44971ff";
const env = { ...process.env, DATABASE_URL: target.href, DEMO_PASSWORD: password, TUTOR_PROVIDER: "local", LLM_API_KEY: "", NODE_ENV: "test" };
let admin = new Client({ connectionString: original.href });
let db, server, base, checks = 0;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function run(args, stage, overrides = {}) {
  const result = spawnSync(process.execPath, args, { cwd: root, env: { ...env, ...overrides }, encoding: "utf8", timeout: 120000 });
  if (result.status !== 0) {
    const sensitive = [original.href, target.href, decodeURIComponent(original.password), password].filter(Boolean);
    let output = String(result.stderr || result.stdout || result.error || "");
    for (const value of sensitive) output = output.split(value).join("[redacted]");
    throw new Error(`${stage} failed: ${output.slice(-1800)}`);
  }
  return result.stdout;
}
async function counts() {
  const tables = (await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY tablename")).rows;
  const result = {};
  for (const { tablename } of tables) {
    const quoted = `"${tablename.replaceAll('"', '""')}"`;
    result[tablename] = Number((await db.query(`SELECT count(*) FROM ${quoted}`)).rows[0].count);
  }
  return result;
}
async function call(token, method, path, body, expected = 200) {
  const response = await fetch(`${base}${path}`, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(20000) });
  const data = await response.json(); checks++;
  assert.equal(response.status, expected, `${method} ${path}: HTTP ${response.status}, ${data.error?.code ?? ""}`);
  return data;
}
async function dropNextResponse(path, token, body) {
  const upstreamPort = Number(new URL(base).port);
  const proxy = createServer(client => {
    const upstream = connect(upstreamPort, "127.0.0.1");
    client.pipe(upstream);
    upstream.on("data", () => { // Drop the response as soon as the upstream has committed and replied.
      client.destroy();
      upstream.destroy();
    });
    upstream.on("error", () => client.destroy());
    client.on("error", () => upstream.destroy());
  });
  proxy.listen(0, "127.0.0.1"); await once(proxy, "listening");
  const port = proxy.address().port;
  try {
    await fetch(`http://127.0.0.1:${port}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    assert.fail("The proxy should drop the committed response before the client receives it.");
  } catch (cause) {
    assert.notEqual(cause?.code, "ERR_ASSERTION", "The API response must be dropped by the proxy.");
  } finally {
    await new Promise(resolve => proxy.close(resolve));
  }
}

await admin.connect();
try {
  await admin.query(`CREATE DATABASE "${database}"`);
  if (upgradeMode) {
    const prior = new Client({ connectionString: target.href }); await prior.connect();
    try {
      const baseline = spawnSync("git", ["ls-tree", "-r", "--name-only", baselineRef, "backend/prisma/migrations"], { cwd: root, encoding: "utf8" });
      assert.equal(baseline.status, 0, "Historical baseline must exist in local Git history");
      for (const path of baseline.stdout.trim().split(/\r?\n/).filter(path => path.endsWith("/migration.sql"))) {
        const name = path.split("/").at(-2);
        const historicalSql = spawnSync("git", ["show", `${baselineRef}:${path}`], { cwd: root, encoding: "utf8" });
        assert.equal(historicalSql.status, 0);
        assert.equal(readFileSync(`${root}/${path}`, "utf8").replaceAll("\r\n", "\n"), historicalSql.stdout.replaceAll("\r\n", "\n"), "Published migrations must remain unchanged");
        await prior.query(historicalSql.stdout);
        run([prismaCli, "migrate", "resolve", "--applied", name, "--config", "backend/prisma.config.ts"], "Register baseline migration");
      }
      const historical = randomUUID();
      if (upgradeMode === "main") await prior.query('INSERT INTO "User" (id,email,"displayName",username,"updatedAt") VALUES($1,$2,$3,$4,NOW())', [historical, "historical@fluora.local", "Pre-upgrade learner", "historical_learner"]);
      else await prior.query('INSERT INTO "User" (id,email,"displayName","updatedAt") VALUES($1,$2,$3,NOW())', [historical, "historical@fluora.local", "Pre-upgrade learner"]);
      await prior.query('INSERT INTO user_settings("userId","dailyGoalMinutes","updatedAt") VALUES($1,43,NOW())', [historical]);
      await prior.query('INSERT INTO stories(id,slug,title,kind,content,"updatedAt") VALUES($1,$2,$3,$4,$5::jsonb,NOW())', [randomUUID(), "first-conversation", "Historical dialogue", "dialogue", JSON.stringify({ paragraphs: [{ text: "An old downloaded dialogue." }] })]);
    } finally { await prior.end(); }
  }
  run([prismaCli, "migrate", "deploy", "--config", "backend/prisma.config.ts"], "Fresh/upgrade migrations");
  run(["--import", "tsx", "backend/src/db/seed.ts"], "First seed");
  db = new Client({ connectionString: target.href }); await db.connect();
  if (upgradeMode) {
    const row = (await db.query(`SELECT s.* FROM user_settings s JOIN "User" u ON u.id=s."userId" WHERE u.email='historical@fluora.local'`)).rows[0];
    assert.equal(row.dailyGoalMinutes, 43); assert.equal(row.includePersonalDetails, false);
    assert.equal((await db.query('SELECT "contentVersion" FROM stories WHERE slug=$1', ["first-conversation"])).rows[0].contentVersion, 2);
    console.log(`Upgrade from ${baselineRef.slice(0, 7)} preserved a historical learner/settings and invalidated the outdated story snapshot.`);
  }
  const first = await counts();
  assert.equal(first.courses, 3); assert.equal(first.units, 12); assert.equal(first.lessons, 24); assert.equal(first.exercises, 46);
  assert.equal(first.stories, 5); assert.equal(first.User, upgradeMode ? 36 : 35); assert.equal(first.vocabulary_sets, 10); assert.equal(first.vocabulary_cards, 150);
  assert.equal(first.study_groups, 3); assert.equal(first.study_rooms, 6); assert.equal(first.polls, 6);
  assert(first.tutor_conversations >= 9 && first.tutor_notes >= 3 && first.wallet_transactions > 0);
  assert.deepEqual((await db.query("SELECT DISTINCT type FROM exercises ORDER BY type")).rows.map(r => r.type), ["dictation", "listening_choice", "matching", "multiple_choice", "sentence_tiles", "speaking", "transcript_gap"]);

  const sentinel = randomUUID();
  await db.query('INSERT INTO "User" (id,email,"displayName",username,"updatedAt") VALUES($1,$2,$3,$4,NOW())', [sentinel, "seed.sentinel@fluora.local", "Preserve this ordinary user", `sentinel_${sentinel.replaceAll("-", "")}`]);
  await db.query('INSERT INTO user_settings("userId","dailyGoalMinutes","updatedAt") VALUES($1,37,NOW())', [sentinel]);
  const card = (await db.query("SELECT id FROM vocabulary_cards LIMIT 1")).rows[0];
  await db.query("UPDATE vocabulary_cards SET front=$1 WHERE id=$2", ["Preserve this edited card", card.id]);
  const ownedDraft = (await db.query('SELECT d.id,d."userId" FROM writing_drafts d JOIN "User" u ON u.id=d."userId" WHERE u.email=$1', ["demo.showcase@fluora.local"])).rows[0];
  await db.query('UPDATE writing_drafts SET version=2,title=$1 WHERE id=$2', ["Preserve my edited draft", ownedDraft.id]);
  await db.query('INSERT INTO writing_versions(id,"draftId",version,text) VALUES($1,$2,2,$3)', [randomUUID(), ownedDraft.id, "Keep this learner-written revision."]);
  const selectedEnrollment = (await db.query('SELECT id FROM enrollments WHERE "userId"=$1 AND selected', [ownedDraft.userId])).rows[0];
  assert(selectedEnrollment);
  await db.query('UPDATE enrollments SET selected=false WHERE "userId"=$1', [ownedDraft.userId]);
  const beforeSecond = await counts();
  const storyVersions = (await db.query('SELECT id,"contentVersion" FROM stories ORDER BY id')).rows;
  run(["--import", "tsx", "backend/src/db/seed.ts"], "Second seed");
  assert.deepEqual(await counts(), beforeSecond, "Rerunning the seed must not duplicate fixtures");
  assert.deepEqual((await db.query('SELECT id,"contentVersion" FROM stories ORDER BY id')).rows, storyVersions, "Identical story seeds retain their published version");
  assert.equal((await db.query('SELECT "dailyGoalMinutes" FROM user_settings WHERE "userId"=$1', [sentinel])).rows[0].dailyGoalMinutes, 37);
  assert.equal((await db.query("SELECT front FROM vocabulary_cards WHERE id=$1", [card.id])).rows[0].front, "Preserve this edited card");
  assert.equal((await db.query('SELECT title FROM writing_drafts WHERE id=$1', [ownedDraft.id])).rows[0].title, "Preserve my edited draft");
  assert.equal((await db.query('SELECT text FROM writing_versions WHERE "draftId"=$1 AND version=2', [ownedDraft.id])).rows[0].text, "Keep this learner-written revision.");
  assert((await db.query('SELECT selected FROM enrollments WHERE "userId"=$1', [ownedDraft.userId])).rows.every(row => !row.selected), "Re-seed must not select a course the learner cleared");
  await db.query('UPDATE enrollments SET selected=true WHERE id=$1', [selectedEnrollment.id]);
  assert.equal((await db.query("SELECT count(*) FROM (SELECT \"groupId\" FROM group_memberships GROUP BY \"groupId\" HAVING count(*) FILTER (WHERE role='owner') <> 1) q")).rows[0].count, "0");
  console.log("Fresh DB: migrations + full seed + repeat seed passed; ordinary user data and edited cards preserved.");

  // An assessment change must invalidate old downloaded content, not silently reuse its version.
  const changedStory = storyVersions[0];
  await db.query('UPDATE stories SET assessment=$1::jsonb WHERE id=$2', [JSON.stringify([{ optionIndex: 1, evidenceParagraphs: [999], explanation: "Synthetic outdated assessment" }]), changedStory.id]);
  run(["--import", "tsx", "backend/src/db/seed.ts"], "Restore changed story definition");
  assert.equal((await db.query('SELECT "contentVersion" FROM stories WHERE id=$1', [changedStory.id])).rows[0].contentVersion, changedStory.contentVersion + 1);

  const listener = createServer(); listener.listen(0, "127.0.0.1"); await once(listener, "listening");
  const port = listener.address().port; await new Promise(resolve => listener.close(resolve));
  server = spawn(process.execPath, ["backend/dist/server.js"], { cwd: root, env: { ...env, PORT: String(port) }, stdio: ["ignore", "ignore", "ignore"] });
  base = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error("Acceptance backend exited before becoming ready.");
    try { const response = await fetch(`${base}/health`); if (response.ok) { ready = true; break; } } catch { /* The process is still starting. */ }
    await sleep(100);
  }
  assert(ready, "Acceptance backend did not become ready");
  const accounts = {};
  for (const name of ["linh", "minh", "an", "new", "showcase"]) {
    const login = await call(null, "POST", "/api/auth/login", { email: `demo.${name}@fluora.local`, password });
    accounts[name] = login.token;
    const { settings } = await call(login.token, "GET", "/api/users/me/settings");
    assert.equal(settings.onboardingCompleted, name !== "new");
    assert.equal(settings.appLanguage, "en");
  }
  const { an, linh, minh } = accounts;
  const showcaseHome = await call(accounts.showcase, "GET", "/api/home");
  assert.equal(showcaseHome.progress.completedLessons, 9);
  assert(showcaseHome.streak >= 7, "Showcase must retain seven consecutive UTC learning days after reseeding");
  const showcaseEnrollments = (await call(accounts.showcase, "GET", "/api/enrollments")).enrollments;
  assert.equal(showcaseEnrollments.length, 3);
  assert.equal(showcaseEnrollments.filter(row => row.selected).length, 1);
  const showcaseReviews = (await call(accounts.showcase, "GET", "/api/practice/review-items?includeScheduled=true")).items;
  assert(showcaseReviews.length >= 30);
  assert(showcaseReviews.some(row => row.recall?.rememberedStreak === 3), "Showcase needs a mastered-recall state from persisted outcomes");
  assert(showcaseReviews.some(row => row.recall?.lastCorrect === false), "Showcase needs a missed-recall state");
  assert(showcaseReviews.some(row => row.recall?.attempts === 0), "Showcase needs an unreviewed state");
  const staleContent = await call(accounts.new, "POST", `/api/stories/${changedStory.id}/comprehension`, { contentVersion: changedStory.contentVersion, questionIndex: 0, optionIndex: 0, paragraphIndex: 0 }, 409);
  assert.equal(staleContent.error.code, "CONTENT_VERSION_MISMATCH");
  const home = await call(an, "GET", "/api/home"); assert.equal(home.progress.completedLessons, 24); assert.equal(home.wallet.gems, 85);
  const unaccentedCafeSearch = await call(null, "GET", "/api/lessons/search?query=cafe");
  assert(unaccentedCafeSearch.lessons.some((lesson) => lesson.title === "Ordering at a café"), "Unaccented search should match accented lesson titles");
  assert.equal((await db.query(`SELECT count(*) FROM reward_redemptions rr JOIN rewards r ON r.id=rr."rewardId" WHERE rr.status IN ('pending','cancelled') AND r.fulfillment <> 'deferred'`)).rows[0].count, "0");
  const vietnameseSettings = await call(an, "PATCH", "/api/users/me/settings", { appLanguage: "vi", dailyGoalMinutes: 40 });
  assert.equal(vietnameseSettings.settings.appLanguage, "vi");
  assert.equal(vietnameseSettings.settings.dailyGoalMinutes, 40);
  await call(an, "PATCH", "/api/users/me/settings", { appLanguage: "es" }, 400);
  assert.equal((await call(an, "GET", "/api/users/me/settings")).settings.appLanguage, "vi");
  assert.equal((await call(an, "GET", "/api/users/me/settings")).settings.dailyGoalMinutes, 40);
  for (const level of ["A1", "A2", "B1", "B2", "C1", "C2"]) assert.equal((await call(accounts.new, "PATCH", "/api/users/me/settings", { startingLevel: level })).settings.startingLevel, level);
  for (const path of ["/api/courses", "/api/learning-paths", "/api/stories", "/api/practice", "/api/analytics/weekly", "/api/learning/skill-baseline", "/api/learning/evidence", "/api/missions/passport", "/api/learning/misconceptions", "/api/achievements", "/api/quests", "/api/leagues/current"]) await call(an, "GET", path);
  const { quests } = await call(an, "GET", "/api/quests"); assert(quests.every(q => q.status === "claimed"));
  assert((await call(minh, "GET", "/api/quests")).quests.some(q => q.status === "claimable"));
  const redemption = (await call(an, "GET", "/api/redemptions")).redemptions.find(r => r.status === "pending"); assert(redemption?.cancellable);
  assert.equal((await call(an, "DELETE", `/api/redemptions/${redemption.id}`)).balance, 105);
  await call(an, "DELETE", `/api/redemptions/${redemption.id}`, undefined, 409);
  assert((await call(linh, "GET", "/api/practice/review-items")).items.length > 0);
  await call(linh, "GET", "/api/dictionary?query=borrow");
  const { sets } = await call(linh, "GET", "/api/vocabulary/sets"); assert.equal(sets.length, 2);
  const { cards } = await call(linh, "GET", `/api/vocabulary/sets/${sets[0].id}`); assert.equal(cards.length, 15);
  const deck = await call(linh, "POST", "/api/vocabulary/sets", { name: "Acceptance deck" }, 201);
  const createdCard = await call(linh, "POST", `/api/vocabulary/sets/${deck.set.id}/cards`, { front: "test", back: "a check" }, 201);
  await call(linh, "PATCH", `/api/vocabulary/cards/${createdCard.card.id}`, { front: "checked" });
  await call(an, "GET", `/api/vocabulary/sets/${deck.set.id}`, undefined, 404);
  await call(linh, "DELETE", `/api/vocabulary/cards/${createdCard.card.id}`);
  await call(linh, "DELETE", `/api/vocabulary/sets/${deck.set.id}`);

  const group = (await db.query("SELECT id FROM study_groups WHERE name='Fluora demo garden'")).rows[0];
  const privateGroup = (await db.query("SELECT id FROM study_groups WHERE name='Writing lab'")).rows[0];
  await call(linh, "GET", `/api/study-groups/${privateGroup.id}`, undefined, 404);
  await call(an, "GET", `/api/study-groups/${privateGroup.id}`);
  await call(linh, "PATCH", `/api/study-groups/${group.id}`, { goal: "Forbidden" }, 403);
  await call(minh, "PATCH", `/api/study-groups/${group.id}`, { goal: "A working owner demo" });
  const feed = await call(linh, "GET", `/api/study-groups/${group.id}/discussion`); assert(feed.nextBefore); assert.equal(feed.posts.length, 20);
  assert((await call(linh, "GET", `/api/study-groups/${group.id}/discussion?before=${encodeURIComponent(feed.nextBefore)}`)).posts.length > 0);
  const post = await call(linh, "POST", `/api/study-groups/${group.id}/discussion`, { body: "A new practice sentence." }, 201);
  await call(linh, "PATCH", `/api/study-groups/${group.id}/discussion/${post.post.id}`, { body: "An edited practice sentence." });
  const comment = await call(an, "POST", `/api/study-groups/${group.id}/discussion/${post.post.id}/comments`, { body: "Thanks for sharing." }, 201);
  await call(an, "DELETE", `/api/study-groups/${group.id}/discussion/${post.post.id}/comments/${comment.comment.id}`);
  await call(linh, "DELETE", `/api/study-groups/${group.id}/discussion/${post.post.id}`);
  await call(linh, "GET", `/api/study-groups/${group.id}/challenge`);
  await call(linh, "GET", `/api/study-groups/${group.id}/plan/tasks`);
  await call(linh, "GET", `/api/study-groups/${group.id}/whiteboard/notes`);

  const room = (await db.query('SELECT id FROM study_rooms WHERE "groupId"=$1 AND "closedAt" IS NULL', [group.id])).rows[0];
  const closedRoom = (await db.query('SELECT id FROM study_rooms WHERE "groupId"=$1 AND "closedAt" IS NOT NULL', [group.id])).rows[0];
  await call(linh, "GET", `/api/study-rooms/${room.id}`);
  const messages = await call(linh, "GET", `/api/study-rooms/${room.id}/messages`); assert.equal(messages.messages.length, 20); assert(messages.nextBefore);
  await call(linh, "POST", `/api/study-rooms/${closedRoom.id}/messages`, { body: "Blocked in a closed room" }, 409);
  const sent = await call(linh, "POST", `/api/study-rooms/${room.id}/messages`, { body: "Hello from acceptance." }, 201);
  await call(linh, "PATCH", `/api/study-rooms/${room.id}/messages/${sent.message.id}`, { body: "Edited room message." });
  await call(linh, "DELETE", `/api/study-rooms/${room.id}/messages/${sent.message.id}`);
  const polls = (await call(linh, "GET", `/api/study-rooms/${room.id}/polls`)).polls;
  const openPoll = polls.find(p => !p.closed), closedPoll = polls.find(p => p.closed); assert(openPoll && closedPoll);
  await call(linh, "POST", `/api/study-rooms/${room.id}/polls/${openPoll.id}/votes`, { choiceId: openPoll.choices[0].id }, 201);
  await call(linh, "PATCH", `/api/study-rooms/${room.id}/polls/${openPoll.id}/votes/me`, { choiceId: openPoll.choices[1].id });
  await call(linh, "DELETE", `/api/study-rooms/${room.id}/polls/${openPoll.id}/votes/me`);
  await call(linh, "POST", `/api/study-rooms/${room.id}/polls/${closedPoll.id}/votes`, { choiceId: closedPoll.choices[0].id }, 409);
  assert((await call(linh, "GET", "/api/notifications")).nextBefore);
  await call(minh, "GET", "/api/peer-reviews");
  assert((await call(minh, "GET", "/api/support/requests")).requests.some(r => r.status === "closed"));
  const exported = await call(an, "POST", "/api/users/me/data-exports", {}, 201);
  const data = await call(an, "GET", `/api/users/me/data-exports/${exported.exportId}/download`);
  for (const secret of [password, "passwordHash", "tokenHash"]) assert(!JSON.stringify(data).includes(secret));

  const chats = (await call(linh, "GET", "/api/tutor/chats")).chats; assert(chats.length >= 3);
  const rolePlay = chats.find(chat => chat.kind === "role_play" && chat.status === "active"); assert(rolePlay?.currentTurn);
  const reply = await call(linh, "POST", `/api/tutor/chats/${rolePlay.id}/messages`, { message: rolePlay.currentTurn.choices[0].label }, 201);
  assert.equal(reply.feedback.verdict, "correct");
  assert((await call(linh, "GET", "/api/tutor/notes")).notes.length > 0);
  // Prove every exercise is answerable through the actual API, including the
  // additional listening-choice/dictation modes absent from the original course.
  const lessons = (await db.query('SELECT l.id,c.slug AS "courseSlug",c.id AS "courseId" FROM lessons l JOIN units u ON u.id=l."unitId" JOIN courses c ON c.id=u."courseId" ORDER BY c."order",u."order",l."order"')).rows;
  let replayAttempt = null;
  let crossExerciseConflictChecked = false;
  for (const lesson of lessons) {
    assert.equal((await call(accounts.new, "GET", "/api/home")).course.id, lesson.courseId);
    const exercises = (await db.query('SELECT id,type,content,"answerKey" FROM exercises WHERE "lessonId"=$1 ORDER BY "order"', [lesson.id])).rows;
    for (const exercise of exercises) {
      const key = exercise.answerKey;
      let answer;
      if (["multiple_choice", "listening_choice"].includes(exercise.type)) {
        const option = (await db.query('SELECT id FROM exercise_options WHERE "exerciseId"=$1 AND value=$2', [exercise.id, key.optionValue])).rows[0];
        answer = { kind: "choice", optionId: option.id };
      } else if (exercise.type === "sentence_tiles") answer = { kind: exercise.type, tokens: key.tokens };
      else if (exercise.type === "matching") answer = { kind: exercise.type, pairs: key.pairs };
      else if (exercise.type === "speaking") answer = { kind: exercise.type, transcript: "", score: 85 };
      else answer = { kind: exercise.type, text: key.accepted[0] };
      if (replayAttempt && !crossExerciseConflictChecked && exercise.id !== replayAttempt.exerciseId) {
        const conflict = await call(accounts.new, "POST", `/api/exercises/${exercise.id}/answers`, { answer, clientMutationId: replayAttempt.id }, 409);
        assert.equal(conflict.error.code, "ANSWER_ATTEMPT_CONFLICT");
        crossExerciseConflictChecked = true;
      }
      const clientMutationId = randomUUID();
      const submitBody = { answer, clientMutationId };
      let graded;
      if (!replayAttempt) {
        await dropNextResponse(`/api/exercises/${exercise.id}/answers`, accounts.new, submitBody);
        graded = await call(accounts.new, "POST", `/api/exercises/${exercise.id}/answers`, submitBody, 201);
        replayAttempt = { id: clientMutationId, exerciseId: exercise.id, body: submitBody, result: graded };
        assert.deepEqual(await call(accounts.new, "POST", `/api/exercises/${exercise.id}/answers`, submitBody, 201), graded, "Retry after response loss must return the stored result");
        const newUserId = (await db.query('SELECT id FROM "User" WHERE email=$1', ["demo.new@fluora.local"])).rows[0].id;
        assert.equal((await db.query('SELECT count(*) FROM user_answers WHERE "userId"=$1 AND "clientMutationId"=$2', [newUserId, clientMutationId])).rows[0].count, "1", "A replay must create one answer row");
        const otherAccountResult = await call(accounts.minh, "POST", `/api/exercises/${exercise.id}/answers`, submitBody, 201);
        assert.equal(otherAccountResult.isCorrect, true, "The same mutation ID is independent for another account");
        const minhId = (await db.query('SELECT id FROM "User" WHERE email=$1', ["demo.minh@fluora.local"])).rows[0].id;
        assert.equal((await db.query('SELECT count(*) FROM user_answers WHERE "clientMutationId"=$1 AND "userId" IN ($2,$3)', [clientMutationId, newUserId, minhId])).rows[0].count, "2");
        const changedAnswer = answer.kind === "choice"
          ? { ...answer, optionId: (await db.query('SELECT id FROM exercise_options WHERE "exerciseId"=$1 AND id<>$2 LIMIT 1', [exercise.id, answer.optionId])).rows[0].id }
          : answer.kind === "speaking" ? { ...answer, score: answer.score === 65 ? 85 : 65 }
            : answer.kind === "sentence_tiles" ? { ...answer, tokens: [...answer.tokens, "changed"] }
              : answer.kind === "matching" ? { ...answer, pairs: [...answer.pairs, { left: "changed", right: "changed" }] }
                : { ...answer, text: `${answer.text} changed` };
        const changedConflict = await call(accounts.new, "POST", `/api/exercises/${exercise.id}/answers`, { answer: changedAnswer, clientMutationId }, 409);
        assert.equal(changedConflict.error.code, "ANSWER_ATTEMPT_CONFLICT");
      } else {
        graded = await call(accounts.new, "POST", `/api/exercises/${exercise.id}/answers`, submitBody, 201);
      }
      assert.equal(graded.isCorrect, true, `${exercise.type} fixture must be answerable`);
      const retries = await Promise.all([0, 1].map(() => call(accounts.new, "POST", `/api/exercises/${exercise.id}/answers`, submitBody, 201)));
      for (const result of retries) assert.deepEqual(result, graded, `${exercise.type} replay must ignore JSON object key order`);
      assert.equal((await db.query('SELECT count(*) FROM user_answers WHERE "clientMutationId"=$1 AND "userId"=(SELECT id FROM "User" WHERE email=$2)', [clientMutationId, "demo.new@fluora.local"])).rows[0].count, "1");
      if (answer.kind === "choice") assert.equal(graded.correctOptionId, answer.optionId);
      if (answer.kind === "speaking") {
        assert.equal(answer.transcript, "");
        assert.equal(graded.speakingScorecard.source, "self_assessment");
        assert.equal(graded.speakingScorecard.transcript, "");
      }
    }
    assert((await call(accounts.new, "POST", `/api/lessons/${lesson.id}/complete`, {})).xpEarned > 0);
    assert.equal((await call(accounts.new, "POST", `/api/lessons/${lesson.id}/complete`, {})).xpEarned, 0);
    if (exercises.some(exercise => exercise.type === "speaking")) {
      const history = await call(accounts.new, "GET", `/api/lessons/${lesson.id}/answers`);
      assert(history.answers.filter(item => item.answer?.kind === "speaking").every(item => item.assessmentSource === "self_assessment"));
    }
  }
  assert.equal((await call(accounts.new, "GET", "/api/home")).progress.completedLessons, 24);
  const verifyPracticeRestart = await checkPracticeCollections({ call, db });
  const verifyWritingRestart = await checkWritingTools({ call, db });
  await checkAssignedBackend({ call, accounts, db, restart: async () => {
    server.kill("SIGTERM"); await once(server, "exit");
    if (process.env.FLUORA_TEST_POSTGRES_CONTAINER) {
      const container = process.env.FLUORA_TEST_POSTGRES_CONTAINER;
      assert(/^fluora-89-/.test(container), "Restart only a dedicated PR89 test container");
      await db.end(); db = undefined; await admin.end();
      const result = spawnSync("docker", ["restart", container], { encoding: "utf8", timeout: 30000 });
      assert.equal(result.status, 0, "Dedicated test PostgreSQL restart failed");
      for (let i = 0; i < 50; i++) {
        const candidate = new Client({ connectionString: target.href, connectionTimeoutMillis: 2000 });
        try { await candidate.connect(); db = candidate; break; }
        catch { await candidate.end().catch(() => {}); await sleep(200); }
      }
      assert(db, "PostgreSQL must accept the same fixed loopback port after restart");
      admin = new Client({ connectionString: original.href }); await admin.connect();
      console.log("Dedicated test PostgreSQL container restarted without deleting data.");
    } else if (process.env.FLUORA_TEST_PGDATA) {
      const pgdata = process.env.FLUORA_TEST_PGDATA;
      assert(pgdata.startsWith("/tmp/fluora-assigned-pg.") && original.port === "55873", "Restart mode is restricted to the dedicated disposable acceptance cluster.");
      await db.end(); db = undefined;
      await admin.end();
      const restarted = spawnSync("/usr/lib/postgresql/18/bin/pg_ctl", ["-D", pgdata, "-m", "fast", "-l", "/tmp/fluora-assigned-postgres.log", "-w", "restart"], { encoding: "utf8", timeout: 20000 });
      assert.equal(restarted.status, 0, "Dedicated PostgreSQL restart failed");
      db = new Client({ connectionString: target.href }); await db.connect();
      admin = new Client({ connectionString: original.href }); await admin.connect();
      console.log("Dedicated disposable PostgreSQL cluster restarted without deleting data.");
    }
    const port = Number(new URL(base).port);
    server = spawn(process.execPath, ["backend/dist/server.js"], { cwd: root, env: { ...env, PORT: String(port) }, stdio: ["ignore", "ignore", "ignore"] });
    for (let i = 0; i < 100; i++) { try { if ((await fetch(`${base}/health`)).ok) return db; } catch {} await sleep(100); }
    throw new Error("Backend did not restart.");
  } });
  await verifyPracticeRestart();
  await verifyWritingRestart();
  await checkLearningInsights({ call, db, restartAt: async now => {
    server.kill(); await once(server, "exit");
    server = spawn(process.execPath, [...(now ? ["--import", "./scripts/helpers/acceptance-clock.mjs"] : []), "backend/dist/server.js"], {cwd: root, env: {...env, PORT: String(port), ...(now ? {FLUORA_ACCEPTANCE_NOW: now} : {})}, stdio: ["ignore", "ignore", "ignore"]});
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(`${base}/health`)).ok) return; } catch {}
      await sleep(100);
    }
    throw new Error("Acceptance-clock backend did not start.");
  }});
  if (process.env.FLUORA_TEST_CONSUMERS === "1") {
    console.log(run(["--experimental-vm-modules", "scripts/practice-api-smoke.mjs"], "Practice mobile service regression", { FLUORA_API_URL: base }).trim());
    console.log(run(["scripts/demo-api-smoke.mjs"], "Demo HTTP consumer regression", { FLUORA_API_URL: base }).trim());
  }
  console.log(`Full demo acceptance passed: ${checks} real HTTP checks plus schema, fixture counts, repeated seed, preservation, roles, pagination, rewards, and Tutor checks.`);
} finally {
  if (server && server.exitCode === null) { server.kill("SIGTERM"); await Promise.race([once(server, "exit"), sleep(3000)]); if (server.exitCode === null) server.kill("SIGKILL"); }
  if (db) await db.end();
  await admin.query(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`);
  await admin.end();
  console.log("Disposable seed-acceptance database removed; configured project database was not reset.");
}
