import 'server-only';
import {createClient} from '@supabase/supabase-js';
import type {Agreement,EndedTenancy} from './types';
function client(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw new Error('Hosted signing storage is not configured.');
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
function check(error:{message:string}|null){if(error)throw new Error(`Signing database: ${error.message}`);}
export async function hostedList(){const {data,error}=await client().from('lease_signing_agreements').select('record').order('created_at',{ascending:false}).limit(1000);check(error);return (data||[]).map(r=>r.record as Agreement);}
export async function hostedFind(field:'id'|'token_hash',value:string){const{data,error}=await client().from('lease_signing_agreements').select('record').eq(field,value).maybeSingle();check(error);return data?.record as Agreement|undefined;}
export async function hostedPrior(tenancy:string){const{data,error}=await client().from('lease_signing_agreements').select('record').eq('tenancy',tenancy).order('version',{ascending:false}).limit(1).maybeSingle();check(error);return data?.record as Agreement|undefined;}
export async function hostedCreate(a:Agreement){const{data,error}=await client().rpc('lease_signing_create',{p_record:a});check(error);return data===true;}
export async function hostedCommit(before:Agreement,after:Agreement,artifact?:{stage:string;pdf:Buffer}){const{data,error}=await client().rpc('lease_signing_commit',{p_id:after.id,p_expected:before,p_record:after,p_stage:artifact?.stage||null,p_pdf:artifact?.pdf.toString('base64')||null});check(error);return data===true;}
export async function hostedPdf(id:string,stage:string){const{data,error}=await client().from('lease_signing_artifacts').select('pdf').eq('agreement',id).eq('stage',stage).maybeSingle();check(error);return data?Buffer.from((data.pdf as string).slice(2),'hex'):undefined;}

export async function hostedEnded():Promise<EndedTenancy[]>{const{data,error}=await client().from('lease_signing_ended_tenancies').select('tenancy,ended_at,ended_by');check(error);return (data||[]).map(r=>({tenancyId:r.tenancy,endedAt:r.ended_at,endedBy:r.ended_by}));}
export async function hostedEnd(tenancyId:string,actor:string){const{data,error}=await client().rpc('lease_signing_end_tenancy',{p_tenancy:tenancyId,p_actor:actor});check(error);return data===true;}
