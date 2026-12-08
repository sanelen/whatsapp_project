import {tenantFullName} from './names';
import {hostedEnded,hostedEnd,hostedList,hostedFind,hostedPrior,hostedCreate,hostedCommit,hostedPdf} from './hosted-store';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { createLeaseDraft, validateLeaseDraft, propertyConfigs, buildPaymentReference, type LeaseDraft, type PropertyId } from '../lease-generator';
import { TENANT_CONSENT, HAMBA_CONSENT, type EndedTenancy, type Agreement, type Signature, type Ink } from './types';
export class LeaseError extends Error { constructor(message: string, public status = 400, public code?: 'LINK_EXPIRED'|'LINK_UNAVAILABLE', public accessHours?: number) { super(message); } }
export const hash = (s: string) => createHash('sha256').update(s).digest('hex');
export function localEnabled() { return process.env.NODE_ENV !== 'production' && process.env.LEASE_LOCAL_MODE === '1'; }
export function requireLocalStore() { if (!localEnabled()) throw new LeaseError('The local signing pilot is disabled on this server.', 503); }
function db() {
  requireLocalStore();
  const folder = process.env.LEASE_DATA_DIR || path.join(process.cwd(), '.private', 'lease-signing');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const file = path.join(folder, 'agreements.sqlite');
  const d = new DatabaseSync(file);
  chmodSync(file, 0o600);
  d.exec(`PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS agreements(id TEXT PRIMARY KEY, tenancy TEXT NOT NULL, version INTEGER NOT NULL, record TEXT NOT NULL, UNIQUE(tenancy,version));
    CREATE TABLE IF NOT EXISTS ended_tenancies(tenancy TEXT PRIMARY KEY,ended_at TEXT NOT NULL,ended_by TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS artifacts(agreement TEXT NOT NULL, stage TEXT NOT NULL, pdf BLOB NOT NULL, PRIMARY KEY(agreement,stage));`);
  return d;
}
export async function listAgreements(): Promise<Agreement[]> { if(!localEnabled())return hostedList(); const d = db(); try { return (d.prepare('SELECT record FROM agreements ORDER BY rowid DESC').all() as {record:string}[]).map(r => JSON.parse(r.record)); } finally { d.close(); } }
export async function getAgreement(id: string): Promise<Agreement> { if(!localEnabled()){const a=await hostedFind('id',id);if(!a)throw new LeaseError('Agreement not found.',404);return a;} const d = db(); try { const r = d.prepare('SELECT record FROM agreements WHERE id=?').get(id) as {record:string}|undefined; if (!r) throw new LeaseError('Agreement not found.',404); return JSON.parse(r.record); } finally { d.close(); } }
export function publicRecord(a: Agreement) { return {...a, link: a.link ? { expiresAt: a.link.expiresAt, revoked: a.link.revoked } : undefined}; }
export function validateDraft(value: unknown): LeaseDraft {
  if (!value || typeof value !== 'object') throw new LeaseError('Lease details are required.');
  const input = value as Record<string, unknown>;
  if (!Object.hasOwn(propertyConfigs, String(input.propertyId))) throw new LeaseError('Unknown property.');
  const draft = createLeaseDraft(input.propertyId as PropertyId);
  for (const key of Object.keys(draft) as (keyof LeaseDraft)[]) {
    if (typeof input[key] !== 'string' || (input[key] as string).length > (key === 'specialConditions' ? 12000 : 300)) throw new LeaseError(`Invalid ${key}.`);
    (draft as unknown as Record<string, string>)[key] = (input[key] as string).trim();
  }
  if (!['fixed-term','month-to-month','three-month-then-monthly'].includes(draft.termType) || !['none','pending','allocated'].includes(draft.parking)) throw new LeaseError('Invalid lease options.');
  for (const field of ['rent','deposit','occupants'] as const) if (!Number.isFinite(Number(draft[field]))) throw new LeaseError(`Invalid ${field}.`);
  if (draft.parkingFee && (!Number.isFinite(Number(draft.parkingFee)) || Number(draft.parkingFee) < 0)) throw new LeaseError('Invalid parking fee.');
  if (!Number.isInteger(Number(draft.occupants))) throw new LeaseError('Occupants must be a whole number.');
  for (const date of [draft.commencementDate, ...(draft.termType === 'fixed-term' ? [draft.endDate] : [])]) if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date) throw new LeaseError('Invalid lease date.');
  const errors = validateLeaseDraft(draft); if (errors.length) throw new LeaseError(errors.join(' '));
  return draft;
}
export async function createAgreement(draft: LeaseDraft, html: string, actor: string, sourceId?: string, amendmentNotes='') {
  const source = sourceId ? await getAgreement(sourceId) : undefined;
  const d = localEnabled()?db():null;
  try {
    d?.exec('BEGIN IMMEDIATE');
    let version = 1;
    const tenancyId = source?.tenancyId;
    if (tenancyId) {
      if(d?.prepare('SELECT 1 FROM ended_tenancies WHERE tenancy=?').get(tenancyId))throw new LeaseError('This tenancy has ended. Create a new tenancy for a new occupant.',409);
      const row = d ? d.prepare('SELECT record FROM agreements WHERE tenancy=? ORDER BY version DESC LIMIT 1').get(tenancyId) as {record:string}|undefined : undefined;
      const hosted = d ? undefined : await hostedPrior(tenancyId);
      if (!row && !hosted) throw new LeaseError('Selected tenancy does not exist.');
      const prior: Agreement = hosted || JSON.parse(row!.record);
      if (prior.id !== sourceId) throw new LeaseError('A newer version already exists. Open the latest version before updating this lease.',409);
      version = prior.version + 1;
    }
    const a: Agreement = {presentationVersion:2,...(sourceId?{sourceAgreementId:sourceId}:{}),...(amendmentNotes?{amendmentNotes}:{}),id:randomUUID(), tenancyId:tenancyId || randomUUID(),version,draft,reference:buildPaymentReference(draft),html,documentHash:hash(html),createdAt:new Date().toISOString(),createdBy:actor,status:'Awaiting tenant',archive:{status:'Not connected',attempts:0,error:'Automatic Google Drive filing is not connected. Signed copies are retained in this workspace and can be downloaded.',folder:`${propertyConfigs[draft.propertyId].name} / Lease Agreements / Tenant copies`}};
    if(!d){if(!await hostedCreate(a))throw new LeaseError('This tenancy has ended or a newer version exists. Refresh the lease list.',409);return a;}
    d.prepare('INSERT INTO agreements VALUES(?,?,?,?)').run(a.id,a.tenancyId,a.version,JSON.stringify(a));
    d.exec('COMMIT'); return a;
  } catch(e) { d?.exec('ROLLBACK'); throw e; } finally {d?.close();}
}
async function mutate(id: string, change: (a:Agreement)=>void, artifact?: {stage:string; pdf:Buffer}) {
  if(!localEnabled()){const before=await getAgreement(id);if((await endedTenancies()).some(t=>t.tenancyId===before.tenancyId))throw new LeaseError('This tenancy has ended.',409);const after=structuredClone(before);change(after);if(!await hostedCommit(before,after,artifact)){change(await getAgreement(id));throw new LeaseError('This agreement changed while saving. Refresh its status before retrying.',409);}return after;}
  const d = db();
  try {
    d.exec('BEGIN IMMEDIATE');
    const row = d.prepare('SELECT record FROM agreements WHERE id=?').get(id) as {record:string}|undefined;
    if (!row) throw new LeaseError('Agreement not found.',404);
    const a:Agreement=JSON.parse(row.record);if(d.prepare('SELECT 1 FROM ended_tenancies WHERE tenancy=?').get(a.tenancyId))throw new LeaseError('This tenancy has ended.',409); change(a);
    if (artifact) d.prepare('INSERT INTO artifacts VALUES(?,?,?)').run(id,artifact.stage,artifact.pdf);
    d.prepare('UPDATE agreements SET record=? WHERE id=?').run(JSON.stringify(a),id);
    d.exec('COMMIT'); return a;
  } catch(e) { d.exec('ROLLBACK'); throw e; } finally { d.close(); }
}
export function linkHours() { const n=Number(process.env.LEASE_LINK_HOURS || 72); return Number.isFinite(n) && n >= 1 && n <= 168 ? n : 72; }
export async function issueLink(id:string, hours=linkHours()) {
  if (!Number.isFinite(hours) || hours < 1 || hours > 168) throw new LeaseError('Expiry must be between 1 and 168 hours.');
  const token=randomBytes(32).toString('base64url');
  const a=await mutate(id,a=>{a.link={hash:hash(token),expiresAt:new Date(Date.now()+hours*3600000).toISOString(),revoked:false,durationHours:hours};});
  return {agreement:publicRecord(a),token};
}
export function revokeLink(id:string) {return mutate(id,a=>{if(a.link) a.link.revoked=true;});}
function checkToken(a:Agreement, token:string) {
  const h=hash(token);
  if (!a.link || a.link.hash.length!==h.length || !timingSafeEqual(Buffer.from(a.link.hash),Buffer.from(h)) || a.link.revoked) throw unavailable();
  if (Date.parse(a.link.expiresAt)<=Date.now()) throw new LeaseError('This signing link has expired.',410,'LINK_EXPIRED',a.link.durationHours);
}
function unavailable() { return new LeaseError('This signing link is unavailable. Please contact Hamba Trading for a new link.',410,'LINK_UNAVAILABLE'); }
export async function forToken(token:string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw unavailable();
  const a=localEnabled()?(await listAgreements()).find(a=>a.link?.hash===hash(token)):await hostedFind('token_hash',hash(token));
  if(!a) throw unavailable();
  checkToken(a,token); return a;
}
export function makeSignature(input: Record<string,unknown>, a:Agreement, role:'tenant'|'hamba', actor:string):Signature {
  if(input.consent!==true || input.documentHash!==a.documentHash) throw new LeaseError('Confirm consent for this exact agreement version.');
  if(typeof input.name!=='string' || input.name.trim().length<2 || input.name.length>200) throw new LeaseError('Enter your full name.');
  if(role==='tenant' && input.name.trim().replace(/\s+/g,' ').toLowerCase()!==tenantFullName(a.draft).trim().replace(/\s+/g,' ').toLowerCase()) throw new LeaseError('Your full name must match the tenant named in this agreement. Contact Hamba if it needs correction.');
  const idNumber=typeof input.idNumber==='string'?input.idNumber.trim():'';
  if(role==='tenant'&&(!/^[A-Za-z0-9][A-Za-z0-9 -]{3,49}$/.test(idNumber)))throw new LeaseError('Enter your ID or passport number (4–50 letters, digits, spaces or hyphens).');
  if(role==='tenant'&&a.draft.tenantId&&idNumber.replace(/\s/g,'').toUpperCase()!==a.draft.tenantId.replace(/\s/g,'').toUpperCase())throw new LeaseError('Your ID or passport must match the agreement. Contact Hamba if the saved details need correcting.');
  const ink=input.ink as Ink;
  if(!Array.isArray(ink) || ink.length<1 || ink.length>100 || ink.some(s=>!Array.isArray(s)||s.length<2||s.length>3000||s.some(p=>!Array.isArray(p)||p.length!==2||p.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0||n>1)))) throw new LeaseError('Draw your signature before submitting.');
  const points=ink.flat();
  if(points.length>12000)throw new LeaseError('Signature is too complex. Clear and retry.');
  if(points.length<5 || Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]))<0.025) throw new LeaseError('Please draw a complete signature.');
  return {name:input.name.trim(),...(role==='tenant'?{idNumber}:{}),ink,at:new Date().toISOString(),consent:role==='tenant'?TENANT_CONSENT:HAMBA_CONSENT,actor,documentHash:a.documentHash};
}
export function saveSignature(id:string, signature:Signature, role:'tenant'|'hamba', pdf:Buffer, token?:string) {
  return mutate(id,a=>{
    if(role==='tenant') {checkToken(a,token || ''); if(a.status!=='Awaiting tenant') throw new LeaseError('This version has already been signed.',409); a.tenant=signature; a.status='Awaiting Hamba';}
    else {if(a.status!=='Awaiting Hamba' || !a.tenant) throw new LeaseError('This version is not awaiting Hamba.',409); a.hamba=signature;a.status='Completed';a.archive.filename=archiveFilename(a);}
    if(a.documentHash!==signature.documentHash || hash(a.html)!==a.documentHash) throw new LeaseError('Document integrity check failed.',409);
  },{stage:role==='tenant'?'tenant':'completed',pdf});
}
export function archiveFilename(a:Agreement) { const safe=(s:string)=>s.normalize('NFKD').replace(/[^a-zA-Z0-9-]+/g,'-').slice(0,90); return [propertyConfigs[a.draft.propertyId].name,a.draft.unit,tenantFullName(a.draft),a.reference,a.hamba?.at.slice(0,10)||'pending',`v${a.version}`,a.id].map(safe).join('_')+'.pdf'; }
export function retryArchive(id:string) {return mutate(id,a=>{if(a.status!=='Completed')throw new LeaseError('Complete both signatures first.');a.archive.attempts++;a.archive.lastAttempt=new Date().toISOString();});}
export async function getPdf(id:string, stage:string) { if(!localEnabled()){const pdf=await hostedPdf(id,stage);if(!pdf)throw new LeaseError('Signed PDF is not available yet.',404);return pdf;} const d=db();try {const r=d.prepare('SELECT pdf FROM artifacts WHERE agreement=? AND stage=?').get(id,stage) as {pdf:Uint8Array}|undefined;if(!r)throw new LeaseError('Signed PDF is not available yet.',404);return r.pdf;}finally{d.close();} }

export async function endedTenancies():Promise<EndedTenancy[]> {
 if(!localEnabled())return hostedEnded();
 const d=db();try{return (d.prepare('SELECT tenancy as tenancyId,ended_at as endedAt,ended_by as endedBy FROM ended_tenancies').all() as EndedTenancy[]);}finally{d.close();}
}
export async function endTenancy(id:string,actor:string) {
 const a=await getAgreement(id);
 if(!localEnabled()){if(!await hostedEnd(a.tenancyId,actor))throw new LeaseError('Tenancy not found.',404);return;}
 const d=db();try{d.exec('BEGIN IMMEDIATE');d.prepare('INSERT OR IGNORE INTO ended_tenancies VALUES(?,?,?)').run(a.tenancyId,new Date().toISOString(),actor);
 for(const row of d.prepare('SELECT id,record FROM agreements WHERE tenancy=?').all(a.tenancyId) as {id:string;record:string}[]){const r:Agreement=JSON.parse(row.record);if(r.link){r.link.revoked=true;d.prepare('UPDATE agreements SET record=? WHERE id=?').run(JSON.stringify(r),r.id);}}
 d.exec('COMMIT');}catch(e){d.exec('ROLLBACK');throw e;}finally{d.close();}
}
