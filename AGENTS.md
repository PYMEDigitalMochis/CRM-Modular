# Instrucciones de continuidad para agentes de desarrollo

## Fuentes y autoridad
Antes de cambiar código, recuperar y conciliar:
1. [Decisiones aprobadas D-001 a D-010](docs/05_registro_decisiones.md), fuente específica vigente del proyecto.
2. [Estado, evidencias y bloqueos](docs/estado.md), priorizando el estado actual sobre las secciones históricas.
3. Código, migraciones SQL, pruebas, CI y configuración real del entorno al que se tenga acceso.
4. [ARCANUM v2.1](https://app.notion.com/p/4110232ce6678100b1cde6e75297708f), cuando sea accesible.

Precedencia: controles de seguridad y autorización, instrucción explícita actual, decisiones específicas aceptadas, ARCANUM, preferencias generales y supuestos. Si una fuente no está disponible, declarar la limitación. No inferir decisiones de documentos anteriores expresamente reemplazados.

## Restricciones del proyecto
- Presupuesto **$0 MXN** salvo autorización expresa; entorno de uso y aceptación: **Android**, sin PC.
- Primero aplicación web/PWA; nada de app nativa por ahora.
- Núcleo + módulos independientes mediante contratos y eventos, compilados y desplegados conjuntamente desde **un único repositorio**.
- React + Vite + TypeScript, Supabase Auth/PostgreSQL, Cloudflare Workers Static Assets; primera versión online y de usuario único.
- Prioridad funcional: **Contactos y prospectos**. No anticipar otros módulos ni multiagencia.
- Proteger datos con RLS del servidor; el UUID del frontend no constituye autorización de datos.
- No introducir datos comerciales reales en pruebas; usar registros sintéticos reversibles.
- No incluir contraseñas, claves administrativas ni tokens privados en código, CI, logs, PR o respuesta. Los valores `VITE_*` se publican en el navegador: solo admiten información publicable.
- No alterar recursos pagados, infraestructura de producción, datos, políticas o decisiones fuera de la autorización aplicable. No forzar pushes, borrar versiones únicas ni desplegar cambios no verificados.

## Flujo mínimo para cada tarea
1. Identificar módulo, etapa, objetivo, estado previo y criterios de aceptación.
2. Reutilizar avances; comprobar dependencias antes de editar.
3. Trabajar en cambios pequeños y recuperables; evitar escrituras concurrentes incompatibles.
4. Ejecutar `npm ci`, `npm test`, `npm run check:boundaries` y `npm run build` según proceda. Los despliegues usan modo `cloudflare`; no confundir build correcto con sesión real probada.
5. Comprobar seguridad, funcionalidad, regresiones relevantes y comportamiento móvil; distinguir pruebas simuladas, HTTP y físicas.
6. Actualizar `docs/estado.md` con hechos, referencia del commit, evidencia, bloqueos y siguiente acción.
7. Informar estados precisos: PENDIENTE, EN EJECUCIÓN, EJECUTADO, VERIFICADO, BLOQUEADO o CERRADO. No declarar cierre si faltan criterios obligatorios.

## Estado de continuidad
El núcleo v0.2 está desplegado en `crm-modular-pyme.pymedigital.workers.dev`. El propietario confirmó `OK` en el checklist de inicio, recarga, cierre y nueva recarga desde Android el 30/11/2026: **aceptación física declarada, no prueba instrumentada independiente**. La prueba HTTP negativa por una segunda cuenta autenticada excluida sigue pendiente; existe prueba negativa SQL simulada. El módulo Contactos permanece provisional y la Fase 1 no está terminada. Consultar `docs/estado.md` para actualizaciones posteriores; este párrafo no sustituye ese registro.

## Selección adaptativa para misiones Codex (ARCANUM/PMPTC, 30/11/2026)
Antes de recomendar una ejecución, identificar tarea concreta, estado vigente, riesgos, cuota real por recurso y opciones visibles en el selector. No elegir por antigüedad o potencia presunta. El inventario observado en capturas del 30/11/2026 es **provisional**:
- Documentación/cambios mecánicos: GPT-6 Luna · Bajo · Normal.
- Interfaz y revisión visual: GPT-6.1 Terra · Intermedio · Normal.
- Correcciones locales y mantenimiento: GPT-6.1 Sol · Intermedio · Normal.
- Integración funcional de varios pasos: GPT-6.2 Sol · Intermedio · Normal; Alto solo si hay necesidad comprobada.
- Bloqueos complejos de arquitectura: GPT-6 Astra o GPT-6.2 Astra · Alto · Normal, con justificación de cuota y alcance.

La selección debe incluir alternativa de menor consumo, criterio de escalamiento, límites de alcance, parada segura y aceptación verificable. Cuota desconocida se marca como tal; velocidad Rápida solo con mayor consumo justificado. **AGENTS.md no configura ni pulsa el selector Codex**: esa elección requiere interacción del propietario o una integración autorizada y comprobada. Evitar misiones largas sin checkpoints y repetir trabajo ya acreditado.

## Fase 1 y decisiones aún abiertas
Criterios funcionales: crear, editar, buscar y seguir prospectos desde Android; estados controlados, datos persistentes y exportables. La estrategia de exportación/respaldo y el PDF de cotizaciones permanecen pendientes de decisión: no inventarlos ni declararlos aprobados.

## ARCANUM — Code review guidance (v1.0)

These rules supplement, rather than replace, existing project instructions and approved decisions. Apply the current repository policy. Do not expand permissions or scope. Budget: MXN 0 additional unless explicitly authorized. Android is the default acceptance target where applicable.

Review the changed lines and affected contracts. Report only actionable defects introduced or materially exposed by the change; cite file/line, impact, evidence or reproduction, and a safe correction. Prioritize security, data integrity, functional regressions and misleading acceptance claims. Do not report speculative issues as confirmed or duplicate existing findings. Mechanical formatting belongs in existing checks. Do not execute, merge, deploy, or consume paid resources merely because a review rule exists. Preserve prior work and distinguish static review, simulated tests and actual execution.

### Repository-specific review rules

- Preserve the single-user architecture and module boundaries; flag changes that bypass the core contracts or introduce unapproved multi-user or multi-agency functionality.
- Every change to contacts, interactions or authentication must preserve server-side authorization; UI filtering or a client UUID is not a substitute for RLS.
- For relevant changes require regression coverage using the existing tests, boundary checks and build. Do not equate synthetic build or SQL checks with actual authenticated Android or HTTP acceptance.
