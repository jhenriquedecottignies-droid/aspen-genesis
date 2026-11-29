import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { migrate } from "../src/core/migrate";
import { sha256 } from "../src/core/digest";
import { issueRootMandate, delegate, type MandateSpec } from "../src/passport/mandates";

/**
 * Tests ONLY run against TEST_DATABASE_URL (default: the local docker Postgres). DATABASE_URL is overwritten with the same value so that the
 * route handlers under test use the SAME database as the test client, and so that a DATABASE_URL pointing elsewhere (for example production)
 * can never be touched by the suite.
 */
const TEST_URL = process.env.TEST_DATABASE_URL ?? "postgres://postgres:aspen_local@127.0.0.1:54329/aspen";
process.env.DATABASE_URL = TEST_URL;
export const sql = postgres(TEST_URL, { max: 20, onnotice: () => {} });
export const setup = () => migrate(sql);

export const BRL = (r: number) => r * 100;
export const future = (min = 60) => new Date(Date.now() + min * 60_000);

export async function newRun(agentIds = ["agent-a", "agent-b", "agent-c"]) {
  const run = "run-" + randomUUID();
  const creds: Record<string, string> = {};
  for (const a of agentIds) {
    creds[a] = "cred-" + randomUUID();
    await sql`INSERT INTO agents (id, run_id, display_name, credential_hash) VALUES (${a}, ${run}, ${a}, ${sha256(creds[a])})`;
  }
  return { run, creds };
}

export const rootSpec = (over: Partial<MandateSpec> = {}): MandateSpec => ({
  agent_id: "agent-a", cap_cents: BRL(10000), per_tx_cents: BRL(5000), review_above_cents: BRL(4500),
  tools: ["payments.transfer"], recipients: ["supplier-1", "supplier-2"], expires_at: future(), ...over,
});

export async function scenario() {
  const { run, creds } = await newRun();
  const root = await issueRootMandate(sql, run, rootSpec());
  const kids = [];
  for (const a of ["agent-a", "agent-b", "agent-c"]) kids.push(await delegate(sql, root.id, rootSpec({ agent_id: a, expires_at: root.expires_at })));
  return { run, creds, root, kids };
}

export const act = (mandate_id: string, amountBRL: number, over: Record<string, unknown> = {}) => ({
  mandate_id, tool: "payments.transfer", operation: "transfer",
  params: { recipient_id: "supplier-1", amount_cents: BRL(amountBRL), currency: "BRL", reference: "PO-1" },
  idempotency_key: "idem-" + randomUUID(), ...over,
});

/** Admin-capability cookie header for a session (what the creating browser holds). */
import { adminCookieName, adminToken } from "../src/core/admin";
export const adminCookie = (run: string) => `${adminCookieName(run)}=${adminToken(run)}`;
export const adminHeaders = (run: string, extra: Record<string, string> = {}) => ({ "content-type": "application/json", cookie: adminCookie(run), ...extra });
