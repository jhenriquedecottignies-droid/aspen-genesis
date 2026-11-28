import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createHash } from "node:crypto";
import { sql, setup } from "./helpers";
import { createSession } from "../src/core/session";
import { ipHash } from "../src/core/http";

process.env.DATABASE_URL ??= process.env.TEST_DATABASE_URL ?? "postgres://postgres:aspen_local@127.0.0.1:54329/aspen";
beforeAll(setup);
afterAll(() => sql.end());

const req = (ip: string) => new Request("http://x/", { headers: { "x-forwarded-for": ip } });

describe("PRIVACY (Order 011-A)", () => {
  it("the IP pseudonym is a keyed HMAC: not the old unsalted SHA-256, stable per key, different per key, different per IP", () => {
    const keep = [process.env.ASPEN_IP_HMAC_SECRET, process.env.ASPEN_CRED_SECRET];
    try {
      process.env.ASPEN_IP_HMAC_SECRET = "k1-" + "x".repeat(32);
      const a = ipHash(req("203.0.113.7"));
      expect(a).toMatch(/^[0-9a-f]{24}$/);
      expect(a).toBe(ipHash(req("203.0.113.7")));                       // stable: rate limiting still works
      expect(a).not.toBe(ipHash(req("203.0.113.8")));                   // distinguishes clients
      const oldUnsalted = createHash("sha256").update("ip:203.0.113.7").digest("hex").slice(0, 24);
      expect(a).not.toBe(oldUnsalted);                                  // not enumerable without the secret
      process.env.ASPEN_IP_HMAC_SECRET = "k2-" + "y".repeat(32);
      expect(ipHash(req("203.0.113.7"))).not.toBe(a);                   // rotation changes the pseudonym
    } finally { process.env.ASPEN_IP_HMAC_SECRET = keep[0]; if (keep[0] === undefined) delete process.env.ASPEN_IP_HMAC_SECRET; process.env.ASPEN_CRED_SECRET = keep[1]; if (keep[1] === undefined) delete process.env.ASPEN_CRED_SECRET; }
  });
  it("derives the key from ASPEN_CRED_SECRET when no dedicated secret exists, and never embeds the raw IP", () => {
    const keep = [process.env.ASPEN_IP_HMAC_SECRET, process.env.ASPEN_CRED_SECRET];
    try {
      delete process.env.ASPEN_IP_HMAC_SECRET; process.env.ASPEN_CRED_SECRET = "c-" + "z".repeat(32);
      const h = ipHash(req("198.51.100.20, 10.0.0.1"));
      expect(h).toBe(ipHash(req("198.51.100.20")));                    // first hop only, as before
      expect(h).not.toContain("198");
    } finally { if (keep[0] !== undefined) process.env.ASPEN_IP_HMAC_SECRET = keep[0]; if (keep[1] === undefined) delete process.env.ASPEN_CRED_SECRET; else process.env.ASPEN_CRED_SECRET = keep[1]; }
  });
  it("a new session stores NO network identifier (runs.ip_hash stays NULL)", async () => {
    const run = await createSession(sql);
    const [r] = await sql`SELECT ip_hash FROM runs WHERE id = ${run}`;
    expect(r.ip_hash).toBeNull();
  });
});
