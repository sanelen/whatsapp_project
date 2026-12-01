# Morning and afternoon bank import — 1 December 2026

## Scope and flow

Owner requested only the scheduling change before finishing. Keep the existing
07:00 Africa/Johannesburg invocation (`0 5 * * *` UTC) and add 15:00
(`0 13 * * *` UTC) on the same authenticated application route:
`/api/monthly-payments/import/reconcile`. Provider scheduling may vary within
the hour. No Codex automation, route, credential, permission or billing change.

The existing workflow imports current-cycle Gmail and Drive evidence plus the
already-scoped 4079 statements. It lists the billing window again; it does not
advance a new checkpoint that could skip late-arriving evidence. Existing file
hash/source identity, canonical transaction dedupe and atomic matching remain
unchanged. Existing one-running-job uniqueness and workflow resume checks prevent
concurrent execution. Payments still require manual staff confirmation.

The morning clean-check rule is preserved. At 15:00 a fresh listing is due even
if the morning succeeded. An import started before 15:00 cannot satisfy the
afternoon merely by finishing afterwards. A clean manual run started within the
afternoon slot covers a repeated invocation; failed/partial/mismatched-period
runs remain retryable. The next morning is not postponed by an evening run.
Existing 1st/7th management-briefing claims still prevent duplicate daily sends.

## Read-only scheduler check

Deployed baseline 1ec9a09 configured `0 5 * * *` UTC. Actual scheduled run on
1 December began 07:48:39 SAST and ended 07:51:00, marked failed due to
`account 4079 statements: Unsupported statement money columns`. Its current-cycle
Gmail/Drive audit had zero failed/pending files or missing payment references;
one payment matched. The later manual 10:36–10:38 run hit the same statement
error. This pre-existing parser issue is not changed by the schedule release.

## QA and review

Local acceptance: 350 tests, TypeScript, changed-file ESLint, production build
and all seven build-artifact checks pass. `git diff --check` passes.

Focused tests exercise both slot boundaries, cron jitter/repeated calls, clean
manual checks, a run straddling 15:00, next-morning eligibility, failed/partial
checks and period changes. Existing deduplication and management-briefing tests
remain in the full suite. No live import, payment mutation or provider message
is triggered manually for this acceptance.

UI changes are limited to accurate schedule wording in the existing import and
briefing controls; React structure, interaction and accessibility are unchanged.
The owner requested their active browser be left alone, so this text-only change
uses code/contract/build checks and the normal deployment gates. No new browser
tabs or manual production workflow are required.

Roadmap fit: direct PAY-7 extension; no new operational flow. Requirements and
tracker updated. Dedicated Linear mapping remains a documented existing gap.
The only tension is the known scoped-statement parser failure: two scheduled
checks do not imply that every source parser succeeds.

## Release boundary

Only scheduling/wording and this acceptance record are included. Unfinished
bank-balance redaction is preserved locally in branch
`codex/redact-bank-available-balance`, commit `4be3416`, and is not deployed.
Its migration has not been applied. Alternate-account override remains deferred.
The first future 15:00 execution has not been observed; acceptance verifies the
configuration and guards, not a future outcome.
