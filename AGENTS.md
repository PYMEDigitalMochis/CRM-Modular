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
El núcleo v0.2 está desplegado en `crm-modular-pyme.pymedigital.workers.dev`. Codex y Cloudflare verificaron compilación y despliegue, pero **el login, restauración y cierre con una sesión real en Android siguen sin aceptación física**. La prueba de acceso a datos por una segunda cuenta autenticada excluida sigue pendiente; existe prueba negativa SQL simulada. El módulo Contactos permanece provisional y la Fase 1 no está terminada. Consultar `docs/estado.md` para actualizaciones posteriores; este párrafo no sustituye ese registro.

## Fase 1 y decisiones aún abiertas
Criterios funcionales: crear, editar, buscar y seguir prospectos desde Android; estados controlados, datos persistentes y exportables. La estrategia de exportación/respaldo y el PDF de cotizaciones permanecen pendientes de decisión: no inventarlos ni declararlos aprobados.
