"use client";
/**
 * ASPEN i18n (Order 016-C). Presentation only: the English source string IS the key, so English is the
 * built-in fallback and nothing in the engines, APIs or evidence records is touched.
 * t("Run demo A"), t("{n} pending", { n: 3 }).  Dictionaries: src/i18n/dict/*.ts, one object per language.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DICT } from "./dict";

export type Lang = "en" | "pt" | "es";
export const LANGS: { code: Lang; short: string; name: string; locale: string }[] = [
  { code: "en", short: "EN", name: "English", locale: "en-US" },
  { code: "pt", short: "PT", name: "Português", locale: "pt-BR" },
  { code: "es", short: "ES", name: "Español", locale: "es-ES" },
];
const KEY = "aspen_lang";
let current: Lang = "en"; // read by non-hook helpers (brl, time) during render

export const currentLocale = () => LANGS.find((l) => l.code === current)!.locale;
/** Lookup with English fallback and {placeholder} interpolation. */
export function translate(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  let s = lang === "en" ? key : (DICT[lang]?.[key] ?? key);
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}
/** For helpers called during render of a component that already called useT(). */
export const tr = (key: string, vars?: Record<string, string | number>) => translate(current, key, vars);

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (key: string, vars?: Record<string, string | number>) => string };
const C = createContext<Ctx>({ lang: "en", setLang: () => {}, t: (k, v) => translate("en", k, v) });
export const useT = () => useContext(C);
export const useLang = () => useContext(C);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setL] = useState<Lang>("en");
  useEffect(() => { try { const s = localStorage.getItem(KEY); if (s === "pt" || s === "es" || s === "en") { current = s; setL(s); } } catch { /* storage may be blocked */ } }, []);
  useEffect(() => { current = lang; document.documentElement.lang = lang; }, [lang]);
  const setLang = useCallback((l: Lang) => { current = l; setL(l); try { localStorage.setItem(KEY, l); } catch { /* ignore */ } }, []);
  const t = useCallback((key: string, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);
  const v = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
