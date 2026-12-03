# Evidencia P2 — PostgreSQL y regresión de aplicación

Fecha local 2026-12-02 (America/Mazatlan); ejecución UTC 2026-12-03. HEAD probado: `d73f57461aefd611f85636bda1e2e8aaef16d798`. PR #6 borrador, sin merge. Extractos de logs decodificados originales GitHub Actions, no copia íntegra ni certificación de producción.

- [SQL](https://github.com/PYMEDigitalMochis/CRM-Modular/actions/runs/47049068180), [job](https://github.com/PYMEDigitalMochis/CRM-Modular/actions/runs/47049068180/job/144056078341): success; PostgreSQL 17.12 efímero. Imagen postgres:17, digest observado sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9. Roles e identidades JWT simulados; sin credenciales ni datos comerciales. Instalación Fase 1 + candidato, pruebas SQL, dos conexiones independientes, pg_dump/restore en otra base efímera. Cinco tablas con huella idéntica y RLS negativa tras recuperación. No equivale a restauración Auth alojado, prueba HTTP ni respaldo funcional de la app.
- [CI núcleo](https://github.com/PYMEDigitalMochis/CRM-Modular/actions/runs/47049068160), [job](https://github.com/PYMEDigitalMochis/CRM-Modular/actions/runs/47049068160/job/144056078060): success; 73 pruebas (47 previas + 14 dominio + 12 adaptador), 0 fallos, 30 archivos sin infracciones detectadas, build PASS modo cloudflare con variables sintéticas. No despliegue.
- FALL: [47048622596](https://github.com/PYMEDigitalMochis/CRM-Modular/actions/runs/47048622596) y [47048916911](https://github.com/PYMEDigitalMochis/CRM-Modular/actions/runs/47048916911) fallaron antes de jobs. Causa identificada: contexto job.services en jobs.env no disponible según [documentación oficial](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts); corregido en d73f57461aefd611f85636bda1e2e8aaef16d798 con env por paso y CI final PASS. No fallo SQL acreditado en esos runs. CI previa [47048954661](https://github.com/PYMEDigitalMochis/CRM-Modular/actions/runs/47048954661) 73/73 PASS.
- El primer intento de persistir el resultado se detuvo por comparación de SHA main mal transcrita; relectura confirmó ambos HEAD intactos y se corrigió la guarda, sin escritura incierta.

## 52 controles SQL observados

1. RLS cinco tablas
2. RPC público invoker
3. anon sin RPC
4. sin DML directo
5. anon sin SELECT (42501)
6. anon RPC denegado (42501)
7. precio base NULL
8. reintento idempotente
9. colisión idempotencia (23505)
10. DML servicio denegado (42501)
11. precio fraccional rechazado (22023)
12. precio cadena rechazado (22023)
13. propietario forjado rechazado (22023)
14. total exacto, cliente servidor, folio inicial
15. línea creada
16. reintento cotización no duplica
17. total forjado rechazado (22023)
18. contacto ajeno rechazado (22023)
19. fecha imposible (22023)
20. desbordamiento total (22023)
21. falla segunda línea sin escritura parcial (22023)
22. sin parcial tras rechazo
23. DML total denegado (42501)
24. DELETE directo denegado (42501)
25. INSERT directo denegado (42501)
26. edición CAS y reemplazo lógico
27. revisión obsoleta (40001)
28. salto de estado denegado (22023)
29. snapshot emitido inmutable tras cambio catálogo
30. edición emitida denegada (22023)
31. archivo emitida denegado (22023)
32. servicio inactivo rechazado (22023)
33. aceptación
34. reapertura denegada (22023)
35. recibo histórico tras revisión nueva
36. cero explícito
37. rollback después de asignar folio (23505)
38. folio sin hueco tras rollback
39. archivo lógico oculto en RLS
40. libro privado (42501)
41. contador privado (42501)
42. identidad excluida sin lecturas
43. excluida RPC denegado (42501)
44. excluida función privada denegada (42501)
45. otro autorizado aislado
46. otro autorizado no modifica (40001)
47. servicio ajeno rechazado (22023)
48. historial físico preservado
49. contador y recibos exactos
50. FK de propiedad contacto incluso administrador (23503)
51. folios consecutivos bajo concurrencia y reintento concurrente
52. recuperación efímera, hash exacto de cinco tablas y RLS negativa restaurada

## Extracto CI del núcleo

```
# tests 73
# pass 73
# fail 0
OK: 30 archivos TS/TSX examinados; sin violaciones detectadas.
✓ built in 153ms
```

## Alcance pendiente
Candidato fuera de supabase/migrations; promover mediante procedimiento aprobado, verificar exposición de esquemas, asesores, permisos PostgREST y RLS/HTTP real. No aplicar todavía. P3 UI/PDF/respaldo D-011; P4 integración, publicación autorizada y Android. Cuota exacta ND. Runner estándar público gratuito según GitHub; sin servicios contratados ni gasto adicional iniciado. No repetir suites sin cambios pertinentes.
