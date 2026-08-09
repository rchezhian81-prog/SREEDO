# Feature Backlog — missing & partial features

_Last updated: 2026-08-07 · Source: whole-project readiness audit (Aug 2026) ·
Status: planning (read-only analysis; no implementation implied)_

This register lists features that are **missing or partial** in GoCampusOS, with a
priority against each launch stage. It is derived from an evidence-based sweep of
`origin/main` (75 backend modules, 215 frontend pages, 119 migrations) and is
cross-checked against the repo, not old planning docs. Each item is labelled
**[V]** verified from code / **[I]** inferred.

> **Not a pilot gate.** None of the items below block a controlled single-tenant
> school pilot. The pilot blockers live elsewhere (fee-summary refund netting,
> payment idempotency, student hard-delete guard, enabling teacher-scope /
> tenant-suspension, backup verification, and the production-integrity check) and
> are tracked as the **PR-SAFE-1** wave, not here.

## Confirmed present (do NOT re-scope these)

The audit verified these commonly-assumed-missing features **already exist** —
recorded here so they are not accidentally re-planned:

- **Certificates** beyond TC — Bonafide, Conduct, **Character** certificates
  (`backend/src/modules/pdfs`). [V]
- **Online admissions + public enquiry form** (`modules/admissions`, migration
  `0049_admission_applications`). [V]
- **Notification channels** — email + **SMS** (`utils/sms.ts`) + **FCM push**
  (`utils/fcm.ts`, `communication/communication.channels.ts`). [V]
- **CCE / grade bands** — continuous-assessment grade banding (migration
  `0017_grade_bands`). [V]
- **PTM** and **student leave** (migrations `0113_ptm`, `0114_student_leave`). [V]

## Prioritised backlog

Effort is a rough engineering estimate for one focused PR. "When" is the earliest
launch stage that needs it.

| ID | Item | Current state | When | Why it matters | Effort |
|----|------|---------------|------|----------------|--------|
| **F-01** | DPDP data-subject lifecycle — DSAR export, erasure, per-individual consent capture, retention automation, legal hold | Only a tenant-level consent flag + operator-run export center | **Paid-launch (legal blocker)** | India DPDP compliance for minors' data | 8–12 d |
| **F-02** | Invoice academic-year scoping + gapless per-tenant invoice/receipt numbering | Random `INV-<date>-<rand>`; `invoice_no` UNIQUE is global; no `academic_year_id` on `invoices` [V] | **Paid-launch** | GST/tax-audit expectation; multi-year report correctness | 3–4 d |
| **F-03** | Exams/grades correctness — specification + tests for GPA, report-card totals, promotion thresholds | Features exist; rules unspecified and not directly tested [V] | **Paid-launch** | Academic-record integrity | 3–5 d |
| **F-04** | WhatsApp delivery channel | Appears only as a **plan/tenant feature toggle** (`package`/`tenant.schema`, super-admin package pages); **no sender** in `communication.channels.ts` [V] | **Paid-launch, only if sold** | Do not advertise a channel that cannot send | 3–5 d to build, or 0.5 d to remove the toggle |
| **F-05** | Question bank — reusable, taggable item pool feeding exams/quizzes | Separate `quizzes` module exists; no reusable bank [V] | **Post-launch (differentiator)** | Large time-saver for schools | 6–10 d |
| **F-06** | Syllabus / curriculum tracking | Not present (0 backend files) [V] | **Post-launch** | Common expectation, not core | 5–8 d |
| **F-07** | Substitute-teacher management | One incidental reference; no module [V] | **Post-launch** | Timetable add-on | 4–6 d |
| **F-08** | Co-curricular / activities | Not present (0 backend files) [V] | **Post-launch** | Nice-to-have | 4–6 d |
| **F-09** | Live-Classes provider integration (Zoom/Meet/BBB API) | Module + scheduled sessions + join-links exist; provider API is a stub [I] | **Post-launch** | Only if live classes are sold | 4–7 d |
| **F-10** | University & coaching-institute variants | School/College modelled; production markets "universities and training institutions" | **Post-launch (segment expansion)** | Data-model gap vs marketing claim | 10–20 d |
| **F-11** | Portal mobile navigation + tokenised theming | Portal is desktop-only, hardcoded slate colours, no dark mode [V] | **Paid-launch (UX)** | Parents/students are mobile-first | 3–4 d |

## Suggested sequencing

1. **Before real data** — the **PR-SAFE-1** pilot-safety wave (fee fixes +
   enforcement switches + backups + production-integrity check). *Not features;
   see the audit.*
2. **Paid-launch gate** — F-01 (DPDP) → F-02 (invoice year/numbering) → F-03
   (exams tests) → F-11 (portal mobile) → F-04 (WhatsApp: build **or** remove the
   toggle). Makes the product legally and financially sellable.
3. **Post-launch differentiators (parallelisable, low risk, independent module
   PRs)** — F-05 question bank, F-06 syllabus, F-07 substitute teacher, F-08
   co-curricular, F-09 live-class provider.
4. **Segment expansion (own scope gate, largest)** — F-10 university/coaching.

## Immediate flag

**F-04** is the only item where the product currently *claims* a capability it
does not deliver (WhatsApp appears as a sellable plan feature with no sending
backend). Resolve early — either implement the sender or remove the toggle from
plan features — so no plan promises an inactive channel.

## Cross-references

- Whole-project readiness audit (Aug 2026) — overall scoring & gap register.
- **PR-SAFE-1** — pilot-safety fixes (fee-summary refund netting, payment
  idempotency, student hard-delete guard) + enforcement-switch enablement.
- Production-integrity verification — `docs/OPS-VPS-STATUS.md` (read-only VPS
  status workflow) resolves whether production matches the reviewed `main`.
