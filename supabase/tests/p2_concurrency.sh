#!/usr/bin/env bash
set -euo pipefail
: "${PG_CONTAINER:?}"
psql_run() { docker exec -i "$PG_CONTAINER" psql -X -v ON_ERROR_STOP=1 -qAt -U postgres -d crm_qa "$@"; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
run_create() {
  local op="$1" id="$2" hold="$3"
  psql_run -v op="$op" -v id="$id" -v hold="$hold" <<'SQL'
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
SELECT public.crm_cotizaciones_mutar(:'op'::uuid,'cotizacion.crear',jsonb_build_object('id',:'id','contacto_id','20000000-0000-4000-8000-000000000001','vigencia','2028-02-29','notas','','lineas',jsonb_build_array(jsonb_build_object('servicio_id','40000000-0000-4000-8000-000000000001','descripcion','QA paralelo','cantidad',2,'precio_unitario_centavos',29))));
SELECT pg_sleep(:'hold'::numeric);
COMMIT;
SQL
}
run_create 60000000-0000-4000-8000-000000000001 70000000-0000-4000-8000-000000000001 1 >"$work/a" &
a=$!
run_create 60000000-0000-4000-8000-000000000002 70000000-0000-4000-8000-000000000002 0 >"$work/b" &
b=$!
wait "$a"; wait "$b"
# Dos conexiones con el mismo identificador y payload deben producir un único recibo.
run_create 60000000-0000-4000-8000-000000000003 70000000-0000-4000-8000-000000000003 1 >"$work/c" &
c=$!
run_create 60000000-0000-4000-8000-000000000003 70000000-0000-4000-8000-000000000003 0 >"$work/d" &
d=$!
wait "$c"; wait "$d"; cmp "$work/c" "$work/d"
psql_run <<'SQL'
DO $$
BEGIN
 IF (SELECT array_agg(folio ORDER BY folio) FROM public.cotizacion WHERE propietario_id='10000000-0000-4000-8000-000000000001') IS DISTINCT FROM ARRAY[1,2,3,4,5]::bigint[]
 OR (SELECT ultimo FROM crm_private.cot_folio WHERE propietario_id='10000000-0000-4000-8000-000000000001')<>5
 OR (SELECT count(*) FROM crm_private.cot_operacion)<>12
 OR (SELECT count(*) FROM public.cotizacion WHERE total_centavos=58)<>3 THEN RAISE EXCEPTION 'Fallo concurrencia'; END IF;
 RAISE NOTICE 'PASS: folios consecutivos bajo concurrencia y reintento concurrente';
END $$;
SQL
