-- P2: candidato de migración. No aplicar a un proyecto alojado hasta autorización y QA.
-- Dependencia: 20261125_crm_fase1_acceso_cerrado.sql. PostgreSQL >= 17.
BEGIN;
-- FK compuesta: garantiza la propiedad del contacto también a nivel relacional.
CREATE UNIQUE INDEX crm_contacto_id_propietario_uq ON public.contacto(id, propietario_id);
CREATE TABLE public.servicio (
 id uuid PRIMARY KEY,
 propietario_id uuid NOT NULL REFERENCES auth.users(id),
 nombre text NOT NULL CHECK (char_length(btrim(nombre)) BETWEEN 1 AND 200),
 descripcion text NOT NULL CHECK (char_length(descripcion)<=3000),
 precio_base_centavos bigint CHECK (precio_base_centavos BETWEEN 0 AND 9999999999),
 activo boolean NOT NULL DEFAULT true,
 revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
 creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
 actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
 eliminado_en timestamptz,
 UNIQUE(id,propietario_id)
);
CREATE TABLE public.cotizacion (
 id uuid PRIMARY KEY,
 propietario_id uuid NOT NULL REFERENCES auth.users(id),
 contacto_id uuid NOT NULL,
 cliente_nombre text NOT NULL CHECK (char_length(btrim(cliente_nombre)) BETWEEN 1 AND 200),
 folio bigint NOT NULL CHECK (folio BETWEEN 1 AND 9999999999),
 numero text NOT NULL CHECK (numero='COT-'||lpad(folio::text,greatest(6,length(folio::text)),'0')),
 estado text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','enviada','aceptada','rechazada')),
 moneda text NOT NULL DEFAULT 'MXN' CHECK (moneda='MXN'),
 total_centavos bigint NOT NULL CHECK (total_centavos BETWEEN 0 AND 9999999999),
 vigencia date NOT NULL CHECK (vigencia BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'),
 notas text NOT NULL CHECK (char_length(notas)<=3000),
 revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
 creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
 actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
 eliminado_en timestamptz,
 CHECK (eliminado_en IS NULL OR estado='borrador'),
 UNIQUE(id,propietario_id), UNIQUE(propietario_id,folio), UNIQUE(propietario_id,numero),
 FOREIGN KEY(contacto_id,propietario_id) REFERENCES public.contacto(id,propietario_id)
);
CREATE TABLE public.cotizacion_linea (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 propietario_id uuid NOT NULL REFERENCES auth.users(id),
 cotizacion_id uuid NOT NULL,
 servicio_id uuid NOT NULL,
 posicion integer NOT NULL CHECK (posicion BETWEEN 1 AND 50),
 descripcion text NOT NULL CHECK (char_length(btrim(descripcion)) BETWEEN 1 AND 3201),
 cantidad integer NOT NULL CHECK (cantidad BETWEEN 1 AND 1000),
 precio_unitario_centavos bigint NOT NULL CHECK (precio_unitario_centavos BETWEEN 0 AND 9999999999),
 CHECK (cantidad*precio_unitario_centavos<=9999999999),
 creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
 actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
 eliminado_en timestamptz,
 FOREIGN KEY(cotizacion_id,propietario_id) REFERENCES public.cotizacion(id,propietario_id),
 FOREIGN KEY(servicio_id,propietario_id) REFERENCES public.servicio(id,propietario_id)
);
CREATE UNIQUE INDEX cot_linea_pos_activa_uq ON public.cotizacion_linea(cotizacion_id,posicion) WHERE eliminado_en IS NULL;
CREATE INDEX servicio_owner_idx ON public.servicio(propietario_id,id) WHERE eliminado_en IS NULL;
CREATE INDEX cot_owner_idx ON public.cotizacion(propietario_id,id) WHERE eliminado_en IS NULL;
CREATE INDEX cot_contacto_fk_idx ON public.cotizacion(contacto_id,propietario_id);
CREATE INDEX cot_linea_parent_fk_idx ON public.cotizacion_linea(cotizacion_id,propietario_id);
CREATE INDEX cot_linea_servicio_fk_idx ON public.cotizacion_linea(servicio_id,propietario_id);
CREATE TABLE crm_private.cot_folio (
 propietario_id uuid PRIMARY KEY REFERENCES auth.users(id),
 ultimo bigint NOT NULL CHECK (ultimo BETWEEN 1 AND 9999999999)
);
-- Libro mínimo de operaciones: no duplica nombres, conceptos ni datos comerciales.
CREATE TABLE crm_private.cot_operacion (
 propietario_id uuid NOT NULL REFERENCES auth.users(id),
 operacion_id uuid NOT NULL,
 huella bytea NOT NULL CHECK (octet_length(huella)=32),
 recibo jsonb NOT NULL,
 creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(propietario_id,operacion_id)
);
ALTER TABLE public.servicio ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cotizacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cotizacion_linea ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_private.cot_folio ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_private.cot_operacion ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.servicio,public.cotizacion,public.cotizacion_linea,crm_private.cot_folio,crm_private.cot_operacion FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.servicio,public.cotizacion,public.cotizacion_linea TO authenticated;
CREATE POLICY servicio_read ON public.servicio FOR SELECT TO authenticated
 USING ((SELECT crm_private.acceso_permitido()) AND propietario_id=(SELECT auth.uid()) AND eliminado_en IS NULL);
CREATE POLICY cot_read ON public.cotizacion FOR SELECT TO authenticated
 USING ((SELECT crm_private.acceso_permitido()) AND propietario_id=(SELECT auth.uid()) AND eliminado_en IS NULL);
CREATE POLICY cot_line_read ON public.cotizacion_linea FOR SELECT TO authenticated
 USING ((SELECT crm_private.acceso_permitido()) AND propietario_id=(SELECT auth.uid()) AND eliminado_en IS NULL
 AND EXISTS (SELECT 1 FROM public.cotizacion c WHERE c.id=cotizacion_id AND c.propietario_id=(SELECT auth.uid()) AND c.eliminado_en IS NULL));
-- Helpers privados: sin SQL dinámico ni dependencia del search_path del llamante.
CREATE FUNCTION crm_private.cot_campos(p jsonb, campos text[]) RETURNS void
 LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
BEGIN
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Objeto inválido' USING ERRCODE='22023'; END IF;
 IF NOT (p ?& campos) OR (SELECT count(*) FROM jsonb_object_keys(p))<>cardinality(campos) THEN RAISE EXCEPTION 'Campos inválidos' USING ERRCODE='22023'; END IF;
END; $$;
CREATE FUNCTION crm_private.cot_texto(p jsonb, limite integer, requerido boolean) RETURNS text
 LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE v text;
BEGIN
 IF jsonb_typeof(p) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Texto inválido' USING ERRCODE='22023'; END IF;
 v:=btrim(p #>> '{}');
 IF char_length(v)>limite OR (requerido AND v ~ '^[[:space:]]*$') THEN RAISE EXCEPTION 'Longitud inválida' USING ERRCODE='22023'; END IF;
 RETURN v;
END; $$;
CREATE FUNCTION crm_private.cot_uuid(p jsonb) RETURNS uuid
 LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE v text;
BEGIN
 IF jsonb_typeof(p) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'UUID inválido' USING ERRCODE='22023'; END IF;
 v:=p #>> '{}';
 IF v !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'UUID inválido' USING ERRCODE='22023'; END IF;
 RETURN v::uuid;
END; $$;
CREATE FUNCTION crm_private.cot_entero(p jsonb, minimo bigint, maximo bigint) RETURNS bigint
 LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE v numeric;
BEGIN
 IF jsonb_typeof(p) IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'Número inválido' USING ERRCODE='22023'; END IF;
 v:=(p #>> '{}')::numeric;
 IF v<>trunc(v) OR v<minimo OR v>maximo THEN RAISE EXCEPTION 'Número fuera de rango' USING ERRCODE='22023'; END IF;
 RETURN v::bigint;
END; $$;
CREATE FUNCTION crm_private.cot_fecha(p jsonb) RETURNS date
 LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE v text; f date;
BEGIN
 IF jsonb_typeof(p) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Fecha inválida' USING ERRCODE='22023'; END IF;
 v:=p #>> '{}';
 IF v !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR left(v,4)='0000' THEN RAISE EXCEPTION 'Fecha inválida' USING ERRCODE='22023'; END IF;
 BEGIN f:=v::date; EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format THEN RAISE EXCEPTION 'Fecha inválida' USING ERRCODE='22023'; END;
 RETURN f;
END; $$;
REVOKE ALL ON FUNCTION crm_private.cot_campos(jsonb,text[]),crm_private.cot_texto(jsonb,integer,boolean),crm_private.cot_uuid(jsonb),crm_private.cot_entero(jsonb,bigint,bigint),crm_private.cot_fecha(jsonb) FROM PUBLIC,anon,authenticated;

-- Escritura privilegiada únicamente en schema no expuesto.
-- Necesaria para impedir DML directo y preservar atomicidad, CAS, totales y estados.
-- La identidad proviene de auth.uid(), jamás del JSON. El bloqueo de autorización
-- serializa por propietario e impide revocar su autorización durante la transacción.
CREATE FUNCTION crm_private.cot_mutar(p_operacion uuid,p_accion text,p_datos jsonb) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 u uuid:=auth.uid(); h bytea; viejo crm_private.cot_operacion%ROWTYPE;
 sid uuid; qid uuid; cid uuid; rev integer; precio bigint; cantidad integer;
 svc public.servicio%ROWTYPE; cot public.cotizacion%ROWTYPE;
 nom text; des text; cliente text; v_notas text; vig date; destino text; v_activo boolean;
 linea jsonb; lineas jsonb:='[]'::jsonb; total bigint:=0; pos integer:=0; f bigint;
 ahora timestamptz; recibo jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM crm_private.usuario_autorizado a WHERE a.usuario_id=u FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501'; END IF;
 IF p_operacion IS NULL OR p_accion IS NULL OR p_accion NOT IN ('servicio.crear','servicio.editar','cotizacion.crear','cotizacion.editar','cotizacion.estado','cotizacion.archivar')
 OR jsonb_typeof(p_datos) IS DISTINCT FROM 'object' OR octet_length(p_datos::text)>2097152 THEN
  RAISE EXCEPTION 'Operación inválida' USING ERRCODE='22023';
 END IF;
 h:=sha256(convert_to(jsonb_build_array(p_accion,p_datos)::text,'UTF8'));
 SELECT * INTO viejo FROM crm_private.cot_operacion o WHERE o.propietario_id=u AND o.operacion_id=p_operacion;
 IF FOUND THEN
  IF viejo.huella<>h THEN RAISE EXCEPTION 'Identificador de operación reutilizado con datos distintos' USING ERRCODE='23505'; END IF;
  RETURN viejo.recibo;
 END IF;
 ahora:=clock_timestamp();
 IF p_accion IN ('servicio.crear','servicio.editar') THEN
  IF p_accion='servicio.crear' THEN PERFORM crm_private.cot_campos(p_datos,ARRAY['id','nombre','descripcion','precio_base_centavos','activo']);
  ELSE PERFORM crm_private.cot_campos(p_datos,ARRAY['id','nombre','descripcion','precio_base_centavos','activo','revision']); END IF;
  sid:=crm_private.cot_uuid(p_datos->'id');
  nom:=crm_private.cot_texto(p_datos->'nombre',200,true);
  des:=crm_private.cot_texto(p_datos->'descripcion',3000,false);
  IF p_datos->'precio_base_centavos'='null'::jsonb THEN precio:=NULL;
  ELSE precio:=crm_private.cot_entero(p_datos->'precio_base_centavos',0,9999999999); END IF;
  IF jsonb_typeof(p_datos->'activo') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Disponibilidad inválida' USING ERRCODE='22023'; END IF;
  v_activo:=(p_datos->>'activo')::boolean;
  IF p_accion='servicio.crear' THEN
   INSERT INTO public.servicio(id,propietario_id,nombre,descripcion,precio_base_centavos,activo,creado_en,actualizado_en)
    VALUES(sid,u,nom,des,precio,v_activo,ahora,ahora) RETURNING * INTO svc;
  ELSE
   rev:=crm_private.cot_entero(p_datos->'revision',1,2147483647);
   UPDATE public.servicio s SET nombre=nom,descripcion=des,precio_base_centavos=precio,activo=v_activo,revision=s.revision+1,actualizado_en=ahora
    WHERE s.id=sid AND s.propietario_id=u AND s.revision=rev AND s.eliminado_en IS NULL RETURNING * INTO svc;
   IF NOT FOUND THEN RAISE EXCEPTION 'Servicio no disponible o revisión obsoleta' USING ERRCODE='40001'; END IF;
  END IF;
  recibo:=jsonb_build_object('operacion_id',p_operacion,'accion',p_accion,'id',svc.id,'revision',svc.revision);
 ELSE
  IF p_accion='cotizacion.crear' THEN PERFORM crm_private.cot_campos(p_datos,ARRAY['id','contacto_id','vigencia','notas','lineas']);
  ELSIF p_accion='cotizacion.editar' THEN PERFORM crm_private.cot_campos(p_datos,ARRAY['id','contacto_id','vigencia','notas','lineas','revision']);
  ELSIF p_accion='cotizacion.estado' THEN PERFORM crm_private.cot_campos(p_datos,ARRAY['id','revision','estado']);
  ELSE PERFORM crm_private.cot_campos(p_datos,ARRAY['id','revision']); END IF;
  qid:=crm_private.cot_uuid(p_datos->'id');
  IF p_accion<>'cotizacion.crear' THEN
   rev:=crm_private.cot_entero(p_datos->'revision',1,2147483647);
   SELECT * INTO cot FROM public.cotizacion c WHERE c.id=qid AND c.propietario_id=u AND c.eliminado_en IS NULL AND c.revision=rev FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Cotización no disponible o revisión obsoleta' USING ERRCODE='40001'; END IF;
  END IF;
  IF p_accion IN ('cotizacion.crear','cotizacion.editar') THEN
   IF p_accion='cotizacion.editar' AND cot.estado<>'borrador' THEN RAISE EXCEPTION 'Cotización emitida inmutable' USING ERRCODE='22023'; END IF;
   cid:=crm_private.cot_uuid(p_datos->'contacto_id');
   SELECT c.nombre INTO cliente FROM public.contacto c WHERE c.id=cid AND c.propietario_id=u AND c.eliminado_en IS NULL FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Contacto no disponible' USING ERRCODE='22023'; END IF;
   vig:=crm_private.cot_fecha(p_datos->'vigencia'); v_notas:=crm_private.cot_texto(p_datos->'notas',3000,false);
   IF jsonb_typeof(p_datos->'lineas') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Conceptos inválidos' USING ERRCODE='22023'; END IF;
   IF jsonb_array_length(p_datos->'lineas') NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'Cantidad de conceptos inválida' USING ERRCODE='22023'; END IF;
   FOR linea IN SELECT value FROM jsonb_array_elements(p_datos->'lineas') LOOP
    PERFORM crm_private.cot_campos(linea,ARRAY['servicio_id','descripcion','cantidad','precio_unitario_centavos']);
    sid:=crm_private.cot_uuid(linea->'servicio_id');
    PERFORM 1 FROM public.servicio s WHERE s.id=sid AND s.propietario_id=u AND s.activo AND s.eliminado_en IS NULL FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Servicio no disponible' USING ERRCODE='22023'; END IF;
    des:=crm_private.cot_texto(linea->'descripcion',3201,true);
    cantidad:=crm_private.cot_entero(linea->'cantidad',1,1000);
    precio:=crm_private.cot_entero(linea->'precio_unitario_centavos',0,9999999999);
    total:=total+cantidad*precio;
    IF total>9999999999 THEN RAISE EXCEPTION 'Total fuera de rango' USING ERRCODE='22023'; END IF;
    lineas:=lineas||jsonb_build_array(jsonb_build_object('servicio_id',sid,'descripcion',des,'cantidad',cantidad,'precio_unitario_centavos',precio));
   END LOOP;
   IF p_accion='cotizacion.crear' THEN
    INSERT INTO crm_private.cot_folio AS contador(propietario_id,ultimo) VALUES(u,1)
     ON CONFLICT(propietario_id) DO UPDATE SET ultimo=contador.ultimo+1 RETURNING ultimo INTO f;
    INSERT INTO public.cotizacion(id,propietario_id,contacto_id,cliente_nombre,folio,numero,total_centavos,vigencia,notas,creado_en,actualizado_en)
     VALUES(qid,u,cid,cliente,f,'COT-'||lpad(f::text,greatest(6,length(f::text)),'0'),total,vig,v_notas,ahora,ahora) RETURNING * INTO cot;
   ELSE
    UPDATE public.cotizacion c SET contacto_id=cid,cliente_nombre=cliente,total_centavos=total,vigencia=vig,notas=v_notas,revision=c.revision+1,actualizado_en=ahora
     WHERE c.id=qid AND c.propietario_id=u RETURNING * INTO cot;
    UPDATE public.cotizacion_linea l SET eliminado_en=ahora,actualizado_en=ahora WHERE l.cotizacion_id=qid AND l.propietario_id=u AND l.eliminado_en IS NULL;
   END IF;
   FOR linea IN SELECT value FROM jsonb_array_elements(lineas) LOOP
    pos:=pos+1;
    INSERT INTO public.cotizacion_linea(propietario_id,cotizacion_id,servicio_id,posicion,descripcion,cantidad,precio_unitario_centavos,creado_en,actualizado_en)
     VALUES(u,qid,(linea->>'servicio_id')::uuid,pos,linea->>'descripcion',(linea->>'cantidad')::integer,(linea->>'precio_unitario_centavos')::bigint,ahora,ahora);
   END LOOP;
  ELSIF p_accion='cotizacion.estado' THEN
   destino:=crm_private.cot_texto(p_datos->'estado',20,true);
   IF NOT ((cot.estado='borrador' AND destino='enviada') OR (cot.estado='enviada' AND destino IN ('aceptada','rechazada'))) THEN
    RAISE EXCEPTION 'Transición inválida' USING ERRCODE='22023';
   END IF;
   UPDATE public.cotizacion c SET estado=destino,revision=c.revision+1,actualizado_en=ahora WHERE c.id=qid AND c.propietario_id=u RETURNING * INTO cot;
  ELSE
   IF cot.estado<>'borrador' THEN RAISE EXCEPTION 'Solo se archivan borradores' USING ERRCODE='22023'; END IF;
   UPDATE public.cotizacion_linea l SET eliminado_en=ahora,actualizado_en=ahora WHERE l.cotizacion_id=qid AND l.propietario_id=u AND l.eliminado_en IS NULL;
   UPDATE public.cotizacion c SET eliminado_en=ahora,revision=c.revision+1,actualizado_en=ahora WHERE c.id=qid AND c.propietario_id=u RETURNING * INTO cot;
  END IF;
  recibo:=jsonb_build_object('operacion_id',p_operacion,'accion',p_accion,'id',cot.id,'revision',cot.revision,'numero',cot.numero,'estado',cot.estado,'archivada',cot.eliminado_en IS NOT NULL,'total_centavos',cot.total_centavos);
 END IF;
 INSERT INTO crm_private.cot_operacion(propietario_id,operacion_id,huella,recibo) VALUES(u,p_operacion,h,recibo);
 RETURN recibo;
END; $$;
REVOKE ALL ON FUNCTION crm_private.cot_mutar(uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION crm_private.cot_mutar(uuid,text,jsonb) TO authenticated;
-- Único RPC de escritura expuesto; envoltorio INVOKER sin privilegios elevados.
CREATE FUNCTION public.crm_cotizaciones_mutar(p_operacion uuid,p_accion text,p_datos jsonb) RETURNS jsonb
 LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT crm_private.cot_mutar(p_operacion,p_accion,p_datos);
$$;
REVOKE ALL ON FUNCTION public.crm_cotizaciones_mutar(uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.crm_cotizaciones_mutar(uuid,text,jsonb) TO authenticated;
COMMIT;
