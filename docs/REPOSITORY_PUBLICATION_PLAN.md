# Repository publication plan (Order 011-A) — NOT EXECUTED

**Status:** plan and checklist only. The repository is **not published**, has **no remote**, and nothing below was run against GitHub. Publication stays **BLOCKED** until the founder approves in writing (a) a license text and (b) the ownership position, and decides the open items in §5. Documentation only; not legal advice.

## 1. Verified state (2026-11-28)
| Item | State |
|---|---|
| Local repository | `~/Projects/aspen-genesis`, **linear history**, 30+ commits; first commit **2026-11-27 15:27 BRT** "Initial commit from Create Next App" (boilerplate origin declared, Regulation 6.2); no fork, no imported history, no remote |
| Branches | `main` = `f6cae3a` (old production); `dev-order-006`, `dev-order-009` (`db7068b`, **deployed**), `dev-order-011a` (privacy RC, **not deployed**). `main` **is an ancestor** of `dev-order-011a`, so a fast-forward merge is possible; **no merge was done** |
| What is evaluated | Regulation 7.1: the state of the **last commit pushed to GitHub** before 30/11 23h59 (BRT). The default branch must therefore contain the final version |
| README, `.env.example`, `.gitignore` | ready; `.env.example` was untracked before Order 010 (fixed) and now allows `ASPEN_IP_HMAC_SECRET` |
| Reproducible install | verified by a clean clone: install, migrate, typecheck, build, 71 tests green without an OpenAI key (§3.1) |
| Secrets | pattern and literal-value scans of the **whole history** and of the working tree: **0 hits** (2026-11-28). Re-run on the final commit |
| Backups / dumps / audit harness | not tracked (`*.dump`, `/public/_audit/`, `.env*` ignored); backups live only in `~/aspen-backups/` |
| Third-party notices | `THIRD_PARTY_NOTICES.md`, `docs/DEPENDENCY_INVENTORY.md`, `licenses/Geist-OFL-1.1.txt` |
| License | `LICENSE-DRAFT.md` (v0.3), `LICENSE-DRAFT-v0.4.md`, `LICENSE-DRAFT-v0.5.md`: **drafts**; **no `LICENSE` file exists** |
| Security policy | `docs/SECURITY-DRAFT.md` (contact **PENDING**); no `SECURITY.md` |

## 2. Public documentation versus internal/strategic documentation
`git` history is published with the repository: **anything ever committed becomes public**, even if deleted later. The table classifies what is in the tree.
| File | Recommendation | Why |
|---|---|---|
| `README.md`, `.env.example`, `THIRD_PARTY_NOTICES.md`, `licenses/`, `docs/DEPENDENCY_INVENTORY.md`, `docs/ENGINEERING_REPORT.md`, `docs/TEST_MATRIX.md`, `docs/BRAND_GUIDELINES.md`, `docs/DESIGN_SYSTEM.md`, `docs/PRIVACY_NOTE.md`, `docs/LICENSE-COMPLIANCE.md` | **public** | technical/transparency content |
| `LICENSE` (from the approved draft), `SECURITY.md` (after the contact is defined) | **public**, to be created only after approval | |
| `docs/PROMOTION_PLAN.md` | **internal** | names local backup paths and deployment identifiers |
| `docs/DESIGN_HANDOFF.md` | **internal** | describes the founder's working process with other tools |
| `docs/IP_ASSET_INVENTORY.md`, `docs/REGULATION_AND_TERMS_REVIEW.md`, `docs/LICENSE_V0.4_COMPARISON.md`, `docs/LICENSE_V0.5_COMPARISON.md`, `LICENSE-DRAFT-v0.4.md`, `LICENSE-DRAFT.md` (superseded drafts) | **internal until counsel reviews** | legal reasoning, ownership uncertainty, discarded alternatives |
| `docs/PITCH_TECHNICAL_FACTS.md`, `docs/COMPETITIVE_EVIDENCE_MATRIX.md` | **internal** | pitch/competitive support |
| `docs/SECURITY-DRAFT.md` | internal draft (public only as `SECURITY.md`) | |
**Never publish:** the Obsidian vault, strategy/blueprint documents, evidence folders with session ids, any `.env*`, backups, commercial plans.

## 3. Clean-clone reproducibility test
### 3.1 Result (2026-11-28, commit `dc69161`)
Procedure: fresh `git clone` of the local repository into a temporary directory, branch `dev-order-011a`, an **empty** Postgres database, **no OpenAI key**, random `ASPEN_CRED_SECRET`, no `.env.local`:
1. `pnpm install --frozen-lockfile`: OK (14 s with a warm store).
2. `pnpm migrate`: migrations applied.
3. `npx tsc --noEmit`: clean. `pnpm build`: exit 0, "Compiled successfully".
4. `vitest run`: **71 passed, 8 skipped (the real-LLM tests), 0 failed** (79 tests).
**Finding fixed during the test:** the first attempt failed 3 HTTP-route tests because the test client used `TEST_DATABASE_URL` (default: the local docker database) while the route handlers used `DATABASE_URL`, so a reader who set only `DATABASE_URL` got two different databases. `tests/helpers.ts` now overwrites `DATABASE_URL` with the test URL, so both always agree and the suite can never touch another database; README and `.env.example` document `TEST_DATABASE_URL`.
**Limits:** the test ran on the author's machine (macOS, Node 24, pnpm 11) with a warm package cache; it did not test other operating systems or a cold network.

## 4. What to decide about the internal documents already committed
Files in §2 marked internal that are **already in the history** (`PROMOTION_PLAN`, `DESIGN_HANDOFF`, `IP_ASSET_INVENTORY`, `REGULATION_AND_TERMS_REVIEW`, `LICENSE_V0.4_COMPARISON`, `PITCH_TECHNICAL_FACTS`, `LICENSE-DRAFT-v0.4`, and in this branch also the new drafts and the matrix) cannot be unpublished by deleting them later. Options for the founder:
- **A. Publish as-is.** Simplest and fully consistent with Regulation 6.1 (no history rewrite). Nothing in the files is a secret; the legal and ownership discussion becomes visible.
- **B. Remove from the published tree** with a new commit (`git rm`) before pushing; the content still exists in the history.
- **C. Rewrite history** to drop them. **Not done and not recommended without explicit authorization**: it must not be used to simulate conformity, and it may complicate the "all commits since 4/11" requirement.
- **D. New repository with a squashed history.** Not recommended: loses the verifiable history and may look like "imported history".
This plan recommends **A or B**, founder's choice, decided **before** the first push. Do not commit further internal documents to this repository.

## 5. Founder decisions that block publication
1. Approve a license text (v0.3, v0.4, v0.5 or an edit) — ideally after review by counsel — **and** commit it as `LICENSE` before 30/11 23h59.
2. Ownership position (**PENDING**; "origin of code CONFIRMED" is not legal ownership).
3. Security contact for `SECURITY.md` (**PENDING**; none invented).
4. Documents policy (§4: A or B).
5. Authorize the merge into the default branch and the push.
6. Authorize promotion of the privacy RC `1a6754b` to production (optional but recommended before the repository goes public, so the live demo matches the published code).

## 6. Execution checklist (only after §5)
1. **Freeze scope:** no feature work. Confirm the working tree is clean: `git status` empty.
2. **Final documents:** copy the approved license text to `LICENSE` (record the change in the Decision Log), add `SECURITY.md` with the real contact, apply decision 4.
3. **Final scans:** typecheck, build, full regression, secret scans (pattern and literal) over the **whole history**, README links, no `public/_audit`.
4. **Merge locally:** `git checkout main && git merge --ff-only dev-order-011a` (fast-forward; no history rewriting). Verify `git log --oneline` and that `main` contains everything intended.
5. **Create the GitHub repository** (public, **empty**: no auto-generated README/LICENSE/.gitignore). Repository name/owner per the founder.
6. **Push only the default branch:** `git remote add origin <url>` then `git push -u origin main`. Do **not** push local `dev-*` branches unless the founder wants them.
7. **Verify as a stranger** (private window, logged out): repository public; default branch correct; last commit time **before 30/11 23h59 BRT**; README renders; `LICENSE` and `SECURITY.md` visible; no secrets in the file tree.
8. **Record** the repository URL and the commit hash in the Submission Checklist.
9. **Do not commit again** after the deadline if the project becomes a finalist (Regulation 8.4). Keep the demo online (7.3, 8.4) and keep the repository public until at least 15/12 (6.7).
10. Submission itself (video link, form, Regulation acceptance) is the founder's action.

## 7. Risks
Publication is **irreversible in practice** (forks and copies); the license cannot technically prevent copying; GitHub's own rights (D.4) apply; ownership is unconfirmed; a missing or contradictory `LICENSE` at the last commit could be read against Regulation 6.6.
