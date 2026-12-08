import 'server-only';
import {getUser} from '@/lib/auth/dal';
import {LeaseError} from './store';
export async function requireLeaseAdmin(){const user=await getUser();if(!user)throw new LeaseError('Sign in to the staff workspace.',401);return user.email||user.id;}
export function sameOrigin(request:Request) { const origin=request.headers.get('origin'); if(origin!==new URL(request.url).origin)throw new LeaseError('Same-origin request required.',403); }
export async function body(request:Request) {
  if(!request.headers.get('content-type')?.includes('application/json'))throw new LeaseError('JSON required.',415);
  if(Number(request.headers.get('content-length')||0)>250000)throw new LeaseError('Request too large.',413);
  const reader=request.body?.getReader();if(!reader)throw new LeaseError('Request body required.');let size=0;const chunks:Uint8Array[]=[];
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>250000){await reader.cancel();throw new LeaseError('Request too large.',413);}chunks.push(value);}
  try{return JSON.parse(Buffer.concat(chunks).toString()) as Record<string,unknown>;}catch{throw new LeaseError('Invalid JSON.');}
}
export const privateHeaders={'Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
export function failure(e:unknown) {if(!(e instanceof LeaseError))console.error('Lease operation failed:',e instanceof Error?e.message:'Unknown error');return Response.json({error:e instanceof LeaseError?e.message:'The operation failed. Please refresh the status before retrying.',...(e instanceof LeaseError&&e.code?{code:e.code,accessHours:e.accessHours}:{})},{status:e instanceof LeaseError?e.status:500,headers:privateHeaders});}
