# Proof image repair and retention — 30 November 2026

**Verdict: fix validated locally; production visual acceptance required before completion.** Owner-promoted repair to PAY-8 after the initial release. The original acceptance checked image loading and the PDF overlay but missed blank transaction text in generated images. That visual acceptance was insufficient and is superseded by this review.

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

This is explicitly requested operator evidence work. PAY-8 now includes import-time images and derivative-only retention; no tenant identity, messaging, sign-off or bank-import accounting changes are included. Dedicated Linear mapping remains a documented gap. A PDF/image download's size alone does not explain auth, database, first-render or browser viewer latency. Image enlargement now performs no new network request. Live end-to-end timings and rendering checks follow deployment.

Remaining release acceptance: both real Room 01/12 previews and original PDFs on desktop/phone, production font artifact and API gates, successful background backfill/cleanup, cron configuration and unchanged receipt digest.
