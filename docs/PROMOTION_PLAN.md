# Promotion and rollback plan — `dev-order-006` → production (NOT executed; awaiting founder authorization)

**Current public version:** commit `f6cae3a` (branch `main`), https://aspen-genesis.vercel.app. **Candidate:** `dev-order-006`.

## Rehearsed on 2026-11-27 (evidence)
- Logical backup of the public DB: `~/aspen-backups/prod-pre-promotion-20261127-2031.dump` (pg_dump 18 via Docker, direct connection).
- Restored into a scratch Postgres 18; migrations 003+004 applied twice (idempotent); row counts identical; 21/21 existing hash chains still verify; constraints present.
- **New app: 76/76 tests on the migrated prod copy. Previous public app: 44/44 on the migrated schema** (⇒ rollback-compatible).
- Migration 003 (additive: nullable columns, new `reviews` table, widened status CHECK) and 004 (`ON DELETE CASCADE` on `reviews`; `executions` CHECK `simulated = true`) are backward-compatible with the previous app.

## Steps (when authorized)
1. Fresh backup: `pg_dump` (direct URL, Docker `postgres:18-alpine`) **and** a Neon branch `pre-promotion` (copy-on-write; free plan has room).
2. Note the current deployment URL (`vercel ls --prod`) for rollback.
3. `pnpm migrate` against the public DB (additive; safe while the old app runs).
4. Re-run: local suite + isolated Neon suite on the release commit; secret scan (tracked files, history, vault, build).
5. Set/verify env vars in Vercel (existing: `DATABASE_URL`, `OPENAI_API_KEY`, `ASPEN_SIGNING_JWK`, `ASPEN_CRED_SECRET`, `CRON_SECRET`). `ASPEN_ALLOW_FRAMING` must **not** be set.
6. Ensure `public/_audit/` is absent (git-ignored; verify before deploy).
7. `vercel deploy --prod`; run `node scripts/smoke.mjs`; check `/api/health`, headers (X-Frame-Options present), cron route 401 without secret.
8. Watch the first sessions; check LLM estimated cost.

## Rollback
- **Application:** `vercel rollback` (or redeploy `f6cae3a`); no schema rollback is needed (schema is a superset).
- **Data:** restore from the dump into a new Neon branch and repoint `DATABASE_URL` only if data corruption is suspected (public data is ephemeral demo sessions, deleted after 24 h; no personal data).
- **Triggers:** smoke failure, error-rate spike, any secret exposure, any real-payment path (none can exist: DB CHECK + static test).

## Constraints
No paid services; OpenAI budget ≤ US$ 50; do not touch other projects. Hack Brasil freeze (8.4) applies to finalists after 30/11 23h59: **promote and publish before the deadline; no commits afterwards if finalist.**
