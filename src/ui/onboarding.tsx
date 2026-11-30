"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "./kit";
import { useSession } from "./session";
import { useRouter } from "next/navigation";
import { BRAND, BrandLockup } from "./brand";
import { useT } from "@/i18n";

const STEPS = [
  { eyebrow: "ASPEN", title: BRAND.descriptor, body: "ASPEN gives every autonomous AI agent an identity, a limit and an accountable record, so autonomy can scale without losing control.", pillars: true },
  { eyebrow: "The problem", title: "Agents can each stay under the limit and still overspend together.", body: "Per-request limits do not see the whole picture. Three agents can each pay under their cap and, together, exceed what the owner ever authorized. Delegation can also quietly widen an agent's permissions." },
  { eyebrow: "ASPEN PASSPORT · Identity & Authority", title: "Authority that can only shrink.", body: "PASSPORT gives each agent a signed credential and a mandate. When an agent delegates, the child can never hold more than its parent: scope, limit, budget and expiry." },
  { eyebrow: "ASPEN SENTINEL · Runtime Authorization", title: "Every action is decided before it executes.", body: "SENTINEL sits at the Digital Trust Border. It checks identity, signature, scope, limits and one atomic budget for the whole chain, then answers ALLOW, DENY or REVIEW. Payments here are simulated." },
  { eyebrow: "ASPEN SANDBOX · IMMUNE · BLACKBOX", title: "Test before trust. Detect, contain, prove.", body: "SANDBOX runs adversarial tests against the real engines. IMMUNE watches the recorded events for patterns and lets a human quarantine an agent. BLACKBOX rebuilds what happened from the evidence trail. First functional versions (v0.1)." },
  { eyebrow: "Start", title: "Watch one authority travel through all five products.", body: "The integrated demonstration takes about a minute: a human grants limited authority, an agent oversteps, SENTINEL blocks it, IMMUNE raises an alert, you confirm a quarantine, and BLACKBOX reconstructs the incident. Fixture agents, simulated payments." },
];
export function Onboarding({ onClose }: { onClose: () => void }) {
  const { t } = useT(); const [i, setI] = useState(0); const router = useRouter(); const ref = useRef<HTMLDivElement>(null);
  // Focus trap: focus moves into the dialog, Tab/Shift+Tab cycle inside it, Escape closes, focus returns to the opener. The page behind is inert.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null; ref.current?.focus();
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key !== "Tab" || !ref.current) return;
      const f = Array.from(ref.current.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex='-1'])"));
      if (f.length === 0) { e.preventDefault(); return; }
      const first = f[0], last = f[f.length - 1], a = document.activeElement;
      if (e.shiftKey && (a === first || a === ref.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("keydown", k); opener?.focus?.(); };
  }, [onClose]);
  const s = STEPS[i]; const last = i === STEPS.length - 1;
  const go = () => { onClose(); router.push("/convergence"); };
  return (
    <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-canvas/90 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="ob-title">
      <div ref={ref} tabIndex={-1} className="my-auto w-full max-w-xl rounded-lg border border-line-strong bg-surface-1 p-6 outline-none md:p-8">
        <div className="mb-8 flex items-center justify-between"><BrandLockup height={20} /><span className="text-[11px] tabular-nums text-fg-subtle">{i + 1} / {STEPS.length}</span></div>
        <div className="eyebrow text-accent-fg">{t(s.eyebrow)}</div>
        <h2 id="ob-title" className="mt-2 text-xl font-semibold leading-snug tracking-tight md:text-2xl">{t(s.title)}</h2>
        <p className="mt-3 text-sm leading-relaxed text-fg-muted">{t(s.body)}</p>
        {s.pillars && <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-subtle"><span className="eyebrow">{t(BRAND.pillars).replaceAll(" · ", "  ·  ")}</span></div>}
        {last && <div className="mt-5 flex items-center gap-3"><span className="rule-accent" /><span className="text-sm text-fg">{t(BRAND.motto)}</span></div>}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1.5" aria-hidden>{STEPS.map((_, k) => <span key={k} className={`h-1 w-6 rounded-full ${k === i ? "bg-accent" : "bg-surface-3"}`} />)}</div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>{t("Skip")}</Button>
            {i > 0 && <Button variant="secondary" onClick={() => setI(i - 1)}>{t("Back")}</Button>}
            {last ? <Button onClick={go}>{t("Open the integrated demo")}</Button> : <Button onClick={() => setI(i + 1)}>{t("Next")}</Button>}
          </div>
        </div>
      </div>
    </div>);
}
