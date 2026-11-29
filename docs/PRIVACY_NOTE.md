# ASPEN Genesis demonstration — privacy and data governance note (draft v2, Order 011-A)

**Scope:** the public *demonstration* at https://aspen-genesis.vercel.app (no login, simulated payments). Proportional to a prototype; **not** a full privacy policy and **not** legal advice. Reviewed against the code and the production database on 2026-11-28 (Order 010). The Hack Brasil Regulation (6.9) forbids exposing real third-party personal data in demos.

## 1. What the demo stores (production Postgres on Neon, region us-east-2)
| Data | Where | Personal data? | Retention |
|---|---|---|---|
| Session id (random, in `localStorage` and the DB) | `runs`, browser | pseudonymous identifier of a visit | with the session (§2) |
| **Network-address pseudonym** = first 24 hex chars of **HMAC-SHA256(server secret, client IP)** | **only** inside rate-limit keys `ip:<hmac>:<route>` in `rate_limits` | **Treat as personal data (pseudonymous), not anonymous.** The HMAC key stays on the server, so the value cannot be reversed by enumerating addresses without the secret; anyone holding the secret can still recompute it for a known IP | counters expire in about 2 days; **no longer stored in `runs`** since this patch (`runs.ip_hash` stays NULL; the column remains because no migration was authorized) |
| Agent/mandate/action/event/execution rows (fictitious suppliers, amounts, mandates, hash-chained events) | `agents`, `mandates`, `actions`, `events`, `executions`, `reviews` | no, unless a visitor types personal data | with the session |
| LLM usage counters (tokens, estimated cost) | `llm_usage` | no | with the session |
| Free-text mission (≤ 400 chars): **first 160 characters** stored in `events.summary`; **full text sent to OpenAI** | `events`; OpenAI API | **possible, if a visitor types personal data** | with the session; OpenAI per its terms |
No names, emails, tracking cookies, analytics or accounts. Browser `localStorage` keys: `aspen_run`, `aspen_sandbox_run`, `aspen_onboarded` (functional). One strictly necessary first-party cookie per session (`aspen_adm_<id>`: HttpOnly, SameSite=Strict, path-scoped to that session, about 24 h) carries the session's administrative capability; it is not readable by scripts and not sent cross-site. The interface masks the session id (last 4 characters); `End session` deletes the session's data immediately.

### 1.1 IP pseudonym: necessity, purpose, minimization (assessment)
- **Need:** per-client rate limits are the abuse control of a public, no-login demo that spends LLM budget; a global-only limit would let one client exhaust the budget for everyone. The identifier is therefore needed, but **only as a counter key**.
- **Minimization done:** (1) stopped writing the identifier to `runs` (it was never read; unnecessary processing eliminated); (2) replaced the unsalted SHA-256 (enumerable over the IPv4 space) with **HMAC-SHA256 keyed by a server secret**; (3) the raw IP is never stored; only the first `X-Forwarded-For` hop is used in memory.
- **Key:** `ASPEN_IP_HMAC_SECRET` if set, otherwise derived with domain separation from `ASPEN_CRED_SECRET` (already set in production, so **no new configuration is required**); with neither (local dev) an ephemeral per-process key. **Rotation:** change the secret; counters simply reset (they expire in ~2 days anyway). Impact on rate limiting: none beyond the reset.
- **Not done / still true:** it remains a pseudonymous identifier; Vercel and Neon may log client IPs independently; no claim of anonymization.
- **Further reduction (proposal, not implemented):** shorter counter retention (hour windows are already minimal), or key rotation on a schedule. A fuller alternative (token-bucket in memory/edge, no DB identifier) needs an architectural change and stays **blocked** pending authorization.

## 2. Retention in practice
- **Intended validity versus effective expiry:** a session is *meant* to last about 24 h. This is a policy, **not an enforced expiry**: the API does not reject older sessions, so until the cleanup runs a session older than 24 h stays reachable by anyone who has its id.
- **Deletion depends on a routine:** `cleanupExpired` removes sessions older than 24 h (a) opportunistically, up to 20 per call, each time a **new session is created**, and (b) by a **daily cron at 06:00 UTC** (`/api/cron/cleanup`). Worst case a record can outlive 24 h by up to ~24 h (**about 48 h**), and **no deletion time is guaranteed**: if both triggers fail or are disabled, records stay. Evidence: on 2026-11-28 20:32 UTC the oldest production session dated from 2026-11-27 21:34 UTC.
- **UI wording (release candidate):** "records removed by a cleanup job (typically within ~48 h, not guaranteed)"; the expired-session notice, the Activity page and `/privacy` say the same.
- **Rate-limit counters:** ~2 days.
- **Backups:** logical database backups made before releases exist only on the maintainer's private storage, contain demo data and are not published; they should be deleted after the event. Neon's own history/backups follow the plan's history window (not verified for this project).

## 3. Data sent to third parties
- **OpenAI** (only for flows with real LLM agents): system prompts, the mission text, tool descriptions and tool results of the session (fictitious data; never credentials, mandate ids or secrets). **Known (public documentation, checked 2026-11-28, https://developers.openai.com/api/docs/guides/your-data):** API abuse-monitoring logs are kept for up to 30 days by default (zero-data-retention only for approved customers). **Not verified:** the terms and retention that apply to this specific account.
- **Vercel** (hosting, network/runtime logs including client IPs) and **Neon** (database hosting): processors under their own terms. **Known (public docs, secondary sources, checked 2026-11-28):** Vercel runtime-log retention depends on plan (about 1 hour to 1 day on free/pro tiers, 30 days with Observability Plus; sources disagree); Neon keeps a point-in-time history window set per project and plan (about 6–24 h free, up to 30 days on higher plans; sources differ). **Not verified:** the plan and settings actually in use.
- The application sends nothing to analytics, advertising or sales services.

## 4. Deletion
Automatic: daily cleanup (above). Manual: none exposed to visitors; the operator can delete a session by id. A visitor can start a new session at any time; the old one is not reachable without its id.

## 5. Statements this note does NOT make
It does not claim that no personal data is processed (IP hashes and any typed text may be); it does not claim anonymization; it does not claim GDPR/LGPD compliance; it does not cover the Hack Brasil platform's own processing (see https://hackbrasil.com/privacidade, not reviewed here).

## 6. Visitor-facing text (now implemented in the release candidate; see `/privacy`)
"This is an evaluation prototype. Payments are simulated. Please do not enter personal data. For abuse prevention we keep a pseudonymous hash of your network address and a random session id for up to about 48 hours; sessions are then deleted. Missions you type may be processed by OpenAI when real LLM agents run."

## 7. Open items for the founder
1. **Approve promotion** of release candidate `dev-order-011a` (retention wording, `/privacy` page, mission-box warning, HMAC key, no `ip_hash` storage); production is unchanged until then.
2. **Define the privacy contact and the controller** (none is stated anywhere; none was invented).
3. Decide whether to shut the demo down or keep it after the event (and delete the developer-machine backups).
4. Legal review (LGPD bases, controller, international transfers to US providers) if the demo stays online after the event.
