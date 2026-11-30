export async function bankEvidenceMaintenanceWorkflow() {
  'use workflow';
  const ids=await prepare();
  let ready=0,failed=0;
  for(let offset=0;offset<ids.length;offset+=2) {
    const results=await Promise.all(ids.slice(offset,offset+2).map(generate));
    ready+=results.filter(result=>result==='ready').length;
    failed+=results.filter(result=>result==='failed').length;
  }
  const deleted=await cleanup();
  return {ready,failed,deleted};
}
async function prepare() {
  'use step';
  const {prepareEvidenceMaintenance}=await import('@/lib/evidence-maintenance');
  const ids=await prepareEvidenceMaintenance();console.log(`[evidence-preview] queued=${ids.length}`);return ids;
}
async function generate(id:string) {
  'use step';
  const {generateQueuedEvidence}=await import('@/lib/evidence-maintenance');
  const status=await generateQueuedEvidence(id);console.log(`[evidence-preview] job=${id} status=${status}`);return status;
}
async function cleanup() {
  'use step';
  const {cleanExpiredEvidence}=await import('@/lib/evidence-maintenance');
  const deleted=await cleanExpiredEvidence();console.log(`[evidence-preview] deleted=${deleted}`);return deleted;
}
