import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

/** Reuses the disposable seed runtime; all writes target dedicated acceptance accounts. */
export async function checkAssignedBackend({ call, accounts, db, restart }) {
  const register = async label => {
    const email = `${label.replaceAll(" ", "-")}-${randomUUID()}@example.invalid`;
    return { email, ...await call(null, "POST", "/api/auth/register", { email, password: "AcceptanceOnly42!", displayName: label }, 201) };
  };
  const a = await register("Assigned A"), b = await register("Assigned B");
  const req = (who, method, path, body, status) => call(who?.token, method, `/api${path}`, body, status);
  const { paths } = await req(null, "GET", "/learning-paths");
  assert(paths.every(path => path.syllabus.length > 0 && path.outcomes.length > 0));
  const first = paths[0], other = paths.find(path => path.course.id !== first.course.id);
  await req(null, "GET", "/enrollments", undefined, 401);
  assert.equal((await req(a, "GET", "/learning/skill-baseline")).source, "none");
  const enrollment = (await req(a, "POST", "/enrollments", { courseId: other.course.id, pathId: other.id }, 201)).enrollment;
  assert.equal((await req(a, "GET", "/home")).course.id, other.course.id);
  await req(a, "POST", "/enrollments", { courseId: other.course.id }, 409);
  await req(b, "PATCH", `/enrollments/${enrollment.id}`, { selected: false }, 404);
  assert.equal((await req(b, "GET", "/enrollments")).enrollments.length, 0);
  await req(a, "PATCH", `/enrollments/${enrollment.id}`, { pathId: first.id }, 404);
  await req(a, "PATCH", `/enrollments/${enrollment.id}`, { selected: "yes" }, 400);
  const second = (await req(a, "POST", "/enrollments", { courseId: first.course.id, pathId: first.id }, 201)).enrollment;
  await Promise.all([enrollment, second].map(row => req(a, "PATCH", `/enrollments/${row.id}`, { selected: true })));
  assert.equal((await req(a, "GET", "/enrollments")).enrollments.filter(row => row.selected).length, 1);
  await req(a, "PATCH", `/enrollments/${enrollment.id}`, { selected: true });
  await db.query('UPDATE learning_paths SET "isPublished"=false WHERE id=$1', [other.id]);
  assert.equal((await req(a, "GET", "/home")).selection.available, false);
  await req(a, "PATCH", `/enrollments/${enrollment.id}`, { selected: true }, 404);
  await db.query('UPDATE learning_paths SET "isPublished"=true WHERE id=$1', [other.id]);

  const calendar = await req(a, "GET", "/learning/calendar?end=2026-03-01&days=91");
  assert.equal(calendar.days.length, 91); assert.equal(calendar.timezone, "UTC");
  assert(calendar.days.every(day => day.xp === 0 && day.studyMinutes === null));
  assert.equal((await req(a, "GET", "/learning/calendar?end=2024-03-01&days=2")).days[0].date, "2024-02-29");
  for (const query of ["days=0", "days=367", "days=no", "end=2026-02-30", "days=2&days=3"]) await req(a, "GET", `/learning/calendar?${query}`, undefined, 400);
  const anCalendar = await call(accounts.an, "GET", "/api/learning/calendar");
  assert.equal(anCalendar.days.reduce((sum, day) => sum + day.xp, 0), 164);
  const baseline = await call(accounts.an, "GET", "/api/learning/skill-baseline");
  assert(baseline.skills.every(skill => Number.isInteger(skill.correct) && skill.total === skill.attempts));
  assert(baseline.axes.every(axis => axis.available ? axis.total > 0 : axis.confidence === null));

  const tool = (await req(a, "GET", "/study-tools/listening")).tool;
  assert.equal(tool.content.audio.source, "device_tts");
  await req(a, "GET", "/study-tools/missing", undefined, 404);
  const create = input => req(a, "POST", "/practice/sessions", { toolId: "listening", contentVersion: tool.contentVersion, input }, 201);
  const wrong = (await create({ mode: "dictation", text: "the" })).session;
  assert.equal(wrong.result.correct, false);
  assert.equal((await create({ mode: "dictation", text: "  I usually take the train to work! " })).session.result.correct, true);
  assert.equal((await create({ mode: "gap", text: "the" })).session.result.correct, true);
  await req(a, "POST", "/practice/sessions", { toolId: "listening", contentVersion: 99, input: { mode: "dictation", text: "a" } }, 409);
  const before = (await req(a, "GET", "/practice/sessions")).sessions.length;
  await req(a, "POST", "/practice/sessions", { toolId: "listening", contentVersion: 1, input: { mode: "dictation", text: "a", score: 100 } }, 400);
  assert.equal((await req(a, "GET", "/practice/sessions")).sessions.length, before);
  await req(b, "GET", `/practice/sessions/${wrong.id}`, undefined, 404);
  await req(b, "DELETE", `/practice/sessions/${wrong.id}`, undefined, 404);
  for (const [toolId, input] of [
    ["grammar", { mode: "verbs", tense: "past", subject: "I", answer: "was" }],
    ["word-map", { mode: "sort", groups: { bread: "Food", apple: "Food", station: "Places", park: "Places" } }],
    ["city", { mode: "directions", destination: "Station" }],
    ["cafe", { mode: "order", items: ["Tea", "Sandwich"] }],
    ["transit", { mode: "journey", start: "Home", end: "Station" }],
    ["pronunciation", { mode: "studio", text: "I would like some tea.", score: 70 }],
  ]) {
    const { session } = await req(a, "POST", "/practice/sessions", { toolId, contentVersion: 1, input }, 201);
    if (toolId === "pronunciation") assert.equal(session.result.source, "self_assessment");
    if (toolId === "cafe") assert.equal(session.result.total, 7);
  }
  await req(a, "POST", "/practice/sessions", { toolId: "transit", contentVersion: 1, input: { mode: "journey", start: "Station", end: "Home" } }, 400);

  const { sample } = (await req(a, "GET", "/study-tools/writing")).tool.content;
  for (const note of sample.annotations) assert(["go", "buy"].includes(sample.text.slice(note.start, note.end)));
  const { draft } = await req(a, "POST", "/writing-drafts", { title: "My place", text: "My own story." }, 201);
  await req(b, "GET", `/writing-drafts/${draft.id}`, undefined, 404);
  await req(b, "POST", `/writing-drafts/${draft.id}/versions`, { expectedVersion: 1, text: "stolen" }, 404);
  await req(a, "POST", `/writing-drafts/${draft.id}/reviews`, { version: 1, source: "guided_sample" }, 409);
  const revisions = await Promise.all(["Version two A", "Version two B"].map(text => fetchVersion(text)));
  async function fetchVersion(text) {
    // The helper checks status itself; use SQL state after requests with a known serialized conflict.
    try { return await req(a, "POST", `/writing-drafts/${draft.id}/versions`, { expectedVersion: 1, text }, 201); }
    catch (error) { if (/HTTP 409/.test(error.message)) return { conflict: true }; throw error; }
  }
  assert.equal(revisions.filter(row => row.conflict).length, 1);
  assert.equal((await req(a, "GET", `/writing-drafts/${draft.id}`)).draft.versions.length, 2);
  await req(a, "POST", `/writing-drafts/${draft.id}/reviews`, { version: 2, source: "self_assessment", rubric: { meaning: 4, grammar: 3, vocabulary: 2, flow: 3 } });
  await req(a, "POST", `/writing-drafts/${draft.id}/versions`, { expectedVersion: 2, text: sample.text }, 201);
  const reviewed = await req(a, "POST", `/writing-drafts/${draft.id}/reviews`, { version: 3, source: "guided_sample" });
  assert.equal(reviewed.review.version, 3);
  await req(a, "POST", `/writing-drafts/${draft.id}/reviews`, { version: 3, source: "guided_sample" }, 409);
  await req(a, "POST", `/writing-drafts/${draft.id}/versions`, { expectedVersion: 2, text: "stale" }, 409);
  await req(a, "POST", "/writing-drafts", { title: "too long", text: "a".repeat(5001) }, 400);
  const { stories } = await req(null, "GET", "/stories");
  for (const story of stories) {
    const details = (await req(null, "GET", `/stories/${story.id}`)).story;
    assert(!("assessment" in details));
    const key = (await db.query('SELECT assessment FROM stories WHERE id=$1', [story.id])).rows[0].assessment[0];
    const answer = { contentVersion: details.contentVersion, questionIndex: 0, optionIndex: key.optionIndex, paragraphIndex: key.evidenceParagraphs[0] };
    assert.equal((await req(a, "POST", `/stories/${story.id}/comprehension`, answer, 201)).session.result.correct, true);
    await req(a, "POST", `/stories/${story.id}/comprehension`, { ...answer, questionIndex: 99 }, 400);
    assert.equal((await req(a, "POST", `/stories/${story.id}/comprehension`, { ...answer, optionIndex: 1 }, 201)).session.result.correct, false);
    await req(a, "PUT", `/stories/${story.id}/progress`, { position: 1, completed: true });
    assert.equal((await req(b, "GET", `/stories/${story.id}/progress`)).progress, null);
    await req(a, "DELETE", `/stories/${story.id}/progress`);
    assert.equal((await req(a, "GET", `/stories/${story.id}/progress`)).progress, null);
  }
  assert.equal((await req(null, "GET", "/help/articles?category=practice&query=offline")).articles.length, 1);
  await req(null, "GET", "/help/articles?query=a&query=b", undefined, 400);
  const ticket = (await req(a, "POST", "/support/requests", { message: "Help", screenshot: "data:image/png;base64,iVBORw0KGgo=", deviceDetails: {} }, 201)).request;
  await req(b, "PATCH", `/support/requests/${ticket.id}`, { message: "no" }, 404);
  await req(b, "DELETE", `/support/requests/${ticket.id}`, undefined, 404);
  await req(a, "PATCH", `/support/requests/${ticket.id}`, { screenshot: null, message: "Updated" });
  await req(a, "POST", "/support/requests", { message: "Help", screenshot: "data:text/html;base64,SGVsbG8=", deviceDetails: {} }, 400);
  await req(a, "POST", "/support/requests", { message: "Help", status: "closed", deviceDetails: {} }, 400);
  await db.query("UPDATE support_requests SET status='closed' WHERE id=$1", [ticket.id]);
  await req(a, "PATCH", `/support/requests/${ticket.id}`, { message: "no" }, 409);
  await req(a, "DELETE", `/support/requests/${ticket.id}`, undefined, 409);
  const job = await req(a, "POST", "/users/me/data-exports", {}, 201);
  const exported = await req(a, "GET", `/users/me/data-exports/${job.exportId}/download`);
  assert.equal(exported.version, 4); assert.equal(exported.user.writingDrafts[0].versions.length, 3);
  assert.equal(exported.user.enrollments.length, 2); assert(exported.user.practiceSessions.length > 5);
  assert(exported.user.practiceSessions.every(row => row.userId === a.user.id));
  assert.doesNotMatch(JSON.stringify(exported), /passwordHash|tokenHash|googleSubject|LLM_API_KEY/);
  await req(b, "GET", `/users/me/data-exports/${job.exportId}/download`, undefined, 404);
  await req(a, "DELETE", `/users/me/data-exports/${job.exportId}`);
  await req(a, "GET", `/users/me/data-exports/${job.exportId}/download`, undefined, 404);
  await req(a, "DELETE", `/users/me/data-exports/${job.exportId}`, undefined, 404);

  db = await restart();
  assert.equal((await req(a, "GET", "/home")).course.id, other.course.id);
  assert.equal((await req(a, "GET", `/writing-drafts/${draft.id}`)).draft.version, 3);
  await req(b, "DELETE", `/enrollments/${enrollment.id}`, undefined, 404);
  await req(a, "DELETE", `/enrollments/${enrollment.id}`);
  await req(a, "DELETE", `/enrollments/${second.id}`);
  assert.equal((await req(a, "GET", "/home")).selection, null);
  const group = (await req(a, "POST", "/study-groups", { name: "Deletion acceptance", goal: "Keep shared data", topic: "english" }, 201)).group;
  await req(b, "POST", `/study-groups/${group.id}/membership`, {}, 201);
  const room = (await req(a, "POST", `/study-groups/${group.id}/rooms`, { name: "Shared room" }, 201)).room;
  const sharedPost = (await req(b, "POST", `/study-groups/${group.id}/discussion`, { body: "Keep the surviving member’s post." }, 201)).post;
  await req(a, "DELETE", "/users/me", { confirmEmail: a.email });
  assert.equal((await req(b, "GET", `/study-groups/${group.id}`)).group.myRole, "owner");
  assert.equal((await req(b, "GET", `/study-rooms/${room.id}`)).room.host.id, b.user.id);
  assert((await req(b, "GET", `/study-groups/${group.id}/discussion`)).posts.some(row => row.id === sharedPost.id));
  for (const table of ["writing_drafts", "practice_sessions", "enrollments", "support_requests", "data_export_requests"]) assert.equal((await db.query(`SELECT count(*) FROM ${table} WHERE "userId"=$1`, [a.user.id])).rows[0].count, "0");
  assert.equal((await db.query('SELECT count(*) FROM writing_versions WHERE "draftId"=$1', [draft.id])).rows[0].count, "0");
  await req(b, "DELETE", "/users/me", { confirmEmail: b.email });
  console.log("Assigned backend acceptance passed: selections, calendar, tool input/results, writing versions/reviews, reading evidence, support/export, restart and account cascade/ownership transfer.");
}
