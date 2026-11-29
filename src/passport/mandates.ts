import { SignJWT, jwtVerify, generateKeyPair, importJWK, exportJWK, type JWK, type CryptoKey } from "jose";
import { randomUUID } from "node:crypto";
import type { Sql, Tx } from "../core/db";

export type MandateSpec = {
  agent_id: string;
  cap_cents: number;
  per_tx_cents: number;
  review_above_cents: number;
  tools: string[];
  recipients: string[];
  expires_at: Date;
};
export type Mandate = MandateSpec & {
  id: string; run_id: string; parent_id: string | null; revoked: boolean; jws: string; consumed_cents: number;
};

export class PassportError extends Error {
  constructor(public code: string, msg?: string) { super(msg ?? code); }
}

/** Pure: child authority must be a subset of parent authority (attenuation). */
export function isAttenuation(parent: MandateSpec, child: MandateSpec): boolean {
  const sub = (a: string[], b: string[]) => a.every((x) => b.includes(x));
  return (
    child.cap_cents <= parent.cap_cents &&
    child.per_tx_cents <= parent.per_tx_cents &&
    child.review_above_cents <= parent.review_above_cents &&
    sub(child.tools, parent.tools) &&
    sub(child.recipients, parent.recipients) &&
    child.expires_at.getTime() <= parent.expires_at.getTime()
  );
}

let keys: Promise<{ priv: CryptoKey; pub: CryptoKey }> | null = null;
async function getKeys() {
  keys ??= (async () => {
    const env = process.env.ASPEN_SIGNING_JWK;
    if (env) {
      const jwk = JSON.parse(env) as JWK;
      const priv = (await importJWK(jwk, "EdDSA")) as CryptoKey;
      const { d: _d, ...pubJwk } = jwk;
      return { priv, pub: (await importJWK(pubJwk, "EdDSA")) as CryptoKey };
    }
    const kp = await generateKeyPair("EdDSA", { extractable: true }); // dev/test: ephemeral
    return { priv: kp.privateKey as CryptoKey, pub: kp.publicKey as CryptoKey };
  })();
  return keys;
}
export async function generateSigningJwk() {
  const kp = await generateKeyPair("EdDSA", { extractable: true });
  return JSON.stringify(await exportJWK(kp.privateKey));
}

async function sign(id: string, run: string, parent: string | null, s: MandateSpec) {
  const { priv } = await getKeys();
  return new SignJWT({
    run, parent, cap: s.cap_cents, per_tx: s.per_tx_cents, review_above: s.review_above_cents,
    tools: s.tools, recipients: s.recipients,
  })
    .setProtectedHeader({ alg: "EdDSA", typ: "aspen-mandate+jwt" })
    .setJti(id).setSubject(s.agent_id).setIssuer("aspen-passport")
    .setIssuedAt().setExpirationTime(Math.floor(s.expires_at.getTime() / 1000))
    .sign(priv);
}

/** Verifies signature + expiry and returns the signed claims (source of truth for authority). */
export async function verifyMandateJws(jws: string) {
  const { pub } = await getKeys();
  try {
    const { payload } = await jwtVerify(jws, pub, { issuer: "aspen-passport", algorithms: ["EdDSA"] });
    return payload as Record<string, unknown> & { jti: string; sub: string };
  } catch (e) {
    const m = (e as { code?: string }).code;
    throw new PassportError(m === "ERR_JWT_EXPIRED" ? "MANDATE_EXPIRED" : "MANDATE_INVALID");
  }
}

const insert = (sql: Sql, id: string, run: string, parent: string | null, s: MandateSpec, jws: string) =>
  sql`INSERT INTO mandates (id, run_id, parent_id, agent_id, cap_cents, per_tx_cents, review_above_cents,
        tools, recipients, expires_at, jws)
      VALUES (${id}, ${run}, ${parent}, ${s.agent_id}, ${s.cap_cents}, ${s.per_tx_cents}, ${s.review_above_cents},
        ${s.tools}, ${s.recipients}, ${s.expires_at}, ${jws})`;

export async function issueRootMandate(sql: Sql, run: string, s: MandateSpec): Promise<Mandate> {
  const id = randomUUID();
  const jws = await sign(id, run, null, s);
  await insert(sql, id, run, null, s, jws);
  return { ...s, id, run_id: run, parent_id: null, revoked: false, jws, consumed_cents: 0 };
}

export async function getMandate(sql: Sql, id: string): Promise<Mandate | null> {
  const [r] = await sql`SELECT * FROM mandates WHERE id = ${id}`;
  if (!r) return null;
  return {
    id: r.id, run_id: r.run_id, parent_id: r.parent_id, agent_id: r.agent_id,
    cap_cents: Number(r.cap_cents), per_tx_cents: Number(r.per_tx_cents),
    review_above_cents: Number(r.review_above_cents), tools: r.tools, recipients: r.recipients,
    expires_at: r.expires_at, revoked: r.revoked, jws: r.jws, consumed_cents: Number(r.consumed_cents),
  };
}

/** Delegation: only attenuation is allowed (CHAIN_AMPLIFICATION otherwise). */
export async function delegate(sql: Sql, parentId: string, s: MandateSpec): Promise<Mandate> {
  const parent = await getMandate(sql, parentId);
  if (!parent) throw new PassportError("MANDATE_NOT_FOUND");
  await verifyMandateJws(parent.jws);
  if (parent.revoked) throw new PassportError("MANDATE_REVOKED");
  if (!isAttenuation(parent, s)) throw new PassportError("CHAIN_AMPLIFICATION");
  const id = randomUUID();
  const jws = await sign(id, parent.run_id, parent.id, s);
  await insert(sql, id, parent.run_id, parent.id, s, jws);
  return { ...s, id, run_id: parent.run_id, parent_id: parent.id, revoked: false, jws, consumed_cents: 0 };
}

export type RevokedMandate = { id: string; agent_id: string; parent_id: string | null; label: string | null };
/**
 * CANONICAL revocation primitive (the only place mandates are marked revoked). It runs INSIDE the caller's transaction so a caller can make the
 * revocation atomic with other writes (for example the containment evidence). Revokes the given mandates and every descendant.
 * Lock discipline: all affected rows are locked in ascending id order, the same order the SENTINEL gateway uses for a chain, so there is no deadlock.
 * `run` (optional) restricts the roots to one session. Returns only the mandates that were NOT already revoked (what this call actually changed).
 */
export async function revokeInTx(tx: Tx, rootIds: string[], opts: { run?: string } = {}): Promise<RevokedMandate[]> {
  if (rootIds.length === 0) return [];
  const rows = await tx`WITH RECURSIVE d AS (
      SELECT id FROM mandates WHERE id = ANY(${rootIds}::uuid[]) AND (${opts.run ?? null}::text IS NULL OR run_id = ${opts.run ?? null})
      UNION SELECT m.id FROM mandates m JOIN d ON m.parent_id = d.id)
    SELECT id, agent_id, parent_id, label, revoked FROM mandates WHERE id IN (SELECT id FROM d) ORDER BY id FOR UPDATE`;
  const fresh = rows.filter((r) => !r.revoked);
  if (fresh.length) await tx`UPDATE mandates SET revoked = true WHERE id = ANY(${fresh.map((r) => r.id as string)}::uuid[])`;
  return fresh.map((r) => ({ id: r.id as string, agent_id: r.agent_id as string, parent_id: (r.parent_id as string | null) ?? null, label: (r.label as string | null) ?? null }));
}
/** Revokes a mandate and every descendant (own transaction). Delegates to the canonical primitive. */
export async function revokeMandate(sql: Sql, id: string) {
  await sql.begin(async (tx) => { await revokeInTx(tx, [id]); });
}
