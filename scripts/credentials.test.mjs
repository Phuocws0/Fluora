import assert from "node:assert/strict";
import test from "node:test";
import { generateToken, hashPassword, hashToken, verifyPassword } from "../backend/src/features/identity/credentials.ts";

test("hashPassword and verifyPassword support valid passwords and NFKC normalization", async () => {
  const stored = await hashPassword("fluora-pass-2026");
  assert.equal(stored.split("$").length, 6);
  assert.equal(await verifyPassword("fluora-pass-2026", stored), true);
  assert.equal(await verifyPassword("wrong-password", stored), false);

  const composed = await hashPassword("caf\u00e9");
  assert.equal(await verifyPassword("cafe\u0301", composed), true);
});

test("verifyPassword rejects malformed stored hashes safely", async () => {
  for (const invalid of [
    "",
    "invalid",
    "scrypt$16384$8$1$salt$key$extra",
    "bcrypt$16384$8$1$salt$key",
    "scrypt$1$8$1$c2FsdA$a2V5",
    "scrypt$16384$8$1$$a2V5",
    "scrypt$16384$8$1$c2FsdA$",
  ]) {
    assert.equal(await verifyPassword("anything", invalid), false);
  }
});

test("generateToken and hashToken produce distinct opaque tokens and SHA-256 digests", () => {
  const a = generateToken();
  const b = generateToken();
  assert.notEqual(a, b);
  assert.match(hashToken(a), /^[0-9a-f]{64}$/);
  assert.equal(hashToken(a), hashToken(a));
});
