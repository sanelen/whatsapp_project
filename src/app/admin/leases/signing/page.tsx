import {redirect} from 'next/navigation';
export default async function SigningPage({searchParams}:{searchParams:Promise<{id?:string}>}) {
  const {id}=await searchParams;
  redirect(`/admin/leases${id?'?id='+encodeURIComponent(id):''}`);
}
