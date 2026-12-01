import assert from 'node:assert/strict';
import test from 'node:test';
import { roomReviewPayments, olderReviewPayments, roomReviewSummary } from './room-review';
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://room-review-fixture.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'isolated-test-key';

test('actual unit reader returns both instalments and occupancy deposit entries without counting old tenants or split money as rent', async t => {
  const { readPropertyUnitsTable } = await import('./monthly-payments');
  const period = {id:'period',unit_id:'unit',expected_amount:2400,status:'partial',is_blocked:false,due_date:'2026-12-08',period_start:'2026-12-01'};
  const first={id:'first',unit_id:'unit',unit_payment_period_id:'period',reference:'EARLIER RENT',amount:2200,received_at:'2026-11-26',transaction_at:null,signed_off:true,bank_import_entry_id:null};
  const split={...first,id:'split',reference:'RENT AND DEPOSIT',amount:1200,received_at:'2026-11-29',signed_off:false};
  const refs=[first,split];
  let backlog=false; const pageOffsets: number[] = [];
  let legacy=false;
  let failLedger=false;
  t.mock.method(globalThis,'fetch',async(input: string | URL | Request,init?: RequestInit)=>{
    const url=new URL(String(input));
    assert.equal(url.hostname,'room-review-fixture.invalid');
    assert.equal(init?.method??'GET','GET','Review must not write financial data');
    const name=url.pathname.split('/').at(-1);
    if(name==='properties')return Response.json({id:'property',organization_id:'org',name:'Fixture',organizations:{name:'Fixture org'}});
    if(name==='property_units')return Response.json([{id:'unit',property_id:'property',label:'Room 12',rent_amount:2400,deposit_amount:2400,occupancy_status:'occupied',is_blocked:false,contact_primary:'',contact_secondary:'',expected_reference:'',match_keywords:[]}]);
    if(name==='unit_payment_periods')return Response.json(url.searchParams.get('period_start')==='lt.2026-12-01'?[]:[period]);
    if(name==='payment_references') {
      if(url.searchParams.get('signed_off')==='eq.false') {
        const offset=Number(url.searchParams.get('offset')??0); pageOffsets.push(offset);
        const old=backlog?Array.from({length:502},(_,i)=>({...split,id:`old-${i}`,unit_payment_period_id:'ancient-period',received_at:'2026-12-01',allocated_period:{period_start:'2024-01-01',unit_id:i===501?'another-room':'unit'}})):[];
        const pending=[{...split,allocated_period:{period_start:'2026-12-01',unit_id:'unit'}},...old];
        return Response.json(pending.slice(offset,offset+500));
      }
      return Response.json(url.searchParams.get('unit_id')==='is.null'?[]:refs);
    }
    if(name==='unit_occupancies')return legacy?Response.json({code:'42P01',message:'missing relation'},{status:404}):Response.json([{id:'stay',unit_id:'unit',status:'active',starts_on:'2026-11-01',ends_on:null,closed_at:null,deposit_target_amount:2400,created_at:'2026-11-01'},{id:'old-stay',unit_id:'unit',status:'ended',starts_on:'2026-01-01',ends_on:'2026-10-01',closed_at:'2026-10-01',deposit_target_amount:2400,created_at:'2026-01-01'}]);
    if(name==='deposit_ledger_entries'){
      assert.match(url.searchParams.get('select')??'',/payment:payment_references!payment_reference_id/);
      if(failLedger)return Response.json({code:'08000',message:'isolated ledger failure'},{status:500});
      return Response.json([{id:'deposit',unit_occupancy_id:'stay',amount:1000,entry_type:'contribution',created_at:'2026-11-29',reference_text:'RENT AND DEPOSIT',payment:split},{id:'old-deposit',unit_occupancy_id:'old-stay',amount:2400,entry_type:'contribution',created_at:'2026-01-02',reference_text:'PRIOR TENANT',payment:{...first,id:'old',reference:'PRIOR TENANT'}}]);
    }
    if(name==='deposit_contributions')return Response.json([{id:'contribution',unit_id:'unit',payment_reference_id:'split',amount:1000,created_at:'2026-11-29',reference_text:'RENT AND DEPOSIT',payment:split}]);
    if(['bank_import_unit_match_hints','unit_credits','unit_credit_allocations'].includes(name??''))return Response.json([]);
    throw new Error(`Unexpected read: ${name}`);
  });
  const read=()=>readPropertyUnitsTable('property','2026-12',{currentDate:new Date('2027-02-15T12:00:00Z')});
  const table=await read(); const row=table.rows[0];
  assert.deepEqual(roomReviewPayments(row).map(p=>[p.id,p.allocation]),[['first',{rent:2200,deposit:0,credit:0}],['split',{rent:200,deposit:1000,credit:0}]]);
  assert.deepEqual([row.rentBalance?.confirmedAmount,row.rentBalance?.pendingAmount,row.rentBalance?.outstandingAmount],[2200,200,200]);
  assert.deepEqual([row.depositReview?.confirmedAmount,row.depositReview?.pendingAmount,row.depositReview?.stillToReceive],[0,1000,1400]);
  assert.equal(row.depositReview?.entries.length,1); assert.equal(row.depositReview?.entries[0].payment?.reference,'RENT AND DEPOSIT');
  assert.equal(row.depositBalance,1000,'Existing ledger value is unchanged');
  assert.equal(roomReviewPayments({...row,matchedReferences:[...row.matchedReferences, row.matchedReferences[0]]}).length,2,'A split source renders only once');
  backlog=true;
  const backlogRow=(await read()).rows[0];
  const older=olderReviewPayments(backlogRow,'2026-12');
  assert.equal(older.length,502,'Backlog beyond the six-month and 500-row boundaries is complete');
  assert.equal(older.filter(payment=>payment.periodStart==='2024-01-01').length,501,'Use allocated month even when received this month');
  assert.equal(older.find(payment=>payment.id==='old-501')?.periodStart,null,'Conflicting room allocation goes to reconciliation');
  assert.ok(pageOffsets.includes(500));
  assert.deepEqual(backlogRow.rentBalance,row.rentBalance,'Older pending cash never reduces current rent');
  assert.equal(roomReviewSummary(backlogRow,'2026-12').complete,false);
  assert.match(roomReviewSummary(backlogRow,'2026-12').label,/502 older to review/);
  backlog=false;
  failLedger=true; await assert.rejects(read,/ledger/); failLedger=false;
  legacy=true; const legacyRow=(await read()).rows[0];
  assert.equal(legacyRow.depositLifecycle.mode,'legacy'); assert.equal(legacyRow.depositReview?.pendingAmount,1000);
});
