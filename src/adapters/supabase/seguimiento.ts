import type {SupabaseClient} from '@supabase/supabase-js';
import {validarInteraccion,type Interaccion,type InteraccionInput,type ContactoRespaldo,type SeguimientoRepository,type Snapshot} from '../../modules/contactos/seguimiento.ts';
import {validarSnapshot} from '../../modules/contactos/respaldo.ts';
const colsI='id,contacto_id,tipo,resumen,fecha,proxima_accion,fecha_proxima_accion,creado_en,actualizado_en';
const colsC='id,nombre,empresa,telefono,correo,origen,estado,notas,creado_en,actualizado_en';
export function createSeguimientoRepository(client:SupabaseClient|null):SeguimientoRepository {
 function db(){if(!client)throw new Error('Supabase no configurado.');return client;}
 async function all<T extends {id:string}>(table:string,columns:string,signal?:AbortSignal,id?:string):Promise<T[]>{
  for(let attempt=0;attempt<2;attempt++){
   const rows:T[]=[],seen=new Set<string>();let total:number|null=null,invalid=false;
   do{
    signal?.throwIfAborted();
    let q=db().from(table).select(columns,{count:'exact'}).is('eliminado_en',null);if(id)q=q.eq('contacto_id',id);
    const page=q.order('id',{ascending:true}).range(rows.length,rows.length+99);
    const r=await(signal?page.abortSignal(signal):page);signal?.throwIfAborted();
    if(r.status===416){invalid=true;break;}if(r.error||!r.data)throw new Error('No se pudieron leer los datos.');
    if(r.count===null||(total!==null&&total!==r.count)){invalid=true;break;}total=r.count;
    if(total>20000)throw new Error('Límite de 20 000 registros por tabla.');
    if(rows.length+r.data.length>total||(!r.data.length&&rows.length<total)){invalid=true;break;}
    for(const row of r.data as unknown as T[]){if(seen.has(row.id)){invalid=true;break;}seen.add(row.id);rows.push(row);}
    if(invalid)break;
   }while(total===null||rows.length<total);
   if(!invalid&&rows.length===total)return rows;
  }throw new Error('El listado cambió durante la lectura.');
 }
 const matches=(a:Interaccion,b:InteraccionInput)=>a.contacto_id===b.contacto_id&&a.tipo===b.tipo&&a.resumen===b.resumen&&Date.parse(a.fecha)===Date.parse(b.fecha)&&a.proxima_accion===b.proxima_accion&&a.fecha_proxima_accion===b.fecha_proxima_accion;
 return {
  async list(id,signal){return (await all<Interaccion>('interaccion',colsI,signal,id)).sort((a,b)=>Date.parse(b.fecha)-Date.parse(a.fecha)||a.id.localeCompare(b.id));},
  async create(input,id,signal){
   const payload=validarInteraccion(input);
   async function reconcile(){const q=db().from('interaccion').select(colsI).eq('id',id).is('eliminado_en',null);const r=await(signal?q.abortSignal(signal):q).maybeSingle();signal?.throwIfAborted();if(r.error)throw new Error('No se confirmó la interacción.');if(r.data&&!matches(r.data,payload))throw new Error('El borrador difiere de la escritura previa; recarga.');return r.data as Interaccion|null;}
   signal?.throwIfAborted();const previous=await reconcile();if(previous)return previous;
   const q=db().from('interaccion').insert({...payload,id}).select(colsI);const r=await(signal?q.abortSignal(signal):q).single().then(x=>x,()=>null);signal?.throwIfAborted();
   if(r&&!r.error&&r.data?.id===id)return r.data;const recovered=await reconcile();if(recovered)return recovered;
   throw new Error('No se confirmó la interacción. Reintenta el mismo borrador.');
  },
  async update(previous,input,signal){
   const payload=validarInteraccion(input);if(previous.contacto_id!==payload.contacto_id)throw new Error('Contacto inmutable.');
   signal?.throwIfAborted();const stamp=new Date(Math.max(Date.now(),Date.parse(previous.actualizado_en)+1)).toISOString();
   const q=db().from('interaccion').update({...payload,actualizado_en:stamp}).eq('id',previous.id).eq('contacto_id',previous.contacto_id).eq('actualizado_en',previous.actualizado_en).is('eliminado_en',null).select(colsI);
   const r=await(signal?q.abortSignal(signal):q).single();signal?.throwIfAborted();if(r.error||!r.data)throw new Error('No se confirmaron los cambios; recarga el historial.');return r.data;
  },
  async snapshot(signal){
   const read=async()=>({contactos:await all<ContactoRespaldo>('contacto',colsC,signal),interacciones:await all<Interaccion>('interaccion',colsI,signal)});
   const a=await read(),b=await read();signal?.throwIfAborted();
   if(JSON.stringify(a)!==JSON.stringify(b))throw new Error('Los datos cambiaron durante el respaldo; vuelve a intentarlo.');
   const result:Snapshot={formato:'crm-activos-v1',generado_en:new Date().toISOString(),...b};return validarSnapshot(result);
  }
 };
}
