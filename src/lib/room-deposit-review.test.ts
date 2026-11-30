import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDepositReview, type DepositReviewEntry } from './room-deposit-review';
const contribution = (id: string, amount: number, signedOff: boolean): DepositReviewEntry => ({ id, amount, kind: 'contribution', recordedAt: '2026-11-30', reference: id, payment: { id: `source-${id}`, reference: id, amount, transactionDate: '2026-11-26', periodId: 'period', signedOff } });
test('deposit confirmation moves only its pending ledger amount; adjustments and overfunding are retained', () => {
  const pending = contribution('later', 200, false);
  const adjustment: DepositReviewEntry = { id:'deduction',amount:-100,kind:'deduction',recordedAt:'2026-11-29',reference:'',payment:null };
  const before = buildDepositReview(2400, [contribution('earlier',2200,true), pending, adjustment]);
  assert.equal(before.confirmedAmount,2100); assert.equal(before.pendingAmount,200); assert.equal(before.outstandingAmount,300); assert.equal(before.stillToReceive,100);
  const after = buildDepositReview(2400, [contribution('earlier',2200,true), contribution('later',200,true), adjustment]);
  assert.equal(after.confirmedAmount,2300); assert.equal(after.pendingAmount,0); assert.equal(after.stillToReceive,100);
  assert.equal(after.ledgerBalance,before.ledgerBalance);
  assert.equal(buildDepositReview(100,[contribution('extra',200,true)]).confirmedAmount,200);
});
test('missing deposit requirement never creates an obligation and repeated ledger identities do not double count', () => {
  const entry = contribution('one',500,true);
  for (const target of [null,0]) {
    const result = buildDepositReview(target,[entry,entry]);
    assert.equal(result.requiredAmount,null); assert.equal(result.stillToReceive,null); assert.equal(result.outstandingAmount,null); assert.equal(result.confirmedAmount,500); assert.equal(result.entries.length,1);
  }
});
