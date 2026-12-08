import type { AdminBankAccount } from '@/lib/bank-account-types';
import {buildPaymentReference, formatRand, propertyConfigs, type LeaseDraft} from '@/lib/lease-generator';
function termSummary(draft: LeaseDraft): string {
  if (draft.termType === 'three-month-then-monthly') return 'INITIAL 3 MONTHS, THEN MONTH-TO-MONTH';
  if (draft.termType === 'month-to-month') return 'MONTH-TO-MONTH';
  return draft.endDate ? `FIXED UNTIL ${draft.endDate}` : 'FIXED TERM';
}

function termClause(draft: LeaseDraft): string {
  if (draft.termType === 'three-month-then-monthly') {
    return 'The lease begins with an initial three-month observation period from the commencement date. After that period it continues month-to-month until ended by proper written notice or lawful cancellation.';
  }
  if (draft.termType === 'month-to-month') {
    return 'The lease continues month-to-month from the commencement date until ended by proper written notice or lawful cancellation.';
  }
  return `The lease is for a fixed term ending on ${draft.endDate || '____________________'}. Any renewal or continuation must be agreed in writing or arise in accordance with applicable law.`;
}

function LeaseClause({ number, title, children }: { number: number; title: string; children: React.ReactNode }) {
  return (
    <section className="lease-clause mt-6">
      <h3 className="text-sm font-black uppercase tracking-[0.16em] text-[#173f35]">{number}. {title}</h3>
      <div className="mt-2 space-y-2 text-sm leading-6 text-stone-700">{children}</div>
    </section>
  );
}

function tenantFullName(draft: LeaseDraft): string {
  return [draft.tenantName.trim(), draft.tenantSurname.trim()].filter(Boolean).join(' ');
}


export function LeaseDocument({draft:deferredDraft,selectedBankAccount,amendmentNotes='',internalNotes=true}:{draft:LeaseDraft;selectedBankAccount?:AdminBankAccount;amendmentNotes?:string;internalNotes?:boolean}) {
const property=propertyConfigs[deferredDraft.propertyId];const fullTenantName=tenantFullName(deferredDraft);const reference=buildPaymentReference(deferredDraft);
return (          <article className="lease-document mx-auto min-h-[1120px] max-w-[850px] p-8 sm:p-12 print:min-h-0 print:max-w-none print:p-0">
            <div className="flex items-start justify-between gap-6 border-b-4 border-[#173f35] pb-6">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.24em] text-[#b66f14]">Hamba Trading Properties</p>
                <h2 className="mt-2 text-3xl font-black tracking-tight text-[#173f35]">Residential lease agreement</h2>
                <p className="mt-2 text-sm text-stone-600">{internalNotes?'Controlled draft for review before signature':'Lease agreement for electronic signing'}</p>
              </div>
              <div className="rounded-2xl bg-[#173f35] px-4 py-3 text-right text-white">
                <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-100">Property</p>
                <p className="mt-1 font-black">{property.name}</p>
                <p className="text-xs text-emerald-50/80">Unit {deferredDraft.unit}</p>
              </div>
            </div>

            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {[
                ['Tenant', fullTenantName],
                ['ID / passport', deferredDraft.tenantId],
                ['Contact', deferredDraft.tenantPhone],
                ['Email', deferredDraft.tenantEmail],
                ['Occupants', deferredDraft.occupants],
                ['Commencement', deferredDraft.commencementDate],
                ['Lease term', termSummary(deferredDraft)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-stone-200 bg-stone-50 px-4 py-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-stone-500">{label}</p>
                  <p className={`mt-1 min-h-5 text-sm font-bold text-stone-900 ${value ? '' : 'border-b border-stone-400'}`}>{value || '\u00A0'}</p>
                </div>
              ))}
            </div>

            <LeaseClause number={1} title="Parties, purpose and premises">
              <p>
                This agreement is between <strong>Hamba Trading (Property Management Company) (Pty) Ltd</strong>, represented by Sanele Ngcobo (the landlord or management), and <strong className={fullTenantName ? '' : 'inline-block min-w-48 border-b border-stone-500'}>{fullTenantName || '\u00A0'}</strong> (the tenant).
              </p>
              <p>
                The premises are Unit <strong className={deferredDraft.unit ? '' : 'inline-block min-w-16 border-b border-stone-500'}>{deferredDraft.unit || '\u00A0'}</strong> at <strong>{property.address}</strong>. They are let solely as a studio or en-suite residential unit for the approved occupants recorded in this agreement. Management may be contacted on 081 267 4647 or info.hambatrading@gmail.com.
              </p>
            </LeaseClause>

            <LeaseClause number={2} title="Term">
              <p>{termClause(deferredDraft)}</p>
              <p>The tenant may occupy only from the commencement date after all required upfront amounts and onboarding requirements have been satisfied.</p>
            </LeaseClause>

            <LeaseClause number={3} title="Rent, payment and tenant responsibility">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-amber-50 p-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-amber-800">Monthly rent</p>
                  <p className="mt-1 font-black">{formatRand(deferredDraft.rent)}</p>
                </div>
                <div className="rounded-xl bg-amber-50 p-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-amber-800">Deposit</p>
                  <p className="mt-1 font-black">{formatRand(deferredDraft.deposit)}</p>
                </div>
                <div className="rounded-xl bg-amber-50 p-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-amber-800">Reference</p>
                  <p className="mt-1 break-all text-sm font-black">{reference}</p>
                </div>
              </div>
              {selectedBankAccount?.status === 'approved' ? (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                  <p className="text-xs font-black uppercase tracking-widest text-emerald-800">Approved payment destination</p>
                  <p className="mt-2 font-bold">{selectedBankAccount.bankName} | {selectedBankAccount.beneficiaryName}</p>
                  <p className="mt-1 font-mono font-black">Account {selectedBankAccount.accountNumber} | Branch {selectedBankAccount.branchCode}</p>
                  <p className="mt-1">{selectedBankAccount.accountType}</p>
                </div>
              ) : (
                <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-800">
                  Banking details are issued separately by management after account verification. No payment should be made to details copied from an older lease.
                </p>
              )}
              <p>Rent and approved charges are payable in advance by electronic transfer no later than the first day of each month, using the exact reference shown above. The tenant must send proof of payment when requested.</p>
              <p>The tenant remains fully responsible for payment even if a relative, employer or other person pays on the tenant&apos;s behalf. A third-party payment does not transfer the tenant&apos;s obligations.</p>
            </LeaseClause>

            <LeaseClause number={4} title="Deposit, inspections and refund">
              <p>The deposit is security and may not be used as the final month&apos;s rent. Before occupation, the parties should complete an incoming condition record. The tenant must report visible defects within seven days and latent or maintenance issues promptly when discovered.</p>
              <p>After the tenant vacates, management may inspect the premises and deduct lawful, reasonable and documented amounts for unpaid rent, missing items, cleaning beyond ordinary use, or damage beyond fair wear and tear. The balance and an accounting must be handled within the time required by applicable law.</p>
            </LeaseClause>

            <LeaseClause number={5} title="Utilities and services">
              <ul className="space-y-1">
                {property.utilities.map((item) => <li key={item}>- {item}</li>)}
              </ul>
              {property.wifi === 'included' ? (
                <p>Complimentary Wi-Fi is provided on a best-effort, fair-use basis and may be affected by supplier outages, maintenance, signal conditions or abuse. It is not a guaranteed business-critical service.</p>
              ) : (
                <p>Wi-Fi is not included unless management confirms it in writing for this unit.</p>
              )}
              <p>The tenant must use water, electricity and shared services reasonably and must not tamper with meters, wiring, routers or building equipment.</p>
            </LeaseClause>

            <LeaseClause number={6} title="Occupancy and permitted use">
              <p>{property.occupancyNote}</p>
              <p>The premises may be used only as the tenant&apos;s residence. No subletting, assignment, overcrowding, business, trading, unlawful activity or paid guest accommodation is allowed without prior written management approval.</p>
              {property.id === 'quarry-heights' && <p>Residents under 12 are not permitted. Any proposed resident aged 12 to 15 requires written management confirmation before occupation.</p>}
              {property.id === '33-essex' && <p>Any arrangement involving child residents or regular child visitors must be disclosed and approved in writing before signature.</p>}
            </LeaseClause>

            <LeaseClause number={7} title="Conduct, guests, noise and gatherings">
              <p>The tenant is responsible for the conduct of all occupants and visitors. Everyone must remain sober, peaceful and respectful, and must not threaten safety, cause a nuisance, interfere with other residents, or engage in unlawful activity.</p>
              <p>No parties, disruptive gatherings, shouting or loud music are permitted. Any proposed external entertainment or larger gathering requires advance written permission stating the date, times and expected number of visitors.</p>
              {property.id === 'quarry-heights' && <p>Visitors must be met at the gate and escorted by the tenant while on the property. Visitors have no parking rights.</p>}
            </LeaseClause>

            <LeaseClause number={8} title="Common areas, laundry and waste">
              <p>Corridors, entrances, washing areas, washing lines, basins and other shared spaces must be used at the posted or agreed times and left clean, safe and unobstructed. No shared kitchen is provided. Personal items may not be stored in common areas.</p>
              <p>Waste must be placed in the allocated bins or collection area. Littering, dumping, vandalism and damage to common facilities are prohibited.</p>
            </LeaseClause>

            <LeaseClause number={9} title="Parking">
              <p>
                {deferredDraft.parking === 'none' && (
                  property.id === 'quarry-heights'
                    ? 'No tenant or guest parking is available at Quarry Heights.'
                    : property.id === '33-essex'
                      ? 'Parking is not included in this lease. Parking at 33 Essex is very limited and may be allocated separately by the landlord on a first-come, first-served basis.'
                      : 'No parking is included in this lease.'
                )}
                {deferredDraft.parking === 'pending' && (
                  property.id === '33-essex'
                    ? 'Parking at 33 Essex is very limited and is allocated by the landlord on a first-come, first-served basis. No bay is included unless it is recorded in this agreement.'
                    : 'Parking is not included. Because availability is limited, it may only be added later by a separate written allocation from management.'
                )}
                {deferredDraft.parking === 'allocated' && `Parking bay ${deferredDraft.parkingBay || '[bay]'} is allocated to this unit at ${formatRand(deferredDraft.parkingFee || '0')} per month. The allocation is personal to the tenant and does not create visitor parking rights.`}
              </p>
              <p>Vehicles and goods are parked or stored at the user&apos;s risk, except to the extent that liability may not lawfully be excluded.</p>
            </LeaseClause>

            <LeaseClause number={10} title="Maintenance, defects and access">
              <p>The tenant must notify management promptly by WhatsApp or another recorded channel of leaks, electrical faults, damage, safety risks or repairs, with photographs and details where possible. Delay that causes additional damage may make the tenant responsible for the additional reasonable cost.</p>
              <p>Management may enter after reasonable written notice, ordinarily 12 to 24 hours, for inspection, maintenance, repairs, compliance checks or viewings. Immediate entry is allowed where reasonably necessary for an emergency or to prevent serious damage.</p>
            </LeaseClause>

            <LeaseClause number={11} title="Damage, alterations, keys and security">
              <p>The tenant may not paint, drill, alter locks, make structural or electrical changes, install fixtures, duplicate controlled keys or interfere with security systems without prior written approval.</p>
              <p>Lost or damaged keys and access devices will be replaced at the tenant&apos;s cost. Management will communicate the current replacement price, and the tenant must pay the reasonable documented cost of the replacement and any necessary lock or access-system work caused by the loss.</p>
              <p>The tenant is fully liable for the reasonable, documented repair, cleaning or replacement costs of damage caused by the tenant, occupants or visitors, excluding fair wear and tear. Arbitrary fines do not apply; every charge must relate to an agreed fee or the actual documented loss and remain subject to applicable law.</p>
            </LeaseClause>

            <LeaseClause number={12} title="Non-payment, breach and lawful remedies">
              <p>Failure to pay rent by the due date, repeated serious rule violations, unlawful use, material misrepresentation, unauthorised occupation or serious damage may constitute a breach.</p>
              <p>Management may give written notice requiring the breach to be remedied within the period required by this agreement and applicable law. If it is not remedied, management may cancel the lease and pursue outstanding amounts and recovery of the premises through lawful process. Nothing permits an unlawful lockout, removal of possessions, disconnection intended to force departure, or eviction without lawful authority.</p>
            </LeaseClause>

            <LeaseClause number={13} title="Notice, termination and vacating">
              <p>Unless a different lawful period applies, the tenant must give at least one full calendar month&apos;s written notice to end a month-to-month lease. Fixed-term cancellation, expiry and renewal remain subject to the agreement and applicable consumer and rental-housing law.</p>
              <p>On departure the tenant must remove belongings, return all keys and access devices, leave the unit reasonably clean, settle amounts due, provide a forwarding address, and participate in the outgoing inspection.</p>
            </LeaseClause>

            <LeaseClause number={14} title="Emergency contact and next of kin">
              <p>
                Emergency contact:{' '}
                <strong className={deferredDraft.emergencyName ? '' : 'inline-block min-w-48 border-b border-stone-500'}>{deferredDraft.emergencyName || '\u00A0'}</strong>, telephone{' '}
                <strong className={deferredDraft.emergencyPhone ? '' : 'inline-block min-w-40 border-b border-stone-500'}>{deferredDraft.emergencyPhone || '\u00A0'}</strong>.
              </p>
              <p>The tenant authorises management to contact this person in a genuine emergency or where the tenant cannot reasonably be reached. The tenant must tell management of an absence longer than three days when this is relevant to safety, access or a known maintenance issue.</p>
            </LeaseClause>

            <LeaseClause number={15} title="Notices, disputes and personal information">
              <p>Routine notices may be delivered to the physical address, phone number, WhatsApp number or email recorded in this agreement, provided the sender keeps reasonable proof. Each party must promptly update changed contact details.</p>
              <p>The parties will first try to resolve disputes in good faith and may use mediation. If unresolved, either party may approach the appropriate Rental Housing Tribunal or court. Tenant information may be used only for tenancy administration, payment, safety, compliance and lawful property management.</p>
            </LeaseClause>

            <LeaseClause number={16} title="Special conditions and complete agreement">
              <p className="min-h-16 whitespace-pre-wrap rounded-xl border border-stone-200 bg-stone-50 p-3">{deferredDraft.specialConditions || 'None recorded.'}</p>
              <p>The property schedule, written special conditions and approved house rules form part of this agreement. A change is valid only when recorded in writing by authorised management, subject to applicable law. If a term is unlawful or unenforceable, the remaining terms continue as far as legally permitted.</p>
            </LeaseClause>

            {internalNotes && <section className="mt-6 rounded-xl border border-stone-300 p-4 text-xs leading-5 text-stone-600">
              <strong className="text-stone-900">Review status:</strong> This full operational draft incorporates the current Quarry Heights and 33 Essex source leases plus the verified Westridge schedule. It should receive South African property-law review before adoption as the final master template. Banking details remain separate until the property account is verified.
            </section>}

            {amendmentNotes && <section className="mt-6"><h3>Amendment notes for this version</h3><p className="whitespace-pre-wrap">{amendmentNotes}</p></section>}
            <section className="lease-signature-block mt-8">
              <h3 className="text-sm font-black uppercase tracking-[0.16em] text-[#173f35]">17. Acceptance and signatures</h3>
              <p className="mt-2 text-sm leading-6 text-stone-700">Signed at <strong className={deferredDraft.signLocation ? '' : 'inline-block min-w-32 border-b border-stone-500'}>{deferredDraft.signLocation || '\u00A0'}</strong>. Each signer confirms that they have read, understood and accepted this agreement and received or retained a copy.</p>
              <div className="mt-12 grid gap-x-8 gap-y-12 sm:grid-cols-2">
                <div className="border-t border-stone-500 pt-2 text-xs text-stone-600">Tenant signature, full name and date</div>
                <div className="border-t border-stone-500 pt-2 text-xs text-stone-600">Authorised representative signature and date</div>
                <div className="border-t border-stone-500 pt-2 text-xs text-stone-600">Witness signature, full name and date</div>
                <div className="border-t border-stone-500 pt-2 text-xs text-stone-600">Tenant initials</div>
              </div>
            </section>
          </article>);
}
