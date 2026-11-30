import 'server-only';
import { getSupabaseAdmin } from './supabase';
import { isEvidenceDerivativeKey } from './evidence-lifecycle';

export async function prepareEvidenceMaintenance() {
  const admin=getSupabaseAdmin();
  const result=await admin.rpc('enqueue_bank_evidence_previews');
  if(result.error) throw new Error('Could not enqueue source previews');
  const jobs=await admin.from('bank_evidence_previews').select('id').eq('status','pending').gt('expires_at',new Date().toISOString()).order('imported_at',{ascending:false}).limit(500);
  if(jobs.error) throw new Error('Could not read preview queue');
  return (jobs.data??[]).map(row=>row.id as string);
}
export async function cleanExpiredEvidence() {
  const admin=getSupabaseAdmin();let deleted=0;
  for(let batch=0;batch<20;batch++) {
    const result=await admin.rpc('expired_bank_evidence_objects');
    if(result.error) throw new Error('Could not inspect expired derivatives');
    const keys=(result.data??[]).map((row:{name:string})=>row.name);
    if(!keys.length) break;
    if(!keys.every(isEvidenceDerivativeKey)) throw new Error('Unsafe derivative cleanup target rejected');
    const removed=await admin.storage.from('uploads').remove(keys);
    if(removed.error) throw new Error('Could not remove expired derivatives');
    deleted+=keys.length;
  }
  return deleted;
}
export async function generateQueuedEvidence(id:string) {
  const admin=getSupabaseAdmin();const now=new Date().toISOString();
  const claimed=await admin.from('bank_evidence_previews').update({status:'processing',updated_at:now})
    .eq('id',id).eq('status','pending').gt('expires_at',now).select('reference_id,attempts').maybeSingle();
  if(claimed.error) throw new Error('Could not claim preview generation');
  if(!claimed.data) return 'skipped';
  try {
    const {paymentEvidenceBytes}=await import('./payment-evidence');
    await paymentEvidenceBytes(claimed.data.reference_id,'preview');
    await admin.from('bank_evidence_previews').update({status:'ready',error:null,attempts:claimed.data.attempts+1,updated_at:new Date().toISOString()}).eq('id',id);
    return 'ready';
  } catch {
    await admin.from('bank_evidence_previews').update({status:'failed',error:'Source preview unavailable or incomplete',attempts:claimed.data.attempts+1,updated_at:new Date().toISOString()}).eq('id',id);
    return 'failed';
  }
}
