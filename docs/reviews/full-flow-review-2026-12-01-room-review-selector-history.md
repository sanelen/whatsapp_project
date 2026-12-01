# Room payment selector, older reviews and loading — 1 December 2026

Pre-release verdict: local acceptance passes; production acceptance pending.

## Scope and architecture / product-flow review

Owner-approved PAY-8 refinement of the existing Follow-up route. Compared both
30 November `multiple-payment-review.html` and `five-payment-review.html`
mockups. The existing route, room queries, source evidence endpoints, original
PDF dialog and guarded confirmation RPC remain the operational loop; no new
route or API contract was needed. One selected source loads evidence. The card
strip replaces repetitive expanded rows. Single receipts omit the selector.

Happy path: building/month → room → receipt card → source and allocation →
manual confirmation → success on the same receipt → explicit Check next.
Older pending sources use their saved period join, with deterministic 500-row
pagination and no six-month backlog cap. Selecting one loads that original
period through the existing room API. Missing/conflicting allocations go to
existing reconciliation. Original occupancy/deposit ledger attribution and
version/audit guards remain authoritative. Received date never picks the month.

Under-specification resolved: all payments checked is distinct from rent/deposit
settled; room ticks require both obligations covered and no pending historical
work. Historical confirmation remains open and does not change the selected
building/month or current rent figures. No intake, messages, tenant changes or
real payment sign-offs are needed for acceptance. Legacy allocation guarantees
remain PAY-4 scope.

## QA and financial invariants

- 349 application/contract tests pass, including an extended real-reader mock
  with 502 older pending receipts, two pages, an allocation from 2024 received
  in December 2026, a conflicting room allocation and unchanged current totals.
- TypeScript passes. Changed-file ESLint has zero errors and only the three
  pre-existing unused-symbol warnings in monthly-payments.ts.
- Production build and all seven artifact checks pass.
- Rolled-back database fixtures verify instalments, deposit separation,
  original-month confirmation, stale sibling rejection, duplicate rejection,
  one audit per source and unchanged existing receipt records.
- Synthetic browser acceptance at 1280, 390 and 320 CSS pixels: five cards,
  Show all, two instalments, one split receipt/no selector, confirmation stays
  selected, next focuses the card rather than confirm, missing source, expired
  image/original PDF in place, old 2024 sign-off, and stale error/disabled retry.
- Current December rent stayed R2,400 confirmed after the isolated 2024 receipt
  was confirmed. The split R4,400 source confirmed only R2,200 rent, R1,800
  deposit and R400 credit; R200 rent still owed remained visible.

## UI, accessibility and React review

Desktop ribbons and vertical phone room tiles retained. Powder-blue surfaces,
navy text and sky selection match the accepted palette. Cards show amount,
status, date, meaningful reference, masked destination and actual purpose.
Three rent figures show required/confirmed/owing after confirmed, with a separate
pending notice preventing duplicate collection. Deposit remains separate.

Manual tabs have one roving tab stop, Left/Right/Home/End navigation, Enter/Space
activation and linked tabpanels. Hidden panels contain no evidence requests.
Show all is inline; measured document width equals viewport at both 320 and 390.
Phone controls meet 44px targets; full cards are larger. Next explicitly focuses
the card. Source keys and aborted requests prevent another receipt's proof from
flashing. Metadata refresh no longer forces an identical image download.

React skill review applied: independent data work runs concurrently, heavy PDF
renderer import is deferred to generation, effect dependencies are scoped and
source identity remains keyed. No shared cross-request financial cache added.
Design/accessibility lenses performed manually because those dedicated design
skills are not installed. This is browser viewport emulation, not a physical
phone test or a full assistive-technology audit.

Phone screenshot (synthetic data, actual component):
`/Users/macdaddy/.codex/visualizations/2026/12/01/room-review-selector/phone-390-fixture.jpg`
Verified readable JPEG, 390×844 pixels. No real tenant identifiers included.

## Performance check

Comparable ordinary-staff Chrome baseline before changes (8bb3858): first
navigation 13,421 ms, immediate reload 8,536 ms to room region visible; selected
R200 proof 5,413 ms from action to image control. Wall clock includes browser
control overhead; first is not a proven server-cold measurement.

Material fixes: selected building read starts alongside dashboard on the
server; hydration avoids a second room read; transition true/false no longer
triggers repeated room fetches; confirmation refresh consumes fresh server
room data; metadata allocation/source reads and final version/expiry checks
run concurrently; PDF rendering is imported only on a cache miss. Fresh auth,
review version comparisons, uncached financial reads and derivative expiry are
retained. Only selected proof is fetched; full page/original remain explicit.
Production comparison pending.

## Roadmap fit and tensions

In scope: direct owner extension of PAY-8. REQUIREMENTS and tracker updated;
dedicated Linear mapping remains a documented gap. The general active Chat
workstream and PAY-4 debt are unchanged. One tension remains: passing local
financial/viewport checks is not production acceptance. Release gates and live
read-only checks must pass before marking this iteration complete.

## Release acceptance

Pending PR, deployment, production smoke/API gates, live loading comparison and
receipt-integrity recheck. Start-of-check receipt baseline: 330 rows,
`4fd5693ba172c64794d99a6df1ae935b`. No live confirmation is authorized for testing.
