// Opt-in live inference. Use only an account/model already authorized by the operator.
// Creates and removes one disposable local DB; never prints prompts, replies or credentials.
import assert from "node:assert/strict";
import { TERMS_VERSION, PRIVACY_VERSION } from "../backend/src/features/identity/legal.ts";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { once } from "node:events";
import { spawn, spawnSync } from "node:child_process";
import { openSync, closeSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const root = fileURLToPath(new URL("..", import.meta.url));
mkdirSync(join(root, "docs/qa"), { recursive: true });
const require = createRequire(new URL("../backend/package.json", import.meta.url));
const { Client } = require("pg");
assert(process.env.LLM_BASE_URL && process.env.LLM_API_KEY && process.env.LLM_MODEL, "Live LLM configuration is required");
const original = new URL(process.env.DATABASE_URL);
assert(["127.0.0.1", "localhost"].includes(original.hostname), "Use a disposable local PostgreSQL server");
const database = `fluora_tutor_live_${process.pid}_${Date.now()}`, target = new URL(original); target.pathname = `/${database}`;
const env = { ...process.env, DATABASE_URL: target.href, TUTOR_PROVIDER: "openai", NOTIFICATION_JOBS_ENABLED: "false", NODE_ENV: "test" };
const admin = new Client({ connectionString: original.href }); let db, server, base;
const report = { passed: false, provider: "openai", model: env.LLM_MODEL, liveRequests: 0 };
async function stop() { if (server && server.exitCode === null) { const exit = once(server, "exit"); server.kill(); await exit; } server = undefined; }
async function start() {
  const probe = createServer(); probe.listen(0, "127.0.0.1"); await once(probe, "listening"); const port = probe.address().port; await new Promise(resolve => probe.close(resolve));
  const log = openSync(join(root, "docs/qa/issue-82-live-backend.log"), "a");
  try { server = spawn(process.execPath, ["backend/dist/server.js"], { cwd: root, env: { ...env, PORT: String(port) }, stdio: ["ignore", log, log] }); } finally { closeSync(log); }
  base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) { try { if ((await fetch(base + "/health")).ok) return; } catch {} await new Promise(resolve => setTimeout(resolve, 100)); }
  throw new Error("Live-test backend did not start");
}
async function call(token, method, path, body, expected = 200) {
  const response = await fetch(base + "/api" + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(75000) });
  const data = await response.json();
  assert.equal(response.status, expected, `Live-test ${method} ${path}: ${response.status} ${data.error?.code ?? ""}`);
  return data;
}
await admin.connect();
try {
  await admin.query(`CREATE DATABASE "${database}"`);
  const migration = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy", "--config", "backend/prisma.config.ts"], { cwd: root, env, timeout: 120000, encoding: "utf8" });
  assert.equal(migration.status, 0, "Live test migration failed");
  db = new Client({ connectionString: target.href }); await db.connect(); await start();
  const login = await call(null, "POST", "/auth/register", { email: `live-${randomUUID()}@example.invalid`, password: "SyntheticLiveOnly42!", displayName: "Synthetic live fixture", termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION }, 201);
  assert.equal((await call(login.token, "GET", "/tutor/status")).provider, "openai");
  const chat = (await call(login.token, "POST", "/tutor/chats", {}, 201)).chat;
  report.liveRequests++;
  const reply = await call(login.token, "POST", `/tutor/chats/${chat.id}/messages`, { message: "Explain the difference between can and could in one short sentence.", context: { kind: "grammar" }, clientMutationId: randomUUID(), expectedVersion: chat.version }, 201);
  assert.equal(reply.tutorMessage.provenance.source, "llm"); assert(reply.tutorMessage.body.trim().length > 0);
  const stored = (await db.query('SELECT body FROM tutor_messages WHERE id=$1', [reply.tutorMessage.id])).rows[0];
  assert.equal(stored.body, reply.tutorMessage.body); report.replyCharacters = stored.body.length;
  await stop(); await start();
  const restored = await call(login.token, "GET", `/tutor/chats/${chat.id}`);
  assert.equal(restored.messages.find(m => m.id === reply.tutorMessage.id).body, stored.body);
  report.persistedAfterRestart = true; report.passed = true;
  console.log(JSON.stringify(report));
} catch (error) {
  report.failure = error instanceof Error ? error.name : "unknown";
  throw error;
} finally {
  writeFileSync(join(root, "docs/qa/issue-82-live-result.json"), JSON.stringify(report));
  await stop(); if (db) await db.end();
  await admin.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>pg_backend_pid()", [database]);
  await admin.query(`DROP DATABASE IF EXISTS "${database}"`); await admin.end();
}
