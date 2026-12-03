#!/usr/bin/env bash
set -euo pipefail
: "${PG_CONTAINER:?}"
# Dump y recuperación exclusivamente de la base efímera de CI, no del proyecto alojado.
docker exec "$PG_CONTAINER" createdb -U postgres crm_restore
docker exec "$PG_CONTAINER" pg_dump -U postgres -Fc crm_qa | docker exec -i "$PG_CONTAINER" pg_restore -U postgres --exit-on-error -d crm_restore
fingerprint() {
 docker exec -i "$PG_CONTAINER" psql -X -qAt -v ON_ERROR_STOP=1 -U postgres -d "$1" <<'SQL'
SELECT encode(sha256(convert_to(jsonb_build_array(
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.servicio t),
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.cotizacion t),
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.cotizacion_linea t),
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY propietario_id) FROM crm_private.cot_folio t),
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY propietario_id,operacion_id) FROM crm_private.cot_operacion t)
 )::text,'UTF8')),'hex');
SQL
}
a=$(fingerprint crm_qa); b=$(fingerprint crm_restore)
[[ "$a" =~ ^[0-9a-f]{64}$ && "$a" == "$b" ]]
docker exec -i "$PG_CONTAINER" psql -X -v ON_ERROR_STOP=1 -U postgres -d crm_restore <<'SQL'
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.cotizacion) OR EXISTS(SELECT 1 FROM public.servicio) OR EXISTS(SELECT 1 FROM public.cotizacion_linea) THEN RAISE EXCEPTION 'RLS restaurada incorrecta'; END IF;
 RAISE NOTICE 'PASS: recuperación efímera, hash exacto de cinco tablas y RLS negativa restaurada';
END $$;
SQL
