import Link from 'next/link';
export default function AdminConsole() {
  return <main className="mx-auto max-w-6xl px-5 py-10 text-slate-950">
    <p className="text-xs font-bold uppercase tracking-widest text-sky-800">Property administration</p>
    <h1 className="mt-3 text-4xl font-semibold">Admin console</h1>
    <p className="mt-4 text-slate-600">Manage agreements and property details from your staff workspace.</p>
    <section aria-label="Administration tools" className="mt-8 grid gap-5 md:grid-cols-2">
      <Link href="/admin/leases" className="rounded-2xl border border-sky-200 bg-white p-7 shadow-sm hover:border-sky-600">
        <h2 className="text-2xl font-semibold">Lease agreements →</h2>
        <p className="mt-3 leading-7 text-slate-600">Find a lease, create one for a new or existing tenant, prepare updates, share signing links and download signed copies.</p>
      </Link>
      <Link href="/monthly-payments/locations" className="rounded-2xl border border-stone-200 bg-white p-7 shadow-sm hover:border-sky-600">
        <h2 className="text-2xl font-semibold">Properties &amp; rooms →</h2>
        <p className="mt-3 leading-7 text-slate-600">Open the existing property and room manager for room details and payment references.</p>
      </Link>
    </section>
  </main>;
}
