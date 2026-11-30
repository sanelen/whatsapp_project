import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateRentBalance, rentToReceive } from './rent-collections';
import { naturalRoomOrder, roomReviewStatus, reviewReturnPath, evidencePreviewKey } from './room-review';
import { releaseRequestAllowed } from './auth/release-check';
const now = new Date('2026-11-30T12:00:00Z');
const period = { expected_amount: 2400, is_blocked: false, due_date: '2026-12-08' };
test('partial confirmation moves pending to confirmed without double subtracting rent', () => {
  const before = calculateRentBalance({ period, references: [{ id:'p',amount:2200,signed_off:false }], now });
  const after = calculateRentBalance({ period, references: [{ id:'p',amount:2200,signed_off:true }], now });
  assert.equal(roomReviewStatus(before), 'Awaiting sign-off');
  assert.equal(before.pendingAmount, 2200); assert.equal(after.pendingAmount, 0);
  assert.equal(after.confirmedAmount, 2200); assert.equal(rentToReceive(before), 200); assert.equal(rentToReceive(after), 200);
  assert.equal(roomReviewStatus(after), 'Not yet due');
});
test('unpaid, credit-only, deposit, excess and blocked rooms remain distinct', () => {
  const empty = calculateRentBalance({ period, references: [], now });
  assert.equal(rentToReceive(empty),2400); assert.equal(roomReviewStatus(empty),'Not yet due');
  const credit = calculateRentBalance({ period, references: [], creditApplied:200, now });
  assert.equal(rentToReceive(credit),2200);
  const deposit = calculateRentBalance({ period, references:[{id:'p',amount:4000,signed_off:false}], depositByReference:{p:1800}, now });
  assert.equal(rentToReceive(deposit),200);
  const excess = calculateRentBalance({period,references:[{id:'p',amount:5000,signed_off:false}],now});
  assert.equal(roomReviewStatus(excess),'Allocation needs review');
  assert.equal(roomReviewStatus(empty,true),'Excluded / blocked');
  assert.equal(roomReviewStatus({...empty, chargeMissing:true}),'Charge not recorded');
});
test('natural room ordering retains every real label and context safely encodes receipt', () => {
  const input = [{label:'Room 10'},{label:'Annex A'},{label:'Room 2'},{label:'Room 01'}];
  assert.deepEqual(naturalRoomOrder(input).map(x=>x.label),['Annex A','Room 01','Room 2','Room 10']);
  assert.equal(input[0].label,'Room 10');
  const url=new URL(reviewReturnPath('building','2026-12','room','receipt&x=1'),'https://example.test');
  assert.equal(url.searchParams.get('receiptId'),'receipt&x=1'); assert.equal(url.searchParams.get('unitId'),'room');
});
test('preview identity is bound to hash and page; release credential cannot request a document', () => {
  assert.notEqual(evidencePreviewKey('org','a'.repeat(64),1), evidencePreviewKey('org','a'.repeat(64),2));
  assert.throws(()=>evidencePreviewKey('org','../source',1)); assert.throws(()=>evidencePreviewKey('org','a'.repeat(64),0));
  assert.equal(releaseRequestAllowed('GET',new URL('https://example.test/api/monthly-payments/evidence?referenceId=secret&mode=original'),undefined,'p'),false);
});
