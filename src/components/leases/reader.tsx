'use client';
import {useEffect,useRef,useState} from 'react';
export function Reader({html,onClose}:{html:string;onClose:()=>void}) {
  const [zoom,setZoom]=useState(100);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const element=dialog.current;element?.showModal();return()=>element?.close();},[]);
  return <dialog ref={dialog} className="ls-reader" aria-label="Full saved agreement" onCancel={e=>{e.preventDefault();onClose();}}>
    <header><strong>Full saved agreement</strong><label>Zoom <select value={zoom} onChange={e=>setZoom(Number(e.target.value))}><option value={100}>100%</option><option value={125}>125%</option><option value={150}>150%</option><option value={200}>200%</option></select></label><button className="ls-primary" onClick={onClose}>Close reader</button></header>
    <div className="ls-reader-scroll"><iframe title="Full lease agreement" sandbox="" srcDoc={html.replace('</style>',`body{zoom:${zoom/100}}</style>`)}/></div>
  </dialog>;
}
