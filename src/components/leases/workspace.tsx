'use client';
import Link from 'next/link';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {Agreement,EndedTenancy,Ink} from '@/lib/leases/types';
import {tenantFullName} from '@/lib/leases/names';
import {propertyConfigs} from '@/lib/lease-generator';
import {SignatureForm} from './signature-form';
import {Reader} from './reader';

export function LeaseWorkspace(){
  const [agreements,setAgreements]=useState<Agreement[]>([]);
  const [ended,setEnded]=useState<EndedTenancy[]>([]);
  const [confirmEnd,setConfirmEnd]=useState(false);
  const [tenancyFilter,setTenancyFilter]=useState('all');
  const [selected,setSelected]=useState('');
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [hours,setHours]=useState(72);
  const [link,setLink]=useState<{id:string;url:string}|null>(null);
  const [reader,setReader]=useState<{id:string;html:string}|null>(null);
  const [reviewed,setReviewed]=useState('');
  const [filter,setFilter]=useState('');
  const [property,setProperty]=useState('');
  const [now,setNow]=useState(0);
  const current=useRef('');
  const load=useCallback(async()=>{
    const response=await fetch('/api/lease-admin',{cache:'no-store'});
    const data=await response.json();if(!response.ok)throw new Error(data.error);
    setAgreements(data.agreements);setEnded(data.endedTenancies);setNow(Date.now());return data;
  },[]);
  useEffect(()=>{
    const id=new URLSearchParams(location.search).get('id')||'';
    current.current=id;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load only sets state after its network request resolves.
    load().then(data=>{setSelected(id);setHours(data.defaultHours);}).catch(e=>setError(e.message)).finally(()=>setLoading(false));
  },[load]);
  const a=agreements.find(a=>a.id===selected);
  const endedRecord=ended.find(t=>t.tenancyId===a?.tenancyId);
  const latest=agreements.filter(a=>!agreements.some(b=>b.tenancyId===a.tenancyId&&b.version>a.version));
  const visible=latest.filter(a=>(tenancyFilter==='all'||ended.some(t=>t.tenancyId===a.tenancyId)===(tenancyFilter==='ended'))&&(!property||a.draft.propertyId===property)&&`${tenantFullName(a.draft)} ${a.draft.unit} ${a.reference}`.toLowerCase().includes(filter.toLowerCase()));
  const versions=a?agreements.filter(b=>b.tenancyId===a.tenancyId).sort((a,b)=>b.version-a.version):[];
  function select(id:string){setConfirmEnd(false);current.current=id;setSelected(id);setLink(null);setReader(null);setReviewed('');setNotice('');setError('');history.replaceState(null,'',`/admin/leases?id=${encodeURIComponent(id)}`);}
  async function action(value:Record<string,unknown>){
    const id=selected;setBusy(true);setError('');setNotice('');
    try{
      const response=await fetch('/api/lease-admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...value,id})});
      const data=await response.json();if(!response.ok)throw new Error(data.error);
      await load();return current.current===id?data:null;
    }catch(e){setError(e instanceof Error?e.message:'Operation failed.');return null;}finally{setBusy(false);}
  }
  async function read(){
    const id=selected;setError('');
    try{
      const response=await fetch(`/api/lease-admin?id=${id}&view=document`);
      if(!response.ok)throw new Error('Unable to load the saved agreement.');
      const html=await response.text();if(current.current===id)setReader({id,html});
    }catch(e){setError((e as Error).message);}
  }
  const privateLink=link?.id===selected?link.url:'';
  return <main className="ls-shell">
    <header className="ls-hero"><p className="ls-eyebrow">Admin console</p><h1>Lease agreements</h1><p>Create, update and sign. Previous versions and signed copies stay in history.</p><Link className="ls-light" href="/admin/leases/new">Create lease</Link></header>
    <div className="ls-toolbar"><p>Choose a tenant’s lease to share it for signing or prepare an update.</p><button className="ls-secondary" disabled={busy} onClick={()=>load().then(()=>setError('')).catch(e=>setError(e.message))}>Refresh status</button></div>
    {error&&<p className="ls-error" role="alert">{error}</p>}{notice&&<p className="ls-success" role="status">{notice}</p>}
    <div className="ls-workspace">
      <aside className="ls-card"><h2>Lease list</h2>
        <label>Property<select className="mt-2 w-full rounded-lg border border-stone-300 p-3" value={property} onChange={e=>setProperty(e.target.value)}><option value="">All properties</option>{Object.values(propertyConfigs).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Tenancy status<select className="mt-2 w-full rounded-lg border border-stone-300 p-3" value={tenancyFilter} onChange={e=>setTenancyFilter(e.target.value)}><option value="all">All tenancies</option><option value="open">Open tenancies</option><option value="ended">Ended tenancies</option></select></label>
        <label>Find tenant or unit<input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Name, unit or reference"/></label>
        {loading?<p role="status">Loading agreements…</p>:!agreements.length?<p>No saved leases yet. <Link className="ls-text-link" href="/admin/leases/new">Create a lease</Link> for a new tenant or an existing tenant’s first electronic agreement.</p>:!visible.length?<p>No leases match these filters.</p>:visible.map(item=><button key={item.id} disabled={busy} onClick={()=>select(item.id)} className={`ls-history-row ${a?.tenancyId===item.tenancyId?'selected':''}`}><strong>{tenantFullName(item.draft)}</strong><span>{propertyConfigs[item.draft.propertyId].name} · Unit {item.draft.unit}</span><span>{item.version>1?'Updated lease':'New lease'} · Version {item.version} · {item.status}</span><span>Starts {item.draft.commencementDate}{ended.some(t=>t.tenancyId===item.tenancyId)?' · Tenancy ended':''}</span></button>)}
      </aside>
      <section className="ls-stack">{!a?<section className="ls-card"><h2>Select a lease</h2><p>Open a lease from the list, or create one to begin. Updates reuse the saved information; amendment notes are optional.</p></section>:<>
        <section className="ls-card">
          <div className="ls-row"><p className="ls-eyebrow">{propertyConfigs[a.draft.propertyId].name} / Unit {a.draft.unit}</p><span className="ls-badge">{a.status}</span></div>
          <h2>{tenantFullName(a.draft)} · Version {a.version}</h2><p>Rent R {a.draft.rent} · Deposit R {a.draft.deposit}</p><p className="ls-muted">{a.version>1?'Updated lease':'New lease'} · Starts {a.draft.commencementDate} · Reference {a.reference} · Saved {new Date(a.createdAt).toLocaleString()}</p>
          {endedRecord&&<p className="ls-attention" role="status">Tenancy ended {new Date(endedRecord.endedAt).toLocaleDateString()}. Signing links are closed. Saved agreements and signed PDFs remain available.</p>}
          <label>Agreement version<select aria-label="Agreement version" disabled={busy} className="mt-2 w-full rounded-lg border border-stone-300 p-3" value={a.id} onChange={e=>select(e.target.value)}>{versions.map(v=><option key={v.id} value={v.id}>Version {v.version} · {v.status}{v.id===versions[0].id?' · Latest':''}</option>)}</select></label>
          {a.amendmentNotes&&<p className="whitespace-pre-wrap"><strong>Amendment notes:</strong> {a.amendmentNotes}</p>}
          <button className="ls-primary" onClick={read}>{!endedRecord&&a.status==='Awaiting Hamba'?'Review & countersign':'Read full agreement'}</button>
        </section>
        {!endedRecord&&<section className="ls-card"><h2>Share for signing</h2>
          <p className="ls-muted">{a.link?`${a.link.revoked?'Revoked':Date.parse(a.link.expiresAt)<=now?'Expired':'Active'} · Expires ${new Date(a.link.expiresAt).toLocaleString()}`:'Create a private link for this version.'} Replacing a link preserves this version and any saved signatures.</p>
          <div className="ls-actions"><label>Expires in hours<input type="number" min={1} max={168} value={hours} onChange={e=>setHours(Number(e.target.value))}/></label><button className="ls-primary" disabled={busy} onClick={async()=>{setLink(null);const data=await action({action:'link',hours});if(data)setLink({id:data.agreement.id,url:`${location.origin}/sign/${data.agreement.version>1?'update':'new'}#${data.token}`});}}>{a.link?'Replace signing link':'Create signing link'}</button>{a.link&&!a.link.revoked&&<button className="ls-secondary" disabled={busy} onClick={async()=>{if(await action({action:'revoke'}))setLink(null);}}>Revoke link</button>}</div>
          {privateLink&&<div className="ls-link"><input aria-label="Private signing link" readOnly value={privateLink}/><button className="ls-primary" onClick={async()=>{try{await navigator.clipboard.writeText(privateLink);setNotice('Signing link copied. Share it with the intended tenant.');}catch{setNotice('Select and copy the link from the field above.');}}}>Copy signing link</button><a className="ls-secondary" href={`https://wa.me/?text=${encodeURIComponent(`Hello ${tenantFullName(a.draft)}, please review your Hamba Trading lease (version ${a.version}) and sign when ready: ${privateLink}`)}`} target="_blank" rel="noreferrer">Share via WhatsApp</a><a className="ls-secondary" target="_blank" rel="noreferrer" href={privateLink}>Open tenant view</a></div>}
          <p className="ls-muted">Links normally last 72 hours and appear only when created. WhatsApp opens a draft; choose the intended recipient and send it yourself. No message is sent automatically.</p>
        </section>}
        {a.tenant&&<section className="ls-card"><h3>Tenant signed</h3><p>{a.tenant.name} · {new Date(a.tenant.at).toLocaleString()}</p><a className="ls-text-link" href={`/api/lease-admin?id=${a.id}&view=pdf&stage=tenant`}>Download tenant-signed PDF</a></section>}
        {!endedRecord&&a.status==='Awaiting Hamba'&&(reviewed===a.id?<SignatureForm key={a.id} role="hamba" busy={busy} onSign={async(value:{name:string;ink:Ink;consent:boolean})=>{if(await action({action:'sign',...value,documentHash:a.documentHash}))setNotice('Both signatures saved. The completed PDF is ready.');}}/>:<section className="ls-card ls-attention"><h2>Hamba signs next</h2><p>Open Review &amp; countersign, read the tenant-signed version, then close the reader to sign.</p></section>)}
        {a.status==='Completed'&&<section className="ls-card ls-success"><h2>Both parties have signed</h2><p>Completed {new Date(a.hamba!.at).toLocaleString()}</p><a className="ls-primary" href={`/api/lease-admin?id=${a.id}&view=pdf`}>Download completed PDF</a></section>}
        {!endedRecord&&<section className="ls-card"><h2>Update this lease</h2><p>Start from the saved details and change only what is needed. Amendment notes are optional. Saving creates a new version for fresh signatures; this version stays in history.</p>{a.id===versions[0].id?<Link className="ls-secondary" href={`/admin/leases/${a.id}/update`}>Update lease</Link>:<button className="ls-secondary" onClick={()=>select(versions[0].id)}>Open latest version to update</button>}</section>}
        <section className="ls-card"><h2>Tenancy</h2><p>A different occupant gets a separate tenancy and lease history, even when their lease starts in the future. Creating it does not end the current tenancy.</p><Link className="ls-secondary" href={`/admin/leases/new?unitFrom=${a.id}`}>New tenant for this unit</Link>{!endedRecord&&(confirmEnd?<div className="mt-4"><p>End this tenancy and close signing links for every version? Signed copies stay in history. This does not change the tenant’s start/end dates or balances in Units.</p><div className="ls-actions"><button className="ls-primary" disabled={busy} onClick={async()=>{if(await action({action:'end',confirm:true})){setLink(null);setConfirmEnd(false);setNotice('Tenancy ended. Lease history and signed copies are retained.');}}}>Confirm end tenancy</button><button className="ls-secondary" disabled={busy} onClick={()=>setConfirmEnd(false)}>Cancel</button></div></div>:<button className="ls-secondary" disabled={busy} onClick={()=>setConfirmEnd(true)}>Mark tenancy ended</button>)}</section>
        {a.status==='Completed'&&<section className="ls-card"><h3>Keep your signed copy</h3><p>Signed PDFs are saved here. Automatic Google Drive filing is not connected; download and file a copy manually.</p></section>}
      </>}</section>
    </div>
    {reader&&reader.id===selected&&<Reader html={reader.html} onClose={()=>{setReviewed(reader.id);setReader(null);}}/>}
  </main>;
}
