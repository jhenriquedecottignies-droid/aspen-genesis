"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Icon } from "./kit";
import { useSession } from "./session";
import { useRouter } from "next/navigation";

const STEPS = [
  { title: "What is ASPEN?", body: "ASPEN is trust infrastructure for autonomous AI agents: every action an agent takes has an identity, an authorization and an accountable history." },
  { title: "The problem", body: "Agents that can spend money or call tools are usually protected by per-request limits. Three agents can each stay under the limit and still, together, spend far more than the owner ever authorized — and delegation can quietly widen what an agent is allowed to do." },
  { title: "PASSPORT + SENTINEL", body: "PASSPORT issues signed mandates and only lets authority shrink as it is delegated. SENTINEL sits at the Digital Trust Border: it checks every request — identity, signature, scope, limits and one shared, atomic budget for the whole delegation chain — and answers ALLOW, DENY or REVIEW before anything executes. Payments here are simulated." },
  { title: "See it in one click", body: "Three agents each try to pay R$ 4,000 against one R$ 10,000 authority. Two succeed; the third is blocked because the shared budget is gone. No LLM and no cost involved." },
];
export function Onboarding({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0); const { runScenario, busy } = useSession(); const router = useRouter(); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus(); const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const s = STEPS[i]; const last = i === STEPS.length - 1;
  const go = async () => { await runScenario(5); onClose(); router.push("/"); };
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-canvas/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="ob-title">
      <div ref={ref} tabIndex={-1} className="w-full max-w-lg rounded-lg border border-line-strong bg-surface-1 p-6 shadow-2xl outline-none">
        <div className="mb-3 flex items-center gap-2 text-[11px] uppercase tracking-[0.1em] text-accent"><Icon.shield />Step {i + 1} of {STEPS.length}</div>
        <h2 id="ob-title" className="text-xl font-semibold">{s.title}</h2><p className="mt-2 text-sm leading-relaxed text-fg-muted">{s.body}</p>
        <div className="mt-6 flex items-center justify-between">
          <div className="flex gap-1.5" aria-hidden>{STEPS.map((_, k) => <span key={k} className={`h-1.5 w-6 rounded-full ${k === i ? "bg-accent" : "bg-surface-3"}`} />)}</div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>Skip</Button>
            {i > 0 && <Button variant="secondary" onClick={() => setI(i - 1)}>Back</Button>}
            {last ? <Button onClick={go} busy={!!busy}>Run the demo</Button> : <Button onClick={() => setI(i + 1)}>Next</Button>}
          </div>
        </div>
      </div>
    </div>);
}
