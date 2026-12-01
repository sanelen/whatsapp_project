# Room payment selector, older reviews and loading — 1 December 2026

Accepted in production, including the owner-requested typography polish and final live browser walkthrough.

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
Production comparison on 121daab in the same ordinary-staff browser: first
navigation 7,675 ms, immediate reload 5,759 ms, selected R200 proof 4,115 ms.
These are approximately 43%, 33% and 24% faster, respectively. One comparable
pair is evidence of the observed improvement, not a device/network benchmark
or a guarantee. Loading is still several seconds; no financial caching was added.

## Roadmap fit and tensions

In scope: direct owner extension of PAY-8. REQUIREMENTS and tracker updated;
dedicated Linear mapping remains a documented gap. The general active Chat
workstream and PAY-4 debt are unchanged. The complete iteration has passed fixture acceptance, final production gates and the live browser walkthrough.

## Release acceptance

PR #40 / 121daab deployed with main gate 46602062641 and production gate
46602246633 passing. PR #41 / 4e37d16 keeps the sole current payment reachable
from historical review, scopes correction links to the original month and
suppresses PDF-only actions for legacy CSV sources. Production gate
46603437461 passed; main gate 46603086648 initially saw a mixed deployment
revision, then passed on rerun after rollout settled.

Live read-only checks found the two December Room 12 receipts and all three
older allocated sources (July/August), opened the August allocation without
changing December totals and verified 320/390px with no document overflow.
All 330 receipt rows retain digest `4fd5693ba172c64794d99a6df1ae935b`, unchanged
from the start of acceptance. No real receipt was confirmed or reversed.

## Owner-requested typography and wording polish

Use the app's inherited font, semibold amounts, shared human-readable payment
dates, aligned monetary baselines and nonbreaking currencies. Card status is
“To review”; the concise notice explains that recorded rent awaits staff
sign-off. Shorter room summaries retain older-review counts and deposit owing.
The selected receipt keeps actual allocations visible while omitting zero
credit/deposit rows and duplicate success/instruction text. Manual confirm and
explicit next remain the only sequence; rent and deposit accounting is unchanged.

349 tests, TypeScript, changed-file lint and build/seven artifact checks pass.
Synthetic 320/390/1280 checks verify equal amount Y coordinates across all three
rent columns and no page overflow. At 320px, each amount's client and scroll
width is 77px (no clipping). Confirm/next still retains the receipt then focuses
the next card. A split receipt still shows rent R2,200, deposit R1,800 and credit
R400. The polished screenshot is verified at:
`/Users/macdaddy/.codex/visualizations/2026/12/01/room-review-selector/phone-390-polished-fixture.jpg`

## Final production release and computer-use acceptance

PR #42 deployed as `b624e270e034dcf1af377be3682c5f0017491236`.
Main gate 46605476611 and deployment gate 46605675373 both passed. Vercel
production deployment: `9m5LasefDr64CEYo4QdPHDMbsNBw`.

The final signed-in staff Chrome walkthrough verified:

- Building changes to berea and back, room selection and the single-payment
  layout; Room 12 shows its actual R2,200 and R200 December cards.
- Switching sources removes the previous image before the matching source
  loads. The R200 source shows QH ROOM12, account ending 6088 and transaction
  005449569. Enlargement, zoom/fit, full page and the original PDF work in
  place, with the same receipt selected after closing.
- All three older Room 12 receipts remain grouped by July/August allocation.
  Opening August leaves December balances unchanged. Its legacy CSV source
  correctly offers no PDF or temporary-image actions; correction links retain
  the original August period and the current review return URL.
- Refresh, full reload, correction-page return and browser back preserve the
  selected Room 12 R200 receipt and current balances.
- Real production views at 390px and 320px have matching document/viewport
  widths and scrollable card strips; receipt selection and enlargement work.
- Room 01's already-confirmed current receipt can navigate to an older payment
  with Check next and return to its sole current receipt. No live confirmation
  was performed. Production rooms currently have at most two December receipts;
  Show all and five-payment confirmation sequencing are fixture evidence only.

Final read-only integrity check: all 330 payment references still have digest
`4fd5693ba172c64794d99a6df1ae935b`, matching the acceptance baseline. No real
sign-offs, reversals, allocation edits, imports or messages were performed.

## Requested browser housekeeping and presentation

After the owner closed the old Chrome group, inventory showed only Gmail.
Opened exactly one new live Room 12 December review tab. Its normal desktop
view visibly contains both payment cards and the selected R200 source proof.
Gmail was preserved. The temporary local fixture server was stopped. The
polished phone image above is synthetic fixture data, not a physical phone or
an exported real tenant proof. No further browser changes are needed.
