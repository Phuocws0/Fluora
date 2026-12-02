import assert from "node:assert/strict";
import { test } from "node:test";

const { readNullableHttpUrl } = await import("../backend/dist/http/validation.js");
test("avatar URL validation accepts http/https references and clear/omitted values", () => {
  assert.equal(readNullableHttpUrl({ avatarUrl: "https://example.com/a.png" }, "avatarUrl", 500), "https://example.com/a.png");
  assert.equal(readNullableHttpUrl({ avatarUrl: "http://example.com/a.png" }, "avatarUrl", 500), "http://example.com/a.png");
  assert.equal(readNullableHttpUrl({ avatarUrl: null }, "avatarUrl", 500), null);
  assert.equal(readNullableHttpUrl({ avatarUrl: "" }, "avatarUrl", 500), null);
  assert.equal(readNullableHttpUrl({ avatarUrl: undefined }, "avatarUrl", 500), undefined);
});

test("avatar URL validation rejects unsafe schemes, control characters, and oversized values", () => {
  const bad = [
    "javascript:alert(1)",
    "data:image/png;base64,AAAA",
    "ftp://example.com/a.png",
    "https://example.com/\na.png",
    "https://example.com/\u0000",
    "\nhttps://example.com/avatar.png",
    "https://example.com/avatar.png\t",
    `https://example.com/${"a".repeat(600)}`,
  ];
  for (const value of bad) {
    assert.throws(() => readNullableHttpUrl({ avatarUrl: value }, "avatarUrl", 500), `expected rejection for ${JSON.stringify(value)}`);
  }
});
