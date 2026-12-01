import type { Contacto } from './contract.ts';
export const tipos=['llamada','mensaje','reunión','correo'] as const;
export interface InteraccionInput {
 contacto_id:string; tipo:typeof tipos[number]; resumen:string; fecha:string;
 proxima_accion:string|null; fecha_proxima_accion:string|null;
}
export interface Interaccion extends InteraccionInput {id:string; creado_en:string; actualizado_en:string;}
export type ContactoRespaldo=Contacto&{creado_en:string};
export interface Snapshot {formato:'crm-activos-v1'; generado_en:string; contactos:ContactoRespaldo[]; interacciones:Interaccion[];}
export interface SeguimientoRepository {
 list(id:string,signal?:AbortSignal):Promise<Interaccion[]>;
 create(input:InteraccionInput,id:string,signal?:AbortSignal):Promise<Interaccion>;
 update(previous:Interaccion,input:InteraccionInput,signal?:AbortSignal):Promise<Interaccion>;
 snapshot(signal?:AbortSignal):Promise<Snapshot>;
}
export const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function fechaValida(s:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;}
export function validarInteraccion(x:InteraccionInput):InteraccionInput {
 const resumen=x.resumen.trim(),accion=x.proxima_accion?.trim()||null,fecha=x.fecha_proxima_accion||null;
 if(!uuid.test(x.contacto_id)||!tipos.includes(x.tipo)||!resumen||Array.from(resumen).length>5000||!Number.isFinite(Date.parse(x.fecha)))throw new Error('Revisa el contacto, tipo, resumen y fecha.');
 if(accion&&Array.from(accion).length>5000)throw new Error('Acción demasiado larga.');
 if(fecha&&(!accion||!fechaValida(fecha)))throw new Error('La fecha requiere una acción y una fecha válida.');
 return {contacto_id:x.contacto_id,tipo:x.tipo,resumen,fecha:new Date(x.fecha).toISOString(),proxima_accion:accion,fecha_proxima_accion:fecha};
}
