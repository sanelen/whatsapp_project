'use client';

import { useRef, useState } from 'react';
import { allocationLabel, reviewPaymentDate, type roomReviewPayments } from '@/lib/room-review';
import { rentCurrency } from '@/lib/rent-collections';

type Payment = ReturnType<typeof roomReviewPayments>[number];
export function PaymentSelector({ payments, selectedId, onSelect }: { payments: Payment[]; selectedId: string; onSelect: (id: string) => void }) {
  const [showAll, setShowAll] = useState(false);
  const [focusId, setFocusId] = useState(selectedId);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  if (payments.length < 2) return null;
  const focused = payments.some(payment => payment.id === focusId) ? focusId : payments[0].id;
  return <>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600"><span>Select a payment · scroll for more</span>{payments.length > 3 && <button className="min-h-11 font-semibold text-sky-800 underline" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? 'Compact view' : `Show all ${payments.length}`}</button>}</div>
    <div role="tablist" aria-label="Payments for this billing month" className={showAll ? 'grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 sm:grid-cols-3' : 'flex snap-x snap-mandatory gap-2 overflow-x-auto pb-3'}>
      {payments.map((payment, index) => <button key={payment.id} ref={element => { if (element) buttons.current.set(payment.id, element); else buttons.current.delete(payment.id); }}
        id={`payment-tab-${payment.id}`} role="tab" type="button" aria-selected={selectedId === payment.id} aria-controls={`payment-panel-${payment.id}`} tabIndex={focused === payment.id ? 0 : -1}
        onFocus={() => setFocusId(payment.id)} onClick={() => onSelect(payment.id)} onKeyDown={event => {
          const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? payments.length - 1 : (index + offset + payments.length) % payments.length;
          if (!offset && !['Home', 'End'].includes(event.key)) return;
          event.preventDefault(); buttons.current.get(payments[next].id)?.focus();
        }} className={`flex min-h-11 min-w-0 snap-start flex-col rounded-xl border p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 ${showAll ? '' : 'w-[176px] shrink-0 sm:w-[200px]'} ${selectedId === payment.id ? 'border-sky-700 bg-sky-50 ring-1 ring-sky-700' : 'border-slate-200 bg-white hover:border-sky-400'}`}>
        <strong className="block whitespace-nowrap text-lg font-semibold leading-6 tabular-nums text-slate-900">{rentCurrency(payment.amount)}</strong>
        <span className={`mt-1 block text-xs font-semibold ${payment.signedOff ? 'text-emerald-800' : 'text-amber-900'}`}>{payment.signedOff ? 'Confirmed' : 'To review'}</span>
        <span className="mt-2 block text-xs text-slate-600">{reviewPaymentDate(payment.transactionDate)}</span>
        <span className="mt-1 block min-h-8 break-words text-xs font-medium leading-4 [overflow-wrap:anywhere]">{payment.reference}</span>
        <span className="mt-1 block text-xs text-slate-600">{payment.accountSuffix ? `Account •••• ${payment.accountSuffix}` : 'Account not recorded'}</span>
        <span className="mt-2 block text-xs leading-4 text-sky-900">{allocationLabel(payment.allocation)}</span>
      </button>)}
    </div>
  </>;
}
