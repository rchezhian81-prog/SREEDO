# Runbook — verify production integrity & resolve drift (deploy-safe)

_Last updated: 2026-08-07 · Companion to `docs/OPS-VPS-STATUS.md` · Audience:
repository owner/maintainer (GitHub web UI)_

## Purpose

Determine what code and configuration the MilesWeb VPS is **actually** running and
confirm it matches the reviewed `main` — **without triggering a deploy before the
diagnosis**. Use this whenever production may have diverged from `main` (e.g. the
Aug‑2026 finding that public `/health` reported `redis`, which no repository commit
produces).

Everything in Phases A–E is **read-only / configuration-only**. The only step that
changes production is the final, deliberate merge in Phase F.

## Prerequisites

- Admin access to `github.com/rchezhian81-prog/SREEDO`.
- The read-only status workflow (`.github/workflows/ops-vps-status.yml`, PR #181)
  must be merged to `main` before it can be dispatched (Phase B).
- No secrets to enter — the `VPS_*` secrets already exist (deploys use them).

---

## Phase A — Freeze deploys

1. **Settings → Secrets and variables → Actions → Variables**.
2. Edit **`DEPLOY_ENABLED`** → set to **`false`** → Save.
   - Merges to `main` will now **skip** the Deploy job (gated on
     `DEPLOY_ENABLED == 'true'`).
   - If `DEPLOY_ENABLED` is absent, auto-deploy is already off — skip this phase.

## Phase B — Merge the status workflow (no deploy fires)

3. Open **PR #181**, confirm CI green.
4. **Merge pull request → Confirm merge** (standard merge; as admin you may merge
   past the required-review note, exactly as PRs #176–#180 were merged — no force,
   no rebase).
5. **Actions** tab → confirm the **Deploy** run for this merge is **skipped**
   (grey). That proves Phase A worked. (CI may still run/greens — only Deploy must
   be skipped.)

## Phase C — Configure the status workflow (still no deploy)

6. **Settings → Environments**. If **`production`** is missing, **New environment**
   → name it exactly `production` → **Configure environment**.
7. Enable **Required reviewers**, add **yourself** → Save. (The status check will
   pause for your approval before it touches the VPS.)
8. **Settings → …→ Variables → New repository variable**: **`OPS_STATUS_ENABLED`**
   = **`true`** → Save. (Without it the job skips itself.)

## Phase D — Run the read-only check and read the result

9. **Actions → "Ops · VPS status (read-only)" → Run workflow → from `main` → Run
   workflow**.
10. Open the run → **Review deployments → Approve and deploy** (this approves only
    the read-only run; it deploys nothing).
11. Open the **"VPS read-only status"** job log and read:

| Log line | Meaning |
|---|---|
| `head_sha:` vs `origin_main_sha:` | Equal → production **is** on `main`. Different → **real drift**. |
| `ahead_behind_HEAD_vs_origin_main:` | `0 0` = in sync |
| local `/health` keys | `postgres`+`mongo`+`uptime` → matches `main`; `redis` present → running backend really has Redis |
| `redis_dep_count:` / `app_health_redis_refs:` | Expected `0` (repo has no Redis). Non-zero → the VPS checkout itself differs from `main` |

## Phase E — Decision

| Case | Signals | Meaning | Action |
|---|---|---|---|
| **1** | `head_sha == origin_main_sha`, local `/health` = mongo+uptime, `redis_dep_count: 0` | Production matches `main`; the public `redis` reading was a front/proxy artifact — **no drift** | Integrity ✅ → Phase F |
| **2** | `head_sha == origin_main_sha`, but runtime `/health` shows `redis` | Source is `main` but the running **image** was built out-of-band | A clean rebuild-from-`main` (a normal deploy in Phase F) realigns it |
| **3** | `head_sha != origin_main_sha` | Genuine code drift | **Stop.** Record the reported `head_sha`; decide realign-vs-investigate before any deploy |

## Phase F — Re-enable deploys & merge knowingly

12. **Settings → …→ Variables** → set **`DEPLOY_ENABLED`** back to **`true`**.
13. *(Optional)* set **`OPS_STATUS_ENABLED`** back to **`false`**.
14. Merge the pending docs PR (**#182**) or any approved change → **Actions** → watch
    the **Deploy** run `git pull --ff-only` + rebuild + health-gate to green.
    - Case 1: docs no-op. Case 2: cleanly realigns the runtime to `main`.

## Safety & rollback

- Phases A–E perform **no deploy and no VPS mutation**; the status workflow cannot
  deploy (see its security review / `docs/OPS-VPS-STATUS.md`).
- Production changes **only** at Phase F, and only after diagnosis. `--ff-only`
  means a truly diverged VPS makes the deploy **fail safely and roll back** rather
  than clobber blindly.
- **Rollback:** before a merge, close the PR. After a merge, `git revert` the merge
  commit. No data/schema recovery is involved.
- Do **not** use the status workflow as a deployment mechanism; all production
  changes go through `deploy.yml` / `scripts/deploy.sh` under the standard gate.
