"use client";
/**
 * ASPEN design-system primitives (Order 016-D). Presentation only.
 * Principles: one dominant element per screen, three levels of information (UNDERSTAND → EXPLORE → INSPECT),
 * few borders, semantic colour only when it carries meaning (green = proven ok, red = blocked/threat, amber = needs a human, blue = information/interaction).
 * Components take ALREADY-TRANSLATED strings, except the few that own a fixed label (Drawer close), which use useT().
 */
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useT } from "@/i18n";

export type Tone = "neutral" | "allow" | "deny" | "review" | "accent";
const TEXT: Record<Tone, string> = { neutral: "text-fg", allow: "text-allow", deny: "text-deny", review: "text-review", accent: "text-accent-fg" };
const DOT: Record<Tone, string> = { neutral: "bg-fg-subtle", allow: "bg-allow", deny: "bg-deny", review: "bg-review", accent: "bg-accent" };
const SOFT: Record<Tone, string> = { neutral: "border-line-strong bg-surface-2", allow: "border-allow/30 bg-allow-soft", deny: "border-deny/30 bg-deny-soft", review: "border-review/30 bg-review-soft", accent: "border-accent/30 bg-accent-soft" };

/** Page header: where am I, what is this for. `question` is the one-line purpose. */
export function Hero({ eyebrow, title, question, right, children }: { eyebrow?: string; title: string; question?: string; right?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 max-w-3xl">
        {eyebrow && <div className="eyebrow mb-2 text-accent-fg">{eyebrow}</div>}
        <h1 className="text-[28px] font-semibold leading-[1.15] tracking-tight md:text-[34px]">{title}</h1>
        {question && <p className="mt-2 text-base leading-relaxed text-fg-muted">{question}</p>}
        {children}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </header>);
}
/** A titled block without a box. Use instead of Card for the primary content of a page. */
export const Section = ({ title, hint, right, children, className = "" }: { title?: string; hint?: string; right?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`mb-8 ${className}`}>
    {(title || right) && <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><div>{title && <h2 className="text-lg font-semibold tracking-tight">{title}</h2>}{hint && <p className="mt-0.5 text-sm text-fg-subtle">{hint}</p>}</div>{right}</div>}
    {children}
  </section>);
/** One big number with its label. */
export const Metric = ({ label, value, hint, tone = "neutral", size = "md" }: { label: string; value: ReactNode; hint?: ReactNode; tone?: Tone; size?: "md" | "lg" }) => (
  <div className="min-w-0">
    <div className="text-xs font-medium text-fg-subtle">{label}</div>
    <div className={`mt-1 font-semibold tabular-nums tracking-tight ${size === "lg" ? "text-[40px] leading-none md:text-5xl" : "text-[28px] leading-none"} ${TEXT[tone]}`}>{value}</div>
    {hint && <div className="mt-1.5 text-xs text-fg-subtle">{hint}</div>}
  </div>);
/** Metrics laid out in a responsive row with hairline separators (no cards). */
export const MetricRow = ({ children, cols = 4 }: { children: ReactNode; cols?: 2 | 3 | 4 }) => (
  <div className={`grid gap-x-8 gap-y-6 border-y border-line py-5 ${cols === 2 ? "grid-cols-2" : cols === 3 ? "grid-cols-2 md:grid-cols-3" : "grid-cols-2 md:grid-cols-4"}`}>{children}</div>);
/** Status pill: dot + text. Semantic tone only when it carries meaning. */
export const Pill = ({ tone = "neutral", children, dot = true }: { tone?: Tone; children: ReactNode; dot?: boolean }) => (
  <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-snug ${SOFT[tone]} ${tone === "neutral" ? "text-fg-muted" : TEXT[tone]}`}>{dot && <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${DOT[tone]}`} />}{children}</span>);
/** The single most important message on a screen. */
export const Callout = ({ tone = "neutral", title, children, action }: { tone?: Tone; title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5 ${SOFT[tone]}`}>
    <div className="min-w-0 max-w-2xl"><div className={`text-lg font-semibold tracking-tight ${tone === "neutral" ? "" : TEXT[tone]}`}>{title}</div>{children && <div className="mt-1 text-sm leading-relaxed text-fg-muted">{children}</div>}</div>
    {action && <div className="shrink-0">{action}</div>}
  </div>);
/** A flat panel (one level only: never nest panels). */
export const Panel = ({ children, className = "", tone = "neutral" }: { children: ReactNode; className?: string; tone?: Tone }) => (
  <div className={`min-w-0 rounded-xl border p-5 ${tone === "neutral" ? "border-line bg-surface-1" : SOFT[tone]} ${className}`}>{children}</div>);
/** INSPECT level inline: collapsed technical detail. */
export function Disclosure({ summary, children, defaultOpen }: { summary: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group rounded-lg border border-line bg-surface-1">
      <summary className="flex min-h-[40px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 text-sm text-fg-muted hover:text-fg [&::-webkit-details-marker]:hidden">
        <span>{summary}</span><svg aria-hidden width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="transition group-open:rotate-180"><path d="m2.5 4.5 3.5 3.5 3.5-3.5" /></svg>
      </summary>
      <div className="border-t border-line p-4">{children}</div>
    </details>);
}
/** INSPECT level as a side panel. Esc or the close button dismisses; focus returns to the opener. */
export function Drawer({ open, onClose, title, subtitle, children }: { open: boolean; onClose: () => void; title: string; subtitle?: string; children: ReactNode }) {
  const { t } = useT(); const ref = useRef<HTMLDivElement>(null); const id = useId(); const opener = useRef<Element | null>(null);
  useEffect(() => {
    if (!open) return; opener.current = document.activeElement; ref.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", k); return () => { window.removeEventListener("keydown", k); (opener.current as HTMLElement | null)?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/55" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} className="relative flex h-full w-full max-w-md flex-col border-l border-line-strong bg-surface-1 shadow-2xl outline-none sm:max-w-lg">
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0"><h2 id={id} className="truncate text-base font-semibold">{title}</h2>{subtitle && <p className="mt-0.5 text-xs text-fg-subtle">{subtitle}</p>}</div>
          <button type="button" onClick={onClose} aria-label={t("Close")} className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-fg-muted hover:bg-surface-2 hover:text-fg"><svg aria-hidden width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="m2 2 10 10M12 2 2 12" /></svg></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>);
}
/** Guided-journey stepper: done / current / pending. Desktop shows every step; mobile shows "n of N". */
export type StepState = "done" | "current" | "pending" | "waiting";
export function Stepper({ steps, label }: { steps: { key: string; label: string; state: StepState; tag?: string }[]; label: string }) {
  const cur = Math.max(0, steps.findIndex((s) => s.state === "current" || s.state === "waiting"));
  const doneN = steps.filter((s) => s.state === "done").length;
  return (
    <nav aria-label={label}>
      <ol className="hidden items-center gap-1 md:flex">{steps.map((s, i) => (
        <li key={s.key} className="flex min-w-0 flex-1 items-center gap-1" aria-current={s.state === "current" || s.state === "waiting" ? "step" : undefined}>
          <div className="min-w-0 flex-1"><div className={`h-1 rounded-full ${s.state === "done" ? "bg-allow" : s.state === "waiting" ? "bg-review" : s.state === "current" ? "bg-accent" : "bg-surface-3"}`} />
            <div className={`mt-1.5 truncate text-[11px] ${s.state === "pending" ? "text-fg-subtle" : "text-fg-muted"}`} title={s.label}>{i + 1}. {s.label}</div></div>
        </li>))}
      </ol>
      <div className="md:hidden"><div className="flex gap-1">{steps.map((s) => <div key={s.key} className={`h-1 flex-1 rounded-full ${s.state === "done" ? "bg-allow" : s.state === "waiting" ? "bg-review" : s.state === "current" ? "bg-accent" : "bg-surface-3"}`} />)}</div>
        <div className="mt-1.5 text-xs text-fg-muted">{Math.min(cur + 1, steps.length)} / {steps.length} · {steps[cur]?.label} <span className="text-fg-subtle">({doneN} ✓)</span></div></div>
    </nav>);
}
