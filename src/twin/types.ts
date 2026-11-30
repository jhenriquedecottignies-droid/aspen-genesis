/**
 * ASPEN Digital Risk Twin V0.1: types. Pure, deterministic, read-only.
 * Every monetary value is an integer number of cents (BRL). Missing or invalid data is NEVER replaced by 0:
 * it is reported as `unavailable` (with a reason) or as an explicitly `partial` result.
 */

/** A mandate as it appears in the session snapshot (GET /api/v1/sessions/:id → State.mandates). Fields may be missing or malformed. */
export type SnapMandate = {
  id: string; parent_id: string | null; agent_id: string; label?: string | null;
  cap_cents: number; per_tx_cents: number; review_above_cents: number; consumed_cents: number;
  revoked: boolean; expires_at: string; tools: string[]; recipients: string[];
  fingerprint?: string; alg?: string;
  /** SIMULATION ONLY: the delegation relation to the parent was removed in a what-if (never present in real data). */
  sim_detached?: boolean;
};
export type SnapAgent = { id: string; display_name?: string; kind?: string };
export type SnapPending = { id: string; agent_id: string; amount_cents: number; mandate_id: string };
export type SnapEvent = { id: number; kind: string; decision: string | null; amount_cents: number | null; reason_code: string | null };

/** The subset of the session State the Twin reads. It never fetches anything itself. */
export type TwinSnapshot = {
  run?: string;
  agents?: SnapAgent[];
  mandates?: SnapMandate[];
  pending_reviews?: SnapPending[];
  events?: SnapEvent[];
  executed?: { total_cents: number; count: number };
};

/** A money figure: known integer cents, or explicitly unavailable. */
export type Money = { ok: true; cents: number } | { ok: false; reason: UnavailableReason };
export type UnavailableReason =
  | "INVALID_AMOUNT"        // cap / per-tx / review / consumed missing, negative, fractional or non-numeric
  | "UNKNOWN_STATUS"        // revocation or expiry cannot be established (missing / malformed field)
  | "MISSING_ANCESTOR"      // parent_id points to a mandate that is not in the snapshot
  | "CYCLE"                 // parent chain loops (impossible in the engine; defensive)
  | "INVALID_SCOPE"         // tools / recipients missing or not a list of strings
  | "NO_DATA";              // nothing to analyse

/** Aggregate over several independent roots: exact, or partial (some roots excluded) with the excluded ids listed. */
export type Aggregate = { cents: number; partial: boolean; excluded: string[] };

/** active: usable now. expired / revoked: itself. unknown: cannot be established. unreachable: delegation removed (simulation only). */
export type Status = "active" | "expired" | "revoked" | "unknown" | "unreachable";

export type Binding = "own_cap" | "ancestor_budget" | "per_tx" | "inactive" | "no_scope" | "unknown";

export type MandateNode = {
  id: string; parent_id: string | null; agent_id: string; label: string | null; root_id: string | null;
  depth: number; children: string[];
  /** ids from the root down to this mandate (the authority path from the human origin). Empty when the chain is broken. */
  path: string[];
  own_status: Status;
  /** Effective status: inactive if it OR ANY ANCESTOR is revoked / expired (as SENTINEL enforces on the whole chain). */
  status: Status;
  /** The ancestor (or itself) that makes it inactive / unknown. */
  status_cause: string | null;
  unavailable: UnavailableReason[];
  /** AUTHORISED LIMIT: the cap signed for this mandate. */
  cap: Money;
  /** CONSUMED: recorded by SENTINEL. NOTE the engine debits EVERY mandate of the chain, so a parent's consumed already includes its descendants'. */
  consumed: Money;
  /** max(0, cap − consumed) for this mandate alone. */
  own_remaining: Money;
  /** cap was exceeded (consumed > cap). The engine prevents this; flagged if seen (e.g. after a hypothetical cap reduction). */
  over_cap_cents: number;
  /** REMAINING EXPOSURE through this mandate: min over the chain of (cap − consumed), 0 if inactive. Cumulative, over any number of operations. */
  chain_remaining: Money;
  /** Largest SINGLE operation it could authorise now = min(per-tx limit, chain_remaining). */
  max_single: Money;
  /** Largest single operation that would NOT be paused for human review = min(review-above, max_single). */
  max_single_without_review: Money;
  binding: Binding;
  binding_id: string | null;
  per_tx: Money; review_above: Money;
  tools: string[]; recipients: string[];
  /** Tools / recipients of this mandate that are NOT in an ancestor's scope (delegation should forbid this; flagged, never widened). */
  scope_anomaly: boolean;
  expires_at: string | null; fingerprint: string | null; alg: string | null;
  /** Pending REVIEW operations on this mandate: NOT consumed and NOT reserved; an approval would consume within chain_remaining. */
  pending_cents: number; pending_count: number;
};

export type RootSummary = {
  id: string; agent_id: string; label: string | null; status: Status;
  granted: Money; consumed: Money; remaining: Money;
  /** Remaining exposure of the whole tree, counting the shared budget ONCE. Equal to `remaining` when the root is active and known. */
  exposure: Money;
  mandate_ids: string[];
};

export type AgentSummary = {
  id: string; display_name: string; kind: string | null; known_agent: boolean;
  mandate_ids: string[]; active_mandate_ids: string[];
  /** What this agent could still authorise TODAY, summed over INDEPENDENT roots only; shared budgets counted once. */
  exposure: Aggregate;
  /** Largest single operation over all its active mandates. */
  max_single: Money;
  can_authorise: boolean;
};

export type Effects = {
  /** CONFIRMED EFFECTS: executions recorded by the (simulated) executor for this session. */
  executed: { ok: true; cents: number; count: number } | { ok: false; reason: UnavailableReason };
  /** Σ root consumed == executed total? Every execution debits its root, so they must match. null when not checkable. */
  consistent: boolean | null;
  /** BLOCKED OPERATIONS seen in the loaded events window only (the snapshot carries at most the latest events), hence always partial. */
  blocked_in_window: { count: number; cents_with_amount: number; without_amount: number; partial: true };
  /** FINANCIAL LOSS and PRESERVED VALUE are not modelled: the Twin knows authorised limits, not losses or value. */
  loss: "not_modelled"; preserved_value: "not_modelled";
};

export type TwinAnalysis = {
  run: string | null;
  /** The instant the analysis was evaluated at (expiry is relative to it). */
  at: number;
  empty: boolean;
  nodes: Record<string, MandateNode>;
  /** mandate ids in a stable order (snapshot order) */
  order: string[];
  roots: RootSummary[];
  /** Mandates whose chain is broken (missing parent / cycle): their exposure is unavailable. */
  orphans: string[];
  agents: AgentSummary[];
  totals: {
    /** AUTHORISED LIMIT granted by humans = Σ ROOT caps (delegated caps are carved from the same root budget, never added). */
    granted: Aggregate;
    /** Σ ROOT consumed. */
    consumed: Aggregate;
    /** REMAINING EXPOSURE: Σ over independent roots of the tree exposure. */
    exposure: Aggregate;
    agents_with_authority: number;
    pending_cents: number; pending_count: number;
  };
  effects: Effects;
};

export type BlastRadius = {
  /** The selected entity: a mandate id, an agent id, or "human" (the origin of all authority). */
  target: { kind: "mandate" | "agent" | "human"; id: string };
  mandates: string[]; active_mandates: string[]; agents: string[];
  tools: string[]; recipients: string[];
  /** REACH OF AUTHORITY (not compromise, not attack propagation): what the mandates in this radius could still authorise, shared budgets counted once. */
  exposure: Aggregate;
};

export type WhatIf =
  | { kind: "revoke"; mandate_id: string }
  | { kind: "lower_cap"; mandate_id: string; cap_cents: number }
  | { kind: "detach"; mandate_id: string };

export type WhatIfError = "UNKNOWN_MANDATE" | "INVALID_AMOUNT" | "NOT_A_REDUCTION" | "ALREADY_REVOKED" | "IS_ROOT";

export type Simulation = {
  /** Always true: nothing here was performed. */
  hypothetical: true;
  action: WhatIf;
  current: TwinAnalysis;
  simulated: TwinAnalysis;
  diff: {
    exposure_before: Aggregate; exposure_after: Aggregate;
    /** after − before (≤ 0 for every supported action). null if either side is partial. */
    exposure_delta_cents: number | null;
    affected_mandates: { id: string; before: Status; after: Status; chain_before: Money; chain_after: Money; path: string[] }[];
    affected_agents: { id: string; before: Aggregate; after: Aggregate }[];
    /** Lowering a cap below what was consumed: history is preserved, remaining clamps at 0. */
    consumed_above_new_cap_cents: number;
  };
};
