import { sameOrigin, body, failure, privateHeaders } from '@/lib/leases/auth';
import { forToken, publicRecord, makeSignature, saveSignature, getPdf, LeaseError } from '@/lib/leases/store';
import { fullHtml, renderPdf } from '@/lib/leases/render';
export const runtime='nodejs';
export const maxDuration=60;
export const dynamic='force-dynamic';
function token(request:Request){return request.headers.get('authorization')?.replace(/^Bearer /,'')||'';}
export async function GET(request:Request){try{
  const a=await forToken(token(request));const view=new URL(request.url).searchParams.get('view');
  if(view==='document')return new Response(await fullHtml(a),{headers:{...privateHeaders,'Content-Type':'text/html; charset=utf-8'}});
  if(view==='pdf'){const stage=new URL(request.url).searchParams.get('stage')==='tenant'?'tenant':'completed';return new Response(await getPdf(a.id,stage) as BodyInit,{headers:{...privateHeaders,'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="${stage==='completed'?a.archive.filename||'completed.pdf':'tenant-signed.pdf'}"`}});}
  const {createdBy: _createdBy, archive: _archive, ...record}=publicRecord(a);void _createdBy;void _archive;
  return Response.json({agreement:record,serverNow:Date.now()},{headers:privateHeaders});
}catch(e){return failure(e);}}
export async function POST(request:Request){try{
  sameOrigin(request);const input=await body(request);const t=token(request);const a=await forToken(t);
  if(a.status!=='Awaiting tenant')throw new LeaseError('This version has already been signed.',409);
  const signature=makeSignature(input,a,'tenant','Private link holder');
  const pdf=await renderPdf({...a,tenant:signature,status:'Awaiting Hamba'});
  return Response.json({agreement:publicRecord(await saveSignature(a.id,signature,'tenant',pdf,t))},{headers:privateHeaders});
}catch(e){return failure(e);}}
