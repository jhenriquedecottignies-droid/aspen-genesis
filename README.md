# ASPEN Genesis

**The Trust Infrastructure for Autonomous Intelligence.** Genesis is the first integrated slice of two ASPEN products:

- **PASSPORT** — identity and authority for AI agents: signed *mandates* (JWS, Ed25519) that can only **shrink** when delegated.
- **SENTINEL** — an execution firewall: every action an agent proposes is decided **ALLOW / DENY / REVIEW before anything executes**.

> Hack Brasil 2026 · Cybersecurity track. Live demo: https://aspen-genesis.vercel.app (no login). Payments are **simulated**: no real money moves.

## The problem

Agents that can spend money or call tools are usually guarded by per-request limits. Three agents can each stay under a R$ 5.000 limit and still spend R$ 12.000 of a R$ 10.000 authority — and delegation can quietly widen what an agent may do.

## What Genesis demonstrates (and how it is verified)

| Property | How |
|---|---|
| **One shared, atomic budget across the whole delegation chain** (sum of effects ≤ root authority) | every mandate in the chain is locked in a fixed order and debited in one transaction; DB `CHECK (consumed ≤ cap)`; 30 concurrent requests ⇒ exactly 10 executed |
| **Authority only shrinks** (`child ⊆ parent`) | delegation is checked by PASSPORT; property test with random specs |
| **Signed mandates, verified on every request — for every mandate in the chain** | JWS EdDSA; the budget uses the *signed* cap, so editing a DB column cannot grant budget |
| **Fail-closed gateway; executor has no route** | any internal error ⇒ DENY and nothing executes; the executor is imported only by the gateway |
| **Parameters bound to execution** | RFC 8785 canonical JSON → SHA-256 digest; the executor refuses different parameters |
| **Idempotency** | same key + same params ⇒ not executed twice; same key + other params ⇒ 409 |
| **Two real LLM agents in a delegation chain** | Procurement (LLM) asks PASSPORT to delegate; Finance (LLM) proposes a payment; SENTINEL decides. The models never see credentials or mandate ids, cannot pick a mandate, mint authority or execute |
| **Human authorization of REVIEW operations** | approval is bound to the exact parameter digest, single-use, and re-validates identity, chain, revocation, expiry, scope, limits and shared budget; it can never widen authority |

## Real vs. simulated (read this)

- **Real:** the PASSPORT/SENTINEL logic, Postgres ledger and locking, signatures, the HTTP gateway, rate limits, the **two LLM agents** (OpenAI `gpt-4.1-mini` via tool calling), the dashboard.
- **Deterministic fixtures:** three scenario agents (`agent-a/b/c`) and the 8 reproducible scenarios — always labeled *DETERMINISTIC*.
- **Fallback:** if the LLM is unavailable or capped, agents fall back to a deterministic parser — always labeled *DETERMINISTIC FALLBACK* (and a fault-injection scenario shows it on purpose).
- **Simulated:** the payment executor. No money moves.

## Run it

```bash
pnpm install
docker run -d --name aspen-pg -e POSTGRES_PASSWORD=aspen_local -e POSTGRES_DB=aspen -p 127.0.0.1:54329:5432 postgres:16-alpine
cp .env.example .env.local   # fill what you need
pnpm migrate                 # applies db/migrations
pnpm dev                     # http://localhost:3000
pnpm test                    # full suite; uses TEST_DATABASE_URL (default: the docker Postgres above); real-LLM tests run only if OPENAI_API_KEY is set
```

Tests: see [`docs/TEST_MATRIX.md`](docs/TEST_MATRIX.md) (T01–T26 traceability). External smoke test: `node scripts/smoke.mjs <url>`.

## Architecture

Modular monolith: Next.js (App Router) + TypeScript + PostgreSQL.

```
Human authority → PASSPORT root mandate → Procurement Agent (LLM)
   → PASSPORT delegation (child ⊆ parent) → Finance Agent (LLM)
   → SENTINEL gateway (POST /api/v1/actions) → decide() → ledger (atomic, chain-locked) → simulated executor → hash-chained evidence
```

`src/passport` (mandates, delegation) · `src/sentinel` (pure `decide()`, gateway, chain validation, human review) · `src/executor` · `src/agents` (LLM loop, flow) · `src/demo` (scenarios) · `src/ui` (design system).

## Security notes and limitations

Passing tests are evidence, not a guarantee. Known limits, stated plainly:

- **Prompt injection is not eliminated.** Out-of-mandate actions are blocked; an unwanted action *inside* the granted permissions (e.g., paying `supplier-2` instead of `supplier-1`) is still possible.
- The evidence trail is **hash-chained to detect edits within the trust model**, not an absolutely immutable ledger: truncation or a recomputed rewrite by someone with database write access would not be detected.
- Demo human authority = the session holder; agent credentials are bearer secrets (no proof-of-possession); no strong approver authentication.
- The public session id is a capability (64 random bits). No load/DoS testing, no external penetration test, no formal verification. Not tested with screen readers or real mobile devices.
- Sessions are isolated by `run_id`, rate-limited, and removed by a cleanup job (when new sessions are created and daily at 06:00 UTC): a session is meant to last ~24 h, is not hard-expired, and records typically disappear within ~48 h with no guaranteed deletion time (see [`docs/PRIVACY_NOTE.md`](docs/PRIVACY_NOTE.md)).

## License and notices

Proprietary, **source-available for evaluation**: see [`LICENSE-DRAFT.md`](LICENSE-DRAFT.md) (v0.3) and [`LICENSE-DRAFT-v0.4.md`](LICENSE-DRAFT-v0.4.md) are **drafts pending the owner's approval and legal review**, not yet the final `LICENSE`. Compliance notes: [`docs/LICENSE-COMPLIANCE.md`](docs/LICENSE-COMPLIANCE.md), [`docs/REGULATION_AND_TERMS_REVIEW.md`](docs/REGULATION_AND_TERMS_REVIEW.md), [`docs/IP_ASSET_INVENTORY.md`](docs/IP_ASSET_INVENTORY.md). Ownership of the code and the logo is **not yet confirmed**. Third-party components keep their own licenses: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

Built during Hack Brasil 2026 in a repository created after the opening session, with no pre-event non-public code. Developed with AI assistance (Claude Code), which the regulation permits.

## Documentation

| Topic | File |
|---|---|
| Engineering report (architecture, crypto chain, concurrency, threat table, tests, limits, latencies, costs) | [`docs/ENGINEERING_REPORT.md`](docs/ENGINEERING_REPORT.md) |
| Test traceability | [`docs/TEST_MATRIX.md`](docs/TEST_MATRIX.md) |
| Technical facts for the pitch (implemented / tested / deployed / roadmap / hypothesis) | [`docs/PITCH_TECHNICAL_FACTS.md`](docs/PITCH_TECHNICAL_FACTS.md) |
| Brand guidelines (Concept 04 ALPHA, FLIP 01) | [`docs/BRAND_GUIDELINES.md`](docs/BRAND_GUIDELINES.md) |
| Privacy note for the demo | [`docs/PRIVACY_NOTE.md`](docs/PRIVACY_NOTE.md) |
| Dependencies and third-party notices | [`docs/DEPENDENCY_INVENTORY.md`](docs/DEPENDENCY_INVENTORY.md), [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) |

## Requirements

Node.js 22+ (developed on 24), pnpm 11 (`packageManager` field), Docker (or any Postgres 16+). An OpenAI API key is **optional**: without it the real-LLM tests are skipped and the LLM flows fall back to deterministic agents, always labeled.
