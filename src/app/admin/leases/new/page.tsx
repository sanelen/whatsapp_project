import {notFound} from 'next/navigation';
import {requireUser} from '@/lib/auth/dal';
import {getAgreement,LeaseError} from '@/lib/leases/store';
import LeaseEditor from '@/components/leases/lease-editor';
export default async function CreateLeasePage({searchParams}:{searchParams:Promise<{unitFrom?:string}>}){
  await requireUser();
  const {unitFrom}=await searchParams;
  if(!unitFrom)return <LeaseEditor/>;
  if(!/^[a-f0-9-]{36}$/i.test(unitFrom))notFound();
  let source;
  try {source=await getAgreement(unitFrom);}catch(error){if(error instanceof LeaseError&&error.status===404)notFound();throw error;}
  return <LeaseEditor unitDefaults={{propertyId:source.draft.propertyId,unit:source.draft.unit}}/>;
}
