import type {Contacto, ContactoInput, ContactosRepository} from './contract.ts';
import type {Interaccion, InteraccionInput, SeguimientoRepository, Snapshot} from './seguimiento.ts';
import type {CoreEvent} from '../../core/events/bus.ts';
import {createContactSave, filtrarContactos} from './workflow.ts';
import {csv,cifrar,descifrar,sqlEnsayo,validarSnapshot} from './respaldo.ts';

export type QAReport = {
 format:'CRM-QA-ACEPTACION-1'; start:string; end:string|null;
 contactId:string; interactionId:string; label:string;
 tests:{name:string;pass:boolean}[];
 status:'RUNNING'|'PASS'|'FAIL'; mutationsPossible:boolean;
 physicalConfirmed:boolean; snapshotGeneratedAt?:string; sqlSha256?:string;
};
export function newReport():QAReport {
 const contactId=crypto.randomUUID(), interactionId=crypto.randomUUID();
 return {format:'CRM-QA-ACEPTACION-1',start:new Date().toISOString(),end:null,
 contactId,interactionId,label:'QA FASE1 '+contactId,tests:[],status:'RUNNING',
 mutationsPossible:false,physicalConfirmed:false};
}
function check(condition:unknown):asserts condition {if(!condition)throw new Error('QA: condición no satisfecha');}
async function rejects(task:()=>Promise<unknown>){let rejected=false;try{await task();}catch{rejected=true;}check(rejected);}
const ccols=['id','nombre','empresa','telefono','correo','origen','estado','notas','creado_en','actualizado_en'];
const icols=['id','contacto_id','tipo','resumen','fecha','proxima_accion','fecha_proxima_accion','creado_en','actualizado_en'];
export async function assertEmpty(c:ContactosRepository,i:SeguimientoRepository,signal:AbortSignal){
 const s=await i.snapshot(signal); signal.throwIfAborted();
 check(!s.contactos.length&&!s.interacciones.length);
 check(!(await c.list(signal)).length); signal.throwIfAborted();
}
export async function runQA(c:ContactosRepository,i:SeguimientoRepository,publish:(e:CoreEvent)=>void,
 report:QAReport, persist:(report:QAReport)=>void,signal:AbortSignal){
 const record=()=>persist({...report,tests:report.tests.map(t=>({...t}))});
 const step=async(name:string,task:()=>Promise<void>)=>{
  signal.throwIfAborted();
  try{await task();signal.throwIfAborted();report.tests.push({name,pass:true});}
  catch(e){report.tests.push({name,pass:false});throw e;}
  record();
 };
 const save=createContactSave(c,publish);
 const initial:ContactoInput={nombre:report.label,empresa:'Prueba sintética',telefono:null,correo:null,origen:'otro',estado:'nuevo',notas:'=1+1'};
 const edited:ContactoInput={...initial,estado:'contactado'};
 try{
  record();
  await step('Base activa vacía',()=>assertEmpty(c,i,signal));
  report.mutationsPossible=true;record(); // conservar UUID antes de cualquier escritura
  let created:Contacto|undefined;
  await step('Crear contacto exacto',async()=>{created=await save(initial,null,signal,report.contactId);check(created?.id===report.contactId&&created.nombre===report.label&&created.estado==='nuevo');});
  await step('Editar y filtrar contacto',async()=>{
   check(created);const changed=await save(edited,created,signal);
   check(changed?.id===report.contactId&&changed.estado==='contactado');
   const rows=await c.list(signal);
   check(rows.length===1&&filtrarContactos(rows,report.label,'contactado')[0]?.id===report.contactId);
   check(filtrarContactos(rows,report.label,'nuevo').length===0);
  });
  const input:InteraccionInput={contacto_id:report.contactId,tipo:'mensaje',resumen:report.label,fecha:new Date().toISOString(),proxima_accion:'Llamar QA',fecha_proxima_accion:new Date().toISOString().slice(0,10)};
  let interaction:Interaccion|undefined;
  await step('Crear interacción y próxima acción',async()=>{
   interaction=await i.create(input,report.interactionId,signal);
   check(interaction.id===report.interactionId&&interaction.contacto_id===report.contactId&&interaction.proxima_accion==='Llamar QA');
   const rows=await i.list(report.contactId,signal);
   check(rows.length===1&&rows[0].id===report.interactionId&&rows[0].fecha_proxima_accion===input.fecha_proxima_accion);
  });
  const completed:InteraccionInput={...input,resumen:report.label+' completada',proxima_accion:null,fecha_proxima_accion:null};
  await step('Editar interacción y completar acción',async()=>{
   check(interaction);const row=await i.update(interaction,completed,signal);
   check(row.id===report.interactionId&&row.resumen===completed.resumen&&row.proxima_accion===null&&row.fecha_proxima_accion===null);
  });
  let s:Snapshot|undefined;
  await step('Relectura persistente y relación exacta',async()=>{
   s=await i.snapshot(signal);
   check(s.contactos.length===1&&s.interacciones.length===1);
   const a=s.contactos[0],b=s.interacciones[0];
   check(a.id===report.contactId&&Object.entries(edited).every(([k,v])=>a[k as keyof ContactoInput]===v));
   check(b.id===report.interactionId&&b.contacto_id===report.contactId&&b.tipo===completed.tipo&&b.resumen===completed.resumen&&b.proxima_accion===null&&b.fecha_proxima_accion===null&&Date.parse(b.fecha)===Date.parse(completed.fecha));
   check((await i.list(report.contactId,signal)).length===1);
   report.snapshotGeneratedAt=s.generado_en;
  });
  check(s);const snapshot:Snapshot=validarSnapshot(s);
  // Solo los fixtures comprobados; no descargar ni incluir datos de terceros en informes.
  await step('CSV de ambas entidades y protección de fórmulas',async()=>{
   const a=csv(snapshot.contactos,ccols),b=csv(snapshot.interacciones,icols);
   check(a.includes(report.contactId)&&a.includes("'=1+1")&&b.includes(report.interactionId)&&b.includes(report.contactId));
  });
  const password=crypto.randomUUID()+crypto.randomUUID();
  let cipher='';
  await step('Cifrado y recuperación íntegra local',async()=>{
   cipher=await cifrar(snapshot,password);check(!cipher.includes(report.label));
   check(JSON.stringify(await descifrar(cipher,password))===JSON.stringify(snapshot));
  });
  await step('Contraseña incorrecta y alteración rechazadas',async()=>{
   await rejects(()=>descifrar(cipher,password+'x'));
   const bad=JSON.parse(cipher);bad.data=(bad.data[0]==='A'?'B':'A')+bad.data.slice(1);
   await rejects(()=>descifrar(JSON.stringify(bad),password));
  });
  await step('Generación de ensayo SQL seguro',async()=>{
   const sql=sqlEnsayo(await descifrar(cipher,password));
   check(sql.trim().endsWith('ROLLBACK;')&&!sql.includes('COMMIT;')&&sql.includes('Base no vacía'));
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sql));
   report.sqlSha256=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  });
  report.status='PASS';
 }catch{report.status='FAIL';}
 finally{report.end=new Date().toISOString();record();}
 return report;
}
