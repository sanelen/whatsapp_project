# Lease-based tenant selection in Units

Status: **Planned — research/backlog only**. Owner request: 8 December 2026.

## Desired behaviour

A unit shows its current tenant, any incoming tenant with a future lease start date, and its two most recent previous tenants. All older stays and leases remain available in history. Staff select the tenant through a saved lease, rather than retyping their identity. Signing an incoming lease does not itself end the current occupant’s stay.

Selecting an incoming tenant to take over requires an explicit effective date. On confirmed handover, end the old occupancy and activate the selected tenancy atomically. A future effective date must remain pending until that date; selecting a history row for inspection never changes occupancy. Amending a current tenant’s lease creates a document version within the same tenancy, not a new stay.

## Findings in the current code

- `supabase/migrations/20260724091500_add_unit_occupancy_deposit_lifecycle.sql` defines `unit_occupancies`, linked to stable `property_units.id`, with `starts_on`, `ends_on`, `closed_at`, and statuses holding/active/notice/ended. Its partial unique index allows only one open holding/active/notice stay per unit. An incoming tenant cannot simply be inserted as a second holding stay.
- `src/components/monthly-payments/room-manager-view.tsx` already presents current/past stays, billing start and end dates, and manual save/end actions. It does not select a saved lease.
- `src/app/api/monthly-payments/rooms/route.ts` supports `save_current_stay`, `end_current_stay`, `add_past_stay`, and `save_past_stay`. Saving current details overwrites the current stay; it is not an atomic old-to-new handover operation.
- `src/lib/stay-ownership.ts` assigns payments by billing period, falling back to transaction dates. Overlapping dated stays are explicitly ambiguous. Current date coverage includes both start and end dates, so same-day boundary policy needs an explicit decision.
- Deposit ledger entries and contributions are scoped to occupancy IDs. They must never silently transfer when a new tenant is selected.
- Electronic leases have a logical `tenancyId`, immutable agreement versions and a property configuration slug plus free-text unit. They do not yet hold a `property_units.id` or `unit_occupancies.id` foreign key.

## Proposed implementation

1. Add an explicit mapping from lease property configuration to database property UUID and choose the existing unit UUID when creating a lease. Unit labels/payment references remain display/search fields; neither is a unique tenant identity.
2. Link lease tenancy to occupancy. Reconcile existing leases manually where unit names or tenant identity are ambiguous; do not guess by name, ID number or payment reference alone.
3. Keep incoming lease reservations separately from current occupancy (or add an explicit pending state with carefully revised constraints). Support signed future leases while the current stay remains open. Define whether tenant-signed or both-signed is eligible for handover; recommend both-signed.
4. Add an idempotent, transactional handover command validating unit/lease ownership, current occupancy, requested dates and stale changes. Record old/new tenancy, effective date, actor and source agreement. Cancelled/delayed handovers must be reviewable.
5. Show current, incoming and two recent previous tenants with dates, lease status and a full-history action. Selecting an item for review is distinct from selecting Make current.
6. Preserve previous lease PDFs, stay ledger/deposit ownership and arrears. Test prepaid incoming rent, late departing-tenant payments, amendments, cancellations, concurrent staff actions and repeated submissions.

## Boundary of the current lease release

The lease console can create a separate incoming tenancy for the same unit, requires tenant name/ID and records the signing timestamp, preserves versions, and can mark a lease tenancy ended. That end action closes signing links and preserves documents. It does **not** alter Units dates, current occupancy, payments or deposits. Units handover remains Planned until its mapping, date policy and atomic transition are implemented and tested.
