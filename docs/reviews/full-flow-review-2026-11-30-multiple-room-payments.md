# Multiple room payments — 30 November 2026

**Verdict: shipped and production-verified in PR #38 / `a0ca6ab50eab18b02f73185dc246a940247db427`.**

## Architecture and flow

The existing selected-room surface is real and already receives every receipt assigned to the billing period, but a selector hides the payment story. Replace that selector with visible individual receipt rows and one inline review at a time. Preserve desktop ribbons, vertically scrolling phone rooms, original-derived images and the existing protected confirmation RPC. No new navigation step or financial ledger is needed.

Rent is already computed from all assigned receipts less active deposit and credit allocations, with applied credit at its destination period. Confirmed rent and pending rent are separate; pending is capped at the confirmed shortfall. Show required rent, confirmed rent, pending rent, balance after confirmed payments, and still to receive after pending. Never request pending money again. A split source stays one receipt with one confirmation.

Deposit accounting is occupancy-scoped where available, otherwise legacy contribution-scoped. Its balance is cumulative, not a monthly obligation. Read its actual ledger and source sign-off state; separate pending source contributions from confirmed ledger balance without changing ledger writes. A missing/zero configured target must not manufacture a deposit obligation. Retain adjustments, previous-occupancy boundaries and held credit. Existing deeper allocation/reversal tools remain authoritative.

## Scope and build order

1. Expose deposit ledger review data and complete receipt allocations.
2. Show all monthly receipts, independent statuses and lazy proof/review controls.
3. Verify instalments, partial balances, deposits, splits, duplicate/stale protection and responsive layout.
4. Release through existing revision-bound gates and inspect production read-only.

No notes, arrangements, messaging, tenant onboarding, broad allocation redesign or page-load optimization. Dedicated Linear mapping is still a documented gap. Historical PAY-4 allocation debt is not declared resolved by this slice.

## Acceptance

- 349 application tests pass; production build and seven artifact checks pass; typecheck and changed-file lint pass with three pre-existing unused-symbol warnings in monthly-payments.ts.
- Data-reader integration uses isolated HTTP providers and the real `readPropertyUnitsTable` function: both instalments are retained, split money is excluded from rent, pending deposit sources stay separate, previous tenant deposits do not leak, legacy fallback works and ledger read failure is explicit.
- Rolled-back database fixture exercises the real protected confirmation RPC: independent instalments, deposit-only confirmation, stale sibling/changed allocation rejection, duplicate rejection and one audit event per receipt. No fixture rows persisted.
- Desktop browser: three visible rows (earlier rent, later top-up, separate deposit), distinct dates/status/allocations and lazy proof; source image enlargement returns to the same receipt. Confirming only the synthetic R200 top-up changes confirmed rent from R2,200 to R2,400; deposit stays R1,000.
- Verified 390px and 320px viewport widths with no document overflow. All 18 rooms remain in vertical order and no Next room button is required. A single synthetic R4,400 split confirmation produces R2,200 confirmed rent, R1,800 deposit and R400 credit, with R200 rent still to receive. Missing deposit target displays Not recorded. Console has no errors; viewport restored.
- UI/accessibility lens: retained visual system, explicit status text, two-column phone totals, readable amounts, 44px review controls and native image/PDF dialogs. Manual design review used because no design-critique plugin is available.
- Roadmap fit: explicitly promoted by owner; no messaging/onboarding/notes work. Dedicated Linear issue remains pending. Tension: the older allocation tools still own allocation changes and older-period deposit sources are read-only here; this preserves existing ledger authority rather than adding a competing write path.

Production acceptance passed (details below). No live sign-off was performed. Live Room 12 currently has R2,200 and R200 receipts, **both pending**, so the UI must preserve that real state rather than the illustrative confirmed-first example. Production baseline at start: 329 receipts, ordered JSON checksum `7e740421bb7f63cd8ac684f631574b84` (normal live activity may continue independently).


## Production acceptance

- PR #38 merged; Vercel production deployment `D3bQxd8kZw82FbrqggRFdVJcZEC2` succeeded. Main run `46516385950` and deployment run `46516577233` both passed, including revision-bound production API and browser gates. PR CI `46516067305` also passed.
- Real Quarry Heights Room 12 shows two separate receipts: R2,200 dated 26 November and R200 dated 30 November, both awaiting review. Required rent R2,400, confirmed R0, pending R2,400, confirmed shortfall R2,400 and still to receive R0. The page explicitly says to review pending rent before requesting another payment.
- Independently opened the actual source images for both payments. The R200 source shows its 30 November transaction, amount, reference and destination; its original PDF overlay opens and closes back to that receipt. The earlier R2,200 image remains faithful and readable on phone. Neither confirmation button was pressed.
- Deposit remains a separate R2,200 recorded target with no active entries for this stay; its figures do not reduce rent. These are recorded ledger figures, not evidence that an unrecorded historical deposit was never paid.
- Live 390px phone viewport verified at 390px document width, both rows visible in the room, all rooms vertically accessible. Console returned no errors. Restored viewport and left the production room review available.
- Final financial integrity: **329 receipt rows**, ordered JSON checksum **`7e740421bb7f63cd8ac684f631574b84`**, identical to the start of this feature. No financial records or outgoing messages changed during verification.

Focused acceptance is complete. Older-period deposit sources can be viewed here, while allocation changes and their sign-off stay in the existing unit reconciliation tools. Missing requirements and legacy ledger gaps remain explicit. The previously observed whole-page reload delay remains a separate issue.
