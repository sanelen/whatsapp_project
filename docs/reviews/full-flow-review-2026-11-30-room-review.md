# Room payment review — full-flow review, 30 November 2026

**Verdict: shipped with documented legacy-scope caveats; live acceptance passed on production revision `a529157`.** Scope: owner-approved Rent Follow-up room/receipt review, protected confirmation and evidence overlay. Trigger: pre-merge release. Desktop follows the approved room-ribbon mock; phone refinement uses all room tiles in natural vertical order.

## Architecture and flow

Building/month → room → receipt → source preview → confirmation is implemented using existing period rows, rent-balance calculation and allocations. Advanced correction/reversal uses the existing Units workflow with an explicit return URL preserving building/month/room/receipt. No phantom onboarding, identity, messaging or folder step is introduced. The service-only confirmation RPC locks the period and receipts, validates a version of the current allocation, rejects blocked/stale/duplicate/excess states, and writes sign-off plus audit in one transaction.

Evidence resolves through receipt → bank entry → source file → mailbox organization, with canonical overlap links only where recorded. The original is hash checked, remains in existing private Storage/Drive, and a 960px selected-page PNG is cached privately by organization/hash/page/version. Only approved staff sessions can read metadata/preview/original; deployment-check identities cannot export them. No browser storage key, public URL or filename-based evidence inference is used.

## QA

340 application tests pass; typecheck, lint on changed files, production build and six artifact checks pass. The SQL fixture in `e2e/fixtures/room-review-signoff.sql` was executed in a rolled-back transaction: partial R2,200 against R2,400 stays R200 remaining; duplicate, stale, blocked and excess confirmation reject; deposit allocation remains separate; audit and function privileges verified. All 326 real receipt rows retained digest `a68ee9ec629e8476b1a0548bf4c7fc71` before/after these tests.

Manual browser walk used the actual component with isolated local APIs and an explicitly labelled generated test PDF. Desktop shows 18 natural-order ribbons; opening/closing the original stays on the same receipt; confirmation changes pending R2,200 to confirmed R2,200 with R200 still due. A 409 leaves confirmation disabled with Refresh review. Phones show all 18 tiles, selected detail in place, no Next requirement, and no horizontal overflow at 390px or 320px. Room 16 correctly shows R200 applied credit and R2,200 remaining with no invented receipt. No source preview is mounted for rooms without receipts. Final deployment and real-source checks will be appended after release.

## UI and accessibility

Manual design/accessibility review substitutes for the unavailable design plugin. The narrow desktop rail preserves room visibility and prioritizes the selected room and payment. Phone tiles have 64px minimum targets. Native buttons, receipt labels, pressed/expanded state, status/alert regions, visible focus and the modal dialog provide keyboard/assistive semantics. The dialog focuses Close and supports Escape. A white-on-white primary-button class conflict found visually was corrected. This is a targeted review, not a complete WCAG certification.

## Roadmap fit

Owner-promoted payment operator work fits the existing rent follow-up and FR-2.5/FR-2.7 flow. PAY-8 records this focused scope. Notes/arrangements, tenant linking/onboarding, WhatsApp, broad allocation redesign and new storage organization remain excluded. A dedicated Linear mapping is still a recorded ticket gap.

## Tensions and remaining actions

- Repository-wide lint also scans generated local fixture bundles and has pre-existing errors in management-briefing tests. Changed-file lint is the scoped gate; no unrelated lint cleanup is included.

- Production bank-source resolution and rendering require live read-only acceptance after deployment; isolated UI tests alone cannot establish that.
- Existing legacy allocation/reversal paths remain separate operations. This change does not establish atomicity across every legacy mutation, or close PAY-4 acceptance.
- PDF preview is available only for linked, integrity-verified PDFs. Missing/CSV-only evidence is explicitly reported; the original PDF may retain its original password protection.
- Finish revision-bound CI/production checks, inspect the real source overlay and mobile room order, verify receipt rows unchanged, then record acceptance.

## Screenshot/state checklist

- [x] Desktop selected room, ribbons, payment/allocation and original-derived fixture preview.
- [x] Phone ordered room tiles, in-place detail, credit-only and missing-receipt states.
- [x] Original dialog and same-room return.
- [x] Partial confirmation and stale rejection on isolated fixtures.
- [x] Live original-derived preview, original dialog, room context and phone layout.


## Production acceptance

PR #34 merged as `a5291573eadc1f4df4e4ecfdc9d7a43e80bb7b3f`. Vercel production is Ready. GitHub push run `46503657266` and deployment run `46503862639` both passed, including revision-bound production API checks and deployed browser smoke.

Authenticated browser acceptance at hambatrading.co.za verified Quarry Heights / December / Room 12: real `QH ROOM12` R2,200 receipt, 26 November date, destination ending 6088, rent allocation R2,200, zero deposit/credit, pending R2,200 and R200 still to receive. The original Capitec transaction notification rendered in the overlay and matched the displayed payment. Close returned to Room 12; the correction page selected Room 12 and its explicit return restored the same room/receipt.

Live 390px and 320px views had all 18 rooms in natural order with no horizontal overflow and one selected preview. Room 02 remained R2,400 not yet due; Room 16 showed R200 credit applied, R2,200 remaining and no invented bank receipt. No browser errors were recorded during the check.

Storage contains one private 127,724-byte PNG for the tested original hash/page, with unchanged creation/update timestamps after repeated viewing. The original remains in its existing archive. An unauthenticated original request returned 401; deployment-check evidence access was also rejected by the production API gate. All 326 receipt rows still match the pre-test full-row digest `a68ee9ec629e8476b1a0548bf4c7fc71`. No live financial confirmation, correction, reversal, import or message was performed.
