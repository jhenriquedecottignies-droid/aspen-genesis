# ASPEN Genesis demonstration — privacy and data governance note (draft)

**Scope:** the public *demonstration* at https://aspen-genesis.vercel.app (no login, simulated payments). Proportional to a prototype; **not** a full privacy policy and **not** legal advice. Reviewed against the code and the production database on 2026-11-28 (Order 010). The Hack Brasil Regulation (6.9) forbids exposing real third-party personal data in demos.

## 1. What the demo stores (production Postgres on Neon, region us-east-2)
| Data | Where | Personal data? | Retention |
|---|---|---|---|
| Session id (random, in the URL/localStorage) | `runs`, browser `localStorage` | pseudonymous identifier of a visit | session rows are deleted by a daily cleanup |
| `ip_hash` = first 24 hex chars of SHA-256("ip:" + client IP), **unsalted** | `runs.ip_hash`; also inside rate-limit keys `ip:<hash>:<route>` in `rate_limits` | **Treat as personal data.** An unsalted hash of an IPv4 address can be reversed by enumeration, so it is **pseudonymization, not anonymization** | `runs`: with the session; `rate_limits` rows: cleaned after ~48 h |
| Agent/mandate/action/event/execution rows (fictitious suppliers, amounts, mandates, hash-chained events) | `agents`, `mandates`, `actions`, `events`, `executions`, `reviews` | no, unless a visitor types personal data into the free-text mission | with the session |
| LLM usage counters (tokens, estimated cost) | `llm_usage` | no | with the session |
| Free-text "custom mission" (≤ 400 chars) | sent to OpenAI; summarized into events (`events.summary`) | **possible, if a visitor types personal data** | with the session |
No names, emails, cookies for tracking, analytics scripts or accounts are implemented by the application. Only `localStorage` keys `aspen_run` and `aspen_onboarded` are used (functional).

## 2. Retention in practice
The UI says sessions are deleted after 24 h. The deletion job (`/api/cron/cleanup`) runs **once a day (06:00 UTC)** and removes sessions older than 24 h, so a session can live **up to about 48 h** (24 h + until the next daily run). Evidence: on 2026-11-28 20:32 UTC the oldest production session dated from 2026-11-27 21:34 UTC. **Recommendation (needs a separate, approved text change):** say "within 48 h".

## 3. Data sent to third parties
- **OpenAI** (only for flows with real LLM agents): system prompts, the mission text, tool descriptions and tool results of the session (fictitious data; never credentials, mandate ids or secrets — tools do not expose them). OpenAI's own retention/abuse-monitoring terms apply and were **not** verified in this order.
- **Vercel** (hosting, edge/network logs, IP addresses of requests) and **Neon** (database hosting): processors under their own terms and retention; the application does not control platform logs.
- The application sends nothing to analytics, advertising or sales services.

## 4. Deletion
Automatic: daily cleanup (above). Manual: none exposed to visitors; the operator can delete a session by id. A visitor can start a new session at any time; the old one is not reachable without its id.

## 5. Statements this note does NOT make
It does not claim that no personal data is processed (IP hashes and any typed text may be); it does not claim anonymization; it does not claim GDPR/LGPD compliance; it does not cover the Hack Brasil platform's own processing (see https://hackbrasil.com/privacidade, not reviewed here).

## 6. Visitor-facing text (proposed, English)
"This is an evaluation prototype. Payments are simulated. Please do not enter personal data. For abuse prevention we keep a pseudonymous hash of your network address and a random session id for up to about 48 hours; sessions are then deleted. Missions you type may be processed by OpenAI when real LLM agents run."

## 7. Open items for the founder
1. Approve showing the text in §6 in the UI (not done: feature freeze, production unchanged).
2. Decide whether to correct "24 h" to "48 h" in the UI.
3. Legal review of controller identity and applicable bases (LGPD) if the demo stays online after the event.
