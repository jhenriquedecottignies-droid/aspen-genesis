# ASPEN Digital Risk Twin V0.1: deterministic exposure analysis

Read-only, client-side, deterministic. Input: the session snapshot the UI already holds (`State` from `GET /api/v1/sessions/:id`). It does no I/O, uses no clock of its own (the evaluation instant `at` is passed in), has no randomness and no module-level mutable state. Integer cents only.
Files: `types.ts`, `model.ts` (analyse, flow, reach, blastRadius), `whatif.ts` (simulate, compare), UI in `src/app/twin/page.tsx`, tests in `tests/twin.test.ts`.

## 1. Feasibility gate: PASSED (with limitations below). No DB, API or engine change was needed.

What the engine does (read from the code, not assumed):
- `src/passport/mandates.ts`: a root mandate has `parent_id = null` and is held by an agent (`agent_id`). `delegate()` only allows attenuation (child cap, per-tx, review-above ≤ parent; tools and recipients ⊆ parent; expiry ≤ parent). `revokeInTx` marks the mandate and every descendant revoked.
- `src/sentinel/gateway.ts` + `chain.ts`: an operation locks the whole chain (leaf + all ancestors). It is denied if any chain member is revoked or expired, or its signature/claims disagree with the row. Tools, recipients, per-tx and review-above are checked on the LEAF (signed claims). The budget check is `amount ≤ cap − consumed` for EVERY chain member. On ALLOW, `consumed_cents += amount` on EVERY chain member, in the same transaction as the (simulated) execution. `review.ts` re-validates the same rules on human approval and debits the same way. Pending REVIEW operations reserve nothing.

What the snapshot supports (`src/core/session.ts getState`):

| Fact | Supported | Source |
|---|---|---|
| Authority holder, delegation relations | yes | `mandates[].agent_id`, `parent_id` (all mandates of the run, no limit) |
| Financial limits | yes | `cap_cents`, `per_tx_cents`, `review_above_cents` (DB columns) |
| Consumption | yes | `consumed_cents` (cumulative, includes descendants' spend) |
| Revocation | yes | `revoked` |
| Expiry | yes, relative to an instant | `expires_at` |
| Scope | yes | `tools`, `recipients` |
| Confirmed effects | yes, totals | `executed.total_cents/count` (simulated executor) |
| Blocked operations | partial | `events` is the latest 80 only |
| Signature validity | NO | the JWS is not in the snapshot (only a 12-char fingerprint) |
| Losses, value preserved, probabilities | NO | not modelled anywhere in ASPEN |

## 2. Mathematical premises

Per mandate `v`: `rem(v) = max(0, cap(v) − consumed(v))`.
- Effective status: the worst of the chain (revoked > unreachable [simulation only] > expired > unknown > active). Expired iff `expires_at ≤ at`.
- `chain_remaining(v) = min over chain(v) of rem(u)` if `v` is active and has a non-empty scope; 0 if inactive or out of scope (a known 0); unavailable if unknown.
- `max_single(v) = min(per_tx(v), chain_remaining(v))`. `max_single_without_review(v) = min(review_above(v), max_single(v))`. Per-tx limits one operation, not the total: repeated operations can reach `chain_remaining`.
- Exposure of a set of candidate mandates C inside a tree (exact, shared budget counted once):
  `f(v) = 0` if no candidate is in v's subtree or v is inactive; `f(v) = rem(v)` if v ∈ C and usable; otherwise `f(v) = min(rem(v), Σ f(children))`. If a relevant node is unknown, the result is unavailable.
  This is exact because every draw through u debits u and all its ancestors.
- Session remaining exposure = Σ over independent roots of `f(root)` with C = all mandates. Per agent: C = the agent's mandates, summed across roots only. Blast radius: C = the subtree(s) below the entity.
- Authority granted = Σ root caps. Consumed = Σ root consumed. Delegated caps and consumption are never added on top, because they are already inside the root.
- Consistency check: Σ root consumed must equal `executed.total_cents`, because every execution debits its root. A mismatch is shown as a red callout.
- Missing data: a broken chain (missing parent or cycle), an invalid amount or an unparseable expiry produces `unavailable` or a `partial` aggregate that lists what it excludes. It is never shown as 0.

## 3. What-if (hypothetical)
It works on a deep copy (`cloneSnapshot`), and the input is proven unchanged by a deep-freeze test. Supported changes:
- A, revoke: set `revoked` on the copy. Descendants follow the effective-status rule.
- B, lower cap: the new cap must be lower than the current one. `consumed` is never rewritten: remaining clamps at 0, and `consumed_above_new_cap_cents` reports the excess.
- C, detach: mark the mandate unreachable. Its subtree loses its path to the human origin, and ancestors keep their consumption.
- D, compare: before/after exposure, delta (null if either side is partial), affected mandates with authority paths, affected agents.

The simulation calls no API, revokes nothing, invokes no containment and writes no evidence. Reset discards it.

## 4. Limitations (stated plainly)
- Figures are DB columns from the snapshot. The Twin cannot verify signatures. SENTINEL authorises from the signed claims and denies on mismatch (`MANDATE_INTEGRITY` covers cap/agent/parent; per-tx/tools/recipients are written from the same spec at issuance). If rows were tampered with, the Twin would over- or under-state exposure, while SENTINEL would still enforce correctly.
- Expiry uses the browser clock; SENTINEL uses the server clock. Close to an expiry the two can disagree by the clock skew.
- The snapshot is polled about every 3 s. A simulation is pinned to the copy taken when it ran.
- Blocked operations come from the latest 80 events only and are always labelled partial.
- Exposure is an upper bound on what could be authorised in money (BRL, tool `payments.transfer`). It is not a loss, not a probability and not a prediction. Concurrency cannot exceed it, because the budget is checked atomically under row locks.
- Pending reviews are not reserved. They are shown as information, inside the remaining exposure.
- Out of scope: probabilities, attack or compromise propagation, NEXUS/WORLD/trust network, connectors, non-monetary effects.
- `brl()` in `es-ES` renders the ISO code (`1234,56 BRL`) under Node ICU. This is existing kit behaviour (CLDR), and browsers may show `R$`.
- The integration test builds a `State` with the repo's own constants (`AGENTS`, `CHAIN_AGENTS`, `POLICY`, `baseSpec`) and the scenario outcomes the repo asserts. It does not run the DB-backed scenarios, which need Postgres. The DB suites remain the authority for engine behaviour.
