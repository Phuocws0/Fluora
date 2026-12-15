import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import dotenv from "dotenv";

// Run only against the dedicated seeded group-test environment. Never print credentials or sessions.
dotenv.config({path: process.env.CLOUD_TEST_ENV ?? ".env.cloud-test", quiet: true});
const base = process.env.FLUORA_API_URL;
assert.ok(base && new URL(base).protocol === "https:", "Set FLUORA_API_URL to the test HTTPS origin");
assert.ok(process.env.DEMO_PASSWORD, "A private cloud DEMO_PASSWORD is required");
let checks = 0;
async function api(path, {method = "GET", body, token, status = 200} = {}) {
  const response = await fetch(`${base}${path}`, {
    method, signal: AbortSignal.timeout(90000),
    headers: {...(body ? {"Content-Type": "application/json"} : {}), ...(token ? {Authorization: `Bearer ${token}`} : {})},
    ...(body ? {body: JSON.stringify(body)} : {}),
  });
  assert.equal(response.status, status, `${method} ${path}: unexpected HTTP status`);
  checks++;
  return response.json();
}
const sessions = [];
const draftId = randomUUID();
let draftCreated = false;
try {
  assert.deepEqual(await api("/health"), {status: "ok", database: "ok"});
  assert.ok((await api("/api/courses")).courses.length > 0);
  const stories = (await api("/api/stories")).stories;
  assert.ok(stories.length > 0);
  function mediaPaths(value) {
    if (typeof value === "string") return value.startsWith("/media/stories/") ? [value] : [];
    return value && typeof value === "object" ? Object.values(value).flatMap(mediaPaths) : [];
  }
  const audioStory = stories.find(story => story.slug === "first-conversation");
  assert.ok(audioStory, "Expected the seeded audio story");
  const media = mediaPaths(await api(`/api/stories/${audioStory.id}`));
  const audio = media.find(path => /\.(wav|mp3|m4a|ogg)$/.test(path));
  assert.ok(audio, "Published story must include bundled audio");
  const audioResponse = await fetch(`${base}${audio}`, {headers: {Range: "bytes=0-127"}, signal: AbortSignal.timeout(30000)});
  assert.equal(audioResponse.status, 206, "Compiled image must serve story audio with byte ranges");
  assert.equal((await audioResponse.arrayBuffer()).byteLength, 128);
  checks++;
  await api("/api/users/me", {status: 401});
  await api("/api/auth/login", {method: "POST", body: {email: "demo.showcase@fluora.local", password: "incorrect-cloud-password"}, status: 401});
  for (const email of ["demo.showcase@fluora.local", "demo.private@fluora.local"]) {
    const session = await api("/api/auth/login", {method: "POST", body: {email, password: process.env.DEMO_PASSWORD, deviceName: "cloud-acceptance-smoke"}});
    assert.ok(session.token);
    sessions.push(session);
    assert.equal((await api("/api/users/me", {token: session.token})).user.id, session.user.id);
  }
  assert.notEqual(sessions[0].user.id, sessions[1].user.id);
  const owner = sessions[0].token;
  const other = sessions[1].token;
  const created = await api("/api/writing-drafts", {method: "POST", token: owner, body: {title: "Cloud acceptance temporary draft", text: "I practise English every day.", clientDraftId: draftId}, status: 201});
  draftCreated = true;
  assert.equal(created.draft.id, draftId);
  assert.equal((await api(`/api/writing-drafts/${draftId}`, {token: owner})).draft.id, draftId);
  await api(`/api/writing-drafts/${draftId}`, {token: other, status: 404});
  await api(`/api/writing-drafts/${draftId}`, {method: "DELETE", token: other, status: 404});
  assert.equal((await api(`/api/writing-drafts/${draftId}`, {token: owner})).draft.id, draftId);
  console.log(`Cloud API acceptance passed: ${checks} HTTP checks; health, content, auth, persistence and account isolation.`);
} finally {
  if (draftCreated && sessions[0]) await api(`/api/writing-drafts/${draftId}`, {method: "DELETE", token: sessions[0].token});
  for (const session of sessions) await api("/api/auth/logout", {method: "POST", token: session.token});
}
