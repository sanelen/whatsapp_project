# Main-site lease signing — full flow review, 8 December 2026

Verdict: local flow passes; hosted build/navigation verification pending before release.

## Scope and architecture

Owner-authorized main-site Admin console integration replaces the print-only entry point while preserving the existing contract content and staff Google allowlist. Navigation is Home → Staff → Admin console → Lease list → Create/Update → Share → Tenant signs → Hamba countersigns → PDF. Every named step has a route or an action on the selected lease; sharing and countersigning do not introduce setup screens. See the [prior product-flow review](lease-signing-flow-2026-12-08.md).

Immutable agreement versions and atomic PDF/signature commits use the existing private Supabase signing tables. The additive ended-tenancy table is separate from document content, and transaction locks serialise closure, creation and signing mutations. A later tenant at the same unit receives a new tenancy UUID. All links for an ended tenancy are revoked. Existing staff auth remains authoritative; tenants use expiring hashed bearer tokens, never a staff session. The public signing endpoints remain private/no-store and same-origin POST protected.

Known architectural debt: lease configuration slugs/free-text unit labels are not yet linked to Units UUIDs. The owner explicitly requested research/backlog, documented in [lease-based tenant selection](../requirements/LEASE-UNIT-OCCUPANCY.md). No financial occupancy or deposit mutation is introduced. Service-only signing tables deliberately have RLS enabled without client policies and no anon/authenticated grants.

## QA evidence

- `npm test`: 350/350 passed. Existing public pages, staff links and route inventory remain covered; public signing paths have exact allowlist checks.
- TypeScript and focused ESLint passed; production build and its seven public-artifact tests passed.
- `node scripts/test-lease-signing.mjs`: clicked Home/Staff/Admin/list; fictional new tenant; name/ID/date; tenant/Hamba signatures and both PDF stages; unchanged update with blank notes; updated rent/notes with fresh signatures; prior versions immutable; stale update rejected; same-origin new/update links; revoked/replaced tokens; completed replay; ended tenancy blocks links and updates but retains PDFs; new occupant uses a separate tenancy with blank identity; 390px phone layout and no browser JavaScript errors.
- Hosted database migration applied. SQL transaction probe verifies creation, sequential versioning, stale rejection, ending/revocation and blocked mutations; test fixtures rolled back. RLS and denied browser-role table reads verified. Hosted HTTP/PDF and authenticated production navigation remain release checks.

## UI and accessibility

Manual design review used desktop and 390px screenshots (`output/lease-signing/`) and browser assertions. Lease list has property/name/unit/status filters; version history and amendment notes stay with the selected tenant. Tenant view shows new/update and start date. Native modal dialog provides Escape/focus containment for document reading. Forms have visible labels, loading/error/success states, and guarded double submits. Destructive closure uses inline confirmation explaining preserved documents and the Units boundary.

Caveats: the design plugin was unavailable, so no claim of a full WCAG audit. The drawn signature requires a pointer/touch device; a keyboard-accessible alternative needs a separately designed acceptance method. Long lists can require scrolling on phones; pagination is a future improvement. The existing green lease document/editor style is retained under the shared main-site blue navigation.

## Roadmap fit and tensions

This is an explicit owner-promoted exception to the broader deferred tenant lifecycle work. Requirements now record the release scope and the separate Planned Units follow-up; Linear mapping remains a documented gap. QA proves lease history and closure, but does not prove unit assignment: the app deliberately does not claim signing updates Units. Closing a lease tenancy is not a financial stay transition. Automatic Drive filing remains unconnected and the UI gives a manual PDF filing instruction.

Supabase security advisor: signing tables produce the expected service-only no-policy informational notice; the project-wide leaked-password-protection warning is pre-existing and unrelated to this Google-only staff flow. [Advisor guidance](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).

## Prioritized follow-up

1. Complete staged hosted PDF/API verification and live same-session navigation before marking released.
2. Plan unit UUID mapping, pending incoming tenancy and atomic dated handover without transferring historical money.
3. Map the new work to Linear; retain Planned status for Units work.
4. Design keyboard-accessible signing and list pagination if needed for volume.

## Screenshot checklist

- [x] Main lease list reached through staff navigation.
- [x] Completed version with prior-version selector, optional notes and PDFs.
- [x] Phone admin layout with no horizontal overflow.
- [x] Tenant phone reader/signing exercised in browser automation.
- [ ] Live main-site authenticated navigation after deployment.
