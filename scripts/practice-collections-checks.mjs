import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  TERMS_VERSION,
  PRIVACY_VERSION,
} from "../backend/src/features/identity/legal.ts";

export async function checkPracticeCollections({ call, db }) {
  const register = () =>
    call(
      null,
      "POST",
      "/api/auth/register",
      {
        email: `practice-${randomUUID()}@example.invalid`,
        password: "AcceptanceOnly42!",
        displayName: "Practice acceptance",
        termsVersion: TERMS_VERSION,
        privacyVersion: PRIVACY_VERSION,
      },
      201,
    );
  const a = await register(),
    b = await register();
  const req = (who, method, path, body, expected) =>
    call(who.token, method, `/api${path}`, body, expected);
  const { set } = await req(
    a,
    "POST",
    "/vocabulary/sets",
    { name: "Unicode import" },
    201,
  );
  const mapping = { front: "front", back: "back", tag: "tag" };
  const rows = [
    { front: "café, sữa", back: "coffee with milk", tag: "Đồ uống" },
    { front: "旅", back: "journey", tag: "travel" },
  ];
  const intent = {
    destinationSetId: set.id,
    mapping,
    rows,
    clientMutationId: randomUUID(),
  };
  const results = await Promise.all([
    req(a, "POST", "/vocabulary/import", intent, 201),
    req(a, "POST", "/vocabulary/import", intent, 201),
  ]);
  assert.equal(results[0].importedCount, 2);
  assert.equal(
    (await req(a, "GET", `/vocabulary/sets/${set.id}`)).cards.length,
    2,
  );
  assert.deepEqual(
    results[0].cards.map((card) => card.id).sort(),
    results[1].cards.map((card) => card.id).sort(),
  );
  await req(
    a,
    "POST",
    "/vocabulary/import",
    { ...intent, rows: rows.slice(0, 1) },
    409,
  );
  await req(b, "POST", "/vocabulary/import", intent, 404);
  await req(
    a,
    "POST",
    "/vocabulary/import",
    { ...intent, clientMutationId: "bad" },
    400,
  );
  const card = results[0].cards[0];
  const { item } = await req(
    a,
    "POST",
    "/practice/review-items",
    { front: card.front, back: card.back },
    201,
  );
  await req(a, "PATCH", `/vocabulary/cards/${card.id}`, {
    front: "Edited original",
  });
  assert.equal(
    (await req(a, "GET", `/practice/review-items/${item.id}`)).item.front,
    card.front,
  );
  const rating = { correct: true, clientMutationId: randomUUID() };
  const rated = await Promise.all([
    req(a, "POST", `/practice/review-items/${item.id}/answers`, rating, 201),
    req(a, "POST", `/practice/review-items/${item.id}/answers`, rating, 201),
  ]);
  assert.equal(rated[0].nextReviewAt, rated[1].nextReviewAt);
  assert.equal(
    (
      await db.query(
        'SELECT count(*)::int n FROM review_outcomes WHERE "itemId"=$1',
        [item.id],
      )
    ).rows[0].n,
    1,
  );
  await req(
    a,
    "POST",
    `/practice/review-items/${item.id}/answers`,
    { ...rating, correct: false },
    409,
  );
  await req(
    b,
    "POST",
    `/practice/review-items/${item.id}/answers`,
    rating,
    404,
  );
  assert(
    !(await req(a, "GET", "/practice/review-items")).items.some(
      (row) => row.id === item.id,
    ),
  );
  let saved = (
    await req(a, "GET", "/practice/review-items?includeScheduled=true")
  ).items.find((row) => row.id === item.id);
  assert.equal(saved.recall.attempts, 1);
  assert.equal(saved.recall.lastCorrect, true);
  for (let i = 0; i < 2; i++)
    await req(
      a,
      "POST",
      `/practice/review-items/${item.id}/answers`,
      { correct: true, clientMutationId: randomUUID() },
      201,
    );
  saved = (
    await req(a, "GET", "/practice/review-items?includeScheduled=true")
  ).items.find((row) => row.id === item.id);
  assert.equal(saved.recall.rememberedStreak, 3);
  await req(
    a,
    "POST",
    `/practice/review-items/${item.id}/answers`,
    { correct: false, clientMutationId: randomUUID() },
    201,
  );
  saved = (
    await req(a, "GET", "/practice/review-items?includeScheduled=true")
  ).items.find((row) => row.id === item.id);
  assert.equal(saved.recall.rememberedStreak, 0);
  assert.equal(saved.recall.attempts, 4);
  await req(a, "DELETE", `/vocabulary/cards/${card.id}`);
  await req(a, "POST", "/vocabulary/import", intent, 201);
  assert.equal(
    (await req(a, "GET", `/vocabulary/sets/${set.id}`)).cards.length,
    1,
    "Retry must not resurrect a deliberately deleted card",
  );
  await req(
    a,
    "POST",
    "/vocabulary/import",
    { ...intent, clientMutationId: randomUUID() },
    201,
  );
  assert.equal(
    (await req(a, "GET", `/vocabulary/sets/${set.id}`)).cards.length,
    3,
    "A fresh explicit import can create another copy",
  );
  assert.equal(
    (await req(b, "GET", "/practice/review-items?includeScheduled=true")).items
      .length,
    0,
  );
  console.log(
    "Practice collections: concurrent retry, conflict, two-owner isolation, real recall and independent copy checks passed.",
  );
  return async () => {
    const after = (
      await req(a, "GET", "/practice/review-items?includeScheduled=true")
    ).items.find((row) => row.id === item.id);
    assert.equal(after.recall.attempts, 4);
    assert.equal(after.nextReviewAt, saved.nextReviewAt);
    await req(a, "POST", "/vocabulary/import", intent, 201);
    assert.equal(
      (await req(a, "GET", `/vocabulary/sets/${set.id}`)).cards.length,
      3,
    );
    console.log(
      "Practice schedules and import retry intent survived backend restart.",
    );
  };
}
