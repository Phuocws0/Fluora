import assert from "node:assert/strict";
import { TERMS_VERSION, PRIVACY_VERSION } from "../backend/src/features/identity/legal.ts";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

/** Reuses the disposable seed runtime; all writes target dedicated acceptance accounts. */
export async function checkAssignedBackend({ call, accounts, db, restart }) {
  const mapping = JSON.parse(readFileSync(new URL("../docs/qa/2026-12-03-backend-fixtures.json", import.meta.url)));
  const manifest = JSON.parse(readFileSync(new URL("../docs/qa/2026-12-01-figma-screen-manifest.json", import.meta.url)));
  const expectedRows = [...manifest.primary, ...manifest.supporting, ...manifest.variants];
  assert.equal(mapping.rows.length, expectedRows.length);
  assert.equal(new Set(mapping.rows.map(row => row.id)).size, expectedRows.length);
  for (const row of expectedRows) {
    const fixture = mapping.rows.find(item => item.id === row.id);
    assert.equal(fixture?.figmaNode, row.node, row.id);
    assert(mapping.fixtureProfiles[fixture.fixture], row.id);
  }
  for (const profile of Object.values(mapping.fixtureProfiles)) {
    if (profile.account?.startsWith("demo.")) {
      assert.equal((await db.query('SELECT count(*)::int n FROM "User" WHERE email=$1', [profile.account])).rows[0].n, 1);
    }
  }
  const register = async label => {
    const email = `${label.replaceAll(" ", "-")}-${randomUUID()}@example.invalid`;
    return { email, ...await call(null, "POST", "/api/auth/register", { email, password: "AcceptanceOnly42!", displayName: label, termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION }, 201) };
  };
  const a = await register("Assigned A"), b = await register("Assigned B");
  const req = (who, method, path, body, status) => call(who?.token, method, `/api${path}`, body, status);
  const { paths } = await req(null, "GET", "/learning-paths");
  assert(paths.every(path => path.syllabus.length > 0 && path.outcomes.length > 0));
  for (const path of paths) {
    const lessons = (await db.query('SELECT l.slug FROM lessons l JOIN units u ON u.id=l."unitId" WHERE u."courseId"=$1', [path.course.id])).rows.map(row => row.slug);
    assert(path.syllabus.every(week => week.deliverable && week.lessonSlugs.length && week.lessonSlugs.every(slug => lessons.includes(slug))));
  }
  const career = paths.find(path => path.slug === "work-ready");
  assert.equal(career?.estimatedWeeks, 3);
  assert.deepEqual(career.syllabus.map(week => week.week), [1, 2, 3]);
  const { courses } = await req(null, "GET", "/courses");
  assert(courses.length >= 3);
  for (const course of courses) {
    const { course: detail } = await req(null, "GET", `/courses/${course.id}`);
    assert.equal(detail.id, course.id);
    assert.equal(detail.units.length, course.unitCount);
    assert.equal(detail.units.reduce((sum, unit) => sum + unit.lessons.length, 0), course.lessonCount);
    assert.deepEqual(detail.learningPaths.map(path => path.id), course.learningPaths.map(path => path.id));
  }
  const { lessons: advanced } = await req(null, "GET", "/lessons/search?level=B1");
  assert(advanced.length > 0 && advanced.every(lesson => lesson.level === "B1"));
  const { lessons: short } = await req(null, "GET", "/lessons/search?minutes=8");
  assert(short.some(lesson => lesson.durationMinutes === 8) && short.every(lesson => lesson.durationMinutes <= 8));
  const first = paths[0], other = paths.find(path => path.course.id !== first.course.id);
  await req(null, "GET", "/enrollments", undefined, 401);
  assert.equal((await req(a, "GET", "/learning/skill-baseline")).source, "none");
  const placementBank = await req(null, "GET", "/placement/questions?version=2");
  const placement = await req(a, "POST", "/placement/attempts", { questionSetVersion: 2, submissionId: placementBank.submissionId, answers: placementBank.questions.map(question => ({ questionId: question.id, optionId: question.options[0].id })) }, 201);
  const placedBaseline = await req(a, "GET", "/learning/skill-baseline");
  assert.equal(placedBaseline.source, "placement");
  assert.equal(placedBaseline.skills[0].confidence, placement.skillBaseline[0].score);
  assert.equal(placedBaseline.skills[0].total, 5);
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
  const pathFallback = await req(a, "GET", "/home");
  assert.equal(pathFallback.selection.available, false);
  assert.equal(pathFallback.course.id, first.course.id);
  await req(a, "PATCH", `/enrollments/${enrollment.id}`, { selected: true }, 404);
  await db.query('UPDATE learning_paths SET "isPublished"=true WHERE id=$1', [other.id]);
  await db.query('UPDATE courses SET "isPublished"=false WHERE id=$1', [other.course.id]);
  const courseFallback = await req(a, "GET", "/home");
  assert.equal(courseFallback.selection.available, false);
  assert.equal(courseFallback.course.id, first.course.id);

  await db.query('UPDATE courses SET "isPublished"=false');
  const emptyCatalog = await req(a, "GET", "/home");
  assert.equal(emptyCatalog.course, null);assert.equal(emptyCatalog.selection.available, false);
  await req(a, "PATCH", `/enrollments/${enrollment.id}`, { selected: true }, 404);
  await db.query('UPDATE courses SET "isPublished"=true');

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
  assert.equal(tool.content.audio.source, "bundled_pcm");
  await req(a, "GET", "/study-tools/missing", undefined, 404);
  const create = input => req(a, "POST", "/practice/sessions", { toolId: "listening", contentVersion: tool.contentVersion, input }, 201);
  const wrong = (await create({ mode: "dictation", text: "the" })).session;
  assert.equal(wrong.result.correct, false);
  assert.equal(wrong.result.comparison.filter(row => row.status === "missing").length, 6);
  assert.equal(wrong.result.comparison.filter(row => row.status === "match").length, 1);
  const article = (await create({ mode: "dictation", text: "I usually take a train to work." })).session;
  assert.deepEqual(article.result.comparison.filter(row => row.status !== "match"), [{ expected: "the", actual: "a", status: "replace" }]);
  const extra = (await create({ mode: "dictation", text: "I usually take the fast train to work." })).session;
  assert.deepEqual(extra.result.comparison.filter(row => row.status !== "match"), [{ expected: null, actual: "fast", status: "extra" }]);
  assert.equal((await create({ mode: "dictation", text: "I USUALLY take the train, to work!" })).session.result.correct, true);
  assert.equal((await create({ mode: "dictation", text: "  I usually take the train to work! " })).session.result.correct, true);
  assert.equal((await create({ mode: "gap", text: "the" })).session.result.correct, true);
  await req(a, "POST", "/practice/sessions", { toolId: "listening", contentVersion: 99, input: { mode: "dictation", text: "a" } }, 409);
  const before = (await req(a, "GET", "/practice/sessions")).sessions.length;
  await req(a, "POST", "/practice/sessions", { toolId: "listening", contentVersion: tool.contentVersion, input: { mode: "dictation", text: "a", score: 100 } }, 400);
  assert.equal((await req(a, "GET", "/practice/sessions")).sessions.length, before);
  await req(b, "GET", `/practice/sessions/${wrong.id}`, undefined, 404);
  await req(b, "DELETE", `/practice/sessions/${wrong.id}`, undefined, 404);
  assert((await db.query('SELECT result FROM practice_sessions WHERE id=$1', [article.id])).rows[0].result.comparison.some(row => row.status === "replace"));
  for (const [toolId, input] of [
    ["grammar", { mode: "verbs", tense: "past", subject: "I", answer: "was" }],
    ["word-map", { mode: "sort", groups: { bread: "Food", apple: "Food", station: "Places", park: "Places" } }],
    ["city", { mode: "directions", destination: "Station" }],
    ["cafe", { mode: "order", items: ["Tea", "Sandwich"] }],
    ["transit", { mode: "journey", start: "Home", end: "Station" }],
    ["pronunciation", { mode: "studio", text: "I would like some tea.", score: 70 }],
  ]) {
    const { session } = await req(a, "POST", "/practice/sessions", { toolId, contentVersion: tool.contentVersion, input }, 201);
    if (toolId === "pronunciation") assert.equal(session.result.source, "self_assessment");
    if (toolId === "cafe") assert.equal(session.result.total, 7);
  }
  await req(a, "POST", "/practice/sessions", { toolId: "transit", contentVersion: tool.contentVersion, input: { mode: "journey", start: "Station", end: "Home" } }, 400);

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
  assert(!(await req(b, "GET", "/support/requests")).requests.some(row => row.id === ticket.id));
  await req(a, "PATCH", `/support/requests/${ticket.id}`, { screenshot: null, message: "Updated" });
  await req(a, "POST", "/support/requests", { message: "Help", screenshot: "data:text/html;base64,SGVsbG8=", deviceDetails: {} }, 400);
  await req(a, "POST", "/support/requests", { message: "Help", status: "closed", deviceDetails: {} }, 400);
  const image = Buffer.alloc(5 * 1024 * 1024);
  Buffer.from("iVBORw0KGgo=", "base64").copy(image);
  const largeTicket = (await req(a, "POST", "/support/requests", { message: "Synthetic attachment size boundary", screenshot: `data:image/png;base64,${image.toString("base64")}`, deviceDetails: {} }, 201)).request.id;
  await req(a, "DELETE", `/support/requests/${largeTicket}`);
  await req(a, "POST", "/support/requests", { message: "Oversized attachment", screenshot: `data:image/png;base64,${Buffer.concat([image, Buffer.alloc(1)]).toString("base64")}`, deviceDetails: {} }, 400);
  await db.query("UPDATE support_requests SET status='closed' WHERE id=$1", [ticket.id]);
  await req(a, "PATCH", `/support/requests/${ticket.id}`, { message: "no" }, 409);
  await req(a, "DELETE", `/support/requests/${ticket.id}`, undefined, 409);
  const job = await req(a, "POST", "/users/me/data-exports", {}, 201);
  await req(b, "GET", `/users/me/data-exports/${job.exportId}`, undefined, 404);
  await db.query("UPDATE data_export_requests SET status='pending' WHERE id=$1", [job.exportId]);
  await req(a, "GET", `/users/me/data-exports/${job.exportId}/download`, undefined, 409);
  await db.query("UPDATE data_export_requests SET status='ready' WHERE id=$1", [job.exportId]);
  await req(a, "GET", "/leagues/current");
  await db.query('INSERT INTO weekly_summary_deliveries (id,"userId","periodStart",status) VALUES ($1,$2,$3,$4)', [randomUUID(), a.user.id, new Date("2026-01-05T00:00:00Z"), "failed"]);
  const chat = (await req(a, "POST", "/tutor/chats", { title: "Integrated export fixture" }, 201)).chat;
  const reply = await req(a, "POST", `/tutor/chats/${chat.id}/messages`, { message: "Explain the present tense.", clientMutationId: randomUUID(), expectedVersion: chat.version }, 201);
  const note = (await req(a, "POST", "/tutor/notes", { chatId: chat.id, messageId: reply.tutorMessage.id, sourceMessageVersion: reply.tutorMessage.version, phrase: "present tense", pattern: "Use a base verb." }, 201)).note;
  const exported = await req(a, "GET", `/users/me/data-exports/${job.exportId}/download`);
  assert.equal(exported.version, 4); assert.equal(exported.user.writingDrafts[0].versions.length, 3);
  assert.equal(exported.user.enrollments.length, 2); assert(exported.user.practiceSessions.length > 5);
  assert(exported.user.practiceSessions.every(row => row.userId === a.user.id));
  assert.equal(exported.user.username, a.user.username);
  assert.equal(exported.user.profileSetupCompleted, false);
  assert.equal(exported.user.termsAcceptedVersion, TERMS_VERSION);
  assert.equal(exported.user.privacyAcceptedVersion, PRIVACY_VERSION);
  assert(exported.user.termsAcceptedAt && exported.user.privacyAcceptedAt);
  assert.equal(exported.user.leagueState.tierKey, "seedling");
  assert.equal(exported.user.leagueMemberships.length, 1);
  assert.equal(exported.user.weeklySummaryDeliveries[0].status, "failed");
  const exportedChat = exported.user.tutorConversations.find(item => item.id === chat.id);
  assert.equal(exportedChat.version, reply.chat.version);
  assert.equal(exportedChat.messages.find(item => item.id === reply.tutorMessage.id).provenance.source, "local_rules");
  assert.equal(exported.user.tutorNotes.find(item => item.id === note.id).sourceMessageVersion, reply.tutorMessage.version);
  assert.doesNotMatch(JSON.stringify(exported), /passwordHash|tokenHash|googleSubject|LLM_API_KEY|requestHash|sendIntents/);
  const foreignJob = await req(b, "POST", "/users/me/data-exports", {}, 201);
  const foreignExport = await req(b, "GET", `/users/me/data-exports/${foreignJob.exportId}/download`);
  assert.equal(foreignExport.user.enrollments.length, 0);
  assert.equal(foreignExport.user.writingDrafts.length, 0);
  assert.equal(foreignExport.user.practiceSessions.length, 0);
  assert.equal(foreignExport.user.tutorConversations.length, 0);
  assert(!JSON.stringify(foreignExport).includes(draft.id));
  await db.query('UPDATE "User" SET bio=NULL WHERE id=$1', [a.user.id]);
  await db.query('UPDATE user_settings SET "learningPromise"=NULL WHERE "userId"=$1', [a.user.id]);
  let stopWrites = false, committedWrites = 0;
  const writer = (async () => {
    for (let i = 0; i < 60 && !stopWrites; i++) {
      await db.query("BEGIN");
      try {
        await db.query('UPDATE "User" SET bio=$1 WHERE id=$2', [`snapshot-${i}`, a.user.id]);
        await new Promise(resolve => setTimeout(resolve, 3));
        await db.query('UPDATE user_settings SET "learningPromise"=$1 WHERE "userId"=$2', [`snapshot-${i}`, a.user.id]);
        await db.query("COMMIT");committedWrites++;
      } catch (error) { await db.query("ROLLBACK");throw error; }
      await new Promise(resolve => setTimeout(resolve, 1));
    }
  })();
  try {
    for (let i = 0; i < 6; i++) {
      const snapshot = await req(a, "GET", `/users/me/data-exports/${job.exportId}/download`);
      assert.equal(snapshot.user.bio, snapshot.user.settings.learningPromise, "Export must not mix two committed profile/settings revisions");
    }
  } finally { stopWrites = true;await writer; }
  assert(committedWrites > 1, "Concurrent export test must overlap multiple committed writes");
  await req(b, "GET", `/users/me/data-exports/${job.exportId}/download`, undefined, 404);
  await req(a, "DELETE", `/users/me/data-exports/${job.exportId}`);
  await req(a, "GET", `/users/me/data-exports/${job.exportId}/download`, undefined, 404);
  await req(a, "DELETE", `/users/me/data-exports/${job.exportId}`, undefined, 404);
  const retriedExport = await req(a, "POST", "/users/me/data-exports", {}, 201);
  assert.notEqual(retriedExport.exportId, job.exportId);
  assert.equal((await req(a, "GET", `/users/me/data-exports/${retriedExport.exportId}`)).export.status, "ready");

  await req(b, "POST", "/enrollments", { courseId: first.course.id, pathId: first.id }, 201);
  assert.equal((await req(a, "GET", "/home")).selection.pathId, other.id);
  assert.equal((await req(b, "GET", "/home")).selection.pathId, first.id);

  db = await restart();
  for (const [account, path] of [[a, other], [b, first]]) {
    const login = await req(null, "POST", "/auth/login", { email: account.email, password: "AcceptanceOnly42!" });
    const { enrollments } = await req(login, "GET", "/enrollments");
    assert.equal(enrollments.find(row => row.selected && row.available)?.pathId, path.id);
    const home = await req(login, "GET", "/home");
    assert.equal(home.course.id, path.course.id);
    assert.equal(home.selection.pathId, path.id);
  }
  assert.equal((await req(a, "GET", "/home")).course.id, other.course.id);
  assert.equal((await req(a, "GET", `/writing-drafts/${draft.id}`)).draft.version, 3);
  assert.equal((await req(a, "GET", `/practice/sessions/${wrong.id}`)).session.result.correct, false);
  assert.deepEqual((await req(a, "GET", `/practice/sessions/${article.id}`)).session.result.comparison, article.result.comparison);
  assert.equal((await req(b, "GET", `/users/me/data-exports/${foreignJob.exportId}/download`)).user.id, b.user.id);
  const temporaryPathId = randomUUID();
  const temporaryCourseId = randomUUID();
  try {
    await db.query(`INSERT INTO learning_paths
      (id, "courseId", slug, title, summary, "careerGoal", "targetLanguage", level, "estimatedMinutes", "updatedAt")
      VALUES ($1, $2, $3, 'Temporary path', 'Test only', 'Test only', 'English', 'A1', 1, NOW())`,
    [temporaryPathId, first.course.id, temporaryPathId]);
    await req(a, "PATCH", `/enrollments/${second.id}`, { selected: true, pathId: temporaryPathId });
    await db.query("DELETE FROM learning_paths WHERE id=$1", [temporaryPathId]);
    const afterPathDelete = await req(a, "GET", "/home");
    assert.equal(afterPathDelete.course.id, first.course.id);
    assert.deepEqual(afterPathDelete.selection, { enrollmentId: second.id, pathId: null, available: true });

    await db.query(`INSERT INTO courses
      (id, slug, title, description, language, level, "estimatedMinutes", "updatedAt")
      VALUES ($1, $2, 'Temporary course', 'Test only', 'English', 'A1', 1, NOW())`, [temporaryCourseId, temporaryCourseId]);
    const temporary = (await req(a, "POST", "/enrollments", { courseId: temporaryCourseId }, 201)).enrollment;
    await db.query("DELETE FROM courses WHERE id=$1", [temporaryCourseId]);
    assert(!(await req(a, "GET", "/enrollments")).enrollments.some(row => row.id === temporary.id));
    const afterCourseDelete = await req(a, "GET", "/home");
    assert.equal(afterCourseDelete.selection, null);
    assert(courses.some(course => course.id === afterCourseDelete.course?.id));
  } finally {
    await db.query("DELETE FROM learning_paths WHERE id=$1", [temporaryPathId]);
    await db.query("DELETE FROM courses WHERE id=$1", [temporaryCourseId]);
  }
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
  for (const table of ["writing_drafts", "practice_sessions", "enrollments", "support_requests", "data_export_requests", "league_states", "league_memberships", "weekly_summary_deliveries", "tutor_conversations", "tutor_notes", "sessions", "auth_tokens", "user_settings"]) assert.equal((await db.query(`SELECT count(*) FROM ${table} WHERE "userId"=$1`, [a.user.id])).rows[0].count, "0");
  assert.equal((await db.query('SELECT count(*) FROM writing_versions WHERE "draftId"=$1', [draft.id])).rows[0].count, "0");
  for (const table of ["tutor_messages", "tutor_send_intents"]) assert.equal((await db.query(`SELECT count(*) FROM ${table} WHERE "conversationId"=$1`, [chat.id])).rows[0].count, "0");
  const survivingExport = await req(b, "GET", `/users/me/data-exports/${foreignJob.exportId}/download`);
  assert(survivingExport.user.hostedRooms.some(item => item.id === room.id));
  assert(survivingExport.user.groupMemberships.some(item => item.groupId === group.id && item.role === "owner"));
  await req(b, "DELETE", "/users/me", { confirmEmail: b.email });
  console.log("Assigned backend acceptance passed: selections, calendar, tool input/results, writing versions/reviews, reading evidence, support/export, restart and account cascade/ownership transfer.");
}
