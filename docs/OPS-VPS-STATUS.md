# Ops runbook — read-only VPS status workflow

`.github/workflows/ops-vps-status.yml`

## Purpose

A **read-only** production diagnostic. It lets an authorized maintainer confirm
exactly what code and configuration the MilesWeb VPS is running — the deployed
Git SHA, container health, backup posture, and enforcement-switch **states** —
**without changing anything and without exposing secrets or PII**. It exists to
answer "is production the reviewed `main` commit?" and to detect drift.

**It is not a deployment mechanism.** It never pulls, checks out, builds,
restarts, migrates, deploys, rolls back, edits files/flags/cron, or writes to the
database.

## Who may dispatch it, and the approval gate

- **Trigger:** manual only (`workflow_dispatch`). It does **not** run on push,
  pull_request, schedule, fork, or `workflow_call`.
- **Off by default:** the job is skipped unless the repo variable
  `OPS_STATUS_ENABLED == 'true'` and the `VPS_*` secrets are set (same secrets as
  deploy: `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, optional `VPS_PORT`).
- **Approval:** the job targets the `production` GitHub Environment. Configure
  **required reviewers** on that Environment (Settings → Environments →
  `production`) so a dispatch must be approved before it runs.
- **Least privilege:** `permissions: contents: read` only; 5-minute timeout;
  single-run concurrency (`ops-vps-status-production`).

## Exact non-mutating scope (what it runs on the VPS)

All commands are fixed in the workflow — **no workflow inputs are accepted**, so
no user-supplied text ever reaches the shell. It runs `set -Eeuo pipefail` and
fails safely if `/opt/sreedo` is absent or not a Git repo.

1. `git rev-parse HEAD`, current branch
2. read-only `git fetch origin main`, `git rev-parse origin/main`, ahead/behind
3. `git status --porcelain | wc -l` (dirty **count** only — no filenames)
4. `docker ps` + `docker inspect` (status/health/restarts/image/created)
5. `curl http://localhost/health` (localhost only) — filtered to the allowed keys
   `status/postgres/mongo/redis/uptime`
6. `grep -c` for redis/mongo dependency + health-handler references (**counts**)
7. `df -P` disk-use **percentages**
8. latest backup filename/timestamp + retained **count**; nightly-cron
   ACTIVE/INACTIVE (never prints cron contents)
9. enforcement switches as `ON/OFF/SET/BLANK` — `printenv` output is compared, not
   printed (`ENFORCE_TEACHER_SCOPE`, `ENFORCE_TENANT_SUSPENSION`,
   `BILLING_ENFORCE_SUBSCRIPTION`, `SEED_ON_START`, `JOB_WORKER_ENABLED`,
   `DOCUMENT_ENCRYPTION_KEY`, `STORAGE_BUCKET`, `NEXT_PUBLIC_UI_V2`)
10. seeded-identity **count only** — a read-only `SELECT count(*)` for the fixed
    `*@sreedo.edu` seed emails (no identities, rows, or credentials printed)

## Expected safe output

Classifications, counts, SHAs, timestamps and percentages only — e.g.
`head_sha: …`, `origin_main_sha: …`, `ahead_behind…: 0 0`, `redis_dep_count: 0`,
`ENFORCE_TEACHER_SCOPE: OFF`, `nightly_backup_cron: ACTIVE`,
`seeded_identity_match_count: 0`. **No** secret values, `.env` contents, Docker
env values, DB rows, usernames/emails, or PII. Output stays in the Actions run
log; no artifacts/logs are uploaded.

## Incident procedure if drift is found

If `head_sha` ≠ the reviewed `origin_main_sha`, or `redis_dep_count`/
`app_health_redis_refs` are non-zero (Redis is not in the repo), or a switch state
is unexpected:

1. **Do not** "fix" it with this workflow — it cannot deploy.
2. Record the reported `head_sha`, `origin_main_sha`, ahead/behind, and switch
   states.
3. Escalate to the owner; treat production as **divergent until reconciled**.
4. Reconcile through the normal gate (scope → approve → build → CI → merge →
   controlled deploy), never by ad-hoc VPS edits.

## Prohibitions

This workflow must **never** be used to deploy, restart, rebuild, migrate, edit
`.env`/flags/cron, or copy/delete backups. It is read-only diagnostics only. Any
change to production goes through `deploy.yml` / `scripts/deploy.sh` under the
standard approval gate.
