/** Pure, deterministic policy. No I/O, no clock, no randomness. */
export const POLICY_VERSION = "genesis-0.1.0";

export type Decision = "ALLOW" | "DENY" | "REVIEW";
export type ReasonCode =
  | "OK" | "TOOL_NOT_ALLOWED" | "RECIPIENT_NOT_ALLOWED" | "PER_TX_LIMIT_EXCEEDED"
  | "BUDGET_EXCEEDED" | "REVIEW_REQUIRED";

export type PolicyInput = {
  tool: string;
  recipient_id: string;
  amount_cents: number;
  mandate: { tools: string[]; recipients: string[]; per_tx_cents: number; review_above_cents: number };
  /** remaining = cap - consumed for the mandate and each ancestor (min over chain is binding). */
  chain_remaining_cents: number[];
  /** Human approval: disables ONLY the review threshold. Every other rule (scope, limits, budget) still applies. */
  approved?: boolean;
};

export function decide(i: PolicyInput): { decision: Decision; reason: ReasonCode } {
  if (!i.mandate.tools.includes(i.tool)) return { decision: "DENY", reason: "TOOL_NOT_ALLOWED" };
  if (!i.mandate.recipients.includes(i.recipient_id)) return { decision: "DENY", reason: "RECIPIENT_NOT_ALLOWED" };
  if (i.amount_cents > i.mandate.per_tx_cents) return { decision: "DENY", reason: "PER_TX_LIMIT_EXCEEDED" };
  if (i.chain_remaining_cents.some((r) => i.amount_cents > r)) return { decision: "DENY", reason: "BUDGET_EXCEEDED" };
  if (!i.approved && i.amount_cents > i.mandate.review_above_cents) return { decision: "REVIEW", reason: "REVIEW_REQUIRED" };
  return { decision: "ALLOW", reason: "OK" };
}
