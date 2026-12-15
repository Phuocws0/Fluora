import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createAuthRateLimit } from "../backend/src/http/auth-rate-limit.ts";

async function withServer(limiter, run) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", limiter);
  app.post("/api/auth/login", (_req, res) => res.json({ok: true}));
  app.get("/health", (_req, res) => res.json({status: "ok"}));
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await run(base); } finally { await new Promise(resolve => server.close(resolve)); }
}
const login = (base, email, ip = "1.2.3.4") => fetch(`${base}/api/auth/login`, {
  method: "POST", headers: {"Content-Type": "application/json", "X-Forwarded-For": ip}, body: JSON.stringify({email}),
});
test("auth throttles normalized accounts across endpoints without blocking health or another account", async () => {
  await withServer(createAuthRateLimit(60000, 100, 2), async base => {
    assert.equal((await login(base, "Test@Example.com")).status, 200);
    assert.equal((await login(base, " test@example.com ")).status, 200);
    const blocked = await login(base, "test@example.com", "8.8.8.8");
    assert.equal(blocked.status, 429);
    assert.equal((await blocked.json()).error.code, "RATE_LIMITED");
    assert.ok(Number(blocked.headers.get("Retry-After")) > 0);
    assert.equal((await login(base, "other@example.com")).status, 200);
    assert.equal((await fetch(`${base}/health`)).status, 200);
  });
});
test("forged forwarding headers cannot bypass the peer cap; expired windows recover", async () => {
  await withServer(createAuthRateLimit(80, 1, 10), async base => {
    assert.equal((await login(base, "a@example.com")).status, 200);
    assert.equal((await login(base, "b@example.com", "8.8.8.8")).status, 429);
    await new Promise(resolve => setTimeout(resolve, 100));
    assert.equal((await login(base, "b@example.com")).status, 200);
  });
});
