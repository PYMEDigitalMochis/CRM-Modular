import test from 'node:test';
import assert from 'node:assert/strict';
import {createCotizacionesRepository} from '../src/adapters/supabase/cotizaciones.ts';
const id='50000000-0000-4000-8000-000000000001', sid='40000000-0000-4000-8000-000000000001', cid='20000000-0000-4000-8000-000000000001', op='30000000-0000-4000-8000-000000000001';
const ts='2026-12-02T00:00:00Z', linea={servicio_id:sid,descripcion:'QA',cantidad:3,precio_unitario_centavos:29};
const borrador={contacto_id:cid,cliente_nombre:'No confiar',vigencia:'2028-02-29',notas:'',lineas:[linea]};
const recibo={operacion_id:op,accion:'cotizacion.crear',id,revision:1,numero:'COT-000001',estado:'borrador',archivada:false,total_centavos:87};
const detalle={id,contacto_id:cid,cliente_nombre:'Cliente servidor',numero:'COT-000001',estado:'borrador',moneda:'MXN',total_centavos:87,vigencia:'2028-02-29',revision:1,actualizado_en:ts,notas:'',lineas:[{...linea,posicion:1}]};
const svc={id:sid,nombre:'QA',descripcion:'',precio_base_centavos:null,activo:true,revision:1,actualizado_en:ts};
function mock(response){
 const calls=[];
 const result=()=>Promise.resolve(typeof response==='function'?response():response);
 const query={
  select(...args){calls.push(['select',...args]);return this;},
  is(...args){calls.push(['is',...args]);return this;},
  order(...args){calls.push(['order',...args]);return this;},
  limit(...args){calls.push(['limit',...args]);return this;},
  gt(...args){calls.push(['gt',...args]);return this;},
  eq(...args){calls.push(['eq',...args]);return this;},
  abortSignal(...args){calls.push(['abortSignal',...args]);return this;},
  maybeSingle(){return result();},
  then(resolve,reject){return result().then(resolve,reject);}
 };
 const client={from(table){calls.push(['from',table]);return query;},rpc(...args){calls.push(['rpc',...args]);return query;}};
 return {repo:createCotizacionesRepository(client),calls};
}
const ok=data=>({data,error:null});
test('creación RPC sin propietario, nombre, total ni folio forjables',async()=>{
 const m=mock(ok(recibo));assert.deepEqual(await m.repo.crearCotizacion(op,id,borrador),recibo);
 const [name,rpc,args]=m.calls[0];assert.equal(name,'rpc');assert.equal(rpc,'crm_cotizaciones_mutar');assert.equal(args.p_operacion,op);assert.equal(args.p_accion,'cotizacion.crear');
 assert.deepEqual(Object.keys(args.p_datos).sort(),['contacto_id','id','lineas','notas','vigencia']);assert.deepEqual(args.p_datos.lineas,[linea]);
});
test('error de transporte no crea nueva operación ni simula éxito',async()=>{
 let n=0;const m=mock(()=>++n===1?{data:null,error:{code:'NETWORK'}}:ok(recibo));
 await assert.rejects(m.repo.crearCotizacion(op,id,borrador),/no confirmada/);
 assert.deepEqual(await m.repo.crearCotizacion(op,id,borrador),recibo);
 assert.deepEqual(m.calls[0],m.calls[1]);
});
test('recibo de operación o revisión diferente rechazado',async()=>{
 for(const r of [{...recibo,operacion_id:cid},{...recibo,revision:2},{...recibo,total_centavos:86},{...recibo,estado:'aceptada'},{...recibo,archivada:true}]) await assert.rejects(mock(ok(r)).repo.crearCotizacion(op,id,borrador),/Recibo/);
});
test('CAS obsoleto explícito',async()=>{const m=mock({data:null,error:{code:'40001'}});await assert.rejects(m.repo.editarCotizacion(op,id,borrador,1),/Revisión obsoleta/);assert.equal(m.calls[0][2].p_datos.revision,1);});
test('recibo histórico no se transforma en estado presente',async()=>{const r={...recibo,accion:'cotizacion.editar',revision:2};assert.deepEqual(await mock(ok(r)).repo.editarCotizacion(op,id,borrador,1),r);});
test('lectura atómica de detalle ordena líneas y comprueba total',async()=>{
 const d={...detalle,total_centavos:174,lineas:[{...linea,posicion:2,descripcion:'Segundo'},{...linea,posicion:1}]};
 const m=mock(ok(d));const q=await m.repo.obtenerCotizacion(id);
 assert.equal(q.lineas[0].descripcion,'QA');assert.equal(q.lineas[1].descripcion,'Segundo');assert.ok(m.calls.some(c=>c[0]==='select'&&c[1].includes('lineas:cotizacion_linea')));
});
test('detalle incompleto o incoherente rechazado',async()=>{for(const d of [{...detalle,total_centavos:1},{...detalle,lineas:[]},{...detalle,lineas:[{...linea,posicion:2}]},{...detalle,id:cid}]) await assert.rejects(mock(ok(d)).repo.obtenerCotizacion(id));});
test('paginación por UUID estable con cursor y centavos nullable',async()=>{
 const s2={...svc,id:'40000000-0000-4000-8000-000000000002'},m=mock(ok([svc,s2]));const p=await m.repo.listarServicios(cid,1);
 assert.equal(p.registros[0].precio_base_centavos,null);assert.equal(p.siguiente,sid);assert.ok(m.calls.some(c=>c[0]==='limit'&&c[1]===2));assert.ok(m.calls.some(c=>c[0]==='gt'&&c[2]===cid));
});
test('página duplicada y desordenada rechazada',async()=>{await assert.rejects(mock(ok([svc,svc])).repo.listarServicios(),/inconsistente/);});
test('contactos pasan por puerto de consulta del núcleo',async()=>{const m=mock(ok([{id:cid,nombre:'Cliente QA'}]));assert.deepEqual(await m.repo.listarContactos(),{registros:[{id:cid,nombre:'Cliente QA'}],siguiente:null});assert.equal(m.calls[0][1],'contacto');});
test('abort y configuración ausente no escriben',async()=>{const m=mock(ok(recibo)),c=new AbortController();c.abort();await assert.rejects(m.repo.crearCotizacion(op,id,borrador,c.signal));assert.equal(m.calls.length,0);await assert.rejects(createCotizacionesRepository(null).crearCotizacion(op,id,borrador),/configurado/);});
test('archivo lógico y transición usan solamente id, revisión y estado',async()=>{
 const a=mock(ok({...recibo,accion:'cotizacion.archivar',revision:2,archivada:true}));await a.repo.archivarBorrador(op,id,1);assert.deepEqual(a.calls[0][2].p_datos,{id,revision:1});
 const b=mock(ok({...recibo,accion:'cotizacion.estado',revision:2,estado:'enviada'}));await b.repo.cambiarEstado(op,id,1,'enviada');assert.deepEqual(b.calls[0][2].p_datos,{id,revision:1,estado:'enviada'});
});
