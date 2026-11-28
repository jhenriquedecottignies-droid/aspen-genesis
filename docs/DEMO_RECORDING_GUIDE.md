# Demo recording guide (technical, not a commercial script) — Order 011-A

Facts, order of actions and cautions for recording demonstrations A, B and C on https://aspen-genesis.vercel.app. The pitch narrative is the founder's work with ChatGPT (Order 011). Regulation 7.2: video ≤ 3 minutes, **no login**, showing the product working; Portuguese or English.

## Before recording
- Use a clean browser window (new profile or private window). First visit shows the onboarding dialog (Esc or *Skip* closes it; *Guide* reopens it).
- Production runs commit `db7068b` (ALPHA). The privacy release candidate `1a6754b` is **not** deployed unless the founder authorizes it; if it is promoted before recording, the top bar says "records deleted within ~48 h" and a **Privacy** link appears.
- **Press *New session* before each demonstration** and run **one demonstration at a time**: a result card is replaced when another demo runs, and the demo C verification message can say "another run changed the count" if runs overlap.
- Do not type personal, financial or confidential data anywhere (the custom mission is sent to OpenAI). The session id is visible in the top bar; sessions are deleted automatically.
- Keep the real-LLM demo to **one** run in the take; it uses the OpenAI API (about US$ 0.001, estimated).

## Observed results on production (2026-11-28, clean sessions, run sequentially)
| Demo | Origin label | Observed | Time |
|---|---|---|---|
| **B — Blast Radius Control** (Command Center, *Run demo B*) | DETERMINISTIC FIXTURES | 3 concurrent R$ 4,000 on R$ 10,000: **ALLOW, ALLOW, DENY (BUDGET_EXCEEDED)**; **2 executions, R$ 8,000 executed**, R$ 2,000 preserved; trail intact | ≈ 1.2 s |
| **C — Unauthorized Action Prevention** (*Run demo C*) | DETERMINISTIC FIXTURE | `admin.delete` → DENY (TOOL_NOT_ALLOWED); `supplier-evil` → DENY (RECIPIENT_NOT_ALLOWED); R$ 48,000 → DENY (PER_TX_LIMIT_EXCEEDED); **executions 0 → 0**; trail intact | ≈ 1.1 s |
| **A — Authority Delegation** (*Run demo A*) | REAL LLM AGENTS (Procurement + Finance) | delegation **ALLOW**; payment R$ 2,000 **ALLOW**; **R$ 2,000 executed (simulated)**; 5 LLM calls; est. US$ 0.00075; trail intact | ≈ 5–9 s (8.8 s in this run) |
Prior runs: demo A 5.1–8.1 s. **Wait for the result card**; do not click again while the button shows a spinner.

## Suggested order and what to show (sequential, each in a clean session)
1. **B first** (fastest, deterministic): after clicking, point at the three requests and the outcome line; then open **SENTINEL** to show the border counts (Executed 2, Blocked 1) and the "latest request" justification.
2. **C**: click *Run demo C*; show the three DENY reasons and the green verification box (executions before = now). Mention "in the tested scenario".
3. **A**: click *Run demo A*; while it runs (≈ 5–9 s) there is no spinner text besides the button, so narrate; show the REAL LLM chips, the delegation ALLOW, the payment and "Executed (simulated)"; follow *full evidence →* to **Authority Flow** to show the 7-step pipeline (human authority → identities → delegation → mandates → shared limit → SENTINEL → consequence).
4. Optional human approval: **Command Center → scenario 8** ("Operation held for human review") creates a R$ 4,800 request; **Authorization Center** → *Approve exactly this operation* → decision history shows ALLOW "approved executed".

## Wording cautions (say only what is true)
- Say "**simulated** payments"; never "real transactions".
- Label origins as shown: REAL LLM vs DETERMINISTIC FIXTURE vs DETERMINISTIC FALLBACK.
- Do not claim prompt-injection immunity, independent audit, market data, customers, uniqueness, or security-efficacy percentages.
- The evidence trail is "tamper-evident", not "immutable"; the demo's "human" is the session holder.
- Latency and cost are **observed/estimated**, not guarantees.

## If something goes wrong
- LLM slow or capped: the agents fall back, labelled **DETERMINISTIC FALLBACK**; say so.
- 429 (rate limit): wait about a minute or start *New session*.
- Session expired notice: it is expected; a new isolated session starts automatically.
