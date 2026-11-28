# SECURITY.md — DRAFT (not published)

> **STATUS: MINUTA. Not the repository's `SECURITY.md`.** The reporting channel is **PENDING a founder decision**; **no contact is invented here**. Do not publish this file as `SECURITY.md` until the placeholder `[CONTACT — PENDING FOUNDER DECISION]` is replaced by a channel the founder actually controls. Documentation only; not legal advice. Consistent with `LICENSE-DRAFT-v0.5.md` item 4A.

# Security policy — ASPEN Genesis

ASPEN Genesis is an **evaluation prototype**: payments are simulated and the public demo is meant for fictitious data only. We still welcome responsible reports about the code and the demonstration.

## Scope
**In scope**
- The source code in this repository: PASSPORT (mandates, delegation, revocation), SENTINEL (gateway, decision, chain validation, budget, idempotency, human review), the simulated executor, the evidence chain, and the HTTP API.
- The behaviour of the public demonstration as an application: authorization bypass, one session reading or changing another session's data, spending beyond a shared budget, executing without an ALLOW, replaying or re-binding a human approval, credential or secret exposure, injection into the application.

**Out of scope**
- The infrastructure and accounts of the hosting providers (hosting, database, AI provider) and anything that is not this application.
- Denial-of-service, volumetric or load testing; aggressive scanning; brute-force or credential-stuffing; social engineering; physical attacks.
- Accessing, modifying or deleting **other people's sessions or data**.
- Issues listed under *Known limitations* below.

## Testing: local versus the public demo
- **Local testing is encouraged and needs no permission:** run the code on your own machine or infrastructure (see the README), with your own database and keys, and attack it as hard as you like: fuzzing, static analysis, adversarial tests, attempts to break the controls.
- **On the public demo**, normal use is welcome: run the demonstrations and the documented validation script (`scripts/prod-validate.mjs`) in your own isolated sessions with fictitious data. Please do **not** run load or denial-of-service tests, aggressive scans or intrusion attempts against the public deployment or its providers without written consent.
- If you find a way to see data that is not yours, **stop**, do not copy or keep it, and report what you did.

## How to report
1. Send the report to **[CONTACT — PENDING FOUNDER DECISION]**.
2. Include: a short description, the affected component and commit, step-by-step reproduction (preferably a local reproduction), the expected versus observed behaviour, and the impact you believe it has.
3. Do not include real personal data. Do not publish details before the issue is addressed or a reasonable time has passed.
4. This is a one-person prototype: **no response time or fix is promised**. Reports are acknowledged on a best-effort basis.

## Good-faith research
We do not intend to take action against good-faith research that stays within this policy. **This statement is not a legal guarantee**; the founder should confirm its wording with counsel before publishing.

## Known limitations (not vulnerabilities by themselves)
- Prompt injection is **not eliminated**: out-of-mandate actions are blocked, but an unwanted action *inside* the granted permissions can still happen.
- The evidence trail is hash-chained to detect edits within the trust model; it is **not** an immutable ledger.
- In the public demo the "human" approver is whoever holds the session link; agent credentials are bearer secrets.
- No load testing, external penetration test or independent audit has been done; the project's security assessment is a self-audit.
- Rate limiting exists but is best-effort.

## Data
See `docs/PRIVACY_NOTE.md` and the demo's `/privacy` page. Reports may contain personal data (yours); handle accordingly.
