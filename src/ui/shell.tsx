"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { SessionProvider, useSession } from "./session";
import { Button, ErrorNotice, Notice } from "./kit";
import { maskId } from "./mask";
import { Onboarding } from "./onboarding";
import { BRAND, BrandLockup } from "./brand";
import { LangProvider, useT } from "@/i18n";
import { LangSwitcher } from "./lang-switcher";

const GROUPS: { label: string; items: { href: string; label: string; sub?: string }[] }[] = [
  { label: "Overview", items: [{ href: "/", label: "Command Center" }, { href: "/convergence", label: "Integrated Demo", sub: "Five products, one story" }] },
  { label: "Products", items: [{ href: "/sandbox", label: "SANDBOX", sub: "Test Before Trust" }, { href: "/passport", label: "PASSPORT", sub: "Identity & Authority" }, { href: "/sentinel", label: "SENTINEL", sub: "Runtime Authorization" }, { href: "/immune", label: "IMMUNE", sub: "Detection & Containment" }, { href: "/blackbox", label: "BLACKBOX", sub: "Evidence & Forensics" }] },
  { label: "Operations", items: [{ href: "/authority", label: "Authority Flow" }, { href: "/authorization", label: "Authorization Center" }, { href: "/activity", label: "Activity & Logs" }] },
];

function Shell({ children }: { children: ReactNode }) {
  const { t } = useT(); const path = usePathname(); const { run, error, clearError, newSession, endSession, notice, clearNotice, state } = useSession();
  const [guide, setGuide] = useState(false); const [ending, setEnding] = useState(false);
  useEffect(() => { if (!localStorage.getItem("aspen_onboarded")) setGuide(true); }, []);
  const close = () => { localStorage.setItem("aspen_onboarded", "1"); setGuide(false); };
  const pending = state?.pending_reviews.length ?? 0;
  return (
    <>
    <div id="app-root" inert={guide} className="min-h-screen md:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-fg focus:px-3 focus:py-1.5 focus:text-canvas">{t("Skip to content")}</a>
      <aside className="border-b border-line bg-canvas md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
        <Link href="/" aria-label={t("ASPEN — Command Center")} className="block px-5 py-4 md:py-6"><BrandLockup height={22} /><div className="eyebrow mt-3 hidden text-fg-subtle md:block">{BRAND.edition} · FLIP 01</div></Link>
        <nav aria-label={t("Primary")} className="flex gap-1 overflow-x-auto px-3 pb-2 md:block md:flex-1 md:space-y-5 md:overflow-visible md:pb-0">
          {GROUPS.map((g) => (
            <div key={g.label} className="flex shrink-0 gap-1 md:block md:space-y-0.5">
              <div className="eyebrow hidden px-3 pb-1 text-fg-subtle md:block">{t(g.label)}</div>
              {g.items.map((i) => { const on = i.href === "/" ? path === "/" : path.startsWith(i.href);
                return <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} className={`relative flex shrink-0 items-center justify-between gap-2 rounded-md px-3 py-1.5 text-sm transition md:py-2 ${on ? "bg-surface-2 text-fg" : "text-fg-muted hover:bg-surface-1 hover:text-fg"}`}>
                  {on && <span aria-hidden className="absolute inset-y-1.5 left-0 hidden w-0.5 rounded-full bg-accent md:block" />}
                  <span><span className="block leading-tight">{t(i.label)}</span>{i.sub && <span className="hidden text-[11px] leading-tight text-fg-subtle md:block">{t(i.sub)}</span>}</span>
                  {i.href === "/authorization" && pending > 0 && <span className="rounded-sm bg-review-soft px-1.5 text-[11px] font-semibold text-review" aria-label={t("{n} pending", { n: pending })}>{pending}</span>}
                </Link>; })}
            </div>))}
        </nav>
        <div className="hidden space-y-2 px-5 py-5 text-[11px] leading-relaxed text-fg-subtle md:block">
          <p><span className="text-fg-muted">{t("Five products, v0.1:")}</span>{" "}{t("first functional versions; PASSPORT and SENTINEL are the deepest. Digital Risk Twin is roadmap.")}</p>
          <p>{t("Prototype for evaluation. Payments are")}{" "}<b className="text-fg-muted">{t("simulated")}</b>{t("; no real money moves. Do not enter personal, financial or confidential data.")}{" "}<Link href="/privacy" className="inline-block py-1.5 text-accent-fg underline underline-offset-2 hover:text-fg">{t("Privacy & data")}</Link></p>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2 text-xs md:px-8">
          <div className="text-fg-subtle"><span className="font-mono text-fg-muted" title={t("Only the last 4 characters are shown")}>{maskId(run)}</span> <span className="hidden sm:inline">{t("· isolated · records removed by a cleanup job (typically within ~48 h, not guaranteed)")}</span></div>
          <div className="flex flex-wrap items-center gap-2"><Link href="/privacy" className="rounded-md px-3 py-1.5 text-sm text-fg-muted hover:bg-surface-2 hover:text-fg">{t("Privacy")}</Link><Button variant="ghost" onClick={() => setGuide(true)}>{t("Guide")}</Button><Button variant="secondary" onClick={() => void newSession()}>{t("New session")}</Button>{ending ? <span className="inline-flex items-center gap-1.5" role="group" aria-label={t("Confirm ending the session")}><span className="text-fg-muted">{t("Delete this session's data now?")}</span><Button variant="reject" onClick={() => { setEnding(false); void endSession(); }}>{t("Delete")}</Button><Button variant="ghost" onClick={() => setEnding(false)}>{t("Cancel")}</Button></span> : <Button variant="ghost" onClick={() => setEnding(true)}>{t("End session")}</Button>}<LangSwitcher /></div>
        </div>
        <main id="main" className="mx-auto max-w-6xl px-4 py-7 md:px-8">
          {notice && <div className="mb-4 flex items-start justify-between gap-3" role="status"><Notice tone="review">{t(notice)}</Notice><Button variant="ghost" onClick={clearNotice}>{t("Dismiss")}</Button></div>}
          {error && <div className="mb-4"><ErrorNotice><div className="font-medium">{error.title}</div><div className="mt-0.5 text-fg-muted">{error.message}</div>
            <div className="mt-2 flex gap-2">{error.action === "new_session" && <Button variant="secondary" onClick={() => { clearError(); void newSession(); }}>{t("Start a new session")}</Button>}<Button variant="ghost" onClick={clearError}>{t("Dismiss")}</Button></div></ErrorNotice></div>}
          {children}
        </main>
      </div>
    </div>
      {guide && <Onboarding onClose={close} />}
    </>
  );
}
export const AppShell = ({ children }: { children: ReactNode }) => <LangProvider><SessionProvider><Shell>{children}</Shell></SessionProvider></LangProvider>;
