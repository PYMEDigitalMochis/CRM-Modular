import test from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {createSeguimientoRepository} from '../src/adapters/supabase/seguimiento.ts';
import {validarInteraccion} from '../src/modules/contactos/seguimiento.ts';
import {validarSnapshot,cifrar,descifrar,csv,sqlEnsayo} from '../src/modules/contactos/respaldo.ts';
const cid='e5308da1-4478-48f5-9a00-f90201896640',iid='e5308da1-4478-48f5-9a00-f90201896641',stamp='2026-12-01T00:00:00Z';
const c={id:cid,nombre:'QA Ana',empresa:null,telefono:null,correo:null,origen:'otro',estado:'nuevo',notas:'texto, "doble"',creado_en:stamp,actualizado_en:stamp};
const input={contacto_id:cid,tipo:'mensaje',resumen:' QA ',fecha:stamp,proxima_accion:' Llamar ',fecha_proxima_accion:'2026-12-02'};
const row={...validarInteraccion(input),id:iid,creado_en:stamp,actualizado_en:stamp};
const snap={formato:'crm-activos-v1',generado_en:stamp,contactos:[c],interacciones:[row]};
const repo=respond=>createSeguimientoRepository(createClient('https://crm.example.test','sb_publishable_synthetic',{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:respond}}));
test('C2 normaliza y rechaza resumen vacío, fecha imposible y tipo inválido',()=>{assert.equal(row.resumen,'QA');assert.equal(row.proxima_accion,'Llamar');for(const patch of [{resumen:' '},{tipo:'otro'},{fecha_proxima_accion:'2026-02-30'},{proxima_accion:null}])assert.throws(()=>validarInteraccion({...input,...patch}));});
test('C2 lista solo interacciones activas del contacto y conserva orden de historia',async()=>{const r=repo(async url=>{const p=new URL(url).searchParams;assert.equal(p.get('contacto_id'),'eq.'+cid);assert.equal(p.get('eliminado_en'),'is.null');assert.equal(p.get('order'),'id.asc');return Response.json([row],{headers:{'Content-Range':'0-0/1'}})});assert.deepEqual(await r.list(cid),[row]);});
test('C2 recupera creación incierta por UUID sin duplicar',async()=>{let saved=false,writes=0;const r=repo(async(url,req)=>{if(req.method==='POST'){assert.equal(JSON.parse(req.body).id,iid);saved=true;writes++;return Response.json({message:'lost'},{status:500});}assert.equal(new URL(url).searchParams.get('id'),'eq.'+iid);return Response.json(saved?[row]:[]);});assert.deepEqual(await r.create(input,iid),row);assert.deepEqual(await r.create(input,iid),row);assert.equal(writes,1);});
test('C2 rechaza edición obsoleta y no cambia contacto',async()=>{const r=repo(async(url,req)=>{assert.equal(req.method,'PATCH');assert.equal(new URL(url).searchParams.get('actualizado_en'),'eq.'+stamp);return Response.json({code:'PGRST116'},{status:406});});await assert.rejects(r.update(row,input),/no se confirmaron/i);await assert.rejects(r.update(row,{...input,contacto_id:iid}),/inmutable/);});
test('respaldo valida relaciones, IDs únicos, campos inesperados y estados',()=>{assert.deepEqual(validarSnapshot(snap),snap);for(const v of [{...snap,contactos:[]},{...snap,contactos:[c,c]},{...snap,contactos:[{...c,propietario_id:cid}]},{...snap,interacciones:[{...row,fecha_proxima_accion:'2026-02-30'}]}])assert.throws(()=>validarSnapshot(v));});
test('respaldo cifrado real, sal aleatoria, contraseña errónea y alteración',async()=>{const pass='synthetic-qa-pass-2026',a=await cifrar(snap,pass),b=await cifrar(snap,pass);assert.notEqual(a,b);assert.ok(!a.includes(c.nombre));assert.deepEqual(await descifrar(a,pass),snap);await assert.rejects(descifrar(a,'incorrecta-1234'));const tam=JSON.parse(a);tam.data=(tam.data[0]==='A'?'B':'A')+tam.data.slice(1);await assert.rejects(descifrar(JSON.stringify(tam),pass));});
test('CSV protege fórmulas y conserva comillas, salto y UTF-8',()=>{const out=csv([{n:' =HYPERLINK("x")',m:'línea,\n"2"'}],['n','m']);assert.ok(out.includes("' =HYPERLINK"));assert.ok(out.includes('línea,\n""2""'));assert.ok(out.startsWith('\uFEFF'));});
test('snapshot usa doble lectura y rechaza cambios en datos',async()=>{let calls=0;const r=repo(async url=>{calls++;const isC=new URL(url).pathname.endsWith('/contacto');return Response.json(isC?[c]:[calls>3?{...row,resumen:'distinto'}:row],{headers:{'Content-Range':'0-0/1'}});});await assert.rejects(r.snapshot(),/cambiaron/);assert.equal(calls,4);});
test('SQL de recuperación no concatena texto del usuario y termina en rollback',()=>{const s=sqlEnsayo({...snap,contactos:[{...c,nombre:"QA '); DROP TABLE contacto; --"}]});assert.ok(s.includes('LOCK TABLE'));assert.ok(s.includes('Base no vacía'));assert.ok(!s.includes('DROP TABLE'));assert.ok(s.trim().endsWith('ROLLBACK;'));assert.ok(!s.includes('COMMIT;'));});

test('FALL: UUID equivalentes no eluden detección de duplicados y fecha imposible no se normaliza',()=>{
 assert.throws(()=>validarSnapshot({...snap,contactos:[c,{...c,id:c.id.toUpperCase()}]}),/duplicado/);
 assert.throws(()=>validarSnapshot({...snap,contactos:[{...c,creado_en:'2026-02-30T00:00:00Z'}]}),/Fecha/);
 const normalized=validarSnapshot({...snap,contactos:[{...c,id:c.id.toUpperCase()}],interacciones:[{...row,contacto_id:cid.toUpperCase()}]});
 assert.equal(normalized.contactos[0].id,cid);assert.equal(normalized.interacciones[0].contacto_id,cid);
 assert.equal(validarSnapshot({...snap,contactos:[{...c,actualizado_en:'2026-12-01T00:00:00.123456+00:00'}]}).contactos[0].actualizado_en,'2026-12-01T00:00:00.123456+00:00');
});
test('snapshot estable recupera ambas entidades y conserva relaciones',async()=>{
 let calls=0;const r=repo(async url=>{calls++;return Response.json(new URL(url).pathname.endsWith('/contacto')?[c]:[row],{headers:{'Content-Range':'0-0/1'}});});
 const result=await r.snapshot();assert.equal(calls,4);assert.deepEqual(result.contactos,[c]);assert.deepEqual(result.interacciones,[row]);assert.equal(result.formato,'crm-activos-v1');
});
test('ensayo compara el contenido y propietario, congela lista privada y no confirma cambios',()=>{
 const sql=sqlEnsayo(snap);assert.ok(sql.includes('LOCK TABLE crm_private.usuario_autorizado IN SHARE MODE'));assert.equal((sql.match(/ EXCEPT SELECT /g)||[]).length,2);assert.ok(sql.includes('propietario_id IS DISTINCT FROM owner_id'));assert.ok(sql.trim().endsWith('ROLLBACK;'));
});
