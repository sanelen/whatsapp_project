import {getAdminBankAccounts} from '@/lib/server/bank-accounts';
import { requireLeaseAdmin, sameOrigin, body, failure, privateHeaders } from '@/lib/leases/auth';
import { endTenancy, endedTenancies, listAgreements, getAgreement, publicRecord, validateDraft, createAgreement, issueLink, revokeLink, makeSignature, saveSignature, getPdf, retryArchive, linkHours, LeaseError, localEnabled } from '@/lib/leases/store';
import { freezeHtml, fullHtml, renderPdf } from '@/lib/leases/render';
export const runtime='nodejs';
export const maxDuration=60;
export const dynamic='force-dynamic';
export async function GET(request:Request) {
  try {
    await requireLeaseAdmin();const url=new URL(request.url);const view=url.searchParams.get('view');
    if(view==='banks')return Response.json({accounts:localEnabled()?[]:getAdminBankAccounts()},{headers:privateHeaders});
    const id=url.searchParams.get('id');
    if(!id){const [agreements,ended]=await Promise.all([listAgreements(),endedTenancies()]);return Response.json({agreements:agreements.map(publicRecord),endedTenancies:ended,defaultHours:linkHours()},{headers:privateHeaders});}
    const a=await getAgreement(id);
    if(view==='document')return new Response(await fullHtml(a),{headers:{...privateHeaders,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'"}});
    if(view==='pdf'){const stage=url.searchParams.get('stage')==='tenant'?'tenant':'completed';return new Response(await getPdf(a.id,stage) as BodyInit,{headers:{...privateHeaders,'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="${stage==='completed'?a.archive.filename||'completed.pdf':`tenant-signed-v${a.version}.pdf`}"`}});}
    return Response.json({agreement:publicRecord(a)},{headers:privateHeaders});
  }catch(e){return failure(e);}
}
export async function POST(request:Request) {
  try {
    sameOrigin(request);const input=await body(request);
    const actor=await requireLeaseAdmin();
    if(input.action==='create'){
      const draft=validateDraft(input.draft);
      // Local fixture tests do not read production banking configuration.
      if(localEnabled()&&draft.bankAccountId)throw new LeaseError('Local test agreements do not use live banking details. Clear the selected bank.');
      const bank=!localEnabled()&&draft.bankAccountId?getAdminBankAccounts().find(b=>b.id===draft.bankAccountId):undefined;
      if(draft.bankAccountId&&(!bank||bank.propertyId!==draft.propertyId||bank.status!=='approved'))throw new LeaseError('Choose an approved bank account for this property.');
      if(input.amendmentNotes!==undefined&&(typeof input.amendmentNotes!=='string'||input.amendmentNotes.length>4000))throw new LeaseError('Amendment notes must be at most 4,000 characters.');
      if(input.sourceId!==undefined&&(typeof input.sourceId!=='string'||!/^[-a-f0-9]{36}$/i.test(input.sourceId)))throw new LeaseError('Select a valid source agreement.');
      const notes=typeof input.amendmentNotes==='string'?input.amendmentNotes.trim():'';
      const a=await createAgreement(draft,await freezeHtml(draft,bank,notes),actor,input.sourceId as string|undefined,notes);
      return Response.json({agreement:publicRecord(a)},{headers:privateHeaders});
    }
    if(typeof input.id!=='string')throw new LeaseError('Agreement is required.');
    if(input.action==='end'){if(input.confirm!==true)throw new LeaseError('Confirm ending this tenancy.');await endTenancy(input.id,actor);return Response.json({ok:true},{headers:privateHeaders});}
    if(input.action==='link')return Response.json(await issueLink(input.id,input.hours===undefined?linkHours():Number(input.hours)),{headers:privateHeaders});
    if(input.action==='revoke')return Response.json({agreement:publicRecord(await revokeLink(input.id))},{headers:privateHeaders});
    if(input.action==='archive')return Response.json({agreement:publicRecord(await retryArchive(input.id))},{headers:privateHeaders});
    if(input.action==='sign'){
      const a=await getAgreement(input.id);if(a.status!=='Awaiting Hamba')throw new LeaseError('This version is not awaiting Hamba.',409);
      const signature=makeSignature(input,a,'hamba',actor);
      const pdf=await renderPdf({...a,hamba:signature,status:'Completed'});
      return Response.json({agreement:publicRecord(await saveSignature(a.id,signature,'hamba',pdf))},{headers:privateHeaders});
    }
    throw new LeaseError('Unknown action.');
  }catch(e){return failure(e);}
}
