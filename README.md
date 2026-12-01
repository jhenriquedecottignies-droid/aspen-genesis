# ASPEN — Autonomy & Governance

**The Trust Infrastructure for Autonomous Intelligence.** &nbsp; *Build autonomy. Preserve control.*

AUTONOMY · GOVERNANCE

Live demo (no login, **simulated payments**): **https://aspen-genesis.vercel.app**

> **Note on versions:** at submission time the public demo runs the previously released build (`36a6587`). This repository also contains the later Digital Risk Twin V0.1 (`/twin`) and the Getting Started page (`/start`), which are **not** deployed on the public demo; run the repository locally to see them (section 11).

ASPEN gives autonomous AI agents an identity, a bounded authority and an accountable record. This repository is **ASPEN Genesis (integrated edition)**: five products on one shared core. **PASSPORT** (identity and authority) and **SENTINEL** (runtime authorization) are the deepest; **SANDBOX** (adversarial testing), **IMMUNE** (detection and supervised containment) and **BLACKBOX** (evidence and forensic reconstruction) are first functional versions (v0.1) built on the same mandates, events and sessions.

> Evaluation prototype. Payments are simulated: no real money moves. Not a production-ready system for critical environments.

**Status labels used below:** `IMPLEMENTED` exists in code · `TESTED` covered by automated tests or the external validation script · `DEPLOYED` available in the live demo · `ROADMAP` not built.

---

## 1. The problem

Agents that can spend money or call tools are usually guarded by per-request limits. Three agents can each stay under a R$ 5,000 limit and still spend R$ 12,000 of a R$ 10,000 authority; delegation can quietly widen what an agent is allowed to do; and a human approval that is not tied to the exact action can be reused for another one.

## 2. The solution

Authority starts with a human, is issued as a signed **mandate**, can only **shrink** when delegated, and is **conserved** across the whole delegation chain through one shared budget. Every action an agent proposes crosses a **gateway** that answers `ALLOW`, `DENY` or `REVIEW` *before* anything executes, and every outcome is recorded in a hash-chained trail.

## 3. PASSPORT — identity & authority

| Capability | Status |
|---|---|
| Signed mandates (JWS, EdDSA/Ed25519) with scope, per-transaction limit, review threshold, budget and expiry | IMPLEMENTED · TESTED · DEPLOYED |
| Attenuated delegation: a child mandate can never exceed its parent (`CHAIN_AMPLIFICATION` otherwise) | IMPLEMENTED · TESTED (property test) · DEPLOYED |
| Revocation: revoking an ancestor invalidates its descendants | IMPLEMENTED · TESTED · DEPLOYED |
| Per-agent credentials (HMAC-derived; only a hash is stored); the LLMs never see credentials or mandate ids | IMPLEMENTED · TESTED |
| Proof-of-possession, external identity providers | ROADMAP |

## 4. SENTINEL — runtime authorization

| Capability | Status |
|---|---|
| One gateway (`POST /api/v1/actions`); pure `decide()` → `ALLOW`/`DENY`/`REVIEW`; **fail-closed** (any internal error ⇒ `DENY`); the executor has no route of its own | IMPLEMENTED · TESTED · DEPLOYED |
| Whole-chain verification on every request (signatures, revocation, validity) | IMPLEMENTED · TESTED · DEPLOYED |
| **One atomic shared budget** along the delegation chain (ordered row locks; database `CHECK consumed <= cap`) | IMPLEMENTED · TESTED (concurrency) · DEPLOYED |
| Parameters bound to execution (RFC 8785 canonical JSON → SHA-256 digest); idempotency (`UNIQUE(run, agent, key)`) | IMPLEMENTED · TESTED · DEPLOYED |
| **Human approval** of `REVIEW` operations: digest-bound, single-use, 15-minute expiry, full re-validation | IMPLEMENTED · TESTED · DEPLOYED |
| Hash-chained evidence trail per session (tamper-**evident**, not immutable) | IMPLEMENTED · TESTED · DEPLOYED |
| Simulated executor (the database refuses non-simulated executions) | IMPLEMENTED · DEPLOYED |
| Rate limiting (per client pseudonym and per session) and an LLM spending guard | IMPLEMENTED · TESTED · DEPLOYED |

## 4b. SANDBOX · IMMUNE · BLACKBOX — first functional versions (v0.1)

| Product | What exists | Status |
|---|---|---|
| **SANDBOX** — test before trust | *Agent Crash Test*: 8 adversarial scenarios (authority amplification, shared-budget overflow, unauthorized beneficiary, unauthorized tool, revoked authority, expired authority, duplicate execution, indirect prompt injection) run against the real PASSPORT and SENTINEL code in an **isolated test session** (`t_…`), with expected-versus-observed results and an assessment report. Seven are deterministic fixtures; the prompt-injection test uses a real LLM and is reported as *not evaluated* if the model is unavailable. Not a certification. | IMPLEMENTED · TESTED · (DEPLOYED only after promotion) |
| **IMMUNE** — detection and containment | Five fixed, public rules over the recorded events (repeated amplification, unauthorized tool or beneficiary, use of revoked authority, multi-vector probing) raise alerts that cite their evidence. **Supervised** quarantine revokes the agent's mandates through PASSPORT; SENTINEL then refuses its next request. Collateral-free by default, idempotent, concurrency-tested; an agent credential has no administrative power. It does **not** disable credentials or anything outside ASPEN, and automatic containment is not implemented. | IMPLEMENTED · TESTED |
| **BLACKBOX** — evidence and forensics | *Incident Time Machine*: rebuilds a session from its recorded events (chain of authority, operation, decision, consequence), with filters, authority state "as of" any event, and the hash-chain verification. Shows its limits (tamper-evident, not immutable). | IMPLEMENTED · TESTED |

**Integrated demonstration** (`/convergence`): twelve steps from a human's limited authority to reconstruction, using the real endpoints: SANDBOX test → signed root mandate → identities → attenuated delegation → allowed payment → three improper attempts → blocked → IMMUNE alert → **your** quarantine confirmation → next attempt refused (an unrelated agent still works) → BLACKBOX reconstruction → remaining authority. Agents in this story are deterministic fixtures; payments are simulated.

The Command Center also shows *Authority & Exposure* figures (granted, used, preserved, revoked, blocked), which only read existing data.

**Digital Risk Twin V0.1** (`/twin`): a deterministic, **read-only** exposure analysis over the authority recorded in your session, with a what-if simulation that never writes anything. Exposure is **not a probability of loss**; what the session data does not support (for example signature validity or losses) is shown as unavailable, not estimated. Formulas, feasibility gate and limitations: [`src/twin/README.md`](src/twin/README.md). Continuous risk intelligence remains on the roadmap.

## 5. Architecture

```
Human authority → PASSPORT root mandate → Procurement Agent (LLM)
   → PASSPORT delegation (child ⊆ parent) → Finance Agent (LLM)
   → SENTINEL gateway → decide() → atomic, chain-locked ledger → simulated executor → hash-chained evidence
```

Modular monolith: Next.js 16 (App Router) · TypeScript · PostgreSQL · `jose` (JWS) · `canonicalize` (RFC 8785) · `zod` · Tailwind 4. Hosted on Vercel with a Neon Postgres database. The two LLM agents call OpenAI (`gpt-4.1-mini`) through plain REST with a tool loop; they can only call the typed tools they are given.
`src/passport` (mandates, delegation) · `src/sentinel` (decision, gateway, chain validation, human review) · `src/executor` · `src/agents` (LLM loop, flows) · `src/demo` (scenarios, integrated demonstration) · `src/sandbox` · `src/immune` · `src/blackbox` · `src/core` (database, sessions, events, rate limits) · `src/ui` and `src/app` (console and API routes) · `db/migrations` · `tests`.
A detailed description, threat table and measured latencies are in [`docs/ENGINEERING_REPORT.md`](docs/ENGINEERING_REPORT.md).

## 6. Demo

Open the live demo and use **Command Center → "Three demonstrations"**. Press *New session* before each one and run one at a time. Every result is labeled by origin: `REAL LLM`, `DETERMINISTIC FIXTURE` or `DETERMINISTIC FALLBACK` (when the LLM is unavailable).

| Demo | What it shows |
|---|---|
| **A — Authority Delegation** (real LLM agents) | a Procurement Agent asks PASSPORT to delegate; a Finance Agent proposes a R$ 2,000 payment; SENTINEL allows it; executed (simulated) |
| **B — Blast Radius Control** | three concurrent R$ 4,000 payments against one R$ 10,000 authority: two allowed, one blocked, R$ 8,000 executed, R$ 2,000 preserved |
| **C — Unauthorized Action Prevention** | a forbidden tool, an unauthorized beneficiary and R$ 48,000 above the limit are all denied; the run verifies that no execution was created |

## 7. Reproducible scenarios

- Eight deterministic scenarios and seven multi-agent flows (F1–F7, six with real LLMs; F7 injects a provider outage to show the labeled fallback) run from the console; the HTTP API is documented by the tests.
- `node scripts/convergence-validate.mjs <base-url>` runs 24 external checks of SANDBOX, IMMUNE, BLACKBOX and the integrated demonstration.
- `node scripts/prod-validate.mjs <base-url>` runs 35 external checks (pages, demos, scenarios, flows, human approval, authentication, isolation, rate limiting) against any deployment using isolated sessions and fictitious data.
- LLM outcomes can vary between runs; a real-LLM flow may legitimately behave differently while staying inside the controls.

## 8. Local installation

Requirements: Node.js 22+ (developed on 24), pnpm 11 (see `packageManager`), Docker (or any PostgreSQL 16+). An OpenAI API key is **optional**.

```bash
pnpm install --frozen-lockfile
docker run -d --name aspen-pg -e POSTGRES_PASSWORD=aspen_local -e POSTGRES_DB=aspen -p 127.0.0.1:54329:5432 postgres:16-alpine
cp .env.example .env.local     # then fill what you need (see below)
pnpm migrate                   # applies db/migrations (idempotent)
pnpm dev                       # http://localhost:3000
```

## 9. Environment variables

See `.env.example` (never commit real values).

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection (local Docker or a hosted database) |
| `ASPEN_SIGNING_JWK` | Ed25519 private JWK for signing mandates (ephemeral if absent; development only) |
| `ASPEN_CRED_SECRET` | random secret that derives agent credentials; also the fallback key for the rate-limit pseudonym |
| `ASPEN_IP_HMAC_SECRET` | optional dedicated key for the rate-limit pseudonym |
| `OPENAI_API_KEY` | optional; enables the real LLM agents (otherwise agents fall back, always labeled) |
| `CRON_SECRET` | protects the cleanup endpoint |
| `ASPEN_LLM_SESSION_CALLS`, `ASPEN_LLM_GLOBAL_CAP_MICRO_USD` | optional LLM spending guards |
| `TEST_DATABASE_URL` | database used **only** by the test suite |

## 10. Database

PostgreSQL; schema in `db/migrations/*.sql`, applied by `pnpm migrate` (idempotent, never at request time). Sessions and all their rows are removed by a cleanup routine (see Privacy).

## 11. Tests

```bash
pnpm test        # 149 non-UI tests (141 run without an OpenAI key) plus browser UI tests under tests/ui, which need Chrome and a running server; uses TEST_DATABASE_URL (default: the Docker database above)
```

Without an `OPENAI_API_KEY`, 141 non-UI tests run and the 8 real-LLM tests are skipped. One concurrency test in `tests/immune.test.ts` (containment racing concurrent operations) failed once in a full run and passed 3 of 3 times in isolation; the intermittent cause is not established. Traceability: [`docs/TEST_MATRIX.md`](docs/TEST_MATRIX.md). The suite overwrites `DATABASE_URL` with the test URL, so it never touches another database.

## 12. Security and limitations

Passing tests are evidence, not a guarantee. Stated plainly:

- **Prompt injection is not eliminated.** Actions outside the mandate are blocked; an unwanted action *inside* the granted permissions (for example paying `supplier-2` instead of `supplier-1`) is still possible.
- The evidence trail detects edits **within the trust model**; it is not an immutable ledger (truncation or a recomputed rewrite by someone with database write access would not be detected).
- **Administrative model (not enterprise IAM).** Three different secrets: the *session id* (a view capability, masked in the UI), the session's *admin capability* (an HttpOnly, SameSite=Strict, path-scoped cookie issued to the browser that created the session, required for every mutation: demonstrations, approvals, quarantine, ending the session) and *agent credentials* (never administrative). Cross-site requests, non-JSON bodies and any `Authorization` header are refused on those routes. There is still no user identity, role, approver authentication or separation of duties: whoever controls that browser profile controls the session, and the capability cannot be rotated other than by ending the session or rotating the server secret. Agent credentials are bearer secrets (no proof-of-possession).
- The session id is a capability (64 random bits). No load or denial-of-service testing, no external penetration test, no independent audit (the assessment is a self-audit); not tested with screen readers or on physical devices.
- A real-LLM flow can behave differently between runs.
- IMMUNE rules are fixed thresholds: an alert is a signal for a human, not proof of intent, and a quiet agent can still do harm inside its permissions. Quarantine revokes mandates in the session, not credentials or external capabilities.
- BLACKBOX reports only what was recorded (events are written best-effort); SANDBOX results show behaviour in the tested scenarios, not a guarantee of immunity.

## 13. Privacy

The demo is for fictitious data only. It stores a random session id and a keyed hash (HMAC) of the client network address, used only for rate limits and **not stored with session records**; text typed in the custom-mission box is sent to OpenAI when real LLM agents run. A session is meant to last about 24 hours but expiry is **not enforced**: records are removed by a cleanup routine (when new sessions are created and daily at 06:00 UTC), typically within about 48 hours, with **no guaranteed deletion time**. No claim of anonymization or of full compliance with any data-protection law is made. Details: [`docs/PRIVACY_NOTE.md`](docs/PRIVACY_NOTE.md) and the demo's `/privacy` page. A privacy contact has not been defined yet.

## 14. Roadmap (summary)

All five products exist as working first versions. What is not built is listed here:

| Area | Direction | Status |
|---|---|---|
| SANDBOX | scenario authoring, scheduled and regression suites, simulation of consequences beyond the eight scenarios | ROADMAP |
| IMMUNE | tunable policies, automatic containment under policy, credential-level revocation, integrations | ROADMAP |
| BLACKBOX | immutable external anchoring of evidence, cross-session investigation, export for audit | ROADMAP |
| Digital Risk Twin | V0.1 implemented (read-only exposure simulator, `/twin`); continuous operational risk intelligence across the five products | V0.1 IMPLEMENTED · TESTED · rest ROADMAP |

Also on the roadmap: proof-of-possession and external identity, strong approver authentication, and an independent security review.

## 15. Dependencies and attributions

Third-party software is used under its own licenses: see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and [`docs/DEPENDENCY_INVENTORY.md`](docs/DEPENDENCY_INVENTORY.md). The interface font is Geist (SIL Open Font License 1.1, [`licenses/Geist-OFL-1.1.txt`](licenses/Geist-OFL-1.1.txt)). Brand rules: [`docs/BRAND_GUIDELINES.md`](docs/BRAND_GUIDELINES.md).

Built during Hack Brasil 2026 in a repository created after the opening session; the project scaffold comes from `create-next-app` (see the first commit). Developed with AI assistance (an AI coding assistant), which the event rules permit.

## 16. License

Proprietary, **source-available evaluation license** (see [`LICENSE`](LICENSE)); it is **not** open source. Hack Brasil evaluators, and anyone for evaluation until 15/12/2026, may read, build, run and test the code and the demo; commercial use and redistribution need written permission. Ownership of the code and the brand assets has not been legally reviewed, and no trademark availability or registration is claimed.

## 17. Security reports

Report vulnerabilities privately as described in [`SECURITY.md`](SECURITY.md).
