# Hamba Customer Service Docs

Last updated: 2026-07-25

This folder is the planning and implementation strategy hub for the project.

## Start here

1. **[Active work](./ACTIVE-WORK.md)** — selects the current workstream and links
   its executable requirements.
2. **[Requirement tracker](./REQUIREMENT-TRACKER.md)** — validity, delivery evidence,
   Linear mapping, and nightly eligibility.
3. **[Requirements](./REQUIREMENTS.md)** — the current product contract and status.
4. **[Chat/WhatsApp requirements](./requirements/CHAT-WHATSAPP.md)** — current
   requirements read by the active scheduled implementation job.
5. **[Roadmap](./ROADMAP.md)** — longer-term phases and deferred ideas; not a job queue.
6. **[Architecture](./ARCHITECTURE.md)** — the structural view: what runs where,
   data model, and pipelines per capability.
7. **[Linear sync](./LINEAR-SYNC.md)** — how tickets map to roadmap phases and the
   process for keeping them in sync.
8. **[Latest voice-note brief](./voice-notes/2026-06-14-la-lucia-mall-16.md)** — the
   current product vision in the owner's words.
9. **[Latest session handover](./handovers/session-handover-2026-07-18-requirements-refresh.md)** —
   implementation, live data reconciliation, verification, and restart checklist.
10. **Design handoff package** — `/Users/macdaddy/Documents/DEV/design_handoff_hamba_roadmap/`
   contains the reviewed wireframe canvas and screen exports for the Phase 7 work.
11. Then dive into the themed sections below.

## Tenant operations (current vision)

The shipped entry flow is public landing → Google sign-in → protected `/staff` hub
with **Chatbox**, **Payments**, and **Admin**. The active tenant-operations workstream
is the Chat/WhatsApp foundation; later servicing and offboarding remain deferred.

- [WhatsApp tenant assistant](./roadmap/functionality/whatsapp-tenant-assistant.md) — guardrailed LLM flow for inquiring / servicing / leaving tenants, with human takeover.
- [Tenant conversation flows](./roadmap/functionality/tenant-conversation-flows.md) — **decision trees / flow diagrams** for routing, inquiring, leaving, and human takeover.
- [Payments dashboard](./roadmap/functionality/payments-dashboard.md) — CRM-style per-unit rent tracking, reference matching, rolling totals.
- [Payments bank import notes](./roadmap/functionality/payments-bank-import.md) — observed Gmail/Capitec attachment evidence and the parser/import shape it implies.
- [Tenant offboarding](./roadmap/functionality/tenant-offboarding.md) — the "leaving" process: notice, exit survey, deposit/banking handling.

## Reviewed design flow

The June 29 design review, plus the later operator-loop review, clarified the
preferred linear flow across the planned tenant-operations work:

- **Payments**: entry layer → dashboard home → location/unit table → inline
  match/sign-off drawer inside the unit table → reverse / audit. The reviewed
  per-unit table now explicitly includes a deposit `Date` column sourced from the
  matched payment reference, and the standalone global reference-pool page is no
  longer the v1 primary path.
- **WhatsApp assistant**: greet → detect intent → interested / servicing / leaving →
  human takeover from any branch.
- **Offboarding**: acknowledge → market unit → exit survey → leaving requirements →
  proof of banking → inspection/deposit → close.

Use the roadmap docs below as the written companion to that flow; the wireframe HTML
is now the visual reference, not a separate competing plan.

## Knowledge base & data

- [Vector embeddings](./roadmap/functionality/vector-embeddings.md) — KB ingestion, pgvector retrieval, retrieval logs.
- [Property & unit details](./roadmap/functionality/property-details.md) — structured property/unit data model (image, address, price, occupants, ensuite, features).
- [Knowledge base photos](./roadmap/functionality/knowledge-base-photos.md) — photo uploads, galleries, caption-based image retrieval.
- [Supabase Storage](./roadmap/functionality/storage.md) — document vs. image buckets, access policies, provisioning.

## UI

- [UI roadmap](./roadmap/ui/README.md) — navigation, tablet layout, workspace UX.
- [Hamba hospitality visual system](./roadmap/ui/hamba-hospitality-refresh.md) —
  the shared dashboard/chatbot design language, responsive rules, and screenshot evidence.
- [HeroUI adoption](./roadmap/ui/heroui.md) — standard component layer (spike done).
- [Forms enhancement protocol](./roadmap/ui/forms.md) — validation, typed inputs, uploads, accessibility, multi-step forms.

## Testing

- [Monthly payments flow tests](./testing/monthly-payments-flow-tests.md) —
  flow-first QA and automation reference for the operator loop, room setup, and
  cross-page state checks.
- [Functional loop review — 2026-07-01](./testing/functional-loop-review-2026-07-01.md) —
  pass/fail verdicts per flow, evidence, and a screenshot checklist for owner review.

## Full flow reviews

- [Main-site lease signing — 8 December 2026](reviews/full-flow-review-2026-12-08-lease-signing.md) — staff navigation, versioned leases, ID/signatures, ended tenancy and the Units handover backlog.

- [Morning and afternoon bank import — 1 December 2026](./reviews/full-flow-review-2026-12-01-afternoon-bank-import.md) — retain 07:00 and add 15:00 SAST with slot-aware clean-check suppression.

- [Multiple room payments — 30 November 2026](./reviews/full-flow-review-2026-11-30-multiple-room-payments.md) — individual instalments, separate deposit ledger and independent protected review.

- [Proof image repair and retention](reviews/full-flow-review-2026-11-30-proof-image-repair.md)

- [Room payment review — 30 November 2026](reviews/full-flow-review-2026-11-30-room-review.md)

- [West Rich statement intake — 2026-11-26](./reviews/full-flow-review-2026-11-26-west-rich-statements.md) — scoped account 4079 source, encrypted originals, overlap dedupe and missing-November evidence boundary.
- [West Rich business statement intake — 2026-11-26](./reviews/full-flow-review-2026-11-26-west-rich-business-statements.md) — direct business-mailbox statements, legacy monthly layout, May–July backfill and cross-mailbox provenance.

- [One-off management briefings — 2026-11-25](./reviews/full-flow-review-2026-11-25-one-off-briefings.md) — explicit building sends through the existing manager, with shared duplicate protection and unchanged recurring scope.

- [Unattended checks and management briefing — 2026-11-25](./reviews/full-flow-review-2026-11-25-unattended-briefing.md) — daily durable source checks, current-cycle gates, unchanged suppression, daily cap and monitoring.

- [Pending rent and follow-up — 2026-11-25](./reviews/full-flow-review-2026-11-25-pending-rent.md) — separates staff confirmation from rent still to receive.

- [Import reliability and production API gate — 2026-11-25](./reviews/full-flow-review-2026-11-25-import-reliability.md) — durable batches, evidence checkpoints, matching and restricted deployment probes.

- [Rent Follow-up — 2026-11-25](./reviews/full-flow-review-2026-11-25-rent-follow-up.md) — additive page, reconciled rent balances, compact WhatsApp draft, disabled alert hook, and branch-only validation.

- [Property waiting list — 2026-09-15](./reviews/full-flow-review-2026-09-15-property-waiting-list.md) — native form, atomic Sheet persistence, duplicate protection, and live launch acceptance.
- [Guided property assistant and authoritative content — 2026-07-25](./reviews/full-flow-review-2026-07-25-guided-property-assistant.md) — prospect guardrails, structured authority, approved media/vector boundaries, reviewed imports, durable handoff, and local release evidence.
- [Requirements/UI rebaseline — 2026-07-18](./reviews/full-flow-review-2026-07-18-requirements-rebaseline.md) — current navigation/auth baseline and clean scheduled-job inputs.
- [Auth security baseline full-flow review — 2026-07-13](./reviews/full-flow-review-2026-07-13-auth-security-baseline.md) — Google-only allowlist enforcement, repository/deployment exposure, QA, and release caveats.
- [Monthly payments import full-flow review — 2026-07-12](./reviews/full-flow-review-2026-07-12-monthly-payments-import-flow.md) — architecture, QA, UI/accessibility, roadmap fit, tensions, and prioritized follow-ups.
- [Code + UI review — 2026-07-12 evening](./reviews/code-review-2026-07-12-evening-review-session.md) — line-level review of the day's diff, nav-consistency fixes across all seven pages, test-suite triage, and three queued owner decisions.

- **[Full flow review skill](/Users/macdaddy/Documents/DEV/HambaCustomerService/.claude/skills/full-flow-review/SKILL.md)** —
  orchestrates architecture/flow, QA, UI/UX, and a roadmap-fit check into one
  synthesized report with cross-lens tensions and a prioritized action list.
  Run before merge points, releases, and periodic health checks. Reports land
  in `docs/reviews/` (created on first run) as
  `full-flow-review-<date>-<scope-slug>.md`.

## Voice-note planning sessions

The owner plans primarily via voice notes (transcribed with `npm run transcribe`;
transcripts land here). Captured sessions:

- [2026-06-14 — La Lucia Mall](./voice-notes/2026-06-14-la-lucia-mall-16.md) — the three-capability vision: WhatsApp assistant, payments dashboard, offboarding.

## Notes

- These docs are committed with the project.
- Do not store secrets or `.env.local` values here.
- Before changing Next.js code, follow `AGENTS.md` and read the relevant local docs in `node_modules/next/dist/docs/`.

- [Three-building briefing schedule, 25 November 2026](./reviews/full-flow-review-2026-11-25-scheduled-briefings.md)
