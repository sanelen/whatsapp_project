# Proof image repair and retention — 30 November 2026

**Verdict: repair deployed and production acceptance passed at `86e4e29` (PR #36).** Owner-promoted repair to PAY-8 after the initial release. The original acceptance checked image loading and the PDF overlay but missed blank transaction text in generated images. That visual acceptance was insufficient and is superseded by this review.

## Root cause and flow

Room 01's source is an unchanged 43,909-byte Capitec PDF. It has no AcroForm fields/annotations. Transaction text uses unembedded Helvetica. The serverless bundle omitted standard PDF fonts, so the native fallback silently painted no transaction glyphs; the logo/template survived. The broken cached PNG was 127,724 bytes. Simulating absent native text painting reproduced this exact visual failure. Supplying standard fonts and rendering their outlines fixes it without deriving/recreating any receipt content from database values.

The new renderer checks that source text regions contain painted ink and fails explicitly when incomplete. A build artifact test requires the font files in both interactive and background serverless functions. The v2 WebP keys replace the invalid v1 PNG cache. Recognized single-page Capitec notifications get a transaction crop including date/time, transaction ID, account, amount, reference and available balance; the full original page image and untouched PDF remain accessible. Other layouts keep their full page.

The tile loads one private image. Tapping opens that same already-loaded image in a closeable dialog, with readable intrinsic-size phone zoom and a fit control. Full page is fetched only on request; original PDF is secondary. Room/receipt context and financial confirmation behavior are unchanged.

## Import and retention

After durable bank import finalization, a separate durable workflow queues/generates previews. Enqueue/render failure cannot roll back or fail the completed import. Daily maintenance also discovers recent pre-existing PDFs, recovers interrupted jobs, retries failed generation up to three times and removes expired derivatives. Jobs are unique by organization/original hash/page/version; replay preserves ready status and expiry.

Retention is **three calendar months from the first durable original import timestamp** (`bank_import_files.created_at`), with month-end clamping in Africa/Johannesburg. Re-archive, view and regeneration do not extend it. Read access to persisted images stops at expiry; the daily 04:30 SAST sweep removes expired objects. The cleanup obtains exact known derivative names joined back to original hash and organization, validates a strict filename allowlist again, and deletes via the Storage API. It also invalidates defective v1 images. It cannot target originals, source mail, payment rows or audit. Older originals stay available; an explicitly requested temporary image is rendered in memory without persistent storage.

## QA and design

- Regression test disables native font text painting and verifies visible transaction glyphs from bundled outlines.
- Rolled-back SQL fixtures pass month-end expiry, immutable import anchor, import replay idempotency, ready-state preservation, expired/unexpired object targeting, original protection and service-only privileges.
- Live source bytes were hash checked locally. Corrected Room 01 detail image: 18,780 bytes; full page: 67,372. Room 12 original: 43,897 bytes; detail: 17,844; full page: 66,716. Both detail images were visually inspected for actual date/time, transaction ID, account, amount and reference.
- Isolated browser check: click-to-enlarge reuses the loaded image; full-page image loads; phone zoom/fit and close preserve Room 12. Native dialog, labels, focus, keyboard Escape and 44px controls retained. Manual design/accessibility review used because the design plugin is unavailable.
- 344 application tests and seven production artifact checks pass; typecheck and changed-file lint pass. Repository-wide unrelated lint debt remains outside scope.

## Roadmap fit and caveats

This is explicitly requested operator evidence work. PAY-8 now includes import-time images and derivative-only retention; no tenant identity, messaging, sign-off or bank-import accounting changes are included. Dedicated Linear mapping remains a documented gap. A PDF/image download's size alone does not explain auth, database, first-render or browser viewer latency. Image enlargement now performs no new network request. Live end-to-end timings and rendering checks are recorded below.

## Production acceptance

- PR #36 merged as `86e4e29f19c29ee6076006eaaba89ffc18d75f81`; Vercel deployment succeeded. Main CI run `46509183106` and production release gate `46509371596` both passed, including API/browser gates. The maintenance route returns 401 without authentication.
- Visually read the actual amount, date/time, transaction ID, account and reference in real Room 01 and Room 12 production images on desktop and a verified 390px phone viewport. Compared against unchanged original PDF source content; desktop original overlay and full-page image remain available. Closing image returns to the same receipt. Room 12 remains pending with R200 still to receive. No financial action was taken. Final desktop console check returned no errors; temporary viewport override was reset.
- Production persisted sizes differ slightly from local native rendering: Room 01 detail **18,800 bytes**, full page **67,506**; Room 12 detail **17,870 bytes**, full page **66,862**. The originals remain **43,909** and **43,897 bytes** respectively. The private uploads bucket has `public=false`.
- Observed wall-clock timings: first cold page navigation through first image availability **17,906ms**; cached full reload through image availability **10,311ms**; opening the already-loaded image **316ms**; requesting original bytes through download-link availability **2,522ms**, excluding subsequent viewer painting. These are individual UI observations, not benchmarks or isolated network timings. The remaining page/data/auth loading delay is unresolved; small-image enlargement itself requires no new request.
- Authenticated maintenance run `wrun_01M8Q3DV4M4H8TAF7QQVQJF51M` completed generation: **103 ready, zero pending/processing/failed**; **206 private v2 objects**. All obsolete v1 previews were removed; the exact cleanup query returns zero remaining targets. Both checked sources retain their original 27 November import anchors and expire on 27 February 2027, not three months after viewing or backfill.
- Deployed `vercel.json` schedules maintenance at **02:30 UTC / 04:30 SAST daily**. Manual production execution and auth tests passed. The next scheduled execution has not yet occurred, and Vercel dashboard cron registration was not independently readable with the available connector. Expiry access enforcement is immediate; physical removal occurs at the next daily sweep.
- All **326** receipt rows remain byte-for-byte equivalent under the ordered JSON aggregate checksum: `a68ee9ec629e8476b1a0548bf4c7fc71`. No actual import, sign-off, reversal or outgoing message was run for these checks.

Focused repair acceptance is complete. Follow-up observations: remaining full-page load latency and the first scheduled maintenance execution. Dedicated Linear mapping remains pending; neither observation changes the verified source-image fidelity result.
