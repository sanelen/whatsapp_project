import type { UnitTableRow } from './monthly-payments';
import { overdueRentToReceive, rentToReceive, rentCurrency, type RentBalance } from './rent-collections';

export function naturalRoomOrder<T extends { label: string }>(rooms: T[]): T[] {
  return [...rooms].sort((a, b) => a.label.localeCompare(b.label, 'en', { numeric: true, sensitivity: 'base' }));
}
export function roomReviewStatus(balance: RentBalance, blocked = false) {
  if (blocked) return 'Excluded / blocked';
  if (balance.chargeMissing) return 'Charge not recorded';
  if (balance.excessAmount > 0) return 'Allocation needs review';
  if (balance.pendingAmount > 0) return overdueRentToReceive(balance) > 0 ? 'Payment review · balance overdue' : 'Awaiting sign-off';
  if (balance.expectedAmount > 0 && rentToReceive(balance) === 0) return 'Rent covered';
  if (overdueRentToReceive(balance) > 0) return 'Overdue';
  if (!balance.dueDate) return 'Due date not recorded';
  return 'Not yet due';
}
export function reviewReturnPath(propertyId: string, period: string, unitId: string, receiptId?: string) {
  return `/monthly-payments/follow-up?${new URLSearchParams({ building: propertyId, period, unitId, ...(receiptId ? { receiptId } : {}) })}`;
}
export function paymentAllocation(row: UnitTableRow, referenceId: string) {
  const payment = row.recentPayments.find(item => item.id === referenceId);
  return payment ? { rent: payment.rentAmount, deposit: payment.depositAmount, credit: payment.creditAmount } : null;
}
export function evidencePreviewKey(organizationId: string, hash: string, page: number, variant: 'detail' | 'page' = 'detail') {
  if (!/^[a-f0-9]{64}$/i.test(hash) || !Number.isInteger(page) || page < 1 || page > 500) throw new Error('Invalid evidence identity');
  return `bank-evidence-previews/${organizationId}/${hash}/v2-${variant}-${page}-960.webp`;
}

/** One visible row and one review action per source, even when rent/deposit/credit are split. */
export function roomReviewPayments(row: UnitTableRow) {
  return [...new Map(row.matchedReferences.map(payment => [payment.id, payment])).values()]
    .sort((a, b) => (a.transactionDate ?? '').localeCompare(b.transactionDate ?? '') || a.id.localeCompare(b.id))
    .map(payment => ({ ...payment, allocation: paymentAllocation(row, payment.id) }));
}
export function allocationLabel(allocation: ReturnType<typeof paymentAllocation>) {
  if (!allocation) return 'Allocation unavailable';
  return [allocation.rent > 0 && `Rent ${rentCurrency(allocation.rent)}`, allocation.deposit > 0 && `Deposit ${rentCurrency(allocation.deposit)}`, allocation.credit > 0 && `Credit ${rentCurrency(allocation.credit)}`].filter(Boolean).join(' · ') || 'No amount allocated';
}
