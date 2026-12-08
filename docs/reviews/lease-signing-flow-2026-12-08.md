# Lease signing integration — product flow review

Scope: owner-requested main-site Admin console, creation/update, sharing and signing.

The live main site is whatsapp-project at revision 19b8f8f. Its staff hub opens a print-only generator. The separate signing deployment does not share that route or cookie origin. A cross-domain link would preserve the failed journey, so integrate the existing signing service into the main app and use its requireUser/getUser guards.

## Recommended flow and build order
1. /staff → /admin: real console, with Lease agreements as the primary tool.
2. /admin/leases: saved agreements by property/unit/tenant/version, including status and sharing actions. Empty state links to creation.
3. /admin/leases/new: existing generator and current full lease content, with save-for-signing. New tenants require no earlier CRM setup.
4. /admin/leases/[id]/update: load a saved draft on the server; preserve unchanged details. Optional amendment notes belong to this new version, not a separate workflow.
5. Saving returns to the selected version in the lease list. Share for signing creates a private link; copy or open WhatsApp prepares a manual handoff without sending.
6. /sign is public only with an expiring version-scoped token. Staff countersign in the same lease list; both PDFs remain downloadable.

## Boundaries and dependencies
- Reuse the existing private lease_signing tables and atomic commit RPC; no second agreement store, no financial/CRM writes.
- Keep current main-site lease fields, first name/surname references, banking configuration and text when extracting the shared document renderer.
- Update creates a version; it never edits a previously issued/signed agreement. Unchanged details and blank notes are allowed. Old links/signatures stay tied to their old version; replacement links restore access to that version.
- Sharing is an action on a selected version, not another setup page. Amendments are optional fields on the existing editor, not a separate module.
- No automatic tenant messages, Drive filing, or migrated paper leases. An existing tenant with only a paper lease can create their first saved electronic agreement.
- Review sources: HANDOFF current override; ROADMAP current focus/entry layer; REQUIREMENTS staff/auth model; property-details functionality; wireframe index (no lease-signing wireframe exists); live routes, generator, auth DAL/proxy, existing signing service and schema.

## Acceptance
Click from public home through staff and Admin console to list/create/update/sign. Exercise full new and revised signing cycle with fictional data, unchanged updates, blank/filled notes, immutable prior records, scoped access/expiry and duplicate submission protection; verify phone layout and production route inventory. Preserve existing public/Chatbox/Payments journeys.
