import {notFound} from 'next/navigation';
import {TenantSigning} from '@/components/leases/tenant-signing';
import '@/components/leases/signing.css';
export const metadata={title:'Private lease signing — Hamba',robots:{index:false,follow:false}};
export default async function SigningPage({params}:{params:Promise<{kind:string}>}){const {kind}=await params;if(!['new','update'].includes(kind))notFound();return <TenantSigning/>;}
