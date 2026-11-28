"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { SessionProvider, useSession } from "./session";
import { Button, ErrorNotice, Notice } from "./kit";
import { Onboarding } from "./onboarding";
import { BRAND, BrandMark } from "./brand";

const NAV = [
  { href: "/", n: "01", label: "Command Center" }, { href: "/passport", n: "02", label: "PASSPORT" }, { href: "/sentinel", n: "03", label: "SENTINEL" },
  { href: "/authority", n: "04", label: "Authority Flow" }, { href: "/authorization", n: "05", label: "Authorization Center" }, { href: "/activity", n: "06", label: "Activity & Logs" },
];

function Shell({ children }: { children: ReactNode }) {
  const path = usePathname(); const { run, error, clearError, newSession, notice, clearNotice } = useSession();
  const [guide, setGuide] = useState(false);
  useEffect(() => { if (!localStorage.getItem("aspen_onboarded")) setGuide(true); }, []);
  const close = () => { localStorage.setItem("aspen_onboarded", "1"); setGuide(false); };
  return (
    <>
    <div id="app-root" inert={guide} className="min-h-screen md:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-1.5 focus:text-canvas">Skip to content</a>
      <aside className="border-b border-line bg-surface-1 md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center gap-2 px-4 py-3 md:py-5"><BrandMark />
          <div><div className="text-sm font-semibold tracking-wide">{BRAND.name}</div><div className="text-[11px] uppercase tracking-[0.12em] text-fg-subtle">{BRAND.edition} · Trust Infrastructure</div></div></div>
        <nav aria-label="Primary" className="flex gap-1 overflow-x-auto px-2 pb-2 md:block md:space-y-0.5 md:overflow-visible md:pb-0">
          {NAV.map((i) => { const on = i.href === "/" ? path === "/" : path.startsWith(i.href);
            return <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} className={`flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-sm transition ${on ? "bg-surface-3 text-fg" : "text-fg-muted hover:bg-surface-2 hover:text-fg"}`}><span className="font-mono text-[11px] text-fg-subtle">{i.n}</span>{i.label}</Link>; })}
        </nav>
        <div className="hidden px-4 py-4 text-[11px] leading-relaxed text-fg-subtle md:absolute md:bottom-0 md:block md:w-60">Prototype for evaluation. Payments are <b className="text-fg-muted">simulated</b>; no real money moves. Do not enter personal data.</div>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-1/60 px-4 py-2 text-xs md:px-8">
          <div className="text-fg-subtle">Session <span className="font-mono text-fg-muted">{run ?? "…"}</span></div>
          <div className="flex gap-2"><Button variant="ghost" onClick={() => setGuide(true)}>Guide</Button><Button variant="secondary" onClick={() => void newSession()}>New session</Button></div>
        </div>
        <main id="main" className="mx-auto max-w-6xl px-4 py-6 md:px-8">
          {notice && <div className="mb-4 flex items-start justify-between gap-3" role="status"><Notice tone="review">{notice}</Notice><Button variant="ghost" onClick={clearNotice}>Dismiss</Button></div>}
          {error && <div className="mb-4" onClick={clearError}><ErrorNotice>{error}</ErrorNotice></div>}
          {children}
        </main>
      </div>
    </div>
      {guide && <Onboarding onClose={close} />}
    </>
  );
}
export const AppShell = ({ children }: { children: ReactNode }) => <SessionProvider><Shell>{children}</Shell></SessionProvider>;
