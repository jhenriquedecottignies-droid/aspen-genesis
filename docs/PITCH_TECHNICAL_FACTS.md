# ASPEN — technical facts for the pitch (Order 010, updated in Order 011-A)

**Purpose:** a factual base for the commercial narrative, which the founder will write with ChatGPT. Nothing here is market data, traction, customers, revenue or a competitive claim beyond what was verified. Status tags: **IMPLEMENTED** (exists in code) · **TESTED** (covered by tests/validation) · **DEPLOYED** (available in production) · **ROADMAP** (future) · **HYPOTHESIS** (not validated). Versions: production runs commit `db7068b` (ALPHA identity) at https://aspen-genesis.vercel.app since 2026-11-28; engines unchanged since `910665c`.
Honesty rules for the pitch: payments are **simulated**; self-audit is **not** independent audit; prompt injection is **not** eliminated; the evidence trail is tamper-**evident**, not immutable; no security-efficacy percentages exist.

## 1. What ASPEN is (as built)
**ASPEN** = "The Trust Infrastructure for Autonomous Intelligence" (Master Brand). In this MVP two products are functional: **PASSPORT** (Identity & Authority) and **SENTINEL** (Runtime Authorization). SANDBOX, IMMUNE and BLACKBOX are **ROADMAP** only (no screens, no code).

## 2. PASSPORT — what it actually does
| Capability | Status | Detail |
|---|---|---|
| Signed mandates (JWS, EdDSA/Ed25519 via `jose`) with claims: id, subject, issuer, issued/expiry, run, parent, cap, per-transaction limit, review threshold, tools, recipients | IMPLEMENTED · TESTED · DEPLOYED | verified on every request |
| Attenuated delegation (`child ⊆ parent` on scope, limit, budget, expiry); amplification refused with `CHAIN_AMPLIFICATION` | IMPLEMENTED · TESTED (property test with random specs) · DEPLOYED | demo scenario 4, flows F3/F6 |
| Revocation in cascade (revoking an ancestor kills descendants) | IMPLEMENTED · TESTED · DEPLOYED | scenario 7, flow F5 |
| Per-agent credentials = HMAC(secret, run:agent); only the SHA-256 hash is stored; LLMs never see credentials or mandate ids | IMPLEMENTED · TESTED | |
| Proof-of-possession, external IdP, key rotation, real approver identity | **ROADMAP** | credentials are bearer secrets today |

## 3. SENTINEL — what it actually does
| Capability | Status | Detail |
|---|---|---|
| Single gateway (`POST /api/v1/actions`); pure `decide()` → ALLOW / DENY / REVIEW; fail-closed (any error ⇒ DENY) | IMPLEMENTED · TESTED · DEPLOYED | executor is imported only by the gateway and human-review modules |
| Whole-chain verification on each request (signatures, revocation, validity, claim agreement) and **one atomic shared budget** along the delegation chain (chain rows locked in fixed order; DB `CHECK consumed ≤ cap`) | IMPLEMENTED · TESTED (incl. concurrency) · DEPLOYED | demo B: 3 concurrent R$ 4,000 vs R$ 10,000 ⇒ 2 ALLOW, 1 DENY; R$ 8,000 executed, R$ 2,000 preserved |
| Parameter→execution binding (RFC 8785 canonical JSON → SHA-256 digest; the executor refuses different parameters) | IMPLEMENTED · TESTED · DEPLOYED | |
| Idempotency (`UNIQUE(run, agent, key)`): replay not executed twice; same key with other params ⇒ conflict | IMPLEMENTED · TESTED · DEPLOYED | scenario 6 |
| Human authorization of REVIEW operations: digest-bound, single-use, 15-min expiry, full re-validation; approve removes only the review threshold | IMPLEMENTED · TESTED · DEPLOYED | wrong digest ⇒ 409; second approval ⇒ 409; approve after reject ⇒ 409 |
| Hash-chained event trail per session, re-verified on each refresh | IMPLEMENTED · TESTED · DEPLOYED | **tamper-evident within the trust model; not immutable** |
| Simulated executor (DB `CHECK simulated = true`) | IMPLEMENTED · DEPLOYED | no real money can move |
| Rate limits (per IP hash and per session) with 429; LLM budget guard (per session and global, estimated) | IMPLEMENTED · TESTED · DEPLOYED | |
| Real-time detection/containment, sandbox simulations, forensic reconstruction | **ROADMAP** (IMMUNE / SANDBOX / BLACKBOX) | |

## 4. Technology (as built)
Next.js 16.4.6 (App Router) · TypeScript · React 19.3 · PostgreSQL (Neon, us-east-2) · Vercel (iad1) · `jose` · `canonicalize` · `zod` · Tailwind 4 · Geist (OFL) · Vitest + fast-check. LLM: OpenAI `gpt-4.1-mini` through plain REST with a tool loop (`ai`/`@ai-sdk/openai` are installed but not used). One real Procurement Agent and one real Finance Agent; scenario agents are deterministic fixtures, always labeled **REAL LLM / DETERMINISTIC FIXTURE / DETERMINISTIC FALLBACK**. Modular monolith: `src/passport`, `src/sentinel`, `src/executor`, `src/agents`, `src/core`, `src/demo`, `src/ui`.

## 5. Demonstrable differentiators (what a judge can verify in the live demo)
1. **One shared budget across a delegation chain, atomically enforced** (demo B; flow F4). IMPLEMENTED · TESTED · DEPLOYED.
2. **Authority that can only shrink when delegated**, with refusals recorded (scenario 4, F3, F6). IMPLEMENTED · TESTED · DEPLOYED.
3. **Every action decided before it executes; blocked actions create no execution** (demo C verifies 0 → 0 executions). IMPLEMENTED · TESTED · DEPLOYED.
4. **Human approval bound to the exact parameters** and re-validated at approval time. IMPLEMENTED · TESTED · DEPLOYED.
5. **Evidence labeled by origin** (real LLM vs fixture vs fallback) and a downloadable JSON evidence file per session. IMPLEMENTED · DEPLOYED.
6. **HYPOTHESIS (not validated):** that the combination in (1) is uncommon among agent-security products. The 2026-11-27 benchmarking was a desk review of public summaries; gateways, allow/deny, policy engines and signed mandates (for example Google AP2) already exist. Do **not** claim uniqueness or superiority.

## 6. The three protagonist demonstrations
| Demo | Origin | Verified result |
|---|---|---|
| **A — Authority Delegation** | real LLM agents | Procurement asks PASSPORT to delegate; Finance proposes a payment; SENTINEL ALLOW; **R$ 2,000 executed (simulated)**; evidence recorded |
| **B — Blast Radius Control** | deterministic fixtures | 3 concurrent R$ 4,000 on R$ 10,000: 2 ALLOW, 1 DENY (budget); **R$ 8,000 executed, R$ 2,000 preserved** |
| **C — Unauthorized Action Prevention** | deterministic fixture | forbidden tool, unauthorized beneficiary, R$ 48,000 above the R$ 5,000 limit: all DENY; **executions 0 → 0** in the tested scenario |
Also: 8 deterministic scenarios and 7 multi-agent flows (F1–F7, six with real LLMs; F7 is an injected outage with labeled fallback).

## 7. Test and validation results (stated with scope)
- Local regression: **76/76** (includes real-LLM tests when a key is present; 68 pass + 8 skipped without key). Isolated Neon branch run: 76/76 on RC `d2ca41d` (Order 007).
- External validation against the public URL (`scripts/prod-validate.mjs`): **35/35** on 2026-11-28 for commit `db7068b` (and 35/35 on 2026-11-27 for `910665c`).
- UI audit (automated, 4 widths × 6 pages): 0 contrast failures, 0 unnamed controls; focus trap verified. **Not** tested: real devices, screen readers, load, external penetration, independent audit.

## 8. Latency and cost (observed; estimates are estimates)
- Production, from Brazil, 2026-11-28: pages 150–480 ms; deterministic scenarios 0.6–1.1 s (demo B ≈ 1.1 s); real-LLM flows 2.8–7.2 s (demo A 7.2 s); injected-outage fallback ≈ 1.0 s; database seen from Vercel ≈ 13 ms.
- LLM cost is an **estimate from list prices**, not a bill: ≈ US$ 0.0003–0.0011 per flow; the whole external validation ≈ US$ 0.005. The OpenAI invoice was **not** checked. Budget guard: US$ 3 estimated global cap; authorized ceiling US$ 50.

## 9. Known limitations (say them)
Prompt injection not eliminated (in-mandate wrong actions are still possible); demo "human" = session holder (no approver authentication, no separation of duties); bearer credentials; hash chain detects edits, not tail truncation or recomputed rewrite by a DB admin; no load/DoS or external pentest; self-audit only; session retention up to ~48 h; unsalted IP hash is pseudonymous (see `docs/PRIVACY_NOTE.md`); code and logo ownership not yet confirmed (see `docs/IP_ASSET_INVENTORY.md`); one demo's result is replaced when another demo runs (single "last scenario" state in the UI).

## 10. Future (ROADMAP, nothing implemented)
Proof-of-possession and external identity; strong approver authentication and separation of duties; SANDBOX (consequence simulation), IMMUNE (detection/containment), BLACKBOX (forensics); signed/anchored evidence; more agent frameworks; independent audit. Backlog in the vault (`FLIP 02 Backlog`).

## 11. What does NOT exist (do not invent)
No customers, revenue, traction, market sizing, pricing, partnerships or independent validation exist in this repository or its evidence.


---
# Order 011-A update (2026-11-28) — verifiable facts only

## A. Effective production state
- **Production:** https://aspen-genesis.vercel.app serves commit **`db7068b`** (ALPHA identity), deployed 2026-11-28; engines unchanged since `910665c`. External validation of that deployment: **35/35** (2026-11-28).
- **Privacy release candidate `1a6754b`** (branch `dev-order-011a`): **IMPLEMENTED · TESTED (local 79/79; 35/35 end-to-end against the local build) · NOT DEPLOYED** (awaiting founder authorization). It changes only privacy items: retention wording ("records deleted within ~48 h"), a `/privacy` page, a warning on the custom-mission box (text goes to OpenAI), an HMAC-keyed pseudonym for the rate-limit key, and no longer storing the network pseudonym with the session. No migration; no change to PASSPORT, SENTINEL, executor or data model.
- Repository: local only, **not published**; license and ownership **not approved/confirmed**.

## B. Demonstrations re-run in clean sessions on production (sequentially, 2026-11-28)
| Demo | Result | Time |
|---|---|---|
| B (fixtures) | ALLOW, ALLOW, DENY (BUDGET_EXCEEDED); 2 executions, R$ 8,000 executed, R$ 2,000 preserved | 1.17 s |
| C (fixture) | DENY ×3 (TOOL_NOT_ALLOWED, RECIPIENT_NOT_ALLOWED, PER_TX_LIMIT_EXCEEDED); executions 0 → 0 | 1.05 s |
| A (real LLM agents) | delegation ALLOW; R$ 2,000 ALLOW, executed (simulated); 5 LLM calls, est. US$ 0.00075 | 8.82 s |
Recording instructions: `docs/DEMO_RECORDING_GUIDE.md`.

## C. Corrections and cautions about differentiation (from the competitive evidence, partial)
`docs/COMPETITIVE_EVIDENCE_MATRIX.md` (sources, dates, confidence). Facts relevant to wording:
- **Attenuated delegation with signed tokens is documented elsewhere** (Biscuit; IETF individual draft "Attenuating Authorization Tokens for Agentic Delegation Chains", version 02, 26 Oct 2026, not an adopted standard): it is **not** a novelty of ASPEN as a concept. In ASPEN, attenuation is enforced online by PASSPORT and combined with the shared budget below.
- **Deterministic runtime authorization at a gateway is documented** (for example AWS Bedrock AgentCore Policy with Cedar; OPA as an engine): not a differentiator on its own.
- **A budget shared across agents with explicit atomic enforcement was NOT FOUND in the sources reviewed on 2026-11-28** (AgentCore documents session-scoped running-total conditions; its sub-pages were not read; the IETF draft excludes stateful budgets). **NOT FOUND does not mean it does not exist.** Do not claim uniqueness; use "not found in the sources we reviewed".
- Human approval bound to the exact parameters was NOT FOUND in the core documentation reviewed.
- ASPEN has **no** cross-organization trust, identity federation, simulation of exposure (Digital Risk Twin) or detection capability: ROADMAP/HYPOTHESIS only (`Strategic Innovation Backlog V2`, vault).

## D. Status of tests (counts as of this update)
Regression **79/79** on the privacy RC (76 + 3 privacy tests; 68 + 3 without an OpenAI key, with the real-LLM tests skipped); clean-clone reproduction recorded in `docs/REPOSITORY_PUBLICATION_PLAN.md`. UI audit on the new pages: 0 contrast failures, no overflow at 1440 and 390 px.

## E. Still not in this document, by rule
No customers, revenue, traction, TAM, market sizing, pricing, partnerships, independent validation, security-efficacy percentages or commercial script.
