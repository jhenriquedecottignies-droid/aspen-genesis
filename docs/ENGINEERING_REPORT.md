# ASPEN Genesis — Engineering report (2026-11-27/28)

> **Status of evidence.** Everything below comes from this repository's own tests and from external checks run by the same team with the same tooling. It is a **self-audit, not an independent audit or penetration test.** Passing tests are evidence, not a guarantee. Estimates are labeled as estimates; measurements as measurements.

## 1. What is actually implemented
A modular monolith (Next.js 16, TypeScript, PostgreSQL via `postgres`, Vercel + Neon). Two products of the ASPEN vision are functional: **PASSPORT** (identity and delegated authority) and **SENTINEL** (execution firewall). SANDBOX, IMMUNE and BLACKBOX are **not implemented** and have no screens. The payment executor is **simulated**; no real money can move (database `CHECK (simulated = true)` + static test: the only outbound network call in the source is the OpenAI chat endpoint).

```
Human authority → PASSPORT root mandate → Procurement Agent (real LLM)
  → PASSPORT delegation (child ⊆ parent) → Finance Agent (real LLM)
  → SENTINEL gateway (POST /api/v1/actions) → decide() → atomic chain ledger → simulated executor → hash-chained evidence
```
Modules: `src/passport` (mandates, delegation, revocation) · `src/sentinel` (pure `decide()`, `gateway`, `chain`, `review`) · `src/executor` · `src/agents` (`llm` tool loop, `flow` orchestration, legacy `procurement`) · `src/demo` (8 deterministic scenarios) · `src/core` (db, session, events, rate limit, cleanup) · `src/ui` (design system, console).

## 2. Identity and authorization flow
1. A session creates isolated agents; each agent has a credential derived as `HMAC(server_secret, session:agent)`; only its **SHA-256 hash** is stored (bearer secret; no proof-of-possession).
2. A request carries the agent credential and a mandate id. SENTINEL: authenticate → validate schema (strict zod) → load the mandate chain → verify **every** mandate → `decide()` → debit → execute → log.
3. Authority is read from the **signed claims** (tools, recipients, per-transaction limit, review threshold, cap), not from mutable DB columns.
4. Fail-closed: any internal error ⇒ DENY and nothing executes. The executor has no HTTP route and is imported only by the two SENTINEL paths (gateway, human review) — asserted by a test.

## 3. Cryptographic chain
- Mandates are JWS, `alg=EdDSA` (Ed25519, `jose`); claims: `jti, sub (agent), iss, iat, exp, run, parent, cap, per_tx, review_above, tools, recipients`. Signing key from `ASPEN_SIGNING_JWK` (Vercel sensitive variable).
- On every request the gateway verifies the signature and expiry of the leaf **and all ancestors**, checks that signed `jti/sub/parent/cap` agree with the DB row, and uses the **signed cap** for the budget (`MANDATE_INTEGRITY` on mismatch). Tested by editing an ancestor's cap and re-parenting a mandate in the DB.
- Parameter binding: RFC 8785 canonical JSON → SHA-256 digest of `{mandate, tool, operation, params}`; the executor recomputes it and refuses different parameters.
- Evidence trail: per-session hash chain (`hash = SHA-256(JCS({prev, event}))`), re-verified on every state refresh. **It detects edits to stored events within the trust model. It is not an immutable ledger:** truncating the tail, or rewriting with recomputed hashes by someone with DB write access, would not be detected (no external anchor / HMAC).

## 4. Delegation of authority
`delegate(parent, child)` succeeds only if the child is a subset of the parent: cap, per-transaction limit, review threshold, tools, recipients and expiry. Otherwise `CHAIN_AMPLIFICATION`. The LLM can only *ask* (`request_delegation` tool); the orchestrator calls PASSPORT, which decides. Property test over random specs (500 cases) plus integration tests.

## 5. Concurrency control
Per action, one transaction locks the whole mandate chain with `SELECT … FOR UPDATE ORDER BY id` (same order in the gateway, revocation and human approval ⇒ no deadlocks), verifies, then debits all ancestors; `CHECK (consumed ≤ cap)` is a second barrier. Idempotency: `UNIQUE(run, agent, key)`. Advisory locks serialize the event hash chain and the LLM-budget reservation. Evidence: 30 concurrent requests ⇒ exactly 10 executed; 10 same-key requests ⇒ 1 execution; revoke-vs-execute and approve-vs-revoke races consistent (ledger = executions); 20 concurrent sessions vs. LLM cap ⇒ exactly the reservations that fit.

## 6. Human authorization (REVIEW)
Held operations (amount above the review threshold) store their parameters and digest. Approval must present the exact digest, is single-use (`reviews.action_id` PK + status transition under locks), expires after 15 min, and **re-validates** identity, chain signatures, revocation, expiry, scope, per-transaction limit and shared budget with the same code as the gateway; it disables only the review-threshold rule and can never widen authority. **Limitation:** in the public no-login demo the "human" is whoever holds the session link; there is no strong approver authentication or separation of duties.

## 7. Threat model (summary)
| Threat | Mitigation | Evidence |
|---|---|---|
| Forged/tampered mandate | EdDSA verification of the whole chain; signed-claim agreement | T02, F6 tests |
| Authority amplification by delegation | attenuation check in PASSPORT | T05, property test, flows F3/F6 |
| Shared-budget overspend (blast radius) | atomic chain ledger + DB CHECK | T10, T11, demo B, flow F4 |
| Race with revocation | ordered locks | race tests (executions and approvals) |
| Duplicate execution / replay | idempotency key + digest | T12, T24, scenario 6 |
| Parameter swap after authorization | digest bound to execution; approval digest | T13, review tests |
| LLM issues credentials / picks mandate / executes | tools expose no such fields; server injects; executor unreachable | flow tests incl. request-body scan |
| Prompt injection | does **not** elevate authority; **cannot** prevent unwanted actions inside the mandate | flow F6; stated limitation |
| Cross-session access | per-session credentials and `run_id` scoping | T17, external validation |
| Public abuse / LLM cost | rate limits (IP/session), atomic LLM reservation, global cap | audit tests; external RATE check |
| Secret exposure | sensitive env vars; scans of tracked files, git history, build, vault | T18 + scans (0 hits) |
| Real payment | DB CHECK + static test | migration 004 tests |

## 8. Test results
- **76/76 local** (Postgres 16) and **76/76 on an isolated Neon branch in one uninterrupted run**, including 7 real-LLM scenarios (commit `d2ca41d`; later UX/brand commit re-ran 76/76 locally). Matrix T01–T26: `docs/TEST_MATRIX.md`.
- **Release rehearsal on a restored copy of production data:** new app 76/76; previous public app 44/44 on the migrated schema (rollback-compatible).
- **Production external validation** on the deployed release (`910665c`): `scripts/prod-validate.mjs` — **35 checks on the public URL, 35 passed** (7 pages; demos A, B, C; scenarios 1,2,4,6,7,8; the 7 multi-agent flows with real LLMs, F7 = injected outage; human approve/reject/replay/wrong digest; invalid/no credentials; session isolation; unknown session; rate limit). Two honest notes: (1) the first run showed one failure caused by the **per-session LLM cap (24)** after five flows in one session — the cap worked and the fallback was labeled, but it is a usability limit, so the cap was raised to 40 via env var; (2) one flow-7 attempt hit the **per-IP rate limit (429)** and was re-run successfully. Saved JSON: evidence package `prod-validation.json`. Destructive checks (tampering with stored data) are covered by the test suite and were **not** run on production.

## 9. Known limitations
Prompt injection not eliminated (unwanted action inside granted permissions remains possible); hash trail not immutable; demo approver is the session holder; agent credentials are bearer secrets; session id is a capability (64 random bits); no load/DoS test; no external pentest; mobile checked by width emulation, not on devices; screen readers not tested; transitive dependency licenses not audited; `ai` and `@ai-sdk/openai` are installed but **not used** by the code (the LLM loop calls the OpenAI REST endpoint directly).

## 10. Latencies (measured unless noted)
From a Mac in Brazil to the public URL (includes Brazil↔US network): pages 320–470 ms; deterministic scenarios 0.6–1.2 s; multi-agent flows with real LLMs 2.3–8.7 s (2–7 model calls). Database round-trip as seen from Vercel (`/api/health`): 11–16 ms. Remote test suite against Neon from Brazil is slow (~25 min) because of network latency, not production behavior.

## 11. Costs (ESTIMATES from list prices, not invoices)
Per multi-agent flow ≈ US$ 0.0003–0.0011. All development and validation LLM use totals roughly ≤ US$ 0.10 (includes simulated test calls). **OpenAI invoice not checked.** Neon and Vercel: free plans. Authorized ceiling: US$ 50.

## 12. External dependencies
Next.js 16.4.6, React 19.3.0, `postgres` 4.1.1 (Unlicense), `zod` 4.6.7, `jose` 6.2.18, `canonicalize` 5.1.0, `ai` 7.0.183 and `@ai-sdk/openai` 4.0.125 (unused), Tailwind 4, Vitest, fast-check, tsx. Services: Vercel (hosting), Neon (Postgres 18), OpenAI (`gpt-4.1-mini`). See `THIRD_PARTY_NOTICES.md`.

## 13. Install
See README: Postgres 16+, `pnpm install`, `pnpm migrate`, env vars from `.env.example`, `pnpm dev`, `pnpm test`.

## 14. Rollback
Application first (`vercel rollback`, or redeploy the previous deployment id); the schema is a backward-compatible superset, so no schema rollback is needed. Do **not** restore the database wholesale (it would delete legitimate records created after migration); restore from the logical dump into a *new* Neon branch only if corruption is suspected. Details and rehearsal evidence: `docs/PROMOTION_PLAN.md`. Deployments: previous public app `aspen-genesis-23eoz6qii` (commit `f6cae3a`); release `5c6544e` then `910665c` (current).
