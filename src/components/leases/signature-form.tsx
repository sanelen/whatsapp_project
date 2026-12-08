'use client';
import { useRef, useState, type PointerEvent } from 'react';
import { TENANT_CONSENT, HAMBA_CONSENT, type Ink, type Point } from '@/lib/leases/types';
export function SignatureForm({role, onSign, busy}:{role:'tenant'|'hamba';onSign:(value:{name:string;idNumber?:string;ink:Ink;consent:boolean})=>Promise<void>;busy:boolean}) {
  const canvas=useRef<HTMLCanvasElement>(null);const strokes=useRef<Ink>([]);const active=useRef<number|null>(null);
  const [idNumber,setIdNumber]=useState('');const [name,setName]=useState('');const [consent,setConsent]=useState(false);const [drawn,setDrawn]=useState(false);
  function point(e:PointerEvent<HTMLCanvasElement>):Point{const r=e.currentTarget.getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))];}
  function paint(){const ctx=canvas.current?.getContext('2d');if(!ctx)return;ctx.clearRect(0,0,900,300);ctx.strokeStyle='#173f35';ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';for(const s of strokes.current){ctx.beginPath();s.forEach(([x,y],i)=>i?ctx.lineTo(x*900,y*300):ctx.moveTo(x*900,y*300));ctx.stroke();}}
  function down(e:PointerEvent<HTMLCanvasElement>){if(busy||active.current!==null)return;e.currentTarget.setPointerCapture(e.pointerId);active.current=e.pointerId;strokes.current.push([point(e)]);}
  function move(e:PointerEvent<HTMLCanvasElement>){if(active.current!==e.pointerId)return;const s=strokes.current.at(-1)!;if(s.length<3000)s.push(point(e));paint();setDrawn(true);}
  function up(e:PointerEvent<HTMLCanvasElement>){if(active.current!==e.pointerId)return;active.current=null;strokes.current=strokes.current.filter(s=>s.length>1);setDrawn(strokes.current.length>0);}
  return <form className="ls-card ls-sign-form" onSubmit={async e=>{e.preventDefault();await onSign({name,...(role==='tenant'?{idNumber}:{}),ink:strokes.current,consent});}}>
    <p className="ls-eyebrow">{role==='hamba'?'Hamba signs here':'Your signature'}</p><h2>{role==='hamba'?'Review & countersign':'Accept this agreement'}</h2>
    <label>Full name<input required autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder={role==='hamba'?'Authorised representative’s full name':'As shown in the agreement'} disabled={busy}/></label>
    {role==='tenant'&&<label>ID / passport number<input required minLength={4} maxLength={50} autoComplete="off" value={idNumber} onChange={e=>setIdNumber(e.target.value)} disabled={busy}/></label>}
    <p className="ls-muted">The signing date and time are recorded automatically when you submit.</p>
    <label>Draw your signature <span className="ls-muted">— finger, mouse or stylus</span></label>
    <canvas ref={canvas} width={900} height={300} aria-label={`${role} signature pad`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
    <button className="ls-secondary" type="button" disabled={busy} onClick={()=>{strokes.current=[];active.current=null;setDrawn(false);paint();}}>Clear & retry</button>
    <label className="ls-check"><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/><span>{role==='hamba'?HAMBA_CONSENT:TENANT_CONSENT}</span></label>
    <button className="ls-primary" disabled={busy||!drawn||!consent||!name.trim()||(role==='tenant'&&idNumber.trim().length<4)}>{busy?'Saving signature and PDF…':role==='hamba'?'Countersign & complete':'Agree & sign once'}</button>
    <p className="ls-muted">Your signature locks this version. Your name and signature alone do not verify your identity.</p>
  </form>;
}
