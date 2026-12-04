import {useLayoutEffect,useRef,useState} from 'react';
import {useProtection} from '../../core/navigation/guard';
import type {CoreEvent} from '../../core/events/bus';
import type {ContactosRepository} from './contract';
import type {SeguimientoRepository} from './seguimiento';
import {newReport,runQA,assertEmpty,type QAReport} from './qa';
const journal='crm.qa.aceptacion.v1';
function read():QAReport|null {const v=localStorage.getItem(journal);if(!v)return null;const r=JSON.parse(v);if(r.format!=='CRM-QA-ACEPTACION-1'||!Array.isArray(r.tests))throw new Error();return r;}
function load(){try{return {report:read(),error:false};}catch{return {report:null,error:true};}}
export function QA({repository,seguimiento,publish,close}:{repository:ContactosRepository;seguimiento:SeguimientoRepository;publish:(e:CoreEvent)=>void;close:()=>void}){
 const [initial]=useState(load),[report,setReport]=useState(initial.report),[busy,setBusy]=useState(false),[consent,setConsent]=useState(false),[notice,setNotice]=useState(initial.error?'Diario local inaccesible; no se permiten escrituras.':'');
 useProtection(busy?'pending':'none');
 const scope=useRef<AbortController|null>(null),pending=useRef(false);
 useLayoutEffect(()=>{const c=new AbortController();scope.current=c;return()=>c.abort();},[]);
 function persist(r:QAReport){localStorage.setItem(journal,JSON.stringify(r));if(!scope.current?.signal.aborted)setReport(r);}
 async function exclusive(task:(signal:AbortSignal)=>Promise<void>){
  const signal=scope.current?.signal;if(!signal||signal.aborted||pending.current)return;
  if(!navigator.locks||!globalThis.isSecureContext){setNotice('Se requiere navegador HTTPS con bloqueo entre pestañas.');return;}
  pending.current=true;setBusy(true);setNotice('');
  try{await navigator.locks.request(journal,{ifAvailable:true},async lock=>{if(!lock)throw new Error();signal.throwIfAborted();await task(signal);});}
  catch{if(!signal.aborted)setNotice('Operación detenida. Conserva el diario y solicita verificación antes de repetir.');}
  finally{pending.current=false;if(!signal.aborted)setBusy(false);}
 }
 const start=()=>exclusive(async signal=>{if(read()||!consent||initial.error)throw new Error();await runQA(repository,seguimiento,publish,newReport(),persist,signal);});
 const reset=()=>exclusive(async signal=>{await assertEmpty(repository,seguimiento,signal);localStorage.removeItem(journal);setReport(null);setConsent(false);});
 function download(){if(!report)return;const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='CRM_QA_ACEPTACION_resultado.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
 return <section className="panel contactos"><button disabled={busy} onClick={close}>Volver a contactos</button><h1>QA de aceptación</h1>
 <p>Solo para una base activa vacía y sin otras operaciones simultáneas. Se crearán dos registros ficticios; la limpieza definitiva es administrativa. No se exportan credenciales ni datos comerciales.</p>
 {notice&&<p role="alert">{notice}</p>}
 {!report&&<><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/> Autorizo la prueba sintética y la limpieza administrativa exacta posterior.</label><button disabled={!consent||busy||initial.error} onClick={start}>Ejecutar QA</button></>}
 {report&&<><p role="status">Resultado automático: {report.status} · {report.tests.filter(x=>x.pass).length}/10</p><ul>{report.tests.map((t,k)=><li key={k}>{t.pass?'PASS':'FAIL'} — {t.name}</li>)}</ul>
 <p>Fixture: {report.label}. Si hubo escrituras, conserva el diario hasta verificar su limpieza. Si se interrumpió, no repitas la prueba.</p>
 {report.status==='PASS'&&<><p>Comprueba visualmente el contacto, su historial, la recarga, el cierre/reapertura de sesión y el funcionamiento de la descarga del informe. Vuelve a QA para confirmar. Las pruebas automáticas no sustituyen la observación física.</p>
 <label><input type="checkbox" disabled={busy} checked={report.physicalConfirmed} onChange={e=>{try{persist({...report,physicalConfirmed:e.target.checked});}catch{setNotice('No se pudo guardar la confirmación.');}}}/> Confirmo la visualización, recarga y nueva sesión con persistencia.</label></>}
 <button disabled={busy} onClick={download}>Descargar informe JSON</button><button disabled={busy} onClick={reset}>Reiniciar solo después de limpieza verificada</button></>}
 {busy&&<p role="status">Ejecutando QA. Mantén abierta esta vista.</p>}</section>;
}
