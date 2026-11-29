/** Turns an HTTP outcome or a flow result into a message a person can act on. Never exposes capabilities, ids or internals. */
export type ProblemKind = "rate_limit" | "service_busy" | "llm_session_limit" | "llm_global_limit" | "llm_unavailable" | "llm_simulated" | "expired" | "admin" | "cross_site" | "containment" | "invalid" | "internal" | "network";
export type Problem = { kind: ProblemKind; title: string; message: string; action?: "new_session" | "retry" | "wait"; retry_after_s?: number };
type Body = { error?: string; message?: string; scope?: string; retry_after_s?: number } | null | undefined;

const SCOPE: Record<string, string> = { sessions: "creating sessions", sandbox: "creating test sessions", crashtest: "running crash tests", flow: "running real-LLM missions", agent: "running the agent", scn: "running scenarios", review: "approvals", admin: "administrative actions", quar: "quarantine requests", convergence: "the integrated demonstration" };

export function classify(status: number, body?: Body): Problem {
  const code = body?.error;
  if (status === 429 || code === "RATE_LIMITED") {
    const what = SCOPE[body?.scope ?? ""] ?? "this kind of request"; const w = body?.retry_after_s;
    return { kind: "rate_limit", title: "Usage limit reached", message: `Too many requests for ${what}. This protects the public demo and is not an error in your session.${w ? ` Try again in about ${w >= 120 ? Math.ceil(w / 60) + " minutes" : w + " seconds"}.` : " Wait a moment and try again."}`, action: "wait", retry_after_s: w };
  }
  if (code === "LIMITER_UNAVAILABLE") return { kind: "service_busy", title: "Protection service unavailable", message: "The rate limiter is temporarily unavailable, so the request was refused to stay safe. Try again shortly.", action: "retry" };
  if (status === 401 || code === "ADMIN_CAPABILITY_REQUIRED") return { kind: "admin", title: "This browser cannot act on this session", message: "Only the browser that created a session holds the right to change it. The session was probably created elsewhere, or its cookie expired. Start a new session to continue.", action: "new_session" };
  if (code === "CROSS_SITE_REQUEST") return { kind: "cross_site", title: "Request refused", message: "The request did not come from this page, so it was refused. Reload and try again.", action: "retry" };
  if (code === "AGENT_CREDENTIAL_NOT_ADMIN") return { kind: "admin", title: "Request refused", message: "Agent credentials cannot perform administrative actions.", action: "retry" };
  if (code === "CONTAINMENT_NOT_APPLIED") return { kind: "containment", title: "The quarantine was NOT applied", message: "The containment could not be recorded together with its evidence, so it was rolled back as a whole: the agent still holds its authority, nothing was revoked and nothing was recorded. It is safe to try again. SENTINEL keeps enforcing the existing limits meanwhile.", action: "retry" };
  if (code === "ALERT_NOT_FOUND" || code === "ALERT_AGENT_MISMATCH") return { kind: "invalid", title: "Alert not valid", message: body?.message ?? "That alert does not exist for this agent in this session.", action: "retry" };
  if (status === 404 || code === "SESSION_NOT_FOUND") return { kind: "expired", title: "Session not found", message: "Sessions are meant to last about 24 hours; records are removed by a cleanup job (typically within about 48 hours, not guaranteed), or the session was ended. Start a new session to continue.", action: "new_session" };
  if (status === 400 || status === 415 || status === 422) return { kind: "invalid", title: "Request not accepted", message: "The request was malformed. Reload the page and try again.", action: "retry" };
  if (status >= 500) return { kind: "internal", title: "Something went wrong on our side", message: "An internal error occurred and nothing was assumed to have succeeded. Try again; if it repeats, start a new session.", action: "retry" };
  return { kind: "internal", title: "Request failed", message: "The request did not complete. Try again.", action: "retry" };
}
export const networkProblem = (): Problem => ({ kind: "network", title: "Network problem", message: "The server could not be reached. Check your connection and try again.", action: "retry" });

/** Explains why a real-LLM flow ran as a labeled deterministic fallback (from the recorded trace). */
export function llmProblem(trace: { summary: string }[] | undefined, modes: { procurement: string; finance: string }): Problem | null {
  if (modes.procurement !== "deterministic_fallback" && modes.finance !== "deterministic_fallback") return null;
  const t = (trace ?? []).map((x) => x.summary).find((s) => /FALLBACK|fault injection/i.test(s)) ?? "";
  if (/fault injection/i.test(t)) return { kind: "llm_simulated", title: "Simulated LLM outage", message: "This run injected a provider outage on purpose; the agents ran as labeled deterministic fallbacks." };
  if (/per-session/i.test(t)) return { kind: "llm_session_limit", title: "Session LLM limit reached", message: "This session used its allowance of real-LLM calls, so the agents ran as labeled deterministic fallbacks. Start a new session for more." , action: "new_session" };
  if (/global|spend|cap/i.test(t)) return { kind: "llm_global_limit", title: "Demo spending limit reached", message: "The public demo's overall LLM budget is exhausted, so the agents ran as labeled deterministic fallbacks. Real-LLM runs resume when the budget resets." };
  if (/not configured/i.test(t)) return { kind: "llm_unavailable", title: "No LLM configured", message: "This deployment has no model key, so the agents ran as labeled deterministic fallbacks." };
  return { kind: "llm_unavailable", title: "The LLM was unavailable", message: "The model provider did not answer, so the agents ran as labeled deterministic fallbacks. The controls (PASSPORT, SENTINEL) behaved the same." };
}
