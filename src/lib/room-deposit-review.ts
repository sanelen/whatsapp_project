import { roundMoney } from './payment-allocation';

export type DepositReviewEntry = {
  id: string;
  amount: number;
  kind: string;
  recordedAt: string | null;
  reference: string;
  payment: null | {
    id: string;
    reference: string;
    amount: number;
    transactionDate: string | null;
    periodId: string | null;
    signedOff: boolean;
  };
};

/** Read projection only: the existing occupancy/contribution ledger remains authoritative. */
export function buildDepositReview(required: number | null, entries: DepositReviewEntry[]) {
  const unique = [...new Map(entries.map(entry => [entry.id, entry])).values()];
  const ledgerBalance = roundMoney(unique.reduce((sum, entry) => sum + entry.amount, 0));
  const pendingAmount = roundMoney(unique.reduce((sum, entry) => sum + (entry.amount > 0 && entry.payment?.signedOff === false ? entry.amount : 0), 0));
  const confirmedAmount = roundMoney(ledgerBalance - pendingAmount);
  // Legacy zero/default targets are not evidence of a deposit obligation.
  const requiredAmount = required !== null && required > 0 ? required : null;
  const outstandingAmount = requiredAmount === null ? null : roundMoney(Math.max(0, requiredAmount - confirmedAmount));
  return {
    requiredAmount, ledgerBalance, confirmedAmount, pendingAmount, outstandingAmount,
    stillToReceive: outstandingAmount === null ? null : roundMoney(Math.max(0, outstandingAmount - pendingAmount)),
    entries: unique.sort((a, b) => (b.payment?.transactionDate ?? b.recordedAt ?? '').localeCompare(a.payment?.transactionDate ?? a.recordedAt ?? '') || a.id.localeCompare(b.id)),
  };
}
export type DepositReview = ReturnType<typeof buildDepositReview>;
