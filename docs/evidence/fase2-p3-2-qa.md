# P3.2 — evidencia QA de navegación candidata
Fecha local 2026-12-03 America/Mazatlan; CI UTC 2026-12-04. HEAD funcional probado 431ac573f6e2cba55b6f1860a40ffab3d249f524. PR #6 borrador. Fase 1 estable intacta. Extractos de logs originales; no certificación de producción.
- [CI núcleo, build y Chromium](https://github.com/PYMEDigitalMochis/CRM-Modular/actions/runs/47283487009), [job](https://github.com/PYMEDigitalMochis/CRM-Modular/actions/runs/47283487009/job/144874457406): success, 85/85 tests, 34 archivos sin infracciones detectadas, TypeScript/Vite build PASS. Harness independiente del build de producción; Chrome headless con servidor localhost efímero, CDP, Auth/repositorios sintéticos y sin datos comerciales, sin excepciones JS ni peticiones externas. Se deshabilita el sandbox exclusivamente en runner CI efímero para este harness local sin credenciales; no configura Chrome del usuario, ni altera la seguridad de la app. No prueba física Android, WCAG integral, HTTP/RLS Supabase real ni despliegue.
- [SQL regresión](https://github.com/PYMEDigitalMochis/CRM-Modular/actions/runs/47283486987), job 144874457915: success, 52/52 controles PostgreSQL efímero, concurrencia y recuperación. No cambio de esquema ni migración alojada. No sumar suites como cobertura.
- [Resolución npm](https://github.com/PYMEDigitalMochis/CRM-Modular/actions/runs/47281206236): versión react-router 7.18.7 y dependencias cookie 1.1.1 y set-cookie-parser 2.7.3 MIT; npm audit --omit=dev informó 0 avisos de ejecución en ese momento. Lockfile de resolución real y npm ci posterior PASS; avisos originales en public/third-party-routing.txt. Release/licencia https://github.com/remix-run/react-router/releases/tag/react-router@7.18.7 y https://github.com/remix-run/react-router/blob/react-router%407.18.7/LICENSE.md; Data mode/useBlocker https://reactrouter.com/7.18.7/start/modes y https://reactrouter.com/7.18.7/api/hooks/useBlocker. No certificación futura de dependencias.
- FALL: 47281205833 82/82 pruebas, falso positivo de límites por importación core interna; destino relativo normalizado, restricciones mantenidas. 47282729656: parameter property incompatible con strip-only de Node; constructor explícito, 85/85 posteriores. 47283275382: lógica/límites/build PASS, Chromium no inició DevTools; arranque aislado y diagnóstico stderr; reejecución 23/23. Causa exacta del primer arranque ND (sin stderr anterior); no atribuir certeza al sandbox. Guarda SHA main mal transcrita detuvo escritura; relectura y corrección sin escritura incierta. DNS npm local bloqueado; runner estándar público resolvió. 
## 23 comprobaciones Chromium observadas
1. sesión desconocida no consulta datos
2. deep link protegido sin autenticación
3. login y retorno canónico
4. recurso inexistente neutral
5. query enumerada y búsqueda privada
6. Atrás real conserva contexto
7. volver explícito conserva contexto
8. guarda formulario PUSH
9. guarda formulario POP
10. reintento exacto, sin duplicar y bloqueo incierto
11. pérdida sesión aborta y rechaza respuesta tardía
12. nueva sesión limpia contexto
13. respaldo accesible
14. deshabilitar módulo oculta ambos destinos
15. catálogo no ejecuta API en P3.2
16. rutas inválidas neutras
17. query ajena eliminada
18. layout 320 px
19. layout 390 px
20. layout 1280 px
21. identidad denegada desmonta shell
22. retorno con búsqueda libre descartado tras recarga
23. sin excepciones JS ni peticiones externas

## Extracto CI
```
# tests 85
# pass 85
# fail 0
OK: 34 archivos TS/TSX examinados; sin violaciones detectadas.
✓ built in 148ms
✓ built in 114ms
P32_BROWSER_TOTAL=23
```

## Límites y pendientes
P3.2 CERRADO como candidato aislado para el alcance del shell/routing. P3.3 UI real catálogo/cotizaciones y operaciones P2; rutas actuales del módulo informativas sin consultas. P3.4 PDF/respaldo; D-012, D-013 y D-014 aún propuestas, no ratificadas. Antes de integración comercial, autorización de migración, HTTP real, aceptación física Android, accesibilidad, incertidumbre tras cierre forzado del proceso (beforeunload mejor esfuerzo), custodia segura y tratamiento fiscal. Sin merge/deploy. Cuotas exactas ND; cero gasto adicional contratado.
