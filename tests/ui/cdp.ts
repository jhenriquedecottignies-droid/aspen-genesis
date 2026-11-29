import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";

/** Minimal Chrome DevTools Protocol client for UI journey tests (no extra dependency). Needs Chrome and a running ASPEN server (ASPEN_UI_BASE). */
export const CHROME = process.env.ASPEN_CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const UI_BASE = process.env.ASPEN_UI_BASE ?? "";
export const uiEnabled = !!UI_BASE && existsSync(CHROME);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class Browser {
  private proc!: ChildProcess; port = 0;
  async launch() {
    this.port = 9800 + Math.floor(Math.random() * 150);
    this.proc = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${this.port}`, `--user-data-dir=/tmp/aspen-ui-${this.port}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
    for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${this.port}/json/version`); return this; } catch { await sleep(250); } }
    throw new Error("Chrome did not start");
  }
  async page(width = 1440, height = 900) {
    const tab = await (await fetch(`http://127.0.0.1:${this.port}/json/new?about:blank`, { method: "PUT" })).json();
    const p = new Page(tab.webSocketDebuggerUrl, tab.id, this.port); await p.init(width, height); return p;
  }
  close() { this.proc?.kill(); }
}

export class Page {
  private ws!: WebSocket; private id = 0; private pend = new Map<number, (d: { result?: { result?: { value?: unknown }; exceptionDetails?: unknown } }) => void>();
  constructor(private url: string, private tabId: string, private port: number) {}
  async init(width: number, height: number) {
    this.ws = new WebSocket(this.url); await new Promise((r) => (this.ws.onopen = r));
    this.ws.onmessage = (m) => { const d = JSON.parse(String(m.data)); if (d.id && this.pend.has(d.id)) { this.pend.get(d.id)!(d); this.pend.delete(d.id); } };
    await this.send("Page.enable"); await this.send("Network.enable");
    // each test page gets its own client address (ASPEN keys its rate limits on x-forwarded-for) so the suite does not exhaust the per-IP limits of the server under test
    const bypass = process.env.ASPEN_BYPASS_FILE ? (await import("node:fs")).readFileSync(process.env.ASPEN_BYPASS_FILE, "utf8").trim() : "";
    await this.send("Network.setExtraHTTPHeaders", { headers: { ...(bypass ? { "x-vercel-protection-bypass": bypass, "x-vercel-set-bypass-cookie": "true" } : {}), "x-forwarded-for": `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${1 + Math.floor(Math.random() * 250)}` } }); await this.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 });
  }
  send(method: string, params: Record<string, unknown> = {}) { return new Promise<{ result?: { result?: { value?: unknown }; exceptionDetails?: unknown } }>((res) => { const i = ++this.id; this.pend.set(i, res); this.ws.send(JSON.stringify({ id: i, method, params })); }); }
  async eval<T = unknown>(expr: string): Promise<T> { const r = await this.send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error("page eval failed: " + JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result?.result?.value as T; }
  async goto(path: string) { await this.send("Page.navigate", { url: UI_BASE + path }); for (let i = 0; i < 80; i++) { await sleep(150); if ((await this.eval<string>("document.readyState").catch(() => "")) === "complete") break; } await sleep(200); }
  async waitFor(expr: string, ms = 20000, what = expr) { const t = Date.now(); while (Date.now() - t < ms) { if (await this.eval<boolean>(`!!(${expr})`).catch(() => false)) return true; await sleep(150); } const snap = await this.eval<string>("document.location.pathname + ' | ' + (() => { const t = document.querySelector('main')?.innerText.replace(/\\s+/g, ' ') ?? ''; return t.slice(0, 700) + ' … ' + t.slice(-900); })()").catch(() => "(page unavailable)"); throw new Error("timeout waiting for: " + what + "\n   page: " + snap); }
  /** Clicks the first visible button/link whose text starts with `text`. */
  async click(text: string, sel = "button, a, [role=tab]") { const ok = await this.eval<boolean>(`(() => { const e = Array.from(document.querySelectorAll(${JSON.stringify(sel)})).find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)}) && x.getBoundingClientRect().width > 0); if (!e) return false; e.click(); return true; })()`); if (!ok) throw new Error("no clickable element starting with: " + text); }
  text() { return this.eval<string>("document.body.innerText"); }
  /** Fresh browser state for this origin (storage + the admin cookie jar are per Chrome profile, so a new Page keeps cookies; clear storage explicitly). */
  async fresh(path = "/privacy") { await this.goto(path); await this.eval("localStorage.clear(); 1"); }
  close() { this.ws?.close(); fetch(`http://127.0.0.1:${this.port}/json/close/${this.tabId}`).catch(() => {}); }
}
export { sleep };
