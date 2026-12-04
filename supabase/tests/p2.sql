\set ON_ERROR_STOP on
-- Base descartable; no conectar este script a Supabase alojado.
CREATE SCHEMA qa;
GRANT USAGE ON SCHEMA qa TO anon,authenticated;
CREATE FUNCTION qa.ok(cond boolean, nombre text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF cond IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL: %',nombre; END IF; RAISE NOTICE 'PASS: %',nombre; END $$;
CREATE FUNCTION qa.denied(q text, code text, nombre text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE got text;
BEGIN
 BEGIN EXECUTE q; EXCEPTION WHEN OTHERS THEN GET STACKED DIAGNOSTICS got=RETURNED_SQLSTATE; END;
 PERFORM qa.ok(got=code,nombre||' ('||coalesce(got,'sin error')||')');
END $$;
-- Fixtures sin datos reales; terceros autorizado y excluido para probar defensa en profundidad.
INSERT INTO auth.users VALUES ('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002'),('10000000-0000-4000-8000-000000000003');
INSERT INTO crm_private.usuario_autorizado(usuario_id) VALUES ('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000003');
INSERT INTO public.contacto(id,propietario_id,nombre) VALUES
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Cliente QA'),
 ('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000003','Otro QA');
SELECT qa.ok((SELECT count(*)=5 FROM pg_class WHERE oid IN ('public.servicio'::regclass,'public.cotizacion'::regclass,'public.cotizacion_linea'::regclass,'crm_private.cot_folio'::regclass,'crm_private.cot_operacion'::regclass) AND relrowsecurity),'RLS cinco tablas');
SELECT qa.ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.crm_cotizaciones_mutar(uuid,text,jsonb)'::regprocedure),'RPC público invoker');
SELECT qa.ok(NOT has_function_privilege('anon','public.crm_cotizaciones_mutar(uuid,text,jsonb)','EXECUTE'),'anon sin RPC');
SELECT qa.ok(NOT has_table_privilege('authenticated','public.cotizacion','INSERT,UPDATE,DELETE') AND NOT has_table_privilege('authenticated','public.servicio','INSERT,UPDATE,DELETE') AND NOT has_table_privilege('authenticated','public.cotizacion_linea','INSERT,UPDATE,DELETE'),'sin DML directo');
SET ROLE anon;
SELECT qa.denied('SELECT * FROM public.cotizacion','42501','anon sin SELECT');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'servicio.crear','{}')$q$,'42501','anon RPC denegado');
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
SELECT public.crm_cotizaciones_mutar('30000000-0000-4000-8000-000000000001','servicio.crear','{"id":"40000000-0000-4000-8000-000000000001","nombre":"Web QA","descripcion":"Cinco bloques","precio_base_centavos":null,"activo":true}') AS servicio \gset
SELECT qa.ok((SELECT count(*)=1 AND max(precio_base_centavos) IS NULL FROM public.servicio),'precio base NULL');
SELECT qa.ok(public.crm_cotizaciones_mutar('30000000-0000-4000-8000-000000000001','servicio.crear','{"activo":true,"precio_base_centavos":null,"descripcion":"Cinco bloques","nombre":"Web QA","id":"40000000-0000-4000-8000-000000000001"}')=:'servicio'::jsonb,'reintento idempotente');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar('30000000-0000-4000-8000-000000000001','servicio.crear','{}')$q$,'23505','colisión idempotencia');
SELECT qa.denied($q$UPDATE public.servicio SET activo=false$q$,'42501','DML servicio denegado');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'servicio.crear','{"id":"40000000-0000-4000-8000-000000000002","nombre":"Web","descripcion":"","precio_base_centavos":1.5,"activo":true}')$q$,'22023','precio fraccional rechazado');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'servicio.crear','{"id":"40000000-0000-4000-8000-000000000002","nombre":"Web","descripcion":"","precio_base_centavos":"10","activo":true}')$q$,'22023','precio cadena rechazado');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'servicio.crear','{"id":"40000000-0000-4000-8000-000000000002","nombre":"Web","descripcion":"","precio_base_centavos":10,"activo":true,"propietario_id":"10000000-0000-4000-8000-000000000003"}')$q$,'22023','propietario forjado rechazado');
SELECT public.crm_cotizaciones_mutar('30000000-0000-4000-8000-000000000002','cotizacion.crear','{"id":"50000000-0000-4000-8000-000000000001","contacto_id":"20000000-0000-4000-8000-000000000001","vigencia":"2028-02-29","notas":"QA","lineas":[{"servicio_id":"40000000-0000-4000-8000-000000000001","descripcion":"Web original","cantidad":3,"precio_unitario_centavos":29}]}') AS q1 \gset
SELECT qa.ok((SELECT total_centavos=87 AND numero='COT-000001' AND cliente_nombre='Cliente QA' AND revision=1 FROM public.cotizacion),'total exacto, cliente servidor, folio inicial');
SELECT qa.ok((SELECT count(*)=1 FROM public.cotizacion_linea),'línea creada');
SELECT qa.ok(public.crm_cotizaciones_mutar('30000000-0000-4000-8000-000000000002','cotizacion.crear','{"id":"50000000-0000-4000-8000-000000000001","contacto_id":"20000000-0000-4000-8000-000000000001","vigencia":"2028-02-29","notas":"QA","lineas":[{"servicio_id":"40000000-0000-4000-8000-000000000001","descripcion":"Web original","cantidad":3,"precio_unitario_centavos":29}]}')=:'q1'::jsonb,'reintento cotización no duplica');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'cotizacion.crear','{"id":"50000000-0000-4000-8000-000000000002","contacto_id":"20000000-0000-4000-8000-000000000001","vigencia":"2028-02-29","notas":"","lineas":[],"total_centavos":1}')$q$,'22023','total forjado rechazado');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'cotizacion.crear','{"id":"50000000-0000-4000-8000-000000000002","contacto_id":"20000000-0000-4000-8000-000000000003","vigencia":"2028-02-29","notas":"","lineas":[{"servicio_id":"40000000-0000-4000-8000-000000000001","descripcion":"QA","cantidad":1,"precio_unitario_centavos":1}]}')$q$,'22023','contacto ajeno rechazado');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'cotizacion.crear','{"id":"50000000-0000-4000-8000-000000000002","contacto_id":"20000000-0000-4000-8000-000000000001","vigencia":"2027-02-29","notas":"","lineas":[{"servicio_id":"40000000-0000-4000-8000-000000000001","descripcion":"QA","cantidad":1,"precio_unitario_centavos":1}]}')$q$,'22023','fecha imposible');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'cotizacion.crear','{"id":"50000000-0000-4000-8000-000000000002","contacto_id":"20000000-0000-4000-8000-000000000001","vigencia":"2028-02-29","notas":"","lineas":[{"servicio_id":"40000000-0000-4000-8000-000000000001","descripcion":"QA","cantidad":2,"precio_unitario_centavos":9999999999}]}')$q$,'22023','desbordamiento total');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'cotizacion.crear','{"id":"50000000-0000-4000-8000-000000000002","contacto_id":"20000000-0000-4000-8000-000000000001","vigencia":"2028-02-29","notas":"","lineas":[{"servicio_id":"40000000-0000-4000-8000-000000000001","descripcion":"QA","cantidad":1,"precio_unitario_centavos":1},{"servicio_id":"40000000-0000-4000-8000-000000000003","descripcion":"No existe","cantidad":1,"precio_unitario_centavos":1}]}')$q$,'22023','falla segunda línea sin escritura parcial');
SELECT qa.ok((SELECT count(*)=1 FROM public.cotizacion) AND (SELECT count(*)=1 FROM public.cotizacion_linea),'sin parcial tras rechazo');
SELECT qa.denied($q$UPDATE public.cotizacion SET total_centavos=1$q$,'42501','DML total denegado');
SELECT qa.denied($q$DELETE FROM public.cotizacion_linea$q$,'42501','DELETE directo denegado');
SELECT qa.denied($q$INSERT INTO public.cotizacion_linea DEFAULT VALUES$q$,'42501','INSERT directo denegado');
SELECT public.crm_cotizaciones_mutar('30000000-0000-4000-8000-000000000003','cotizacion.editar','{"id":"50000000-0000-4000-8000-000000000001","revision":1,"contacto_id":"20000000-0000-4000-8000-000000000001","vigencia":"2028-02-29","notas":"Editada","lineas":[{"servicio_id":"40000000-0000-4000-8000-000000000001","descripcion":"Web editada","cantidad":2,"precio_unitario_centavos":125}]}') AS editada \gset
SELECT qa.ok((SELECT revision=2 AND total_centavos=250 AND numero='COT-000001' FROM public.cotizacion) AND (SELECT count(*)=1 AND max(descripcion)='Web editada' FROM public.cotizacion_linea),'edición CAS y reemplazo lógico');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'cotizacion.estado','{"id":"50000000-0000-4000-8000-000000000001","revision":1,"estado":"enviada"}')$q$,'40001','revisión obsoleta');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'cotizacion.estado','{"id":"50000000-0000-4000-8000-000000000001","revision":2,"estado":"aceptada"}')$q$,'22023','salto de estado denegado');
SELECT public.crm_cotizaciones_mutar('30000000-0000-4000-8000-000000000004','cotizacion.estado','{"id":"50000000-0000-4000-8000-000000000001","revision":2,"estado":"enviada"}');
SELECT public.crm_cotizaciones_mutar('30000000-0000-4000-8000-000000000005','servicio.editar','{"id":"40000000-0000-4000-8000-000000000001","revision":1,"nombre":"Web modificada","descripcion":"","precio_base_centavos":999,"activo":false}');
SELECT qa.ok((SELECT estado='enviada' AND revision=3 AND total_centavos=250 FROM public.cotizacion) AND (SELECT descripcion='Web editada' AND precio_unitario_centavos=125 FROM public.cotizacion_linea),'snapshot emitido inmutable tras cambio catálogo');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'cotizacion.editar','{"id":"50000000-0000-4000-8000-000000000001","revision":3,"contacto_id":"20000000-0000-4000-8000-000000000001","vigencia":"2028-02-29","notas":"","lineas":[]}')$q$,'22023','edición emitida denegada');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'cotizacion.archivar','{"id":"50000000-0000-4000-8000-000000000001","revision":3}')$q$,'22023','archivo emitida denegado');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'cotizacion.crear','{"id":"50000000-0000-4000-8000-000000000002","contacto_id":"20000000-0000-4000-8000-000000000001","vigencia":"2028-02-29","notas":"","lineas":[{"servicio_id":"40000000-0000-4000-8000-000000000001","descripcion":"QA","cantidad":1,"precio_unitario_centavos":1}]}')$q$,'22023','servicio inactivo rechazado');
SELECT public.crm_cotizaciones_mutar('30000000-0000-4000-8000-000000000006','cotizacion.estado','{"id":"50000000-0000-4000-8000-000000000001","revision":3,"estado":"aceptada"}');
SELECT qa.ok((SELECT estado='aceptada' AND revision=4 FROM public.cotizacion),'aceptación');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'cotizacion.estado','{"id":"50000000-0000-4000-8000-000000000001","revision":4,"estado":"borrador"}')$q$,'22023','reapertura denegada');
SELECT qa.ok(public.crm_cotizaciones_mutar('30000000-0000-4000-8000-000000000003','cotizacion.editar','{"id":"50000000-0000-4000-8000-000000000001","revision":1,"contacto_id":"20000000-0000-4000-8000-000000000001","vigencia":"2028-02-29","notas":"Editada","lineas":[{"servicio_id":"40000000-0000-4000-8000-000000000001","descripcion":"Web editada","cantidad":2,"precio_unitario_centavos":125}]}')=:'editada'::jsonb,'recibo histórico tras revisión nueva');
SELECT public.crm_cotizaciones_mutar('30000000-0000-4000-8000-000000000007','servicio.editar','{"id":"40000000-0000-4000-8000-000000000001","revision":2,"nombre":"Web activa","descripcion":"","precio_base_centavos":0,"activo":true}');
SELECT qa.ok((SELECT precio_base_centavos=0 FROM public.servicio),'cero explícito');
-- Fuerza fallo después de incrementar el contador (PK existente).
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'cotizacion.crear','{"id":"50000000-0000-4000-8000-000000000001","contacto_id":"20000000-0000-4000-8000-000000000001","vigencia":"2028-02-29","notas":"","lineas":[{"servicio_id":"40000000-0000-4000-8000-000000000001","descripcion":"QA","cantidad":1,"precio_unitario_centavos":0}]}')$q$,'23505','rollback después de asignar folio');
SELECT public.crm_cotizaciones_mutar('30000000-0000-4000-8000-000000000008','cotizacion.crear','{"id":"50000000-0000-4000-8000-000000000002","contacto_id":"20000000-0000-4000-8000-000000000001","vigencia":"2028-02-29","notas":"","lineas":[{"servicio_id":"40000000-0000-4000-8000-000000000001","descripcion":"QA","cantidad":1,"precio_unitario_centavos":0}]}');
SELECT qa.ok((SELECT numero='COT-000002' FROM public.cotizacion WHERE id='50000000-0000-4000-8000-000000000002'),'folio sin hueco tras rollback');
SELECT public.crm_cotizaciones_mutar('30000000-0000-4000-8000-000000000009','cotizacion.archivar','{"id":"50000000-0000-4000-8000-000000000002","revision":1}');
SELECT qa.ok((SELECT count(*)=1 FROM public.cotizacion) AND (SELECT count(*)=1 FROM public.cotizacion_linea),'archivo lógico oculto en RLS');
SELECT qa.denied('SELECT * FROM crm_private.cot_operacion','42501','libro privado');
SELECT qa.denied('SELECT * FROM crm_private.cot_folio','42501','contador privado');
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
SELECT qa.ok((SELECT count(*)=0 FROM public.servicio) AND (SELECT count(*)=0 FROM public.cotizacion) AND (SELECT count(*)=0 FROM public.cotizacion_linea),'identidad excluida sin lecturas');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'servicio.crear','{}')$q$,'42501','excluida RPC denegado');
SELECT qa.denied($q$SELECT crm_private.cot_mutar('30000000-0000-4000-8000-000000000002','cotizacion.crear','{}')$q$,'42501','excluida función privada denegada');
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',false);
SELECT qa.ok((SELECT count(*)=0 FROM public.servicio) AND (SELECT count(*)=0 FROM public.cotizacion) AND (SELECT count(*)=0 FROM public.cotizacion_linea),'otro autorizado aislado');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'cotizacion.estado','{"id":"50000000-0000-4000-8000-000000000001","revision":4,"estado":"rechazada"}')$q$,'40001','otro autorizado no modifica');
SELECT qa.denied($q$SELECT public.crm_cotizaciones_mutar(gen_random_uuid(),'cotizacion.crear','{"id":"50000000-0000-4000-8000-000000000003","contacto_id":"20000000-0000-4000-8000-000000000003","vigencia":"2028-02-29","notas":"","lineas":[{"servicio_id":"40000000-0000-4000-8000-000000000001","descripcion":"QA","cantidad":1,"precio_unitario_centavos":1}]}')$q$,'22023','servicio ajeno rechazado');
RESET ROLE;
SELECT qa.ok((SELECT count(*)=2 FROM public.cotizacion) AND (SELECT count(*)=3 FROM public.cotizacion_linea) AND (SELECT count(*)=2 FROM public.cotizacion_linea WHERE eliminado_en IS NOT NULL),'historial físico preservado');
SELECT qa.ok((SELECT ultimo=2 FROM crm_private.cot_folio WHERE propietario_id='10000000-0000-4000-8000-000000000001') AND (SELECT count(*)=9 FROM crm_private.cot_operacion),'contador y recibos exactos');
SELECT qa.denied($q$INSERT INTO public.cotizacion(id,propietario_id,contacto_id,cliente_nombre,folio,numero,total_centavos,vigencia,notas) VALUES(gen_random_uuid(),'10000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','QA',1,'COT-000001',1,'2028-02-29','')$q$,'23503','FK de propiedad contacto incluso administrador');
