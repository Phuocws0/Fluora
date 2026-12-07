import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { TERMS_VERSION, PRIVACY_VERSION } from "../backend/src/features/identity/legal.ts";

export async function checkLearningInsights({ call, db, restartAt }) {
  const register = () => call(null, "POST", "/api/auth/register", {email: `insights-${randomUUID()}@example.invalid`, password: "AcceptanceOnly42!", displayName: "Insights acceptance", termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION}, 201);
  const a = await register(), b = await register();
  const req = (who, method, path, body, expected = 200) => call(who.token, method, `/api${path}`, body, expected);
  try {
    const goals = (await req(a, "GET", "/learning/evidence")).goals;
    const goal = goals[0];
    const planner = (await req(a, "POST", "/planner/entries", {date: "2026-12-07", time: "18:30", durationMinutes: 20, label: "Initial"}, 201)).entry;
    const evidence = (await req(a, "POST", "/learning/evidence", {goalId: goal.id, kind: "written_text", summary: "Initial sample"}, 201)).evidence;
    await req(a, "PATCH", `/planner/entries/${planner.id}`, {label: "Edited", time: "19:00"});
    await req(a, "PATCH", `/learning/evidence/${evidence.id}`, {summary: "Edited sample", reference: "My own draft"});
    for (const method of ["PATCH", "DELETE"]) {
      await req(b, method, `/planner/entries/${planner.id}`, method === "PATCH" ? {label: "Foreign"} : undefined, 404);
      await req(b, method, `/learning/evidence/${evidence.id}`, method === "PATCH" ? {summary: "Foreign"} : undefined, 404);
    }
    await req(a, "PATCH", `/learning/evidence/${evidence.id}`, {goalId: goals[1].id}, 400);
    await req(a, "PATCH", `/learning/evidence/${evidence.id}`, {description: "Change shared goal"}, 400);
    await restartAt("2026-12-06T16:59:59Z");
    assert.equal((await req(a, "GET", `/planner/entries/${planner.id}`)).entry.label, "Edited");
    const restored = (await req(a, "GET", "/learning/evidence")).goals.find(row => row.id === goal.id);
    assert.equal(restored.description, goal.description);
    assert.equal(restored.evidence.find(row => row.id === evidence.id).summary, "Edited sample");
    assert.equal((await req(b, "GET", "/learning/evidence")).goals.find(row => row.id === goal.id).evidence.length, 0);
    await req(a, "DELETE", `/planner/entries/${planner.id}`);
    await req(a, "DELETE", `/learning/evidence/${evidence.id}`);
    await req(a, "GET", `/planner/entries/${planner.id}`, undefined, 404);
    assert.equal((await req(a, "GET", "/learning/evidence")).goals.find(row => row.id === goal.id).evidence.length, 0);

    const lessons = (await db.query('SELECT id FROM lessons ORDER BY id LIMIT 3')).rows;
    let total = 0;
    for (const [index, timestamp] of ["2026-12-06T16:59:59Z", "2026-12-06T17:00:01Z", "2026-12-07T00:00:01Z"].entries()) {
      if (index) await restartAt(timestamp);
      const xp = 5 + index;
      await db.query('INSERT INTO lesson_completions (id,"userId","lessonId","completedAt","xpEarned") VALUES ($1,$2,$3,$4,$5)', [randomUUID(), a.user.id, lessons[index].id, timestamp, xp]);
      total += xp;
      const calendar = await req(a, "GET", "/learning/calendar?days=2");
      const progress = await req(a, "GET", "/progress");
      const weekly = await req(a, "GET", "/analytics/weekly");
      const quests = await req(a, "GET", "/quests");
      const currentDate = timestamp.slice(0,10);
      assert.equal(calendar.days.at(-1).date, currentDate);
      assert.equal(calendar.days.reduce((sum,row) => sum + row.xp, 0), total);
      assert.equal(progress.xp, total);
      assert.equal(weekly.summary.xp, total);
      assert.equal(progress.currentStreak, index === 2 ? 2 : 1);
      const today = calendar.days.at(-1);
      for (const quest of quests.quests) {
        if (quest.metric === "xp_earned") assert.equal(quest.progress, Math.min(today.xp, quest.target));
        if (quest.metric === "lessons_completed") assert.equal(quest.progress, Math.min(today.completedLessons, quest.target));
      }
      assert.equal((await req(b, "GET", "/progress")).xp, 0);
      // 17:00Z is Monday midnight in Vietnam; the UTC learning day stays Sunday.
      const local = new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Ho_Chi_Minh", weekday: "long"}).format(new Date(timestamp));
      assert.equal(local, index ? "Monday" : "Sunday");
    }
    console.log("Learning insights: owner-scoped planner/evidence CRUD after restart and Vietnam midnight/week versus UTC XP/calendar/streak/quest passed.");
  } finally {
    await restartAt();
    for (const who of [a,b]) await req(who, "DELETE", "/users/me", {confirmEmail: who.user.email});
  }
}
