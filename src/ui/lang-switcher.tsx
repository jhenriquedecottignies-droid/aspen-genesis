"use client";
import { useEffect, useId, useRef, useState } from "react";
import { LANGS, useT } from "@/i18n";

/** Discreet language selector: globe + code + chevron, listbox popup, keyboard and screen-reader friendly. */
export function LangSwitcher() {
  const { lang, setLang, t } = useT();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null); const btn = useRef<HTMLButtonElement>(null); const id = useId();
  const [hi, setHi] = useState(0);
  const cur = LANGS.find((l) => l.code === lang)!;
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away); return () => document.removeEventListener("mousedown", away);
  }, [open]);
  useEffect(() => { if (open) { setHi(Math.max(0, LANGS.findIndex((l) => l.code === lang))); } }, [open, lang]);
  const pick = (i: number) => { setLang(LANGS[i].code); setOpen(false); btn.current?.focus(); };
  const onKey = (e: React.KeyboardEvent) => {
    if (!open) { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setOpen(true); } return; }
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); btn.current?.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setHi((hi + 1) % LANGS.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((hi + LANGS.length - 1) % LANGS.length); }
    else if (e.key === "Home") { e.preventDefault(); setHi(0); }
    else if (e.key === "End") { e.preventDefault(); setHi(LANGS.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(hi); }
    else if (e.key === "Tab") setOpen(false);
  };
  return (
    <div ref={root} className="relative" onKeyDown={onKey}>
      <button ref={btn} type="button" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined}
        aria-label={`${t("Language")}: ${cur.name}`} onClick={() => setOpen(!open)}
        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-fg-muted transition hover:bg-surface-2 hover:text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
        <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3Z" /></svg>
        <span className="font-mono text-xs tracking-wide">{cur.short}</span>
        <svg aria-hidden width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={`transition ${open ? "rotate-180" : ""}`}><path d="m2.5 4.5 3.5 3.5 3.5-3.5" /></svg>
      </button>
      {open && (
        <ul id={id} role="listbox" aria-label={t("Language")} aria-activedescendant={`${id}-${hi}`} tabIndex={-1} ref={(el) => el?.focus({ preventScroll: true })}
          className="absolute right-0 z-40 mt-1 w-40 overflow-hidden rounded-md border border-line-strong bg-surface-1 py-1 shadow-lg outline-none">
          {LANGS.map((l, i) => (
            <li key={l.code} id={`${id}-${i}`} role="option" aria-selected={l.code === lang} lang={l.code} onMouseEnter={() => setHi(i)} onClick={() => pick(i)}
              className={`flex min-h-[36px] cursor-pointer items-center justify-between gap-3 px-3 py-1.5 text-sm ${i === hi ? "bg-surface-2 text-fg" : "text-fg-muted"}`}>
              <span>{l.name}</span>
              <span className="flex items-center gap-2"><span className="font-mono text-[11px] text-fg-subtle">{l.short}</span>
                <span aria-hidden className={`text-accent-fg ${l.code === lang ? "" : "invisible"}`}>✓</span></span>
            </li>))}
        </ul>)}
    </div>);
}
