import {notFound,redirect} from 'next/navigation';
import {requireUser} from '@/lib/auth/dal';
import {endedTenancies,getAgreement,LeaseError} from '@/lib/leases/store';
import LeaseEditor from '@/components/leases/lease-editor';
export default async function UpdateLeasePage({params}:{params:Promise<{id:string}>}) {
  await requireUser();
  const {id}=await params;
  if(!/^[a-f0-9-]{36}$/i.test(id))notFound();
  let source;
  try {source=await getAgreement(id);}
  catch(error){if(error instanceof LeaseError&&error.status===404)notFound();throw error;}
  if((await endedTenancies()).some(t=>t.tenancyId===source.tenancyId))redirect(`/admin/leases?id=${source.id}`);
  return <LeaseEditor source={{id:source.id,version:source.version,draft:{...source.draft,tenantId:source.tenant?.idNumber||source.draft.tenantId}}}/>;
}
