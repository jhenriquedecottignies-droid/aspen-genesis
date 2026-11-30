"use client";
import type { ReactNode } from "react";
import { currentLocale, useT } from "@/i18n";

/* ---------- formatting ---------- */
export const brl = (cents: number) => (cents / 100).toLocaleString(currentLocale(), { style: "currency", currency: "BRL" });
export const shortId = (id: string | null | undefined, n = 8) => (id ? id.slice(0, n) : "—");
export const time = (iso: string) => new Date(iso).toLocaleTimeString(currentLocale() === "en-US" ? "en-GB" : currentLocale());

/* ---------- reason codes in plain English ---------- */
export const REASON: Record<string, { label: string; rule: string }> = {
  OK: { label: "Within mandate, limits and budget", rule: "All checks passed" },
  AUTH_INVALID: { label: "Unknown agent credential: stopped at the border", rule: "Agent identity" },
  SCHEMA_INVALID: { label: "Malformed request", rule: "Request schema" },
  MANDATE_NOT_FOUND: { label: "Mandate does not exist in this session", rule: "Mandate lookup" },
  MANDATE_AGENT_MISMATCH: { label: "Mandate belongs to another agent", rule: "Mandate holder" },
  MANDATE_INVALID: { label: "Mandate signature invalid", rule: "Mandate signature" },
  MANDATE_INTEGRITY: { label: "Authority chain does not match its signatures", rule: "Chain integrity" },
  MANDATE_EXPIRED: { label: "Mandate expired", rule: "Validity window" },
  MANDATE_REVOKED: { label: "Mandate or an ancestor was revoked", rule: "Revocation" },
  TOOL_NOT_ALLOWED: { label: "Tool outside the granted scope", rule: "Scope: tools" },
  RECIPIENT_NOT_ALLOWED: { label: "Beneficiary not authorized", rule: "Scope: recipients" },
  PER_TX_LIMIT_EXCEEDED: { label: "Above the per-transaction limit", rule: "Per-transaction limit" },
  BUDGET_EXCEEDED: { label: "Shared budget of the authority chain is insufficient", rule: "Shared budget (atomic)" },
  REVIEW_REQUIRED: { label: "Above the review threshold: held, NOT executed", rule: "Review threshold" },
  IDEMPOTENCY_CONFLICT: { label: "Same key reused with different parameters", rule: "Idempotency" },
  CHAIN_AMPLIFICATION: { label: "Delegation tried to exceed the parent's authority", rule: "Attenuation (child ⊆ parent)" },
  DELEGATION_GRANTED: { label: "Delegation granted by PASSPORT", rule: "Attenuation (child ⊆ parent)" },
  DELEGATION_INVALID: { label: "Delegation request invalid", rule: "Delegation schema" },
  ROOT_ISSUED: { label: "Root mandate issued by PASSPORT", rule: "Issuance" },
  ROOT_REVOKED: { label: "Root mandate revoked by the human authority", rule: "Revocation" },
  HUMAN_APPROVED: { label: "Approved by a human and re-validated: executed (simulated)", rule: "Human authorization" },
  HUMAN_REJECTED: { label: "Rejected by a human: not executed", rule: "Human authorization" },
  REVIEW_EXPIRED: { label: "Review window expired: not executed", rule: "Review expiry" },
  PARAMS_TAMPERED: { label: "Stored parameters no longer match what was reviewed", rule: "Parameter binding" },
  NOT_PENDING: { label: "Already decided or not a review request", rule: "Single use" },
  DIGEST_MISMATCH: { label: "Approval does not match these exact parameters", rule: "Parameter binding" },
  GATEWAY_ERROR: { label: "Internal failure: denied by default (fail-closed)", rule: "Fail-closed" },
};

/* ---------- icons (inline, decorative; meaning is always also in text) ---------- */
const I = ({ d, className = "" }: { d: string; className?: string }) => (
  <svg aria-hidden viewBox="0 0 16 16" width="14" height="14" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>);
export const Icon = {
  check: (p: { className?: string }) => <I d="M3 8.5l3.2 3L13 4.5" {...p} />,
  x: (p: { className?: string }) => <I d="M4 4l8 8M12 4l-8 8" {...p} />,
  pause: (p: { className?: string }) => <I d="M6 3.5v9M10 3.5v9" {...p} />,
  shield: (p: { className?: string }) => <I d="M8 2l5 2v4c0 3-2.2 5-5 6-2.8-1-5-3-5-6V4z" {...p} />,
  link: (p: { className?: string }) => <I d="M6.5 9.5l3-3M5 7L3.6 8.4a2.5 2.5 0 003.5 3.5L8.5 10.5M11 9l1.4-1.4A2.5 2.5 0 008.9 4.1L7.5 5.5" {...p} />,
  agent: (p: { className?: string }) => <I d="M4 5h8v6H4zM8 2v3M6 8h.01M10 8h.01" {...p} />,
  user: (p: { className?: string }) => <I d="M8 8a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM3 13c.6-2.4 2.6-3.5 5-3.5s4.4 1.1 5 3.5" {...p} />,
  alert: (p: { className?: string }) => <I d="M8 2.5l6 10.5H2zM8 6.5v3M8 11.3h.01" {...p} />,
  arrow: (p: { className?: string }) => <I d="M3 8h10M9 4l4 4-4 4" {...p} />,
};

/* ---------- decision indicators: color + icon + text (never color alone) ---------- */
export function DecisionBadge({ decision, size = "md" }: { decision: string | null | undefined; size?: "sm" | "md" }) {
  const map: Record<string, [string, string, ReactNode]> = {
    ALLOW: ["ALLOW", "bg-allow-soft text-allow border-allow/30", <Icon.check key="i" />],
    DENY: ["DENY", "bg-deny-soft text-deny border-deny/30", <Icon.x key="i" />],
    REVIEW: ["REVIEW", "bg-review-soft text-review border-review/30", <Icon.pause key="i" />],
  };
  const { t } = useT();
  const [w, c, ic] = map[decision ?? ""] ?? [decision ?? "—", "bg-surface-3 text-fg-muted border-line-strong", null];
  return <span className={`inline-flex items-center gap-1 rounded-sm border px-1.5 ${size === "sm" ? "text-[11px] py-0" : "text-xs py-0.5"} font-semibold tracking-wide ${c}`}>{ic}{t(w)}</span>;
}
const SRC: Record<string, [string, string]> = {
  real_agent: ["REAL LLM AGENT", "border-accent/40 text-accent-fg bg-accent-soft"],
  deterministic_fallback: ["DETERMINISTIC FALLBACK", "border-review/40 text-review bg-review-soft"],
  deterministic_scenario: ["DETERMINISTIC SCENARIO", "border-line-strong text-fg-muted bg-surface-3"],
  human_authority: ["HUMAN AUTHORITY", "border-line-strong text-fg bg-surface-3"],
  external: ["EXTERNAL API", "border-line-strong text-fg-muted bg-surface-3"],
};
const SHORT: Record<string, string> = { real_agent: "REAL LLM", deterministic_fallback: "FALLBACK", deterministic_scenario: "SCENARIO", human_authority: "HUMAN", external: "EXTERNAL" };
export function SourceBadge({ source, short }: { source: string; short?: boolean }) {
  const { t } = useT();
  const [w, c] = SRC[source] ?? [source, "border-line-strong text-fg-muted bg-surface-3"];
  return <span className={`inline-block whitespace-nowrap rounded-sm border px-1.5 py-0.5 text-[11px] font-semibold tracking-wide ${c}`} title={t(w)}>{t(short ? SHORT[source] ?? w : w)}</span>;
}
export const Chip = ({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "deny" | "review" | "allow" | "accent" }) => {
  const c = { neutral: "border-line-strong text-fg-muted", deny: "border-deny/40 text-deny", review: "border-review/40 text-review", allow: "border-allow/40 text-allow", accent: "border-accent/40 text-accent-fg" }[tone];
  return <span className={`inline-block whitespace-nowrap rounded-sm border px-1.5 py-0.5 text-[11px] ${c}`}>{children}</span>;
};

/* ---------- layout primitives ---------- */
export const Card = ({ title, right, children, className = "" }: { title?: string; right?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`min-w-0 rounded-xl border border-line bg-surface-1 ${className}`}>
    {title && <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5"><h2 className="eyebrow text-fg-muted">{title}</h2>{right}</header>}
    <div className="p-4">{children}</div>
  </section>);
export const PageHeader = ({ title, subtitle, right, eyebrow }: { title: string; subtitle: string; right?: ReactNode; eyebrow?: string }) => (
  <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><div className="min-w-0 max-w-3xl">{eyebrow && <div className="eyebrow mb-2 text-accent-fg">{eyebrow}</div>}<h1 className="text-[28px] font-semibold leading-[1.15] tracking-tight md:text-[34px]">{title}</h1><p className="mt-2 text-base leading-relaxed text-fg-muted">{subtitle}</p></div>{right}</div>);
export const Stat = ({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "allow" | "deny" | "review" }) => (
  <div className="min-w-0 rounded-lg border border-line bg-surface-1 p-4"><div className="eyebrow text-fg-subtle">{label}</div>
    <div className={`mt-1 text-2xl font-semibold tabular-nums ${tone === "allow" ? "text-allow" : tone === "deny" ? "text-deny" : tone === "review" ? "text-review" : ""}`}>{value}</div>{hint && <div className="mt-0.5 text-xs text-fg-subtle">{hint}</div>}</div>);
export const KV = ({ k, children }: { k: string; children: ReactNode }) => (<div className="flex justify-between gap-3 py-0.5 text-xs"><dt className="text-fg-subtle">{k}</dt><dd className="text-right text-fg-muted">{children}</dd></div>);
export const Mono = ({ children }: { children: ReactNode }) => <code className="font-mono text-[12px] text-fg-muted break-all">{children}</code>;

export function Button({ children, onClick, disabled, variant = "primary", type = "button", busy }: { children: ReactNode; onClick?: () => void; disabled?: boolean; variant?: "primary" | "secondary" | "ghost" | "approve" | "reject"; type?: "button" | "submit"; busy?: boolean }) {
  const v = { primary: "bg-fg text-canvas hover:bg-white font-semibold", secondary: "border border-line-strong bg-surface-2 text-fg hover:bg-surface-3", ghost: "text-fg-muted hover:text-fg hover:bg-surface-2", approve: "bg-allow text-canvas hover:brightness-110 font-semibold", reject: "border border-deny/50 text-deny hover:bg-deny-soft" }[variant];
  return <button type={type} onClick={onClick} disabled={disabled || busy} aria-busy={busy} className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${v}`}>{busy && <span aria-hidden className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />}{children}</button>;
}
export const BudgetBar = ({ consumed, cap, label }: { consumed: number; cap: number; label?: string }) => {
  const { t } = useT();
  const pct = cap ? Math.min(100, (consumed / cap) * 100) : 0;
  return (<div><div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? t("Budget consumed")}><div className="h-full rounded-full bg-allow" style={{ width: `${pct}%` }} /></div>
    <div className="mt-1 flex justify-between text-[11px] tabular-nums text-fg-subtle"><span>{t("{amount} used", { amount: brl(consumed) })}</span><span>{t("{amount} available of {cap}", { amount: brl(cap - consumed), cap: brl(cap) })}</span></div></div>);
};

/* ---------- states ---------- */
export const Skeleton = ({ className = "h-16" }: { className?: string }) => <div className={`skeleton ${className}`} aria-hidden />;
export const EmptyState = ({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) => (
  <div className="rounded-lg border border-dashed border-line-strong p-8 text-center"><p className="font-medium">{title}</p>{hint && <p className="mx-auto mt-1 max-w-md text-sm text-fg-muted">{hint}</p>}{action && <div className="mt-3">{action}</div>}</div>);
export const ErrorNotice = ({ children }: { children: ReactNode }) => (<div role="alert" className="flex items-start gap-2 rounded-md border border-deny/40 bg-deny-soft p-3 text-sm text-deny"><Icon.alert className="mt-0.5 shrink-0" /><div>{children}</div></div>);
export const Notice = ({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "review" }) => (<div className={`rounded-md border p-3 text-sm ${tone === "review" ? "border-review/40 bg-review-soft text-review" : "border-line-strong bg-surface-2 text-fg-muted"}`}>{children}</div>);

/* ---------- table ---------- */
export const Table = ({ head, children, caption }: { head: string[]; children: ReactNode; caption?: string }) => {
  const { t } = useT();
  return (
  <div className="overflow-x-auto rounded-md border border-line" tabIndex={0} role="region" aria-label={t("Scrollable table")}><table className="w-full min-w-[640px] text-left text-[13px]">{caption && <caption className="sr-only">{caption}</caption>}
    <thead className="bg-surface-2 text-[11px] uppercase tracking-[0.08em] text-fg-subtle"><tr>{head.map((h) => <th key={h} scope="col" className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
    <tbody className="divide-y divide-line">{children}</tbody></table></div>);
};

/* ---------- additions (Order 009) ---------- */
export const Eyebrow = ({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "accent" | "subtle" }) => (
  <div className={`eyebrow ${tone === "accent" ? "text-accent-fg" : tone === "subtle" ? "text-fg-subtle" : "text-fg-muted"}`}>{children}</div>);
/** A horizontal strip of figures separated by hairlines: replaces a row of bordered cards. */
export const Figures = ({ children, cols = 5 }: { children: ReactNode; cols?: 3 | 4 | 5 }) => (
  <div className={`grid gap-px overflow-hidden rounded-lg border border-line bg-line ${cols === 3 ? "grid-cols-1 sm:grid-cols-3" : cols === 4 ? "grid-cols-2 md:grid-cols-4" : "grid-cols-2 md:grid-cols-3 lg:grid-cols-5"}`}>{children}</div>);
export const Figure = ({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "allow" | "deny" | "review" | "accent" }) => (
  <div className="min-w-0 bg-surface-1 p-4"><div className="eyebrow text-fg-subtle">{label}</div>
    <div className={`mt-1.5 text-2xl font-semibold tabular-nums tracking-tight ${tone === "allow" ? "text-allow" : tone === "deny" ? "text-deny" : tone === "review" ? "text-review" : tone === "accent" ? "text-accent-fg" : ""}`}>{value}</div>
    {hint && <div className="mt-1 text-xs text-fg-subtle">{hint}</div>}</div>);
/** Three-part authority bar: used (executed) / preserved (still available) of what was granted. */
export const AuthorityBar = ({ granted, used }: { granted: number; used: number }) => {
  const { t } = useT();
  const pct = granted ? Math.min(100, (used / granted) * 100) : 0;
  return (<div role="img" aria-label={t("Authority granted {granted}, used {used}, preserved {preserved}", { granted: brl(granted), used: brl(used), preserved: brl(Math.max(granted - used, 0)) })}>
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-3"><div className="h-full bg-allow" style={{ width: `${pct}%` }} /><div className="h-full bg-fg-muted/60" style={{ width: `${100 - pct}%` }} /></div>
    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-fg-muted"><span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-allow" />{t("Used {amount}", { amount: brl(used) })}</span><span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-fg-muted/60" />{t("Preserved {amount}", { amount: brl(Math.max(granted - used, 0)) })}</span><span className="text-fg-subtle">{t("of {amount} granted", { amount: brl(granted) })}</span></div></div>);
};
