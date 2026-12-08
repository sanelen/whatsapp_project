'use client';

import { useDeferredValue, useEffect, useState } from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {LeaseDocument} from './lease-document';
import type {Agreement} from '@/lib/leases/types';
import {tenantFullName} from '@/lib/leases/names';
import type { AdminBankAccount } from '@/lib/bank-account-types';
import {
  buildPaymentReference,
  createLeaseDraft,
  formatRand,
  leaseFilename,
  propertyConfigs,
  validateLeaseDraft,
  type LeaseDraft,
  type LeaseTermType,
  type ParkingOption,
  type PropertyId,
} from '@/lib/lease-generator';

const fieldClass =
  'mt-2 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-3 text-sm text-stone-900 outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100';
const labelClass = 'block text-xs font-bold uppercase tracking-[0.12em] text-stone-600';


function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className={labelClass}>
      {label}
      {children}
      {hint && <span className="mt-1.5 block text-xs font-normal normal-case tracking-normal text-stone-500">{hint}</span>}
    </label>
  );
}

export default function LeaseEditor({source,unitDefaults}:{source?:Pick<Agreement,'id'|'version'|'draft'>;unitDefaults?:Pick<LeaseDraft,'propertyId'|'unit'>}) {
  const router=useRouter();
  const [amendmentNotes,setAmendmentNotes]=useState('');
  const [saving,setSaving]=useState(false);
  const [saveError,setSaveError]=useState('');
  const [draft, setDraft] = useState<LeaseDraft>(() => source ? {...createLeaseDraft(source.draft.propertyId),...source.draft} : {...createLeaseDraft(unitDefaults?.propertyId||'quarry-heights'),...unitDefaults});
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [bankAccounts, setBankAccounts] = useState<AdminBankAccount[]>([]);
  const [bankLoadError, setBankLoadError] = useState('');
  const [downloadStatus, setDownloadStatus] = useState<'idle' | 'working' | 'downloaded' | 'failed'>('idle');
  const deferredDraft = useDeferredValue(draft);
  const property = propertyConfigs[deferredDraft.propertyId];
  const errors = validateLeaseDraft(deferredDraft);
  const selectedBankAccount = bankAccounts.find((account) => account.id === deferredDraft.bankAccountId);
  const propertyBankAccounts = bankAccounts.filter((account) => account.propertyId === deferredDraft.propertyId);
  const fullTenantName = tenantFullName(deferredDraft);
  const handoffMessage = [
    `Lease draft prepared: ${property.name}, Unit ${deferredDraft.unit || '[unit]'}`,
    `Tenant: ${fullTenantName || '[name pending]'}`,
    `Rent: ${formatRand(deferredDraft.rent)} | Deposit: ${formatRand(deferredDraft.deposit)}`,
    `Payment reference: ${buildPaymentReference(deferredDraft) || '[reference pending]'}`,
    ...(selectedBankAccount?.status === 'approved'
      ? [
          `Bank: ${selectedBankAccount.bankName}`,
          `Account name: ${selectedBankAccount.beneficiaryName}`,
          `Account number: ${selectedBankAccount.accountNumber}`,
          `Branch: ${selectedBankAccount.branchCode} | Type: ${selectedBankAccount.accountType}`,
        ]
      : []),
    'Please review the attached draft before it is sent for signature.',
  ].join('\n');
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(handoffMessage)}`;

  useEffect(() => {
    let active = true;
    fetch('/api/lease-admin?view=banks', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Protected banking metadata could not be loaded.');
        return response.json() as Promise<{ accounts: AdminBankAccount[] }>;
      })
      .then((payload) => {
        if (active) setBankAccounts(payload.accounts);
      })
      .catch((error: unknown) => {
        if (active) setBankLoadError(error instanceof Error ? error.message : 'Banking metadata could not be loaded.');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const preloadTimer = window.setTimeout(() => {
      void Promise.all([import('@/lib/lease-pdf'), import('html2canvas')]);
    }, 500);
    return () => window.clearTimeout(preloadTimer);
  }, []);

  const update = <K extends keyof LeaseDraft>(field: K, value: LeaseDraft[K]) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const changeProperty = (propertyId: PropertyId) => {
    setDraft((current) => {
      const next = createLeaseDraft(propertyId);
      return {
        ...next,
        tenantName: current.tenantName,
        tenantSurname: current.tenantSurname,
        tenantId: current.tenantId,
        tenantPhone: current.tenantPhone,
        tenantEmail: current.tenantEmail,
        commencementDate: current.commencementDate,
        endDate: current.endDate,
        emergencyName: current.emergencyName,
        emergencyPhone: current.emergencyPhone,
        signLocation: current.signLocation,
        bankAccountId: '',
      };
    });
  };

  const copyHandoff = async () => {
    try {
      await navigator.clipboard.writeText(handoffMessage);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
    window.setTimeout(() => setCopyStatus('idle'), 2500);
  };

  async function saveVersion() {
    if(saving)return;
    setSaving(true);setSaveError('');
    try {
      const response=await fetch('/api/lease-admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'create',draft,sourceId:source?.id,amendmentNotes})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error);
      router.push(`/admin/leases?id=${result.agreement.id}`);
    }catch(e){setSaveError(e instanceof Error?e.message:'Could not save this lease.');setSaving(false);}
  }

  const printLease = () => {
    document.title = leaseFilename(draft);
    window.print();
    window.setTimeout(() => {
      document.title = 'Lease Agreement Generator';
    }, 500);
  };

  const downloadPdf = async () => {
    const leaseElement = document.querySelector<HTMLElement>('.lease-document');
    if (!leaseElement) {
      setDownloadStatus('failed');
      return;
    }

    setDownloadStatus('working');
    try {
      const { downloadLeasePdf } = await import('@/lib/lease-pdf');
      await downloadLeasePdf(leaseElement, leaseFilename(draft));
      setDownloadStatus('downloaded');
    } catch (error) {
      console.error('Lease PDF download failed.', error);
      setDownloadStatus('failed');
    }
    window.setTimeout(() => setDownloadStatus('idle'), 3000);
  };

  return (
    <main className="min-h-screen bg-[#f4f0e7] text-stone-900 print:bg-white">
      <div className="pointer-events-none fixed inset-0 opacity-35 print:hidden" aria-hidden="true">
        <div className="absolute -left-28 top-16 h-80 w-80 rounded-full bg-amber-300/40 blur-3xl" />
        <div className="absolute -right-24 bottom-8 h-96 w-96 rounded-full bg-emerald-800/20 blur-3xl" />
      </div>

      <div className="relative mx-auto grid max-w-[1500px] gap-7 px-4 py-6 lg:grid-cols-[minmax(360px,0.78fr)_minmax(620px,1.22fr)] lg:px-7 lg:py-8">
        <section className="space-y-5 print:hidden">
          <header className="overflow-hidden rounded-[28px] bg-[#173f35] p-6 text-white shadow-xl shadow-emerald-950/10">
            <div className="flex items-center justify-between gap-4">
              <Link href="/admin/leases" className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-100 hover:text-white">
                &larr; Lease agreements
              </Link>
              <span className="rounded-full border border-white/20 px-3 py-1 text-xs text-emerald-50">Internal tool</span>
            </div>
            <p className="mt-10 text-xs font-bold uppercase tracking-[0.22em] text-amber-300">Lease desk</p>
            <h1 className="mt-2 max-w-md text-4xl font-black leading-[0.98] tracking-tight sm:text-5xl">
              {source ? 'Update lease' : 'Create lease'}
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-6 text-emerald-50/80">
              {source ? `Based on version ${source.version}. Details are already filled in; change only what you need. Saving creates a new version for signing and preserves earlier versions.` : 'Complete the tenant details, review the full agreement, then save a version to share for signing. Existing tenants can also start their first saved lease here.'}
            </p>
          </header>

          <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-[#173f35]">Save and share for signing</h2>
            <p className="mt-2 text-sm text-stone-600">Review all details before saving. On the next screen, create and share the private signing link. No message is sent automatically.</p>
            {source && <Field label="Amendment notes (optional)" hint="Shown with this version for tenant review. Leave blank if no explanation is needed."><textarea className={fieldClass} maxLength={4000} value={amendmentNotes} onChange={e=>setAmendmentNotes(e.target.value)} /></Field>}
            <button type="button" disabled={saving||errors.length>0} onClick={saveVersion} className="mt-4 min-h-11 rounded-xl bg-[#173f35] px-4 py-3 font-bold text-white disabled:opacity-50">{saving?'Saving…':source?'Save new version for signing':'Create lease for signing'}</button>
            {errors.length>0&&<p className="mt-2 text-sm text-stone-600">Complete the required fields below to save.</p>}
            {saveError&&<p role="alert" className="mt-3 text-sm text-red-800">{saveError}</p>}
          </section>

          <div className="rounded-[24px] border border-stone-200 bg-white/90 p-5 shadow-sm backdrop-blur">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Property">
                <select
                  className={fieldClass}
                  value={draft.propertyId}
                  onChange={(event) => changeProperty(event.target.value as PropertyId)}
                >
                  {Object.values(propertyConfigs).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} - {item.area}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Room / unit">
                <input className={fieldClass} value={draft.unit} onChange={(event) => update('unit', event.target.value)} placeholder="e.g. 6" />
              </Field>
              <Field label="Tenant first name(s)" hint="Use the tenant's legal first name or names.">
                <input className={fieldClass} value={draft.tenantName} onChange={(event) => update('tenantName', event.target.value)} placeholder="Legal first name(s)" />
              </Field>
              <Field label="Tenant surname" hint="Required for the lease and property payment reference.">
                <input className={fieldClass} value={draft.tenantSurname} onChange={(event) => update('tenantSurname', event.target.value)} placeholder="Legal surname" />
              </Field>
              <Field label="ID / passport">
                <input className={fieldClass} value={draft.tenantId} onChange={(event) => update('tenantId', event.target.value)} placeholder="Optional at draft stage" />
              </Field>
              <Field label="Contact number">
                <input className={fieldClass} value={draft.tenantPhone} onChange={(event) => update('tenantPhone', event.target.value)} placeholder="e.g. 082 000 0000" />
              </Field>
              <Field label="Email address">
                <input className={fieldClass} type="email" value={draft.tenantEmail} onChange={(event) => update('tenantEmail', event.target.value)} placeholder="Optional at draft stage" />
              </Field>
              <Field label="Number of occupants">
                <input className={fieldClass} type="number" min="1" max="4" value={draft.occupants} onChange={(event) => update('occupants', event.target.value)} />
              </Field>
              <div className="sm:col-span-2">
                <p className={labelClass}>Lease term</p>
                <div className="mt-2 grid grid-cols-1 gap-2 rounded-xl bg-stone-100 p-1.5 sm:grid-cols-3">
                  {([
                    ['three-month-then-monthly', '3 months, then monthly'],
                    ['month-to-month', 'Month-to-month'],
                    ['fixed-term', 'Fixed term / expiry'],
                  ] as [LeaseTermType, string][]).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => update('termType', value)}
                      className={`rounded-lg px-3 py-3 text-sm font-black transition ${
                        draft.termType === value
                          ? 'bg-[#173f35] text-white shadow-sm'
                          : 'bg-transparent text-stone-600 hover:text-emerald-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-stone-500">
                  The source leases use an initial three-month period followed by month-to-month occupation. A fixed term requires an expiry date.
                </p>
              </div>
              <Field label="Commencement date">
                <input className={fieldClass} type="date" value={draft.commencementDate} onChange={(event) => update('commencementDate', event.target.value)} />
              </Field>
              {draft.termType === 'fixed-term' ? (
                <Field label="Lease expiry date">
                  <input className={fieldClass} type="date" value={draft.endDate} onChange={(event) => update('endDate', event.target.value)} />
                </Field>
              ) : draft.termType === 'three-month-then-monthly' ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                  <p className="text-xs font-black uppercase tracking-[0.12em] text-amber-800">Initial 3 months</p>
                  <p className="mt-1 text-xs leading-5 text-amber-900/70">Then continues month-to-month until lawfully ended.</p>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                  <p className="text-xs font-black uppercase tracking-[0.12em] text-emerald-800">No expiry date</p>
                  <p className="mt-1 text-xs leading-5 text-emerald-900/70">Continues month-to-month until lawfully ended by notice.</p>
                </div>
              )}
              <Field label="Monthly rent" hint={property.pricingNote}>
                <div className="relative">
                  <span className="absolute left-3.5 top-[21px] text-sm font-bold text-stone-500">R</span>
                  <input className={`${fieldClass} pl-8`} type="number" min="0" value={draft.rent} onChange={(event) => update('rent', event.target.value)} />
                </div>
              </Field>
              <Field label="Refundable deposit">
                <div className="relative">
                  <span className="absolute left-3.5 top-[21px] text-sm font-bold text-stone-500">R</span>
                  <input className={`${fieldClass} pl-8`} type="number" min="0" value={draft.deposit} onChange={(event) => update('deposit', event.target.value)} />
                </div>
              </Field>
            </div>
          </div>

          <div className="rounded-[24px] border border-stone-200 bg-white/90 p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-black">Parking decision</h2>
                <p className="mt-1 text-sm leading-5 text-stone-600">{property.parkingNote}</p>
              </div>
              {property.parkingLocked && <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">Locked: none</span>}
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {([
                ['none', 'Not included'],
                ['pending', 'Still pending'],
                ['allocated', 'Bay allocated'],
              ] as [ParkingOption, string][]).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  disabled={property.parkingLocked && value !== 'none'}
                  onClick={() => update('parking', value)}
                  className={`rounded-xl border px-3 py-3 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-35 ${
                    draft.parking === value ? 'border-emerald-800 bg-emerald-800 text-white' : 'border-stone-300 bg-white text-stone-700 hover:border-emerald-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {draft.parking === 'allocated' && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Parking bay">
                  <input className={fieldClass} value={draft.parkingBay} onChange={(event) => update('parkingBay', event.target.value)} placeholder="Bay number or description" />
                </Field>
                <Field label="Monthly parking fee">
                  <input className={fieldClass} type="number" min="0" value={draft.parkingFee} onChange={(event) => update('parkingFee', event.target.value)} placeholder="Enter 0 if free" />
                </Field>
              </div>
            )}
          </div>

          <div className="rounded-[24px] border border-stone-200 bg-white/90 p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-black">Payment destination</h2>
                <p className="mt-1 text-sm leading-5 text-stone-600">Only an approved account can be inserted into a lease or copied into a handoff.</p>
              </div>
              <span className="text-xs font-black uppercase tracking-wider text-emerald-800">Protected metadata</span>
            </div>
            <label className={`${labelClass} mt-4`}>
              Property bank account
              <select className={fieldClass} value={draft.bankAccountId} onChange={(event) => update('bankAccountId', event.target.value)}>
                <option value="">Do not include banking details</option>
                {propertyBankAccounts.map((account) => (
                  <option key={account.id} value={account.id} disabled={account.status !== 'approved'}>
                    {account.bankName} - ending {account.accountNumber.slice(-4)} ({account.status === 'approved' ? 'approved' : 'verification required'})
                  </option>
                ))}
              </select>
            </label>
            {bankLoadError && <p className="mt-3 rounded-xl bg-red-50 p-3 text-xs font-bold text-red-700">{bankLoadError}</p>}
            {!bankLoadError && propertyBankAccounts.length > 0 && propertyBankAccounts.every((account) => account.status !== 'approved') && (
              <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs font-bold leading-5 text-amber-900">The recorded account is visible in the metadata portal but remains locked here until its evidence conflict is resolved.</p>
            )}
          </div>

          <div className="rounded-[24px] border border-stone-200 bg-white/90 p-5 shadow-sm">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Emergency contact / next of kin">
                <input className={fieldClass} value={draft.emergencyName} onChange={(event) => update('emergencyName', event.target.value)} placeholder="Full name" />
              </Field>
              <Field label="Emergency contact number">
                <input className={fieldClass} value={draft.emergencyPhone} onChange={(event) => update('emergencyPhone', event.target.value)} placeholder="e.g. 082 000 0000" />
              </Field>
              <Field label="Place of signature">
                <input className={fieldClass} value={draft.signLocation} onChange={(event) => update('signLocation', event.target.value)} placeholder="e.g. Durban" />
              </Field>
            </div>
          </div>

          <div className="rounded-[24px] border border-stone-200 bg-white/90 p-5 shadow-sm">
            <Field label="Special conditions / agreed works" hint="Use this for approved repairs, meter installation or other unit-specific commitments.">
              <textarea className={`${fieldClass} min-h-28 resize-y`} value={draft.specialConditions} onChange={(event) => update('specialConditions', event.target.value)} placeholder="Leave blank when there are no special conditions." />
            </Field>
          </div>

          <div className="rounded-[24px] border border-stone-200 bg-white/95 p-4 shadow-2xl backdrop-blur lg:sticky lg:bottom-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={errors.length > 0 || downloadStatus === 'working'}
                onClick={downloadPdf}
                className="rounded-xl bg-[#173f35] px-5 py-3 text-sm font-black text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-500"
              >
                {downloadStatus === 'working'
                  ? 'Creating PDF...'
                  : downloadStatus === 'downloaded'
                    ? 'PDF downloaded'
                    : downloadStatus === 'failed'
                      ? 'Download failed - try again'
                      : 'Download PDF'}
              </button>
              <button
                type="button"
                disabled={errors.length > 0}
                onClick={printLease}
                className="rounded-xl bg-[#d88b22] px-5 py-3 text-sm font-black text-stone-950 transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-500"
              >
                Print / save as PDF
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl bg-[#1f7a5a] px-4 py-3 text-sm font-black text-white transition hover:bg-emerald-700"
              >
                Open WhatsApp
              </a>
              <button type="button" onClick={copyHandoff} className="rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm font-bold text-stone-800 hover:border-emerald-700">
                {copyStatus === 'copied' ? 'Copied to clipboard' : copyStatus === 'failed' ? 'Copy failed - try again' : 'Copy message'}
              </button>
              <span className={`ml-auto rounded-full px-3 py-1.5 text-xs font-black ${errors.length ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>
                {errors.length ? `${errors.length} item${errors.length === 1 ? '' : 's'} to fix` : 'Ready to print'}
              </span>
            </div>
            {errors.length > 0 && (
              <ul className="mt-3 grid gap-1 text-xs text-red-700 sm:grid-cols-2">
                {errors.map((error) => <li key={error}>- {error}</li>)}
              </ul>
            )}
            <p className="mt-3 text-xs leading-5 text-stone-600">
              On a phone, Download PDF saves the agreement to Files or Downloads. Open WhatsApp then launches the app with this handoff prefilled; attach the saved PDF in the selected chat. Print / save as PDF remains available for computers.
            </p>
          </div>
        </section>

        <section className="self-start rounded-[28px] bg-white shadow-2xl shadow-stone-900/10 print:rounded-none print:shadow-none" aria-label="Lease preview">
          <LeaseDocument draft={deferredDraft} selectedBankAccount={selectedBankAccount} amendmentNotes={amendmentNotes} />
        </section>
      </div>
    </main>
  );
}
