# Requirement Tracker

Last reconciled: 2026-07-25

This is the progress register shared by repository requirements, Linear, and
scheduled jobs. It answers four questions for every requirement: is it still valid,
has it been met, what evidence proves that, and may a nightly job select it?

## Status vocabulary

- **Active** — valid and eligible for the named job, subject to dependencies.
- **Met** — acceptance evidence exists on the current production/main baseline.
- **Partial** — valid and partly evidenced; only the named remainder is selectable.
- **Deferred** — still valid but not eligible for nightly implementation.
- **Needs decision** — product or safety choice is missing; jobs may investigate but
  not implement the irreversible choice.
- **Invalid** — obsolete, duplicate, unrelated, or superseded; never select.

Linear workflow status and requirement validity are separate. For example, a valid
future requirement can be `Deferred` here and `Backlog` in Linear; a `Done` Linear
issue can still need its description corrected when the shipped product changed.

## Current register

| Requirement / Linear | Validity | Delivery | Nightly eligibility | Current evidence / exact remainder |
|---|---|---|---|---|
| NAV-1 / public + staff navigation | Valid | Met | No | Production: public `/`; Google-only `/staff`; Chatbox, Payments, Admin; logout. |
| AUTH-1 / AUT-16 | Valid | Met | No | Google-only approved-email flow shipped. Old password/open-signup issue wording is superseded. |
| ENV-1 / AUT-14 | Valid | Met | No | Preview/Production runtime configuration and production flow verified 2026-07-13/17. |
| CHAT-1 / AUT-29 | Valid | Partial | Active, priority 1 | Inbox UI/schema foundation reported off-main; current `main` still needs the durable server-only repository and live loading/error boundaries. |
| CHAT-2 / AUT-8 | Valid | Partial | Active after CHAT-1 | Persist takeover/manual reply/resume atomically; re-check state before automated send. |
| CHAT-3 / AUT-15 | Valid | Partial | Active after CHAT-1/2 | Exact Meta webhook signature exists; provider-neutral events, idempotency, delivery states, and sandbox remain. |
| CHAT-4 / AUT-38 | Valid | Partial | Active, highest priority | Local uncommitted prospect-first implementation covers property buttons plus free text, approved media, interest/budget/move-in capture, staff-confirmed availability, and tenant-flow isolation. Exact remainder: review, browser/sandbox evidence, and delivery through the normal branch process. |
| CHAT-5 / AUT-39 | Valid | Built locally, release gated | Active after AUT-38 | Additive schema, structured authority composer, approved-description-only indexing/filtering, and output validators are implemented in the isolated worktree. Exact remainder: local browser/full-flow evidence, migration review, and normal delivery. |
| CHAT-6 / AUT-41 | Valid | In progress | Active after AUT-38–40 | Focused prospect, quick-reply/free-text, media/content, mapping, auth, vector-boundary, and durable handoff tests exist. Exact remainder: full suite/build and safe local browser walkthrough. Real tenant sends remain prohibited unattended. |
| CHAT-7 / AUT-40 | Valid | Built locally, release gated | Active after AUT-39 | One authenticated Property Content screen manages facts/rooms, approved private/external media, and review-before-apply CSV/JSON/XLS/XLSX ingestion using the actual `uploads` bucket. Exact remainder: browser/full-flow evidence and migration/delivery. |
| CHAT-8 / AUT-30 | Valid | Not started | Read-only discovery only | Provider/account/number ownership and rollback audit; cutover always owner-present. |
| DATA-1 / AUT-9 | Valid | Partial | Active only when required by CHAT-1/2 | Current root schemas still need one clean source of truth; legacy nested migration claims are not current proof. |
| KB-1 / AUT-17 | Valid | Partial | Deferred from Chat nightly | 768-dim vector upload/retrieval is shipped; remaining data-source breadth/race-hardening must be re-scoped rather than rebuilding the core. |
| PAY-1 / AUT-20 | Valid | Met | No | Payments operator loop, imports, matching, sign-off/reversal, audit/config and staff navigation shipped. |
| PAY-2 / AUT-33 | Valid | Met | No | PR #3 is merged and production-verified: August is selected, R8,700 imported/unmatched is visible, the blue Imported/Matched strip is live, and the signed-in route has no browser errors. |
| PAY-3 / AUT-34 | Valid | Partial | Owner review; no unapproved financial repair | 2026-11-25 production revision 4940cdf passed 29 API checks and a 72-second December Both import with refresh recovery and automatic matching. Protected credit/sign-off unchanged. Historical archive gaps and full isolated mutation E2E remain separate; narrow duplicate-count correction follows. See reviews/full-flow-review-2026-11-25-import-reliability.md. |
| PAY-4 / AUT-35-AUT-37 | Valid | Partial | Owner review; isolated tests only | Stay-aware read/write candidate and reversible allocation controls are included. Atomic failure/no-residue, concurrent headroom, legacy ownership and refund evidence remain unverified. Do not infer completion from deployment or pure unit tests. See requirements/PAYMENT-WORKSPACE-RELEASE.md. |
| PAY-5 / FR-2.18 | Valid | Partial | Owner review only | Current/prior unmatched queues preserve individual receipts and source periods. Full rent-reference period correction is included; financial mutation E2E acceptance remains. |
| PAY-6 / FR-2.19 / Linear pending | Valid | Partial | Owner review only | Clear rent totals, room filters, six-cycle history, original-period links and top-of-dashboard imports pass isolated desktop/mobile tests. Production operator acceptance remains separate. |
| PAY-7 / Rent Follow-up / Linear pending | Valid | Active | Owner-authorized 1st/7th schedule for three properties | Replaces daily change alerts; Both import runs at 07:00 and 15:00 Africa/Johannesburg; post-batch unambiguous matching retained. Clean manual imports satisfy their current slot. See reviews/full-flow-review-2026-12-01-afternoon-bank-import.md for the authorized schedule refinement. Atomic match guard preserves pending/manual sign-off. December 1/7, non-send days, unchanged repeat-date content, idempotency and real receipt states tested. Production scope configured; revision-bound deployment evidence is recorded in PR #29. Remaining date-specific acceptance: observe the December 1 and 7 provider outcomes when those dates occur. West Rich 25 November failed with Meta 131049; no same-day retry. See reviews/full-flow-review-2026-11-25-scheduled-briefings.md. |
| PAY-8 / Room payment review / Linear pending | Valid | Met — 1 December refinement accepted | No implementation work remaining in this iteration | PR #40/#41/#42, final production b624e27: compact selectors, original-month older review, cleaner typography and reduced loading latency accepted. 349 tests, build/seven artifact checks and final main/deployment gates pass. Live signed-in desktop/320/390px walkthrough passed; all 330 receipt rows unchanged. Five-payment/Show all and confirmation cases verified with isolated fixtures. See reviews/full-flow-review-2026-12-01-room-review-selector-history.md.  PR #38 / a0ca6ab live: all monthly receipts visible, separate deposit review, independent protected confirmation. 349 tests, build/artifact checks, production API/browser gates and real desktop/phone acceptance pass; all 329 receipts unchanged. See reviews/full-flow-review-2026-11-30-multiple-room-payments.md. Prior PR #36 / 86e4e29 repairs missing transaction glyphs with bundled font outlines; actual Room 01/12 source fields verified on desktop and 390px phone. Small images enlarge in place; import-finalization background generation and three-calendar-month derivative retention deployed. 103 images ready, 206 private objects, obsolete previews removed; all 326 receipts unchanged. 344 tests, seven artifact checks and production API/browser gates pass. Remaining observations: full page/data load latency and first scheduled maintenance execution. See reviews/full-flow-review-2026-11-30-proof-image-repair.md. Original room-flow acceptance: reviews/full-flow-review-2026-11-30-room-review.md. Legacy allocation guarantees remain PAY-4 scope. |
| OFFBOARD-1 / AUT-21 | Valid | Not started | Deferred | Leaving/offboarding remains a future owner-promoted workstream. |
| UI-1 / AUT-22 | Valid in part | Partial | Only when a selected UI slice needs it | HeroUI is installed and used selectively. No wholesale component migration or dark-mode job is approved. |
| TOOL-1 / AUT-19 | Valid | Met | No | Voice-note transcription CLI shipped. |
| ACCESS-OLD / AUT-18 | Invalid | Not applicable | Never | Unspecified Equal Experts account reconnection is unrelated to the current approved Hamba access model. |
| OPS-1 / AUT-32 | Valid | Met | Reconciliation job only | This register is on `main`; the two-day reconciliation is active; the existing twice-daily implementation job now reads the tracker and writes evidence back to Linear and this register. |

## Nightly completion protocol

Every implementation job must, before selecting work:

1. Read this tracker, the authoritative requirement, and the live Linear issue.
2. Verify current `origin/main` source/tests before trusting a handover or issue claim.
3. Select only an eligible `Active` row whose dependencies are met.

Before finishing, the job must:

1. Record the requirement ID, branch/commit, tests, browser/sandbox evidence, and
   remaining acceptance criterion in its handover.
2. Update the matching Linear issue with verified progress; move it to `Done` only
   when every current acceptance criterion is evidenced.
3. Update this tracker in the same branch/PR. If the requirement is no longer valid,
   set `Invalid` or `Deferred` and explain why rather than silently choosing another
   interpretation.
4. Never mark work Met solely from a mock, plan, old branch, or old handover.

## Two-day reconciliation protocol

AUT-32's requirements-review job runs every two days and does not implement product
features. It compares this register with `REQUIREMENTS.md`, workstream specs, current
`origin/main`, tests/build evidence, production evidence where safely available, and
all Linear issues in the project. It reports and corrects:

- Linear status/description drift;
- requirements marked Met without evidence;
- finished work still presented as an active queue;
- valid requirements hidden behind stale paths or terminology;
- duplicate, invalid, or owner-deferred work;
- new untracked requirements discovered in owner feedback.

Any ambiguous product decision becomes `Needs decision`; the review job must not
invent the answer.

## Owner-Promoted Import Follow-Up (2026-09-14)

BANK-DRIVE-01 through BANK-DRIVE-06 are **Partial**, local branch only. See
[Drive-first evidence requirements](requirements/BANK-DRIVE-FIRST.md) for acceptance
scenarios, remaining checks, dependencies and review date. Linear mapping pending;
not eligible for unattended financial execution. Do not mark these Met from local
mock tests or treat the archive change as deployed.

## Owner-promoted West Rich intake (2026-11-26)

Follow-up: incorporate the six stamped statements sent directly to the business mailbox and include both scoped sources in daily Both intake. Verified May–July evidence adds twelve gross credits / R24,700; August–October reissues overlap existing receipts. Local 336-test/build/typecheck/lint gates pass. Remaining release acceptance: live import/replay, original archives/provenance, matching without sign-off, and unchanged full rows for all 78 existing receipts. The May R1,400 outgoing refund remains evidence for staff review; November calendar coverage is still absent. See [business-source review](./reviews/full-flow-review-2026-11-26-west-rich-business-statements.md).

PAY-3 / FR-2.12–2.15: owner authorized scoped 4079 statement intake and the ten verified August–October credits (R21,600). PR #30 is deployed: ten receipts / R21,600, nine matched pending, one unmatched, zero signed off; repeat added nothing and all 68 pre-existing receipts are unchanged. A verified follow-up corrects SAST date presentation and late-arriving statement audit classification. November bank evidence remains missing, and this does not close general historical allocation/duplicate-repair acceptance. See [review](./reviews/full-flow-review-2026-11-26-west-rich-statements.md).
