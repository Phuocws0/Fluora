// Issue #81 community/league/wallet HTTP acceptance against a disposable PostgreSQL database.
// Covers historical upgrades, preserved seed data, consent/privacy, multi-client mutations,
// weekly rollover, source activity, real local SMTP, process/container restarts and deletion.
// It never touches the configured project database and removes its temporary database in `finally`.
//
// Usage (server role can create databases, PostgreSQL reachable):
//   npm run build && DATABASE_URL=postgresql://... node scripts/community-api-smoke.mjs
import assert from "node:assert/strict";
import { TERMS_VERSION, PRIVACY_VERSION } from "../backend/src/features/identity/legal.ts";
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
assert(["localhost", "127.0.0.1"].includes(original.hostname), "This acceptance test creates a disposable DB and only runs against a local PostgreSQL server.");
// Prisma timestamp columns and the SQL publication fixtures both represent UTC.
original.searchParams.set("options", "-c timezone=UTC");

// The schema uses UTC timestamp columns, including PostgreSQL-generated defaults.
original.searchParams.set("options", "-c timezone=UTC");
const database = `fluora_community_test_${process.pid}_${Date.now()}`;
const target = new URL(original);
target.pathname = `/${database}`;
const env = { ...process.env, DATABASE_URL: target.href, TUTOR_PROVIDER: "local", LLM_API_KEY: "", NODE_ENV: "test", NOTIFICATION_JOBS_ENABLED: "false" };
const logPath = join(root, "scripts", `.community-log-${process.pid}.txt`);

let admin = new Client({ connectionString: original.href });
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
  const { token } = await call(null, "POST", "/auth/register", { email, password, displayName: label, termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION }, 201);
  const me = await call(token, "GET", "/users/me");
  return { email, password, token, id: me.user.id };
}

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

let serviceDb;
const container = process.env.FLUORA_TEST_POSTGRES_CONTAINER;
const mailBase = process.env.FLUORA_TEST_MAILPIT_URL;
function runNode(args, stage) {
  const result = spawnSync(process.execPath,args,{cwd:root,env,encoding:"utf8",timeout:120000});
  assert.equal(result.status,0,`${stage} failed: ${String(result.stderr || result.error || "").replaceAll(target.href,"[database]").slice(-1200)}`);
}
async function raw(token,method,path,body) {
  checks++;
  const response = await fetch(`${base}/api${path}`,{method,headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
  return {status:response.status,data:await response.json()};
}
function noSecrets(data) { assert.doesNotMatch(JSON.stringify(data),/passwordHash|tokenHash|googleSubject|answerKey|SMTP_PASSWORD/); }
async function complete(token,userId,lessonId) {
  const exercises=(await db.query('SELECT * FROM exercises WHERE "lessonId"=$1 ORDER BY "order"',[lessonId])).rows;
  for(const ex of exercises) {
    const key=ex.answerKey;
    const options=(await db.query('SELECT id,value FROM exercise_options WHERE "exerciseId"=$1',[ex.id])).rows;
    const answer=ex.type === "multiple_choice" || ex.type === "listening_choice" ? {kind:"choice",optionId:options.find(o=>o.value===key.optionValue).id}
      : ex.type === "sentence_tiles" ? {kind:ex.type,tokens:key.tokens}
      : ex.type === "matching" ? {kind:ex.type,pairs:key.pairs}
      : ex.type === "speaking" ? {kind:ex.type,transcript:ex.content.suggestedPhrase,score:80}
      : {kind:ex.type,text:key.accepted[0]};
    await call(token,"POST",`/exercises/${ex.id}/answers`,{answer},201);
  }
  return call(token,"POST",`/lessons/${lessonId}/complete`,{});
}
async function migrationsUpgradeProbe() {
  await db.query('BEGIN');
  try {
    await db.query('CREATE SCHEMA community_upgrade_probe');
    await db.query('SET LOCAL search_path TO community_upgrade_probe');
    const migrations=join(root,"backend/prisma/migrations");
    const newest="20261202010000_community_release";
    for(const name of readdirSync(migrations).sort()) {
      const sql=join(migrations,name,"migration.sql");
      if(name!==newest && existsSync(sql)) await db.query(readFileSync(sql,"utf8"));
    }
    for(const table of ["User","user_settings","courses","units","lessons","lesson_completions","study_groups","group_memberships","group_plan_tasks","whiteboard_notes","quests","quest_claims","rewards","reward_redemptions","wallet_transactions"]) {
      const cols=(await db.query("SELECT column_name FROM information_schema.columns WHERE table_schema='community_upgrade_probe' AND table_name=$1 ORDER BY ordinal_position",[table])).rows.map(r=>'"'+r.column_name+'"').join(',');
      await db.query(`INSERT INTO "${table}" (${cols}) SELECT ${cols} FROM public."${table}"`);
    }
    const before=(await db.query('SELECT "userId",sum(amount)::int AS balance FROM wallet_transactions GROUP BY "userId" ORDER BY "userId"')).rows;
    await db.query(readFileSync(join(migrations,newest,"migration.sql"),"utf8"));
    assert.deepEqual((await db.query('SELECT "userId",sum(amount)::int AS balance FROM wallet_transactions GROUP BY "userId" ORDER BY "userId"')).rows,before);
    assert.equal((await db.query('SELECT count(*)::int n FROM group_plan_tasks WHERE version <> 1')).rows[0].n,0);
    assert.equal((await db.query('SELECT count(*)::int n FROM reward_redemptions WHERE "clientMutationId" IS NOT NULL')).rows[0].n,0);
    const backfilled=(await db.query(`SELECT s."tierKey",COALESCE(sum(c."xpEarned"),0)::int xp FROM league_states s LEFT JOIN lesson_completions c ON c."userId"=s."userId" GROUP BY s."userId",s."tierKey"`)).rows;
    for(const r of backfilled) assert.equal(r.tierKey,r.xp>=52 ? "forest" : r.xp>=45 ? "grove" : r.xp>=30 ? "bloom" : r.xp>=15 ? "sprout" : "seedling");
    assert(backfilled.length>=35);
  } finally { await db.query('ROLLBACK'); }
  console.log("Historical main upgrade preserves accounts, board positions/versions, claims and ledger; tier adoption matches source XP.");
}

try {
  await admin.query(`CREATE DATABASE "${database}"`);
  deployMigrations();
  db=new Client({connectionString:target.href}); await db.connect();
  // Upgrading a used demo may find ordinary members in the cohort Showcase will join.
  // Seed must fill available places, without exceeding30 or moving that learner.
  const fixtureShowcase=randomUUID(), ordinaryPeer=randomUUID(), oldCohort=randomUUID(), sharedCohort=randomUUID();
  const monday=new Date(); monday.setUTCHours(0,0,0,0); monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7));
  const priorMonday=new Date(monday.getTime()-7*86400000);
  await db.query('INSERT INTO "User" (id,email,username,"updatedAt") VALUES ($1,$2,$3,NOW()),($4,$5,$6,NOW())',[fixtureShowcase,"demo.showcase@fluora.local",`fixture_${fixtureShowcase.replaceAll("-", "")}`,ordinaryPeer,"existing.cohort.member@fluora.local",`fixture_${ordinaryPeer.replaceAll("-", "")}`]);
  await db.query('INSERT INTO user_settings ("userId","updatedAt") VALUES ($1,NOW())',[ordinaryPeer]);
  await db.query('INSERT INTO league_states ("userId","tierKey") VALUES ($1,\'seedling\'),($2,\'sprout\')',[fixtureShowcase,ordinaryPeer]);
  await db.query('INSERT INTO league_cohorts (id,"periodStart","tierKey",sequence) VALUES ($1,$2,\'seedling\',1000),($3,$4,\'sprout\',1)',[oldCohort,priorMonday.toISOString(),sharedCohort,monday.toISOString()]);
  await db.query('INSERT INTO league_memberships (id,"userId","cohortId","periodStart") VALUES ($1,$2,$3,$4),($5,$6,$7,$8)',[randomUUID(),fixtureShowcase,oldCohort,priorMonday.toISOString(),randomUUID(),ordinaryPeer,sharedCohort,monday.toISOString()]);
  runNode(["--import","tsx","backend/src/db/seed.ts"],"first seed");
  assert.equal((await db.query('SELECT "cohortId" FROM league_memberships WHERE "userId"=$1',[ordinaryPeer])).rows[0].cohortId,sharedCohort);
  assert.equal((await db.query('SELECT count(*)::int n FROM league_memberships WHERE "cohortId"=$1',[sharedCohort])).rows[0].n,30);
  await migrationsUpgradeProbe();
  await startBackend();
  const a=await register("community-a"), b=await register("community-b"), c=await register("outsider");
  assert.equal((await call(a.token,"GET","/leagues/current")).league.tier.key,"seedling");
  const firstCard=(await db.query('SELECT id FROM vocabulary_cards LIMIT 1')).rows[0].id;
  await db.query('UPDATE vocabulary_cards SET front=$1 WHERE id=$2',["Preserve a presenter edit",firstCard]);
  await call(a.token,"PATCH","/users/me/settings",{appLanguage:"vi",notifyFriendActivity:false});
  const oldHash=(await db.query('SELECT "passwordHash" FROM "User" WHERE id=$1',[a.id])).rows[0].passwordHash;
  const countTables=["User","group_memberships","league_memberships","wallet_transactions","user_answers","vocabulary_cards"];
  const counts=async()=>{ const result={}; for(const t of countTables) result[t]=(await db.query(`SELECT count(*)::int n FROM "${t}"`)).rows[0].n; return result; };
  const before=await counts();
  runNode(["--import","tsx","backend/src/db/seed.ts"],"second seed");
  assert.deepEqual(await counts(),before,"reseed must not duplicate fixtures");
  assert.equal((await db.query('SELECT front FROM vocabulary_cards WHERE id=$1',[firstCard])).rows[0].front,"Preserve a presenter edit");
  assert.equal((await db.query('SELECT "passwordHash" FROM "User" WHERE id=$1',[a.id])).rows[0].passwordHash,oldHash);
  assert.equal((await call(a.token,"GET","/users/me/settings")).settings.appLanguage,"vi");

  const showcase=await call(null,"POST","/auth/login",{email:"demo.showcase@fluora.local",password:"FluoraDemo123!"});
  const showcaseId=showcase.user.id;
  const league=(await call(showcase.token,"GET","/leagues/current")).league;
  assert.equal(league.cohortSize,30); assert.equal(league.rules.promotionMode,"weekly_top10"); assert(league.previousSeason.promotedTo); assert.equal(league.xpToNextTier,null);
  const board=await call(showcase.token,"GET","/leaderboard");
  assert.equal(board.entries.length,29,"the ordinary member's friends-only privacy is preserved");
  assert.equal(board.entries.some(r=>r.user.id===ordinaryPeer),false);
  assert.equal(board.entries.find(r=>r.isCurrentUser).rank,league.rank);
  assert(league.rank>=9 && league.rank<=11,`showcase rank should demonstrate cutoff, got ${league.rank}`);
  noSecrets(board);
  const hidden=board.entries.find(r=>!r.isCurrentUser);
  const hiddenEmail=(await db.query('SELECT email FROM "User" WHERE id=$1',[hidden.user.id])).rows[0].email;
  const hiddenLogin=await call(null,"POST","/auth/login",{email:hiddenEmail,password:"FluoraDemo123!"});
  await call(hiddenLogin.token,"PATCH","/users/me/settings",{progressVisibility:"private",discoverable:false});
  const hiddenBoard=await call(showcase.token,"GET","/leaderboard");
  assert.equal(hiddenBoard.entries.some(r=>r.user.id===hidden.user.id),false);
  assert.equal((await call(showcase.token,"GET","/leagues/current")).league.rank,league.rank,"privacy never changes the canonical promotion rank");

  const profile=(await call(showcase.token,"GET",`/users/${showcaseId}`)).user;
  assert.equal(profile.progress.startingLevel,"A2");assert.equal(profile.settings,undefined);
  assert(profile.achievements.length>0); for(const badge of profile.achievements) assert.equal(typeof badge.id,"string");
  const privateId=(await db.query('SELECT id FROM "User" WHERE email=$1',["demo.private@fluora.local"])).rows[0].id;
  await call(a.token,"GET",`/users/${privateId}`,undefined,403);
  console.log("Showcase has a30-member cohort, real source rank/cutoff, previous promotion, keyed achievements and private-profile isolation.");

  assert.equal(new Set(profile.achievements.map(badge => badge.id)).size, profile.achievements.length);
  const byEmail = await call(a.token, "GET", "/users/search?q=" + encodeURIComponent(b.email));
  assert(byEmail.users.some(user => user.id === b.id));
  const partial = await call(a.token, "GET", "/users/search?q=" + encodeURIComponent(b.email.split("@")[0]));
  assert(!partial.users.some(user => user.id === b.id));
  const req=(await call(a.token,"POST","/friend-requests",{userId:b.id},201)).request;
  await call(b.token,"PATCH",`/friend-requests/${req.id}`,{action:"accept"});
  await call(b.token,"PATCH","/users/me/settings",{notifyFriendActivity:true,notifyFriendRequests:false});
  async function verifyRequestDelivery(enabled) {
    const incoming = (await call(c.token, "POST", "/friend-requests", {userId:b.id}, 201)).request;
    const inbox = await call(b.token, "GET", "/notifications");
    assert.equal(inbox.notifications.some(n => n.type === "friend_request_received" && n.data.requestId === incoming.id), enabled);
    if (enabled) {
      const notice = inbox.notifications.find(n => n.data.requestId === incoming.id);
      const unread = () => call(b.token, "GET", "/notifications?unread=true");
      assert((await unread()).notifications.some(n => n.id === notice.id));
      await call(b.token, "PATCH", `/notifications/${notice.id}`, { read: true });
      const filtered = await unread();
      assert(filtered.notifications.every(n => !n.read));
      assert(!filtered.notifications.some(n => n.id === notice.id));
      assert((await call(b.token, "GET", "/notifications")).notifications.some(n => n.id === notice.id && n.read));
    }
    const requests = await call(b.token, "GET", "/friend-requests");
    assert(requests.requests.some(row => row.id === incoming.id && row.direction === "incoming"));
    await call(c.token, "DELETE", "/friend-requests/" + incoming.id);
    assert(!(await call(b.token, "GET", "/friend-requests")).requests.some(row => row.id === incoming.id));
  }
  await verifyRequestDelivery(false);
  const firstLesson=(await db.query('SELECT id FROM lessons ORDER BY "order",id LIMIT 1')).rows[0].id;
  const content=await call(a.token,"GET",`/lessons/${firstLesson}`); noSecrets(content);
  await complete(a.token,a.id,firstLesson);
  const duplicate=await call(a.token,"POST",`/lessons/${firstLesson}/complete`,{}); assert.equal(duplicate.alreadyCompleted,true);
  let notices=await call(b.token,"GET","/notifications");
  assert.equal(notices.notifications.filter(n=>n.type==="friend_activity" && n.data.actorId===a.id).length,1);
  await call(a.token,"PATCH","/users/me/settings",{progressVisibility:"private",startingLevel:"C1"});
  assert.equal((await call(b.token,"GET","/notifications")).notifications.some(n=>n.type==="friend_activity" && n.data.actorId===a.id),false);
  const hiddenProgress=(await call(b.token,"GET",`/users/${a.id}`)).user;
  assert.equal(hiddenProgress.progress,null);assert.equal(hiddenProgress.startingLevel,undefined);assert.equal(hiddenProgress.settings,undefined);
  await call(a.token,"PATCH","/users/me/settings",{progressVisibility:"friends"});
  await call(b.token,"PATCH","/users/me/settings",{notifyFriendActivity:false});
  await call(b.token, "PATCH", "/users/me/settings", {notifyFriendRequests:true});
  await verifyRequestDelivery(true);
  const secondLesson=(await db.query('SELECT id FROM lessons WHERE id<>$1 ORDER BY "order",id LIMIT 1',[firstLesson])).rows[0].id;
  await complete(a.token,a.id,secondLesson);
  assert.equal((await call(b.token,"GET","/notifications")).notifications.filter(n=>n.type==="friend_activity" && n.data.actorId===a.id).length,1);

  const group=(await call(a.token,"POST","/study-groups",{name:"Concurrency garden",goal:"Learn together",topic:"english"},201)).group;
  const gp=`/study-groups/${group.id}`;
  await call(b.token,"POST",`${gp}/membership`,{},201);
  await call(b.token,"PATCH",gp,{ownerId:c.id},403);
  await call(a.token,"PATCH",gp,{ownerId:b.id});
  const inboxFor = async (learner) => (await call(learner.token,"GET","/notifications")).notifications
    .filter(n => n.type === "group_ownership_transferred" && n.data.groupId === group.id);
  assert.equal((await inboxFor(b)).length,1);
  assert.equal((await inboxFor(c)).length,0);
  assert.equal((await call(b.token,"GET",gp)).group.myRole,"owner");
  await call(b.token,"PATCH",gp,{ownerId:a.id});
  assert.equal((await inboxFor(a)).length,1);
  const discussion = gp + "/discussion";
  const post = (await call(a.token, "POST", discussion, {body: "Group practice"}, 201)).post;
  assert((await call(b.token, "GET", discussion)).posts.some(item => item.id === post.id));
  const comments = discussion + "/" + post.id + "/comments";
  const comment = (await call(b.token, "POST", comments, {body: "Member feedback"}, 201)).comment;
  assert((await call(a.token, "GET", comments)).comments.some(item => item.id === comment.id));
  await call(c.token, "GET", comments, undefined, 403);
  await call(a.token, "PATCH", comments + "/" + comment.id, {body: "Not my comment"}, 403);
  await call(a.token, "DELETE", comments + "/" + comment.id);
  assert(!(await call(b.token, "GET", comments)).comments.some(item => item.id === comment.id));

  await call(a.token, "DELETE", discussion + "/" + post.id);
  const windowStart = new Date(Date.now() - 3600000).toISOString();
  const windowEnd = new Date(Date.now() + 3600000).toISOString();
  await call(a.token, "POST", gp + "/challenge", {
    title: "Study together", metric: "lessons", target: 15, startsAt: windowStart, endsAt: windowEnd,
  }, 201);
  await call(a.token, "POST", gp + "/challenge/join", {}, 201);
  await call(b.token, "POST", gp + "/challenge/join", {}, 201);
  const challengeA = (await call(a.token, "GET", gp + "/challenge")).challenge;
  const challengeB = (await call(b.token, "GET", gp + "/challenge")).challenge;
  const countsByUser = await db.query('SELECT "userId", count(*)::int AS count FROM lesson_completions WHERE "userId" = ANY($1::uuid[]) AND "completedAt" >= $2 AND "completedAt" < $3 GROUP BY "userId"', [[a.id, b.id], windowStart, windowEnd]);
  const completions = new Map(countsByUser.rows.map(row => [row.userId, row.count]));
  assert(challengeA.myProgress > 0);
  assert.equal(challengeA.myProgress, completions.get(a.id));
  assert.equal(challengeB.myProgress, completions.get(b.id) ?? 0);
  assert.equal(challengeA.groupProgress, challengeA.myProgress + challengeB.myProgress);
  assert.deepEqual(challengeA.participants, challengeB.participants);

  const sample = (await call(a.token, "GET", "/peer-reviews")).submission;
  const reviews = "/peer-reviews/" + sample.id + "/comments";
  const review = (await call(a.token, "POST", reviews, {body: "Clear introduction"}, 201)).comment;
  const otherView = (await call(b.token, "GET", "/peer-reviews?submissionId=" + sample.id)).submission;
  const otherReview = otherView.comments.find(item => item.id === review.id);
  assert.equal(otherReview.canEdit, false);
  assert.equal(otherReview.canDelete, false);
  await call(b.token, "PATCH", reviews + "/" + review.id, {body: "Not mine"}, 403);
  await call(a.token, "PATCH", reviews + "/" + review.id, {body: "Updated feedback"});
  await call(a.token, "DELETE", reviews + "/" + review.id);
  await call(c.token,"GET",`${gp}/plan/tasks`,undefined,403);
  const privateGroup=(await call(a.token,"POST","/study-groups",{name:"Private garden",goal:"Members only",topic:"english",visibility:"private"},201)).group;
  await call(c.token,"GET",`/study-groups/${privateGroup.id}`,undefined,404);
  const room=(await call(a.token,"POST",`${gp}/rooms`,{name:"Live room"},201)).room;
  const rp=`/study-rooms/${room.id}`;
  await call(b.token,"POST",`${rp}/messages`,{body:"not joined"},403);
  await call(b.token,"POST",`${rp}/participants`,{},201);
  const msg=(await call(b.token,"POST",`${rp}/messages`,{body:"ClientB update"},201)).message;
  assert((await call(a.token,"GET",`${rp}/messages`)).messages.some(m=>m.id===msg.id));
  await call(a.token,"PATCH",`${rp}/messages/${msg.id}`,{body:"cannot edit another author"},403);

  const posts=await Promise.all(Array.from({length:24},(_,i)=>raw(a.token,"POST",`${gp}/discussion`,{body:`collision ${i}`})));
  assert(posts.every(r=>r.status===201));
  await db.query('UPDATE group_posts SET "createdAt"=$1 WHERE "groupId"=$2',[new Date("2026-01-01T00:00:00Z"),group.id]);
  let cursor, seen=new Set();
  do {
    const page=await call(a.token,"GET",`${gp}/discussion?limit=7${cursor ? `&cursor=${encodeURIComponent(cursor)}`:""}`);
    for(const post of page.posts) {assert(!seen.has(post.id));seen.add(post.id);}
    cursor=page.nextCursor;
  } while(cursor);
  assert.equal(seen.size,24,"composite pagination must not skip equal timestamps");
  await call(a.token,"GET",`${gp}/discussion?cursor=bad`,undefined,400);

  const tasks=await Promise.all(Array.from({length:6},(_,i)=>raw(i%2?a.token:b.token,"POST",`${gp}/plan/tasks`,{title:`task${i}`})));
  assert(tasks.every(r=>r.status===201));
  let taskList=(await call(a.token,"GET",`${gp}/plan/tasks`)).tasks;
  assert.deepEqual(taskList.map(t=>t.order),[0,1,2,3,4,5]);
  const move=taskList.at(-1);
  await call(a.token,"PATCH",`${gp}/plan/tasks/${move.id}`,{order:0,expectedVersion:move.version});
  taskList=(await call(a.token,"GET",`${gp}/plan/tasks`)).tasks;
  assert.equal(taskList[0].id,move.id);assert.deepEqual(taskList.map(t=>t.order),[0,1,2,3,4,5]);
  await call(a.token,"PATCH",`${gp}/plan/tasks/${move.id}`,{order:1,expectedVersion:move.version},409);
  const note=(await call(b.token,"POST",`${gp}/whiteboard/notes`,{text:"Move me",x:25,y:50},201)).note;
  await call(a.token,"PATCH",`${gp}/whiteboard/notes/${note.id}`,{text:"owner cannot edit author's note"},403);
  await call(b.token,"PATCH",`${gp}/whiteboard/notes/${note.id}`,{x:240,y:360,expectedVersion:note.version});
  await call(b.token,"PATCH",`${gp}/whiteboard/notes/${note.id}`,{text:"stale",expectedVersion:note.version},409);

  for (const [path, oldVersion] of [
    [`${gp}/plan/tasks/${move.id}`, move.version],
    [`${gp}/whiteboard/notes/${note.id}`, note.version],
  ]) {
    const conflict = await call(a.token, "DELETE", path, { expectedVersion: oldVersion }, 409);
    assert.equal(conflict.error.code, "STALE_VERSION");
    await call(a.token, "DELETE", path, { expectedVersion: 0 }, 400);
  }
  const disposableTask = (await call(a.token, "POST", `${gp}/plan/tasks`, { title: "Remove this task" }, 201)).task;
  const disposableNote = (await call(a.token, "POST", `${gp}/whiteboard/notes`, { text: "Remove this note" }, 201)).note;
  await call(b.token, "DELETE", `${gp}/whiteboard/notes/${disposableNote.id}`, { expectedVersion: disposableNote.version + 1 }, 403);
  await call(a.token, "DELETE", `${gp}/plan/tasks/${disposableTask.id}`, { expectedVersion: disposableTask.version });
  await call(a.token, "DELETE", `${gp}/whiteboard/notes/${disposableNote.id}`);
  const poll=(await call(a.token,"POST",`${rp}/polls`,{question:"Choose a topic",choices:["Travel","Food"]},201)).poll;
  const votes=await Promise.all([raw(b.token,"POST",`${rp}/polls/${poll.id}/votes`,{choiceId:poll.choices[0].id}),raw(b.token,"POST",`${rp}/polls/${poll.id}/votes`,{choiceId:poll.choices[1].id})]);
  assert.deepEqual(votes.map(r=>r.status).sort(),[201,409]);
  await call(a.token,"PATCH",`${rp}/polls/${poll.id}`,{choices:["One","Two"]},409);
  await call(b.token,"PATCH",`${rp}/polls/${poll.id}`,{closed:true},403);
  const closeRace=await Promise.all([raw(a.token,"PATCH",`${rp}/polls/${poll.id}`,{closed:true}),raw(b.token,"PATCH",`${rp}/polls/${poll.id}/votes/me`,{choiceId:poll.choices[1].id})]);
  assert.equal(closeRace[0].status,200);assert([200,409].includes(closeRace[1].status));
  await call(b.token,"DELETE",`${rp}/polls/${poll.id}/votes/me`,undefined,409);
  const snapshot=(await call(a.token,"GET",`${rp}/polls`)).polls.find(p=>p.id===poll.id);assert.equal(snapshot.totalVotes,1);
  const storedVotes = await db.query('SELECT "choiceId", count(*)::int AS count FROM poll_votes WHERE "pollId"=$1 GROUP BY "choiceId"', [poll.id]);
  const votesByChoice = new Map(storedVotes.rows.map(row => [row.choiceId, row.count]));
  for (const choice of snapshot.choices) assert.equal(choice.voteCount, votesByChoice.get(choice.id) ?? 0);
  assert.equal(snapshot.totalVotes, snapshot.choices.reduce((sum, choice) => sum + choice.voteCount, 0));
  const changing=(await call(a.token,"POST",`${rp}/polls`,{question:"Edit versus vote",choices:["Original1","Original2"]},201)).poll;
  const editRace=await Promise.all([raw(a.token,"PATCH",`${rp}/polls/${changing.id}`,{choices:["Replacement1","Replacement2"]}),raw(b.token,"POST",`${rp}/polls/${changing.id}/votes`,{choiceId:changing.choices[0].id})]);
  assert((editRace[0].status===200 && editRace[1].status===400) || (editRace[0].status===409 && editRace[1].status===201),"edit choices and vote must linearize without losing a vote");


  // Two real authenticated clients use the exact mobile refresh engine against HTTP.
  const {createRefreshLoop}=await import("../mobile/features/community/refresh-loop.ts");
  let remoteText, latest;
  const loop=createRefreshLoop({load:async()=>call(b.token,"GET",`${rp}/messages`),onValue:v=>{latest=v;remoteText=v.messages.find(m=>m.body==="Bounded update")?.body;},onError:e=>{throw e;},onLoading(){},intervalMs:5000});
  loop.resume(); await sleep(100);
  const t0=Date.now(); await call(a.token,"POST",`${rp}/messages`,{body:"Bounded update"},201);
  while(!remoteText && Date.now()-t0<10000) await sleep(100);
  loop.stop();assert.equal(remoteText,"Bounded update");assert(Date.now()-t0<10000);


  const transferRace=await Promise.all([raw(a.token,"PATCH",gp,{ownerId:b.id}),raw(b.token,"DELETE",`${gp}/membership`,undefined)]);
  if(transferRace[0].status===200) {
    assert.equal(transferRace[1].status,409);
    await call(b.token,"PATCH",gp,{ownerId:a.id});
    await call(b.token,"DELETE",`${gp}/membership`);
  } else { assert.equal(transferRace[0].status,400); assert.equal(transferRace[1].status,200); }

  await call(b.token,"POST",`${rp}/messages`,{body:"left"},403);
  await call(b.token,"PATCH",`${gp}/whiteboard/notes/${note.id}`,{text:"left"},403);
  await call(b.token,"GET",`${gp}/plan/tasks`,undefined,403);
  console.log("Multi-user roles, left/closed states, poll concurrency, canonical board/versioning, timestamp-safe pages and bounded client updates passed.");

  // Earn a quest through actual exercise submissions; duplicate claims never double-credit.
  const quest=(await call(a.token,"GET","/quests")).quests.find(q=>q.slug==="daily-lesson");
  const claims=await Promise.all([raw(a.token,"POST",`/quests/${quest.id}/claim`,{}),raw(a.token,"POST",`/quests/${quest.id}/claim`,{})]);
  assert.deepEqual(claims.map(r=>r.status).sort(),[200,409]);
  const cheap=await createDisposableReward();
  async function createDisposableReward() {const rewardId=randomUUID();await db.query('INSERT INTO rewards (id,slug,name,description,"costGems",kind,fulfillment) VALUES ($1,$2,$3,$4,1,$5,$6)',[rewardId,`qa-${rewardId}`,"QA deferred","Disposable test reward","streak_freeze","deferred"]);return {id:rewardId};}
  const key=randomUUID();
  const redeems=await Promise.all(Array.from({length:8},()=>raw(a.token,"POST",`/rewards/${cheap.id}/redeem`,{clientMutationId:key})));
  assert(redeems.every(r=>r.status===201));assert.equal(new Set(redeems.map(r=>r.data.redemption.id)).size,1);
  const redemptionId=redeems[0].data.redemption.id;
  assert.equal((await db.query('SELECT count(*)::int n FROM wallet_transactions WHERE "redemptionId"=$1 AND reason=$2',[redemptionId,"redemption"])).rows[0].n,1);
  const otherReward=(await call(a.token,"GET","/rewards")).rewards.find(r=>r.id!==cheap.id);
  await call(a.token,"POST",`/rewards/${otherReward.id}/redeem`,{clientMutationId:key},409);
  await call(b.token,"DELETE",`/redemptions/${redemptionId}`,undefined,404);
  const refunds=await Promise.all(Array.from({length:6},()=>raw(a.token,"DELETE",`/redemptions/${redemptionId}`,undefined)));
  assert.equal(refunds.filter(r=>r.status===200).length,1);assert(refunds.every(r=>[200,409].includes(r.status)));
  const replay=await call(a.token,"POST",`/rewards/${cheap.id}/redeem`,{clientMutationId:key},201);assert.equal(replay.redemption.id,redemptionId);assert.equal(replay.redemption.status,"cancelled");
  const ledger=(await db.query('SELECT COALESCE(sum(amount),0)::int balance FROM wallet_transactions WHERE "userId"=$1',[a.id])).rows[0].balance;
  assert.equal((await call(a.token,"GET","/wallet")).balance,ledger);
  // Force notification DB failure inside redeem and prove the charge/redemption rolls back.
  await db.query(`CREATE FUNCTION reject_qa_notification() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW."userId"='${a.id}'::uuid AND NEW.type='reward_redeemed' THEN RAISE EXCEPTION 'controlled fixture failure'; END IF; RETURN NEW; END $$`);
  await db.query('CREATE TRIGGER qa_notification_failure BEFORE INSERT ON notifications FOR EACH ROW EXECUTE FUNCTION reject_qa_notification()');
  await call(a.token,"POST",`/rewards/${cheap.id}/redeem`,{clientMutationId:randomUUID()},500);
  await db.query('DROP TRIGGER qa_notification_failure ON notifications'); await db.query('DROP FUNCTION reject_qa_notification()');
  assert.equal((await call(a.token,"GET","/wallet")).balance,ledger);

  const expensiveId=randomUUID();
  await db.query('INSERT INTO rewards (id,slug,name,description,"costGems",kind,fulfillment) VALUES ($1,$2,$3,$4,$5,$6,$7)',[expensiveId,`qa-${expensiveId}`,"Full balance reward","Disposable test",ledger,"streak_freeze","deferred"]);
  const spendKeys = [randomUUID(), randomUUID()];
  const overspends = await Promise.all(spendKeys.map(clientMutationId =>
    raw(a.token, "POST", `/rewards/${expensiveId}/redeem`, {clientMutationId})));

  assert.deepEqual(overspends.map(r=>r.status).sort(),[201,409]);
  const winningIndex = overspends.findIndex(result => result.status === 201);
  const retryAtZero = await call(a.token, "POST", `/rewards/${expensiveId}/redeem`, {clientMutationId: spendKeys[winningIndex]}, 201);
  assert.equal(retryAtZero.redemption.id, overspends[winningIndex].data.redemption.id);
  assert.equal(retryAtZero.balance, 0);
  await call(a.token,"DELETE",`/redemptions/${overspends.find(r=>r.status===201).data.redemption.id}`);
  assert.equal((await call(a.token,"GET","/wallet")).balance,ledger);
  console.log("Wallet retries, duplicate claims, cancel/refund concurrency and notification-failure rollback preserve the append-only balance.");

  // SMTP preview is exercised against a real local Mailpit, not a sent:true stub.
  process.env.DATABASE_URL=target.href;
  const services=await import("../backend/dist/features/community/delivery.service.js");
  serviceDb=(await import("../backend/dist/db/prisma.js")).prisma;
  await call(a.token,"PATCH","/users/me/settings",{notifyPromotionalNews:true});
  const campaignId=randomUUID();
  await db.query('INSERT INTO promotional_campaigns (id,slug,title,body,"publishedAt") VALUES ($1,$2,$3,$4,NOW())',[campaignId,`qa-${campaignId}`,"QA news","Curated test news"]);
  await services.dispatchCampaigns(); await services.dispatchCampaigns();
  assert.equal((await db.query('SELECT count(*)::int n FROM notifications WHERE "userId"=$1 AND "dedupeKey"=$2',[a.id,`campaign:${campaignId}`])).rows[0].n,1);
  await call(b.token,"PATCH","/users/me/settings",{notifyPromotionalNews:true}); await services.dispatchCampaigns();
  assert.equal((await db.query('SELECT count(*)::int n FROM notifications WHERE "userId"=$1 AND "dedupeKey"=$2',[b.id,`campaign:${campaignId}`])).rows[0].n,0,"opt-in does not replay already dispatched news");
  assert(mailBase && ["127.0.0.1","localhost"].includes(new URL(mailBase).hostname),"Provide FLUORA_TEST_MAILPIT_URL for real local mail evidence");
  await services.sendWeeklySummaries(); await services.sendWeeklySummaries();
  const delivery=(await call(showcase.token,"GET","/notifications/delivery"));
  assert.equal(delivery.channel,"local_smtp_preview");assert.equal(delivery.deliveries[0].status,"accepted_by_smtp");
  const inbox=await (await fetch(`${mailBase}/api/v1/messages`)).json();
  const expectedMessageId=`weekly-${delivery.deliveries[0].id}@fluora.local`;
  const mails=inbox.messages.filter(m=>m.MessageID?.replace(/[<>]/g,"")===expectedMessageId);
  assert.equal(mails.length,1,"one actual SMTP submission reaches local inbox");
  const mail=await (await fetch(`${mailBase}/api/v1/message/${mails[0].ID}`)).json();
  assert(mail.Text.split(String.fromCharCode(10)).length>=4,"the email should have readable line breaks");
  const summaryStart=new Date(delivery.deliveries[0].periodStart);
  const summaryEnd=new Date(summaryStart.getTime()+7*86400000);
  const summaryLessons=(await db.query(`SELECT count(*)::int n FROM lesson_completions WHERE "userId"=$1 AND "completedAt">=($2::timestamptz AT TIME ZONE 'UTC') AND "completedAt"<($3::timestamptz AT TIME ZONE 'UTC')`,[showcaseId,summaryStart.toISOString(),summaryEnd.toISOString()])).rows[0].n;
  assert(summaryLessons>=2,"Showcase retains previous-season learning history");
  assert.equal(mail.Text.match(/Lessons completed: (\d+)/)?.[1],String(summaryLessons),"Weekly email must match its actual source completions");assert.match(mail.Text,/local SMTP preview/);
  const ownDelivery=await call(a.token,"GET","/notifications/delivery");assert.equal(ownDelivery.deliveries.length,0);
  await call(showcase.token,"PATCH","/users/me/settings",{notifyWeeklySummaryEmail:false,notifyPromotionalNews:false});
  await services.sendWeeklySummaries(new Date(Date.now()+7*86400000));
  assert.equal((await call(showcase.token,"GET","/notifications/delivery")).deliveries.length,1);


  // Known connection failure is not a sent email; a safe retry may subsequently reach SMTP.
  await db.query('UPDATE "User" SET "emailVerifiedAt"=NOW() WHERE id=$1',[a.id]);
  await call(a.token,"PATCH","/users/me/settings",{notifyWeeklySummaryEmail:true});
  const realPort=process.env.MAILPIT_SMTP_PORT;
  const deadListener=createServer();deadListener.listen(0,"127.0.0.1");await once(deadListener,"listening");
  const deadPort=deadListener.address().port;await new Promise(resolve=>deadListener.close(resolve));
  process.env.MAILPIT_SMTP_PORT=String(deadPort);
  await services.sendWeeklySummaries();
  assert.equal((await call(a.token,"GET","/notifications/delivery")).deliveries[0].status,"failed");
  process.env.MAILPIT_SMTP_PORT=realPort;
  await db.query(`UPDATE weekly_summary_deliveries SET "attemptedAt"=NOW()-interval '2 minutes' WHERE "userId"=$1`,[a.id]);
  await Promise.all([services.sendWeeklySummaries(),services.sendWeeklySummaries()]);
  assert.equal((await call(a.token,"GET","/notifications/delivery")).deliveries[0].status,"accepted_by_smtp");
  await call(a.token,"PATCH","/users/me/settings",{notifyWeeklySummaryEmail:false});
  console.log("Actual local SMTP submission, dedupe, opt-out, failed delivery and retry passed.");

  // Persisted results must survive an actual backend and database restart.
  const beforeRestart=(await call(a.token,"GET",`${gp}/plan/tasks`)).tasks;
  const noteBefore=(await call(a.token,"GET",`${gp}/whiteboard/notes`)).notes.find(n=>n.id===note.id);
  await stopBackend(); await serviceDb.$disconnect(); serviceDb=undefined;
  if (container) {
    assert(/^fluora-81-/.test(container),"Only a task-owned test container may be restarted");
    await db.end();await admin.end();
    const restarted=spawnSync("docker",["restart",container],{encoding:"utf8",timeout:30000});assert.equal(restarted.status,0);
    for(let i=0;i<50;i++) {const ready=spawnSync("docker",["exec",container,"pg_isready","-U",decodeURIComponent(original.username)],{encoding:"utf8"});if(ready.status===0)break;await sleep(200);}
    admin=new Client({connectionString:original.href});await admin.connect(); db=new Client({connectionString:target.href});await db.connect();
  }
  await startBackend();
  assert.deepEqual((await call(a.token,"GET",`${gp}/plan/tasks`)).tasks,beforeRestart);
  assert.equal((await call(a.token,"GET",`${gp}/whiteboard/notes`)).notes.find(n=>n.id===note.id).x,noteBefore.x);
  assert.equal((await call(a.token,"GET","/wallet")).balance,ledger);
  assert.equal((await call(showcase.token,"GET","/leagues/current")).league.cohortSize,30);
  assert.equal((await call(showcase.token,"GET","/notifications/delivery")).deliveries[0].status,"accepted_by_smtp");
  console.log(`Persistence passed after backend${container ? " AND PostgreSQL" : ""} restart.`);

  const exportedJob=await call(showcase.token,"POST","/users/me/data-exports",{},201);
  const exported=await call(showcase.token,"GET",`/users/me/data-exports/${exportedJob.exportId}/download`);noSecrets(exported);
  assert(exported.user.leagueMemberships.length>=2);assert.equal(exported.user.weeklySummaryDeliveries.length,1);
  await call(c.token,"GET",`/users/me/data-exports/${exportedJob.exportId}/download`,undefined,404);


  // Exercise the actual backend startup job, not only direct service invocation.
  await db.query('UPDATE "User" SET "emailVerifiedAt"=NOW() WHERE id=$1',[b.id]);
  await call(b.token,"PATCH","/users/me/settings",{notifyWeeklySummaryEmail:true});
  const startupCampaign=randomUUID();
  await db.query('INSERT INTO promotional_campaigns (id,slug,title,body,"publishedAt") VALUES ($1,$2,$3,$4,NOW())',[startupCampaign,`qa-startup-${startupCampaign}`,"Startup news","A real backend job publishes this"]);
  env.NOTIFICATION_JOBS_ENABLED="true";
  await stopBackend();await startBackend();
  const jobStart=Date.now();let startupStatus;
  while(Date.now()-jobStart<6000) {
    startupStatus=await call(b.token,"GET","/notifications/delivery");
    if(startupStatus.deliveries[0]?.status==="accepted_by_smtp") break;
    await sleep(200);
  }
  assert.equal(startupStatus.deliveries[0]?.status,"accepted_by_smtp");
  assert((await call(a.token,"GET","/notifications")).notifications.some(n=>n.data.campaignId===startupCampaign));
  await call(b.token,"PATCH","/users/me/settings",{notifyWeeklySummaryEmail:false});
  env.NOTIFICATION_JOBS_ENABLED="false";
  env.MAILPIT_HOST="";
  await stopBackend();await startBackend();
  assert.equal((await call(b.token,"GET","/notifications/delivery")).configured,false);
  assert.equal((await call(b.token,"GET","/users/me/settings")).capabilities.settings.notifyWeeklySummaryEmail,"stored_only");
  if(process.env.FLUORA_TEST_MAILPIT_CONTAINER) {
    const mailbox=process.env.FLUORA_TEST_MAILPIT_CONTAINER;
    assert(/^fluora-81-/.test(mailbox));
    assert.equal(spawnSync("docker",["restart",mailbox],{encoding:"utf8",timeout:30000}).status,0);
    let restored;
    for(let i=0;i<50;i++) {try{restored=await fetch(`${mailBase}/api/v1/message/${mails[0].ID}`);if(restored.ok)break;}catch{}await sleep(100);}
    assert(restored?.ok,"the configured local inbox must survive its container restart");
  }
  console.log("Backend startup jobs, unavailable-transport metadata and local inbox persistence passed.");

  // Control time only in service tests, never with a public debug endpoint.
  serviceDb=(await import("../backend/dist/db/prisma.js")).prisma;
  const {leagueContext,rankScores}=await import("../backend/dist/features/league/league.service.js");
  const zero=await leagueContext(c.id);
  const current=await leagueContext(a.id);
  const highestUser=(await db.query('SELECT id FROM "User" WHERE email=$1',["demo.an@fluora.local"])).rows[0].id;
  const highest=await leagueContext(highestUser);
  assert.equal(highest.cohort.tierKey,"forest");
  assert(highest.ranked.find(r=>r.userId===highestUser).weeklyXp>0);
  const future=new Date(current.week.endsAt.getTime()+1000);
  const [rollover,parallelRollover]=await Promise.all([leagueContext(a.id,future),leagueContext(a.id,future)]);
  assert.equal(rollover.previous.promotedTo,"sprout");assert.equal(parallelRollover.cohort.tierKey,"sprout");
  const twice=await leagueContext(a.id,future);assert.equal(twice.cohort.tierKey,"sprout");assert.equal(twice.previous.rank,rollover.previous.rank);
  assert.equal(rankScores([{userId:"b",weeklyXp:10,lastXpAt:new Date(2)},{userId:"a",weeklyXp:10,lastXpAt:new Date(1)},{userId:"c",weeklyXp:0,lastXpAt:null}])[0].userId,"a");
  assert.deepEqual(rankScores([{userId:"b",weeklyXp:10,lastXpAt:new Date(1)},{userId:"a",weeklyXp:10,lastXpAt:new Date(1)},{userId:"z",weeklyXp:0,lastXpAt:null},{userId:"c",weeklyXp:0,lastXpAt:null}]).map(r=>r.userId),["a","b","c","z"]);
  const highestRolled=await leagueContext(highestUser,future);
  assert.equal(highestRolled.cohort.tierKey,"forest");assert.equal(highestRolled.previous.promotedTo,null);
  // Zero-XP peers remain at their tier; callers cannot set it through settings.
  const zeroRolled=await leagueContext(c.id,future);assert.equal(zeroRolled.cohort.tierKey,zero.cohort.tierKey);
  await call(c.token,"PATCH","/users/me/settings",{tierKey:"forest"},400);
  await call(a.token, "PATCH", gp, { visibility: "private" });
  await call(b.token, "GET", gp, undefined, 404);
  assert((await inboxFor(b)).length >= 1);
  await call(a.token, "DELETE", gp);
  await call(a.token, "GET", gp, undefined, 404);
  assert((await inboxFor(a)).length >= 1);
  await call(a.token,"DELETE","/users/me",{confirmEmail:a.email});
  for(const table of ["league_states","league_memberships","weekly_summary_deliveries","user_settings","sessions"]) assert.equal((await db.query(`SELECT count(*)::int n FROM "${table}" WHERE "userId"=$1`,[a.id])).rows[0].n,0);
  assert.equal((await call(b.token,"GET","/users/me")).user.id,b.id);
  console.log(`Issue #81 acceptance passed: ${checks} real HTTP checks plus migration, source-data, concurrency, SMTP and rollover assertions.`);
} finally {
  await stopBackend();
  if(serviceDb) await serviceDb.$disconnect();
  if(db) await db.end();
  await admin.query(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`);
  await admin.end();
  rmSync(logPath,{force:true});
  console.log("Only the uniquely named community test database and temporary token log were removed.");
}
