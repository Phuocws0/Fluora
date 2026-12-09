import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  TERMS_VERSION,
  PRIVACY_VERSION,
} from "../backend/src/features/identity/legal.ts";
export async function checkWritingTools({ call, db }) {
  const register = () =>
    call(
      null,
      "POST",
      "/api/auth/register",
      {
        email: `writing-${randomUUID()}@example.invalid`,
        password: "AcceptanceOnly42!",
        displayName: "Writing acceptance",
        termsVersion: TERMS_VERSION,
        privacyVersion: PRIVACY_VERSION,
      },
      201,
    );
  const a = await register(),
    b = await register();
  const req = (who, method, path, body, expected) =>
    call(who?.token, method, `/api${path}`, body, expected);
  const tool = (await req(a, "GET", "/study-tools/writing")).tool;
  const sample = tool.content.sample;
  const input = {
    title: "One version, two explicit review sources",
    text: sample.text,
    clientDraftId: randomUUID(),
  };
  const created = await Promise.all([
    req(a, "POST", "/writing-drafts", input, 201),
    req(a, "POST", "/writing-drafts", input, 201),
  ]);
  const draft = created[0].draft;
  assert.equal(draft.id, created[1].draft.id);
  assert.equal(
    (
      await db.query(
        'SELECT count(*)::int n FROM writing_versions WHERE "draftId"=$1',
        [draft.id],
      )
    ).rows[0].n,
    1,
  );
  await req(b, "POST", "/writing-drafts", input, 404);
  await req(
    a,
    "POST",
    "/writing-drafts",
    { ...input, text: "changed creation" },
    409,
  );
  await req(
    a,
    "POST",
    "/writing-drafts",
    { ...input, clientDraftId: "bad" },
    400,
  );
  const { review: guided } = await req(
    a,
    "POST",
    `/writing-drafts/${draft.id}/reviews`,
    { version: 1, source: "guided_sample" },
  );
  const rubric = { meaning: 3, grammar: 2, vocabulary: 4, flow: 3 };
  await req(a, "POST", `/writing-drafts/${draft.id}/reviews`, {
    version: 1,
    source: "self_assessment",
    rubric,
  });
  const restored = (await req(a, "GET", `/writing-drafts/${draft.id}`)).draft
    .versions[0];
  assert.deepEqual(
    restored.review,
    guided,
    "Adding the companion rubric must not overwrite the original guided review",
  );
  assert.deepEqual(restored.selfAssessment.rubric, rubric);
  assert.equal(restored.selfAssessment.version, 1);
  await req(
    a,
    "POST",
    `/writing-drafts/${draft.id}/reviews`,
    { version: 1, source: "self_assessment", rubric },
    409,
  );
  await req(
    b,
    "POST",
    `/writing-drafts/${draft.id}/reviews`,
    { version: 1, source: "self_assessment", rubric },
    404,
  );
  await req(
    a,
    "POST",
    `/writing-drafts/${draft.id}/versions`,
    { expectedVersion: 1, text: "My personal place is quiet." },
    201,
  );
  const version2 = (await req(a, "GET", `/writing-drafts/${draft.id}`)).draft
    .versions[1];
  assert.equal(version2.review, null);
  assert.equal(version2.selfAssessment, null);
  await req(
    a,
    "POST",
    `/writing-drafts/${draft.id}/reviews`,
    { version: 2, source: "guided_sample" },
    409,
  );
  const assess = async () => {
    try {
      return await req(
        a,
        "POST",
        `/writing-drafts/${draft.id}/reviews`,
        { version: 2, source: "self_assessment", rubric },
        200,
      );
    } catch (cause) {
      if (/HTTP 409/.test(cause.message)) return { conflict: true };
      throw cause;
    }
  };
  const raced = await Promise.all([assess(), assess()]);
  assert.equal(raced.filter((row) => row.conflict).length, 1);
  await req(b, "GET", `/writing-drafts/${draft.id}`, undefined, 404);
  await req(b, "DELETE", `/writing-drafts/${draft.id}`, undefined, 404);
  const entry = (await req(a, "GET", "/dictionary?query=lively")).entry;
  assert.equal(entry.definition, "Full of activity and energy.");
  assert.equal(typeof entry.phonetic, "string");
  const mark = (
    await req(
      a,
      "POST",
      "/bookmarks",
      { targetType: "word", targetId: "lively" },
      201,
    )
  ).bookmark;
  assert(
    (await req(a, "GET", "/bookmarks")).bookmarks.some(
      (row) => row.id === mark.id,
    ),
  );
  assert.equal((await req(b, "GET", "/bookmarks")).bookmarks.length, 0);
  await req(
    a,
    "GET",
    "/dictionary?query=not-in-the-catalog-73",
    undefined,
    404,
  );
  const job = await req(a, "POST", "/users/me/data-exports", {}, 201);
  const exported = await req(
    a,
    "GET",
    `/users/me/data-exports/${job.exportId}/download`,
  );
  const exportedV1 = exported.user.writingDrafts
    .find((row) => row.id === draft.id)
    .versions.find((row) => row.version === 1);
  assert.deepEqual(exportedV1.selfAssessment.rubric, rubric);
  const wordTool = (await req(a, "GET", "/study-tools/word-map")).tool;
  const restoreSession = (await req(a, "POST", "/practice/sessions", {toolId: "word-map", contentVersion: wordTool.contentVersion, input: {mode: "family"}}, 201)).session;
  await db.query('UPDATE practice_sessions SET "createdAt"=$1 WHERE id=$2', ["2020-01-01T00:00:00Z", restoreSession.id]);
  const listening = (await req(a, "GET", "/study-tools/listening")).tool;
  for (let index = 0; index < 101; index++)
    await req(a, "POST", "/practice/sessions", {toolId: "listening", contentVersion: listening.contentVersion, input: {mode: "pairs", word: "ship", answer: "ship"}}, 201);
  assert(!(await req(a, "GET", "/practice/sessions")).sessions.some(row => row.id === restoreSession.id));
  const restoreQuery = `/practice/sessions?toolId=word-map&mode=family&contentVersion=${wordTool.contentVersion}`;
  assert.equal((await req(a, "GET", restoreQuery)).sessions[0].id, restoreSession.id);
  assert.equal((await req(b, "GET", restoreQuery)).sessions.length, 0);
  for (const query of ["toolId=word-map", "toolId=word-map&mode=missing&contentVersion=1", "toolId=word-map&mode=family&contentVersion=2.5", "toolId=word-map&mode=family&contentVersion=1&contentVersion=2"])
    await req(a, "GET", `/practice/sessions?${query}`, undefined, 400);
  console.log(
    "Writing version binding, companion assessment, create retry, concurrent review, dictionary and export ownership checks passed.",
  );
  return async () => {
    assert.equal((await req(a, "GET", restoreQuery)).sessions[0].id, restoreSession.id);
    const after = (await req(a, "GET", `/writing-drafts/${draft.id}`)).draft;
    assert.equal(after.version, 2);
    assert.deepEqual(after.versions[0].review, guided);
    assert.deepEqual(after.versions[0].selfAssessment.rubric, rubric);
    assert.equal(after.versions[1].review.version, 2);
    assert.equal(after.versions[1].review.source, "self_assessment");
    await req(a, "DELETE", `/writing-drafts/${draft.id}`);
    assert.equal(
      (
        await db.query(
          'SELECT count(*)::int n FROM writing_versions WHERE "draftId"=$1',
          [draft.id],
        )
      ).rows[0].n,
      0,
    );
    console.log(
      "Writing versions/reviews survived backend restart; draft deletion cascaded to its versions.",
    );
  };
}
