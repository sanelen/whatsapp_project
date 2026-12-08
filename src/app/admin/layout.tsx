import Link from 'next/link';
import {requireUser} from '@/lib/auth/dal';
import '@/components/leases/signing.css';

export const dynamic='force-dynamic';
export default async function AdminLayout({children}:{children:React.ReactNode}) {
  await requireUser();
  return <div className="min-h-screen bg-[#f4f0e7]">
    <header className="border-b border-sky-900/20 bg-[#dcebf2] print:hidden">
      <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4 px-5 py-4">
        <Link href="/admin" className="font-bold text-slate-950">Hamba · Admin console</Link>
        <nav aria-label="Admin navigation" className="flex flex-wrap gap-2 text-sm font-semibold">
          <Link className="rounded-lg px-3 py-3 hover:bg-white" href="/admin/leases">Lease agreements</Link>
          <Link className="rounded-lg px-3 py-3 hover:bg-white" href="/staff">Staff workspace</Link>
          <Link className="rounded-lg px-3 py-3 hover:bg-white" href="/">Home</Link>
          <form action="/auth/signout" method="post"><button className="rounded-lg px-3 py-3 hover:bg-white">Sign out</button></form>
        </nav>
      </div>
    </header>
    {children}
  </div>;
}
