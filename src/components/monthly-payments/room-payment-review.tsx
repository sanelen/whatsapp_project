'use client';
/* eslint-disable @next/next/no-img-element -- Authenticated private blob previews must not use the public image optimizer. */

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Check, ChevronRight, FileText, X } from 'lucide-react';
import type { PropertyUnitsTable, UnitTableRow } from '@/lib/monthly-payments';
import type { PaymentEvidenceMetadata } from '@/lib/payment-evidence';
import { naturalRoomOrder, paymentAllocation, roomReviewPayments, olderReviewPayments, roomReviewSummary, reviewReturnPath, roomReviewStatus } from '@/lib/room-review';
import { PaymentSelector } from './payment-selector';
import { rentCurrency, rentToReceive } from '@/lib/rent-collections';

const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:border-sky-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:cursor-not-allowed disabled:opacity-60';
const primaryButton = button.replace('border-slate-300 bg-white', 'border-sky-700 bg-sky-700').replace('text-slate-800', 'text-white');
const subscribePhone = (callback: () => void) => { const media = window.matchMedia('(max-width: 639px)'); media.addEventListener('change', callback); return () => media.removeEventListener('change', callback); };
const phoneSnapshot = () => window.matchMedia('(max-width: 639px)').matches;
const serverSnapshot = () => false;
const subscribeHydration = () => () => {};
const clientSnapshot = () => true;
const date = (value: string | null) => value ? new Intl.DateTimeFormat('en-ZA', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Johannesburg' }).format(new Date(value.length === 10 ? `${value}T12:00:00Z` : value)) : 'Date not recorded';

export function RoomPaymentReview({ propertyId, period, initialUnitId, initialReceiptId, refreshKey, initialTable, serverRefresh = false, onRefresh }: {
  propertyId: string; period: string; initialUnitId?: string; initialReceiptId?: string; refreshKey?: unknown; initialTable?: PropertyUnitsTable | null; serverRefresh?: boolean; onRefresh: () => void;
}) {
  const [table, setTable] = useState<PropertyUnitsTable | null>(initialTable?.propertyId === propertyId && initialTable.periodKey === period ? initialTable : null);
  const [unitId, setUnitId] = useState(initialUnitId ?? '');
  const [receiptId, setReceiptId] = useState(initialReceiptId ?? '');
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const consumedSeed = useRef<PropertyUnitsTable | null | undefined>(undefined);
  const phone = useSyncExternalStore(subscribePhone, phoneSnapshot, serverSnapshot);
  useEffect(() => {
    if (initialTable && consumedSeed.current !== initialTable && initialTable.propertyId === propertyId && initialTable.periodKey === period) {
      consumedSeed.current = initialTable; setTable(initialTable); setError(''); return;
    }
    const controller = new AbortController();
    fetch(`/api/monthly-payments/room-review?${new URLSearchParams({ property: propertyId, period })}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => { const payload = await response.json(); if (!response.ok) throw new Error(payload.error); return payload.data as PropertyUnitsTable; })
      .then(data => { setTable(data); setError(''); })
      .catch(error => { if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'Could not load rooms'); });
    return () => controller.abort();
  }, [propertyId, period, revision, refreshKey, initialTable]);
  function refresh() { if (!serverRefresh) setRevision(value => value + 1); onRefresh(); }
  const rooms = naturalRoomOrder(table?.rows ?? []);
  const selected = rooms.find(room => room.unitId === unitId) ?? rooms[0];
  function choose(id: string, payment = '') {
    setUnitId(id); setReceiptId(payment);
    window.history.replaceState(null, '', reviewReturnPath(propertyId, period, id, payment));
  }
  if (!table) return <section aria-label="Room review" className="rounded-xl border border-slate-200 bg-white p-6"><p role={error ? 'alert' : 'status'}>{error || 'Loading rooms…'}</p>{error && <button className={button + ' mt-3'} onClick={refresh}>Retry room review</button>}</section>;
  const detail = selected ? <RoomDetail key={`${selected.unitId}:${period}`} row={selected} table={table} initialReceiptId={receiptId}
    onSelectReceipt={id => choose(selected.unitId, id)} onRefresh={refresh} revision={revision} /> : null;
  return <section aria-label={`${table.propertyName} room review`}>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600"><p>{table.periodLabel} · {rooms.length} rooms</p><p>Staff sign-off stays manual</p></div>
    {error && <div role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-red-900">{error} <button className="underline" onClick={refresh}>Retry</button></div>}
    {!selected ? <p className="rounded-xl bg-white p-6">No rooms are recorded for this building.</p> : phone ?
      <div className="space-y-3" aria-label="Rooms in order">{rooms.map(room => <article key={room.unitId} id={`room-${room.unitId}`} className={`min-w-0 overflow-hidden rounded-xl border bg-white ${selected.unitId === room.unitId ? 'border-sky-600' : 'border-slate-200'}`}>
        <button aria-expanded={selected.unitId === room.unitId} aria-controls={`review-${room.unitId}`} onClick={() => choose(room.unitId)} className="flex min-h-16 w-full items-center justify-between gap-3 p-4 text-left focus-visible:outline-2 focus-visible:outline-sky-700">
          <span className="min-w-0"><strong className="block text-lg">{room.label}</strong><span className="block text-xs text-slate-600">{roomReviewSummary(room, period).label}</span></span>
          <span className="shrink-0 text-right"><strong className="block text-sm tabular-nums">{room.rentBalance ? rentCurrency(rentToReceive(room.rentBalance)) : '—'}</strong><span className="text-xs text-slate-600">still to receive</span></span>
        </button>
        {selected.unitId === room.unitId && <div id={`review-${room.unitId}`} className="border-t border-slate-200">{detail}</div>}
      </article>)}</div> :
      <div className="grid grid-cols-[72px_minmax(0,1fr)] items-start gap-4">
        <nav aria-label={`${table.propertyName} rooms`} className="flex flex-col items-start gap-1 pt-2">{rooms.map(room => {
          const status = roomReviewSummary(room, period).label;
          const active = selected.unitId === room.unitId;
          return <button key={room.unitId} title={`${room.label} · ${status}`} aria-label={`${room.label} — ${status}`} aria-pressed={active} onClick={() => choose(room.unitId)}
            className={`relative flex min-h-9 items-center justify-between gap-1 rounded-l-md border px-2 py-2 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-800 [@media(pointer:coarse)]:min-h-11 ${active ? 'w-[72px] border-sky-700 bg-sky-700 font-bold text-white shadow-sm after:absolute after:-right-2 after:top-1/2 after:-translate-y-1/2 after:border-y-8 after:border-l-8 after:border-y-transparent after:border-l-sky-700' : 'w-16 border-slate-200 bg-white text-slate-700 hover:bg-sky-50'}`}>
            <span className="min-w-0 break-words">{room.label.replace(/^room\s*/i, '') || room.label}</span><span aria-hidden="true">{room.rentBalance?.pendingAmount ? '!' : roomReviewSummary(room, period).complete ? '✓' : '·'}</span>
          </button>;
        })}</nav>
        <article className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">{detail}
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm text-slate-600"><span>{rooms.findIndex(room => room.unitId === selected.unitId) + 1} of {rooms.length} rooms</span>
            <button className={button} disabled={selected.unitId === rooms.at(-1)?.unitId} onClick={() => { const next = rooms[rooms.findIndex(room => room.unitId === selected.unitId) + 1]; if (next) choose(next.unitId); }}>Next room <ChevronRight size={16} /></button></div>
        </article>
      </div>}
  </section>;
}

function RoomDetail({ row, table, initialReceiptId, onSelectReceipt, onRefresh, revision }: {
  row: UnitTableRow; table: PropertyUnitsTable; initialReceiptId: string; onSelectReceipt: (id: string) => void; onRefresh: () => void; revision: number;
}) {
  const payments = roomReviewPayments(row);
  const [selectedId, setSelectedId] = useState(initialReceiptId || payments[0]?.id || '');
  const [historicalSelection, setHistoricalSelection] = useState(() => row.recentPayments.find(item => item.id === initialReceiptId && item.periodStart && item.periodStart.slice(0, 7) < table.periodKey));
  const older = olderReviewPayments(row, table.periodKey);
  const selectedPayment = payments.find(payment => payment.id === selectedId);
  const nextPayment = [...payments, ...older.filter(payment => payment.periodStart)].find(payment => !payment.signedOff && payment.id !== selectedId);
  const history = [...older];
  if (historicalSelection && selectedId === historicalSelection.id && !history.some(payment => payment.id === selectedId)) history.push(historicalSelection);
  history.sort((a, b) => (a.periodStart ?? '9999').localeCompare(b.periodStart ?? '9999') || (a.transactionDate ?? '').localeCompare(b.transactionDate ?? '') || a.id.localeCompare(b.id));
  const historyGroups = new Map<string, typeof history>();
  for (const item of history) { const month = item.periodStart?.slice(0, 7) ?? 'Allocation needs review'; historyGroups.set(month, [...(historyGroups.get(month) ?? []), item]); }
  const returnHref = reviewReturnPath(table.propertyId, table.periodKey, row.unitId, selectedId);
  const correctionHref = `/monthly-payments/${table.propertyId}?${new URLSearchParams({ period: table.periodKey, unitId: row.unitId, returnTo: returnHref })}`;
  const balance = row.rentBalance;
  const deposit = row.depositReview;
  function selectPayment(id: string) {
    setSelectedId(id); onSelectReceipt(id);
    setHistoricalSelection(row.recentPayments.find(item => item.id === id && item.periodStart && item.periodStart.slice(0, 7) < table.periodKey));
  }
  function checkNext() {
    if (!nextPayment) return;
    selectPayment(nextPayment.id);
    requestAnimationFrame(() => { const target = document.getElementById(`payment-tab-${nextPayment.id}`) ?? document.getElementById(`older-payment-${nextPayment.id}`); target?.focus(); target?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
  }
  return <div className="min-w-0 p-4 sm:p-5">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold text-slate-500">{table.propertyName} · {row.occupancy === 'occupied' ? 'Occupied' : 'Vacant'}</p><h2 className="mt-1 text-2xl font-semibold">{row.label}</h2>{row.depositLifecycle.tenantDisplayName && <p className="mt-1 text-sm text-slate-600">{row.depositLifecycle.tenantDisplayName}</p>}</div>
      <span className="rounded-md bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-900">{balance ? roomReviewStatus(balance, row.status === 'blocked') : 'Balance unavailable'}</span></header>
    {older.length > 0 && <a className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-sky-800 underline" href={`#older-review-${row.unitId}`}>Older payments awaiting review ({older.length})</a>}
    {balance && <section className="mt-5" aria-label="Rent balance">
      <h3 className="text-sm font-semibold">Rent · {table.periodLabel}</h3>
      {balance.chargeMissing ? <p className="mt-2 text-sm text-amber-900">Rent charge not recorded. Review the room before requesting payment.</p> : <>
        <div className="mt-3 grid grid-cols-3 gap-3"><ReviewMetric label="Required rent" amount={balance.expectedAmount} /><ReviewMetric label="Confirmed rent" amount={balance.confirmedAmount} /><ReviewMetric label="Still owing after confirmed" amount={balance.outstandingAmount} /></div>

        {balance.pendingAmount > 0 && <p role="status" className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{rentToReceive(balance) === 0 ? 'Pending rent covers this balance. Review it before requesting another payment.' : `${rentCurrency(balance.pendingAmount)} is already received and awaiting review; only ${rentCurrency(rentToReceive(balance))} remains to receive.`} Pending rent is not yet confirmed.</p>}
      </>}
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600"><span>Due {date(balance.dueDate)}{balance.dueDate && balance.overdueAmount === 0 ? ' · not overdue' : ''}</span>{row.creditAppliedAmount > 0 && <span>{rentCurrency(row.creditAppliedAmount)} applied credit included in confirmed rent</span>}</div>
      {balance.excessAmount > 0 && <p role="status" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{rentCurrency(balance.excessAmount)} excess needs allocation review before confirmation.</p>}
    </section>}
    <section className="mt-5 border-t border-slate-200 pt-4" aria-label={`${row.label} payments`}>
      <h3 className="font-semibold">Payments for {table.periodLabel} <span className="text-sm font-normal text-slate-600">({payments.length})</span></h3>
      <p className="mt-1 text-xs text-slate-600">{payments.filter(payment => payment.signedOff).length} of {payments.length} confirmed · one sign-off per bank receipt, including splits.</p>
      {payments.length === 1 && !selectedPayment && <button className={button + ' mt-3'} onClick={() => selectPayment(payments[0].id)}>Review current payment · {rentCurrency(payments[0].amount)}</button>}
      <PaymentSelector payments={payments} selectedId={selectedId} onSelect={selectPayment} />
      {payments.length > 1 && payments.filter(payment => payment.id !== selectedId).map(payment => <div key={payment.id} id={`payment-panel-${payment.id}`} role="tabpanel" aria-labelledby={`payment-tab-${payment.id}`} hidden />)}
      {selectedPayment && <div key={selectedPayment.id} id={`payment-panel-${selectedPayment.id}`} role={payments.length > 1 ? 'tabpanel' : undefined} aria-labelledby={payments.length > 1 ? `payment-tab-${selectedPayment.id}` : undefined} className="mt-3 rounded-xl border border-sky-200 bg-white p-3">
        <h4 className="text-sm font-semibold text-sky-900">Payment {payments.findIndex(payment => payment.id === selectedId) + 1} of {payments.length} · {rentCurrency(selectedPayment.amount)}</h4>
        <PaymentTile payment={selectedPayment} row={row} table={table} correctionHref={correctionHref} onRefresh={onRefresh} revision={revision} nextPayment={nextPayment} onNext={checkNext} />
      </div>}
      {!payments.length && <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-600"><p>{row.creditAppliedAmount > 0 ? 'This month includes applied credit. No bank receipt is matched to this room for this period.' : 'No payment is matched to this room for this billing month.'}</p><p className="mt-2">Missing evidence does not establish nonpayment.</p></div>}
      <a className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-sky-800 underline" href={correctionHref}>Find or allocate another payment</a>
    </section>
    <section id={`older-review-${row.unitId}`} className="mt-5 scroll-mt-4 border-t border-slate-200 pt-4" aria-label="Older payments awaiting review">
      <h3 className="font-semibold">Older payments awaiting review <span className="text-sm font-normal">({older.length})</span></h3>
      <p className="mt-1 text-xs text-slate-600">Grouped by allocated billing month. These receipts stay outside {table.periodLabel} rent totals.</p>
      {!history.length && <p className="mt-2 text-sm text-slate-600">No older pending receipts allocated to this room.</p>}
      {[...historyGroups].map(([month, items]) => <div key={month} className="mt-3 rounded-lg border border-slate-200 p-3"><h4 className="text-sm font-semibold">{month}</h4>
        {items.map(item => <div key={item.id} className="mt-2">
          {item.periodStart ? <button id={`older-payment-${item.id}`} className={button + ' w-full justify-between text-left'} aria-expanded={selectedId === item.id} onClick={() => selectPayment(item.id)}><span className="min-w-0 break-words">{item.reference}<span className="block text-xs font-normal">Received {date(item.transactionDate)} · {item.signedOff ? 'Confirmed' : 'Pending'}</span></span><strong className="shrink-0">{rentCurrency(item.amount)}</strong></button> : <a className="inline-flex min-h-11 items-center text-sm font-semibold text-sky-800 underline" href={correctionHref}>{item.reference} · {rentCurrency(item.amount)} — reconcile missing or conflicting allocation</a>}
          {selectedId === item.id && item.periodStart && <HistoricalPayment key={item.id} receiptId={item.id} period={item.periodStart.slice(0, 7)} currentTable={table} unitId={row.unitId} correctionHref={correctionHref} onRefresh={onRefresh} revision={revision} nextPayment={nextPayment} onNext={checkNext} onConfirmed={() => setHistoricalSelection({ ...item, signedOff: true })} />}
        </div>)}
      </div>)}
    </section>
    <section className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3" aria-label="Deposit balance">
      <h3 className="font-semibold">Deposit · separate from rent</h3><p className="mt-1 text-xs text-slate-600">{row.depositLifecycle.mode === 'occupancy' ? 'This tenant stay’s cumulative ledger, across billing months.' : 'Recorded room deposit ledger, across billing months.'} Deposit payments do not reduce rent owing.</p>
      {deposit ? <>
        <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4"><ReviewMetric label="Required deposit" amount={deposit.requiredAmount} /><ReviewMetric label="Confirmed deposit balance" amount={deposit.confirmedAmount} /><ReviewMetric label="Pending deposit" amount={deposit.pendingAmount} /><ReviewMetric label="Deposit still to receive" amount={deposit.stillToReceive} /></div>
        {deposit.requiredAmount === null && <p className="mt-2 text-xs text-slate-600">No positive deposit requirement is recorded; an amount owing cannot be calculated.</p>}
        {deposit.pendingAmount > 0 && <p className="mt-2 text-sm text-amber-900">Review pending deposit contributions before requesting that money again. They are not confirmed.</p>}
        <details className="mt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-sky-900">Deposit entries ({deposit.entries.length})</summary>
          {!deposit.entries.length && <p className="text-sm text-slate-600">No active deposit entries recorded for this ledger.</p>}
          {deposit.entries.map(entry => {
            const current = payments.some(payment => payment.id === entry.payment?.id);
            const listedOlder = history.some(payment => payment.id === entry.payment?.id);
            const open = !current && !listedOlder && entry.payment?.id === selectedId;
            return <div key={entry.id} className="border-t border-slate-200 py-3 text-sm"><p className="break-words font-semibold">{entry.payment?.reference || entry.reference || entry.kind} · {rentCurrency(entry.amount)} deposit</p><p className="mt-1 text-xs text-slate-600">{date(entry.payment?.transactionDate ?? entry.recordedAt)} · {entry.kind} · {entry.payment ? entry.payment.signedOff ? 'Confirmed source payment' : 'Source payment awaiting review' : 'Recorded ledger entry'}</p>
              {entry.payment && (current || listedOlder ? <button className={button + ' mt-2'} onClick={() => selectPayment(entry.payment!.id)}>{current ? 'Select payment above' : 'Review original-month payment above'}</button> : <><button className={button + ' mt-2'} aria-expanded={open} onClick={() => selectPayment(open ? '' : entry.payment!.id)}>{open ? 'Close source payment' : 'View source payment'}</button>{open && <PaymentTile key={`${entry.payment.id}:${revision}`} payment={{ ...entry.payment, payerName: null, accountSuffix: null }} row={row} table={table} correctionHref={correctionHref} onRefresh={onRefresh} revision={revision} reviewOnly />}</>)}
            </div>;
          })}
        </details>
      </> : <p className="mt-3 text-sm text-slate-600">Deposit review unavailable. Open the existing allocation tools to check its ledger.</p>}
      <a className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-sky-800 underline" href={correctionHref}>Review deposit allocation</a>
    </section>
    {row.creditBalance > 0 && <p className="mt-4 text-sm text-slate-700">Held credit: <strong>{rentCurrency(row.creditBalance)}</strong>. This does not reduce rent until explicitly allocated. <a href={correctionHref} className="font-semibold text-sky-800 underline">Review credit</a></p>}
    <details className="mt-5 border-t border-slate-200 pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-sky-900">Recent payment history</summary><p className="mb-2 text-xs text-slate-600">Recorded receipts and allocations only; missing entries do not prove arrears.</p>{row.recentPayments.length ? row.recentPayments.map(item => <div key={item.id} className="border-t border-slate-100 py-2 text-sm"><p className="break-words font-semibold">{item.reference} · {rentCurrency(item.amount)}</p><p className="text-xs text-slate-600">{date(item.transactionDate)} · {item.periodStart?.slice(0,7) ?? 'Unallocated'} · {item.signedOff ? 'Confirmed' : 'Awaiting sign-off'}</p></div>) : <p className="text-sm text-slate-600">No recorded receipts in the available history.</p>}</details>
  </div>;
}
function ReviewMetric({ label, amount }: { label: string; amount: number | null }) { return <div><p className="text-xs text-slate-600">{label}</p><p className="mt-1 break-words text-sm font-semibold tabular-nums min-[380px]:text-base sm:text-xl">{amount === null ? 'Not recorded' : rentCurrency(amount)}</p></div>; }

function HistoricalPayment({ receiptId, period, currentTable, unitId, correctionHref, onRefresh, revision, nextPayment, onNext, onConfirmed }: {
  receiptId: string; period: string; currentTable: PropertyUnitsTable; unitId: string; correctionHref: string; onRefresh: () => void; revision: number; nextPayment?: { amount: number }; onNext: () => void; onConfirmed: () => void;
}) {
  const [table, setTable] = useState<PropertyUnitsTable | null>(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/monthly-payments/room-review?${new URLSearchParams({ property: currentTable.propertyId, period })}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => { const result = await response.json(); if (!response.ok) throw new Error(result.error); return result.data; })
      .then(setTable).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [currentTable.propertyId, period, refresh]);
  const row = table?.rows.find(item => item.unitId === unitId);
  const payment = row && roomReviewPayments(row).find(item => item.id === receiptId);
  if (!table) return <p role={error ? 'alert' : 'status'} className="mt-3 text-sm">{error || `Loading original ${period} allocation…`}{error && <button className={button} onClick={() => { setError(''); setRefresh(value => value + 1); }}>Retry</button>}</p>;
  if (!row || !payment) return <p role="alert" className="mt-3 text-sm">This receipt’s room or billing allocation changed. <a href={correctionHref} className="text-sky-800 underline">Review it in reconciliation</a>.</p>;
  const originalCorrectionHref = `/monthly-payments/${table.propertyId}?${new URLSearchParams({ period: table.periodKey, unitId, returnTo: reviewReturnPath(currentTable.propertyId, currentTable.periodKey, unitId, receiptId) })}`;
  return <div className="mt-3"><p className="rounded-lg bg-sky-50 p-3 text-sm font-semibold text-sky-950">Original allocation: {table.periodLabel} · {row.label}. Confirmation stays in this billing month.</p>
    <PaymentTile payment={payment} row={row} table={table} correctionHref={originalCorrectionHref} onRefresh={() => { setRefresh(value => value + 1); onRefresh(); }} revision={revision} nextPayment={nextPayment} onNext={onNext} onConfirmed={onConfirmed} />
  </div>;
}

function PaymentTile({ payment, row, table, correctionHref, onRefresh, revision, reviewOnly = false, nextPayment, onNext, onConfirmed }: {
  payment: UnitTableRow['matchedReferences'][number]; row: UnitTableRow; table: PropertyUnitsTable; correctionHref: string; onRefresh: () => void; revision: number; reviewOnly?: boolean; nextPayment?: { amount: number }; onNext?: () => void; onConfirmed?: () => void;
}) {
  const [metadata, setMetadata] = useState<PaymentEvidenceMetadata | null>(null);
  const [metadataRow, setMetadataRow] = useState<UnitTableRow | null>(null);
  const [error, setError] = useState('');
  const [previewError, setPreviewError] = useState(false);
  const [pending, setPending] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  const [original, setOriginal] = useState(false);
  const [enlarged, setEnlarged] = useState(false);
  const [temporary, setTemporary] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewFileId, setPreviewFileId] = useState('');
  const [previewFile, setPreviewFile] = useState<PaymentEvidenceMetadata['file']>(null);
  const busy = useRef(false);
  const hydrated = useSyncExternalStore(subscribeHydration, clientSnapshot, serverSnapshot);
  const endpoint = `/api/monthly-payments/evidence?referenceId=${encodeURIComponent(payment.id)}`;
  useEffect(() => {
    if (!hydrated) return;
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal, cache: 'no-store' }).then(async response => {
      const result = await response.json(); if (!response.ok) throw new Error(result.error); return result.data;
    }).then(data => { if (!controller.signal.aborted) { setMetadata(data); setMetadataRow(row); setPreviewFile(data.file); setError(''); } }).catch(error => { if (!controller.signal.aborted) setError(error.message ?? 'Review unavailable'); });
    return () => controller.abort();
  }, [endpoint, retry, revision, payment.signedOff, row, hydrated]);
  // Fetch the selected preview as an authenticated private response. Blob URLs die with this tile.
  useEffect(() => {
    if (!previewFile?.isPdf || (previewFile.previewExpired && !temporary)) return;
    const controller = new AbortController(); let url = '';
    fetch(`${endpoint}&mode=preview${temporary ? '&temporary=true' : ''}`, { signal: controller.signal, cache: 'no-store' }).then(async response => {
      if (!response.ok) throw new Error('Preview unavailable'); return response.blob();
    }).then(blob => { if (controller.signal.aborted) return; url = URL.createObjectURL(blob); setPreviewFileId(previewFile.id); setPreviewUrl(url); })
      .catch(() => { if (!controller.signal.aborted) setPreviewError(true); });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [endpoint, previewFile?.id, previewFile?.isPdf, previewFile?.previewExpired, temporary, retry]);
  const displayedPreview = previewFile?.id === previewFileId && (!previewFile.previewExpired || temporary) ? previewUrl : '';
  const allocation = reviewOnly ? metadata?.allocation ?? null : paymentAllocation(row, payment.id);
  const matchesContext = metadata?.propertyId === table.propertyId && metadata?.unitId === row.unitId && metadata?.periodId === row.periodId
    && metadata.amount === payment.amount && metadata.reference === payment.reference && Boolean(allocation)
    && Math.abs(metadata.allocation.rent - allocation!.rent) < 0.001 && Math.abs(metadata.allocation.deposit - allocation!.deposit) < 0.001 && Math.abs(metadata.allocation.credit - allocation!.credit) < 0.001;
  const signed = payment.signedOff || metadata?.signedOff || confirmed;
  const canConfirm = metadataRow === row && !reviewOnly && !signed && !pending && matchesContext && Boolean(metadata?.reviewVersion) && Boolean(allocation)
    && row.status !== 'blocked' && !row.rentBalance?.chargeMissing && (row.rentBalance?.excessAmount ?? 0) === 0;
  async function confirm() {
    if (!canConfirm || busy.current) return;
    busy.current = true; setPending(true); setError('');
    try {
      const response = await fetch('/api/monthly-payments/references', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sign_off', paymentReferenceId: payment.id, reviewVersion: metadata!.reviewVersion }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error ?? 'Confirmation failed');
      setConfirmed(true); onConfirmed?.(); setNotice('Payment confirmed. You can check the next payment when ready.'); onRefresh();
    } catch (error) { setError(error instanceof Error ? error.message : 'Confirmation failed'); setMetadata(null); setPreviewUrl(''); }
    finally { busy.current = false; setPending(false); }
  }
  return <div className="mt-4 grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
    <section aria-label="Payment proof" className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <h4 className="text-sm font-semibold">Proof preview</h4>
      {displayedPreview ? <button aria-label="Enlarge source image" className="mt-3 block w-full cursor-zoom-in rounded border border-slate-200 bg-white focus-visible:outline-2 focus-visible:outline-sky-700" onClick={() => setEnlarged(true)}><img src={displayedPreview} alt={`Original PDF page ${metadata?.file?.page ?? 1} for payment ${payment.reference}`} className="h-auto w-full rounded object-contain object-top" /><span className="block p-2 text-xs font-semibold text-sky-800">Tap image to enlarge · full page available</span></button> :
        <div role="status" className="my-3 rounded border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-600">{previewError ? 'Source image unavailable or incomplete. Open the original PDF to check the evidence.' : metadata?.file?.isPdf && metadata.file.previewExpired && !temporary ? 'Saved image expired three months after import. The original PDF is retained.' : metadata ? metadata.file?.isPdf ? 'Preparing the original document preview…' : metadata.file ? 'This source is not a PDF. No PDF preview is available.' : 'No source document is linked to this payment.' : error ? 'Evidence could not be loaded.' : 'Loading source evidence…'}</div>}
      {metadata?.file && <><p className="mt-2 break-all text-xs text-slate-600">{metadata.file.name}{metadata.file.isPdf ? ` · page ${metadata.file.page}` : ''}</p>{metadata.file.isPdf && <button className={button + ' mt-3 w-full'} onClick={() => setOriginal(true)}><FileText size={16} />View original PDF</button>}</>}
      {metadata?.file?.isPdf && metadata.file.previewExpired && !temporary && <button className={button + ' mt-2 w-full'} onClick={() => setTemporary(true)}>Generate temporary image</button>}
      {previewError && <button className="mt-2 min-h-11 text-sm font-semibold text-sky-800 underline" onClick={() => { setPreviewError(false); setRetry(value => value+1); }}>Retry preview</button>}
    </section>
    <section className="min-w-0" aria-label="Payment allocation and confirmation">
      <p className="text-xs text-slate-600">Payment reference</p><h4 className="mt-1 break-words text-xl font-semibold [overflow-wrap:anywhere]">{payment.reference}</h4>
      <Field label="Received" value={rentCurrency(payment.amount)} /><Field label="Date" value={date(payment.transactionDate)} />
      <Field label="Destination" value={(metadata?.accountSuffix ?? payment.accountSuffix) ? `Account •••• ${metadata?.accountSuffix ?? payment.accountSuffix}` : 'Account not recorded'} />
      <Field label="Source" value={metadata?.file ? metadata.file.archived ? 'Bank import · archived original' : 'Bank import · stored source' : metadata ? 'Source not linked' : 'Loading…'} />
      {metadata?.file?.sourceMessageId && <details className="mt-2 text-xs text-slate-600"><summary className="min-h-8 cursor-pointer py-2">Source identifiers</summary><p className="break-all">File {metadata.file.id}</p><p className="break-all">Source message {metadata.file.sourceMessageId}</p><p className="break-all">SHA-256 {metadata.file.sha256}</p></details>}
      <div className="mt-4 rounded-lg bg-sky-50 p-3"><h4 className="text-sm font-semibold">Payment allocated to</h4><p className="mt-1 text-sm">{table.propertyName} · {row.label}{reviewOnly ? ' · source allocation' : ` · ${table.periodLabel}`}</p>
        {allocation ? <><Field label="Rent" value={rentCurrency(allocation.rent)} /><Field label="Deposit" value={rentCurrency(allocation.deposit)} /><Field label="Held / allocated credit" value={rentCurrency(allocation.credit)} /></> : <p className="mt-2 text-sm text-amber-900">Allocation breakdown unavailable. Refresh or review the allocation before confirming.</p>}
        {!reviewOnly && row.rentBalance && <p className="mt-3 text-xs text-slate-600">{rentCurrency(rentToReceive(row.rentBalance))} still to receive. Pending rent is already excluded from this balance.</p>}
        {!reviewOnly && metadata && metadataRow === row && !matchesContext && <p role="alert" className="mt-2 text-sm text-red-900">This payment’s allocation changed. Refresh the room before reviewing it.</p>}
      </div>
      {signed ? <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-900"><Check size={16} className="mr-2 inline" />Payment confirmed{metadata?.signedOffAt && <span className="mt-1 block text-xs font-normal">{date(metadata.signedOffAt)} · {metadata.signedOffBy || 'Staff'}</span>}</p> : reviewOnly ? <p className="mt-4 text-sm text-amber-900">This source belongs to another billing period. Review its allocation in the existing unit tools.</p> : <button className={primaryButton + ' mt-4 w-full hover:bg-sky-800'} disabled={!canConfirm} onClick={confirm}>{pending ? 'Confirming…' : `Confirm ${rentCurrency(payment.amount)} payment`}</button>}
      {!signed && !reviewOnly && <p className="mt-2 text-xs text-slate-600">Confirm only after checking the source and allocation. This records your staff sign-off.</p>}
      {error && <div role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-900">{error}<button className="mt-2 block min-h-11 font-semibold underline" onClick={() => { setRetry(value => value+1); onRefresh(); }}>Refresh review</button></div>}
      {notice && <p role="status" className="mt-2 text-sm text-emerald-900">{notice}</p>}
      {signed && nextPayment && onNext && <button className={button + ' mt-3 w-full border-sky-700 text-sky-900'} onClick={onNext}>Check next payment · {rentCurrency(nextPayment.amount)} <ChevronRight size={16} /></button>}
      {signed && !nextPayment && !reviewOnly && <p className="mt-2 text-sm text-slate-600">All allocated payments checked. Rent and deposit balances are shown separately above.</p>}
      <a className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-sky-800 underline underline-offset-4" href={correctionHref}>{signed ? 'Review allocation or reverse confirmation' : 'Correct allocation / find another payment'}</a>
    </section>
    {enlarged && displayedPreview && <SourceImage previewUrl={displayedPreview} endpoint={endpoint} reference={payment.reference} temporary={temporary} onClose={() => setEnlarged(false)} />}
    {original && <OriginalPdf endpoint={endpoint} reference={payment.reference} onClose={() => setOriginal(false)} />}
  </div>;
}
function Field({ label, value }: { label: string; value: string }) { return <div className="flex justify-between gap-3 border-b border-slate-200/70 py-2 text-sm"><span className="text-slate-600">{label}</span><strong className="min-w-0 break-words text-right font-semibold">{value}</strong></div>; }

function OriginalPdf({ endpoint, reference, onClose }: { endpoint: string; reference: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState(''); const [error, setError] = useState('');
  useEffect(() => {
    const element = dialog.current; element?.showModal();
    const controller = new AbortController(); let objectUrl = '';
    fetch(`${endpoint}&mode=original`, { signal: controller.signal, cache: 'no-store' }).then(async response => {
      if (!response.ok) { const data = await response.json(); throw new Error(data.error); } return response.blob();
    }).then(blob => { if (controller.signal.aborted) return; objectUrl = URL.createObjectURL(blob); setUrl(objectUrl); })
      .catch(error => { if (!controller.signal.aborted) setError(error.message ?? 'Original unavailable'); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); element?.close(); };
  }, [endpoint]);
  return <dialog ref={dialog} onCancel={event => { event.preventDefault(); onClose(); }} aria-label={`Original PDF — ${reference}`} className="fixed inset-0 m-auto h-[92dvh] max-h-[92dvh] w-[96vw] max-w-5xl overflow-hidden rounded-xl border border-slate-300 bg-white p-0 shadow-xl backdrop:bg-slate-950/60">
    <div className="flex h-full min-w-0 flex-col"><header className="flex items-center justify-between gap-3 border-b border-slate-200 p-3"><h3 className="truncate text-sm font-semibold">Original PDF · {reference}</h3><button autoFocus className={button} onClick={onClose}><X size={16} />Close PDF</button></header>
      {error ? <p role="alert" className="p-5 text-red-900">{error}</p> : url ? <><iframe title={`Original PDF for ${reference}`} src={url} className="min-h-0 w-full flex-1 border-0" /><p className="p-2 text-xs text-slate-600">If your browser cannot display PDFs, <a href={url} download="payment-evidence.pdf" className="text-sky-800 underline">download the original</a>. Close returns to the same room and receipt.</p></> : <p role="status" className="p-5">Loading original PDF…</p>}
    </div>
  </dialog>;
}


function SourceImage({previewUrl,endpoint,reference,temporary,onClose}:{previewUrl:string;endpoint:string;reference:string;temporary:boolean;onClose:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [full,setFull]=useState(false),[fullUrl,setFullUrl]=useState(''),[error,setError]=useState('');
  const [actual,setActual]=useState(phoneSnapshot);
  useEffect(()=>{const element=dialog.current;element?.showModal();return()=>element?.close();},[]);
  useEffect(()=>{
    if(!full) return;
    const controller=new AbortController();let url='';
    fetch(`${endpoint}&mode=page${temporary?'&temporary=true':''}`,{signal:controller.signal,cache:'no-store'}).then(async response=>{
      if(!response.ok) throw new Error('Full-page image unavailable. Use the original PDF.');return response.blob();
    }).then(blob=>{if(!controller.signal.aborted){url=URL.createObjectURL(blob);setFullUrl(url);}}).catch(error=>{if(!controller.signal.aborted)setError(error.message);});
    return()=>{controller.abort();if(url)URL.revokeObjectURL(url);};
  },[endpoint,full,temporary]);
  return <dialog ref={dialog} aria-label={`Source image — ${reference}`} onCancel={event=>{event.preventDefault();onClose();}} className="fixed inset-0 m-auto max-h-[94dvh] w-[96vw] max-w-5xl rounded-xl border border-slate-300 bg-white p-0 shadow-xl backdrop:bg-slate-950/60">
    <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b bg-white p-3"><h3 className="max-w-full break-words text-sm font-semibold">Source image · {reference}</h3><button autoFocus className={button} onClick={onClose}><X size={16}/>Close image</button><div className="flex w-full flex-wrap gap-2"><button className={button} onClick={()=>setActual(!actual)}>{actual?'Fit image':'Zoom to read'}</button><button className={button} onClick={()=>setFull(!full)}>{full?'Transaction image':'Show full page'}</button></div></header>
    <div className="max-h-[72dvh] overflow-auto bg-slate-100 p-2">{full&&!fullUrl?<p role="status" className="p-4">{error||'Loading full page…'}</p>:<img src={full?fullUrl:previewUrl} alt={`${full?'Full original page':'Source transaction image'} for ${reference}`} className="mx-auto h-auto bg-white" style={{width:actual?'auto':'100%',maxWidth:actual?'none':'960px'}}/>}</div>
    <p className="p-3 text-xs text-slate-600">Image rendered from the original PDF. Full page preserves surrounding content. Close returns to this receipt.</p>
  </dialog>;
}
