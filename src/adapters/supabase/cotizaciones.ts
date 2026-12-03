import type { SupabaseClient } from '@supabase/supabase-js';
import type { ContactoReferencia, ContactosConsultaPort, Pagina } from '../../core/ports/data.ts';
import { estadosCotizacion, type AccionCotizacion, type CotizacionPersistida, type CotizacionResumen, type EstadoCotizacion, type ReciboOperacion, type ServicioPersistido, type BorradorCotizacion } from '../../modules/cotizaciones/contract.ts';
import { MAX_CENTAVOS, validarBorrador, validarServicio, validarLinea, totalCentavos } from '../../modules/cotizaciones/domain.ts';
import type { CotizacionesRepository } from '../../modules/cotizaciones/repository.ts';

const svcCols = 'id,nombre,descripcion,precio_base_centavos,activo,revision,actualizado_en';
const quoteCols = 'id,contacto_id,cliente_nombre,numero,estado,moneda,total_centavos,vigencia,revision,actualizado_en';
const detailCols = quoteCols + ',notas,lineas:cotizacion_linea(posicion,servicio_id,descripcion,cantidad,precio_unitario_centavos)';
function objeto(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Respuesta inválida.');
  return v as Record<string, unknown>;
}
function id(v: unknown): string {
  if (typeof v !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) throw new Error('UUID inválido.');
  return v.toLowerCase();
}
function texto(v: unknown, max: number, requerido = true): string {
  if (typeof v !== 'string' || v.includes('\0') || Array.from(v).length > max || (requerido && !v.trim())) throw new Error('Texto inválido.');
  return v;
}
function entero(v: unknown, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < min || v > max) throw new Error('Número inválido.');
  return v;
}
const rev = (v: unknown) => entero(v, 1, 2147483647);
function estado(v: unknown): EstadoCotizacion {
  if (typeof v !== 'string' || !estadosCotizacion.includes(v as EstadoCotizacion)) throw new Error('Estado inválido.');
  return v as EstadoCotizacion;
}
function fecha(v: unknown): string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || v.startsWith('0000')) throw new Error('Fecha inválida.');
  const d = new Date(v + 'T00:00:00Z');
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10) !== v) throw new Error('Fecha inválida.');
  return v;
}
function instante(v: unknown): string {
  if (typeof v !== 'string' || !Number.isFinite(Date.parse(v))) throw new Error('Fecha de servidor inválida.');
  return v;
}
function folio(v: unknown): string {
  if (typeof v !== 'string' || !/^COT-[0-9]{6,10}$/.test(v) || /^COT-0+$/.test(v)) throw new Error('Folio inválido.');
  return v;
}
function booleano(v: unknown): boolean { if (typeof v !== 'boolean') throw new Error('Booleano inválido.'); return v; }
function leerServicio(v: unknown): ServicioPersistido {
  const r = objeto(v);
  return { id: id(r.id), nombre: texto(r.nombre,200), descripcion: texto(r.descripcion,3000,false), precio_base_centavos: r.precio_base_centavos === null ? null : entero(r.precio_base_centavos,0,MAX_CENTAVOS), activo: booleano(r.activo), revision:rev(r.revision), actualizado_en:instante(r.actualizado_en) };
}
function leerResumen(v: unknown): CotizacionResumen {
  const r=objeto(v);
  if(r.moneda !== 'MXN') throw new Error('Moneda inválida.');
  return {id:id(r.id), contacto_id:id(r.contacto_id), cliente_nombre:texto(r.cliente_nombre,200), numero:folio(r.numero), estado:estado(r.estado), moneda:'MXN', total_centavos:entero(r.total_centavos,0,MAX_CENTAVOS), vigencia:fecha(r.vigencia), revision:rev(r.revision), actualizado_en:instante(r.actualizado_en)};
}
function leerDetalle(v: unknown): CotizacionPersistida {
  const r=objeto(v), resumen=leerResumen(r);
  if(!Array.isArray(r.lineas) || r.lineas.length<1 || r.lineas.length>50) throw new Error('Conceptos incompletos.');
  const ordenadas=r.lineas.map(objeto).sort((a,b)=>entero(a.posicion,1,50)-entero(b.posicion,1,50));
  const lineas=ordenadas.map((l,i)=>{
    if(entero(l.posicion,1,50)!==i+1) throw new Error('Posición de concepto inválida.');
    const linea={servicio_id:id(l.servicio_id),descripcion:texto(l.descripcion,3201),cantidad:entero(l.cantidad,1,1000),precio_unitario_centavos:entero(l.precio_unitario_centavos,0,MAX_CENTAVOS)};
    validarLinea(linea);
    return linea;
  });
  if(totalCentavos(lineas)!==resumen.total_centavos) throw new Error('Total inconsistente.');
  return {...resumen,notas:texto(r.notas,3000,false),lineas};
}
function leerRecibo(v: unknown, op: string, accion: AccionCotizacion, entidad: string, esperada: number, total?: number, destino?: EstadoCotizacion): ReciboOperacion {
  const r=objeto(v);
  if (id(r.operacion_id)!==op || r.accion!==accion || id(r.id)!==entidad || rev(r.revision)!==esperada) throw new Error('Recibo no coincide; conserva el identificador de operación.');
  const comun={operacion_id:op,accion,id:entidad,revision:esperada};
  if(accion.startsWith('servicio.')) return comun;
  const recibo={...comun,numero:folio(r.numero),estado:estado(r.estado),archivada:booleano(r.archivada),total_centavos:entero(r.total_centavos,0,MAX_CENTAVOS)};
  if(recibo.archivada!==(accion==='cotizacion.archivar') || (total!==undefined && recibo.total_centavos!==total) || (destino!==undefined && recibo.estado!==destino)) throw new Error('Recibo no coincide; conserva el identificador de operación.');
  return recibo;
}
function borradorPayload(idEntidad: string, b: BorradorCotizacion) {
  const v=validarBorrador(b);
  // No enviar el nombre del cliente ni el total: los determina PostgreSQL.
  return { datos:{id:idEntidad,contacto_id:v.contacto_id,vigencia:v.vigencia,notas:v.notas,lineas:v.lineas},total:v.total_centavos };
}
export function createCotizacionesRepository(client: SupabaseClient | null): CotizacionesRepository & ContactosConsultaPort {
  function db() { if(!client) throw new Error('Supabase no está configurado.'); return client; }
  async function pagina<T extends {id:string}>(tabla:string, columnas:string, parse:(v:unknown)=>T, cursor?:string, limite=50, signal?:AbortSignal):Promise<Pagina<T>> {
    signal?.throwIfAborted();
    const n=entero(limite,1,100), desde=cursor===undefined?undefined:id(cursor);
    let q=db().from(tabla).select(columnas).is('eliminado_en',null).order('id',{ascending:true}).limit(n+1);
    if(desde!==undefined) q=q.gt('id',desde);
    const {data,error}=await (signal?q.abortSignal(signal):q);
    signal?.throwIfAborted();
    if(error||!Array.isArray(data)||data.length>n+1) throw new Error('No se pudo leer la página.');
    const rows=data.map(parse);
    let anterior=desde;
    for(const row of rows){if(anterior!==undefined && row.id<=anterior) throw new Error('Página inconsistente.'); anterior=row.id;}
    const registros=rows.slice(0,n);
    return {registros,siguiente:rows.length>n?registros[registros.length-1].id:null};
  }
  async function mutar(opRaw:string, accion:AccionCotizacion, datos:Record<string,unknown>, esperada:number, signal?:AbortSignal, total?:number, destino?:EstadoCotizacion) {
    signal?.throwIfAborted();
    const op=id(opRaw), entidad=id(datos.id);
    const q=db().rpc('crm_cotizaciones_mutar',{p_operacion:op,p_accion:accion,p_datos:datos});
    // Nunca inventar éxito ante un fallo de transporte. El llamante puede reintentar
    // con el mismo UUID y payload, no con una operación nueva.
    const {data,error}=await (signal?q.abortSignal(signal):q);
    signal?.throwIfAborted();
    if(error) {
      if(error.code==='40001') throw new Error('Revisión obsoleta; vuelve a leer. Conserva el identificador de operación.');
      if(error.code==='42501') throw new Error('Acceso denegado.');
      throw new Error('Operación no confirmada; conserva UUID y payload para reconciliar.');
    }
    return leerRecibo(data,op,accion,entidad,rev(esperada),total,destino);
  }
  return {
    listarContactos: (cursor,limite,signal)=>pagina<ContactoReferencia>('contacto','id,nombre',v=>{const r=objeto(v);return{id:id(r.id),nombre:texto(r.nombre,200)};},cursor,limite,signal),
    listarServicios:(cursor,limite,signal)=>pagina('servicio',svcCols,leerServicio,cursor,limite,signal),
    listarCotizaciones:(cursor,limite,signal)=>pagina('cotizacion',quoteCols,leerResumen,cursor,limite,signal),
    async obtenerCotizacion(entidad,signal){
      signal?.throwIfAborted();
      const key=id(entidad);
      const q=db().from('cotizacion').select(detailCols).eq('id',key).is('eliminado_en',null);
      const {data,error}=await (signal?q.abortSignal(signal):q).maybeSingle();
      signal?.throwIfAborted();
      if(error)throw new Error('No se pudo leer la cotización.');
      if(data===null)return null;
      const r=leerDetalle(data);
      if(r.id!==key)throw new Error('Identidad de cotización inconsistente.');
      return r;
    },
    crearServicio:(op,s,signal)=>mutar(op,'servicio.crear',{...validarServicio(s)},1,signal),
    editarServicio:(op,s,revision,signal)=>mutar(op,'servicio.editar',{...validarServicio(s),revision:rev(revision)},rev(revision)+1,signal),
    crearCotizacion(op,entidad,b,signal){const p=borradorPayload(id(entidad),b);return mutar(op,'cotizacion.crear',p.datos,1,signal,p.total,'borrador');},
    editarCotizacion(op,entidad,b,revision,signal){const p=borradorPayload(id(entidad),b);return mutar(op,'cotizacion.editar',{...p.datos,revision:rev(revision)},rev(revision)+1,signal,p.total,'borrador');},
    cambiarEstado:(op,entidad,revision,destino,signal)=>mutar(op,'cotizacion.estado',{id:id(entidad),revision:rev(revision),estado:estado(destino)},rev(revision)+1,signal,undefined,destino),
    archivarBorrador:(op,entidad,revision,signal)=>mutar(op,'cotizacion.archivar',{id:id(entidad),revision:rev(revision)},rev(revision)+1,signal,undefined,'borrador'),
  };
}
