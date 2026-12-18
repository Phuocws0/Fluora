import { createHash } from "node:crypto";
import type { RequestHandler } from "express";

/** Single-instance test deployment. Never trust a caller-supplied forwarding header. */
export function createAuthRateLimit(windowMs = 15 * 60 * 1000, peerLimit = 300, accountLimit = 20): RequestHandler {
  const buckets = new Map<string, { count: number; until: number }>();
  return (request, response, next) => {
    if (request.method !== "POST") return next();
    const now = Date.now();
    for (const [key, bucket] of buckets) if (bucket.until <= now) buckets.delete(key);
    const peer = `peer:${request.socket.remoteAddress ?? "unknown"}`;
    const email = typeof request.body?.email === "string" ? request.body.email.trim().toLowerCase() : "";
    const keys: [string, number][] = [[peer, peerLimit]];
    if (email) keys.push([`account:${createHash("sha256").update(email).digest("hex")}`, accountLimit]);
    for (const [key, limit] of keys) {
      const bucket = buckets.get(key);
      if ((bucket && bucket.count >= limit) || (!bucket && buckets.size >= 10000)) {
        response.setHeader("Retry-After", Math.max(1, Math.ceil(((bucket?.until ?? now + windowMs) - now) / 1000)));
        response.status(429).json({error: {code: "RATE_LIMITED", message: "Too many authentication requests. Please try again later."}});
        return;
      }
    }
    for (const [key] of keys) {
      const bucket = buckets.get(key) ?? {count: 0, until: now + windowMs};
      bucket.count++;
      buckets.set(key, bucket);
    }
    next();
  };
}
