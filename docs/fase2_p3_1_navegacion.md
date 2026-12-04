# P3.1 — Arquitectura de información y navegación · candidato v1
Fecha local: 2026-12-03 America/Mazatlan. Baseline: 9dfd73b18d14da8d544d4f924c1c7209f8fd1191. Fase 1 cerrada, P1/P2 candidatos verificados. P3.1 especificación y maqueta sintética; no UI integrada ni nueva dependencia. Fuente: CRM_Modular_Investigacion_IA_Navegacion_Routing.pdf, 14 pp., 109547 bytes, SHA-256 436ea13639c5b83d4db0461cc7fd3c42646aae8ba34c527c6f3e1ec77e1362ab (original privado y copia Biblioteca recuperada byte a byte). Páginas 5–12 fundamentan esta propuesta. No ratifica D-012 ni altera D-001–D-011.

## Taxonomía y jerarquía
- Núcleo: Inicio, Ajustes (módulos, respaldo, ayuda, cierre de sesión). Cuatro destinos primarios visibles cuando módulos habilitados: Inicio, Contactos, Cotizaciones, Servicios. En móvil barra inferior; desde 800 CSS px lateral persistente como umbral provisional, validable con reflow. Etiquetas textuales siempre; acción contextual en contenido; sin hamburguesa como única navegación. Ajustes en cabecera.
- Contactos dueño de contacto/interaccion; Cotizaciones dueño de cotizacion/cotizacion_linea/servicio. Servicios es destino del módulo Cotizaciones, no módulo independiente por ahora. Al deshabilitar Cotizaciones desaparecen ambos destinos. No crear dependencia directa entre módulos: selección de contactos por puerto de consulta de núcleo. Enlace desde contacto solo si destino habilitado, ID validado, autorización real en servidor.
- Inicio sin estadísticas ficticias; acciones frecuentes y recientes solo si hay datos autorizados. Proyectos/documentos/arte/auditoría, global search/favoritos/atajos fuera de P3.1.

## Inventario canónico
| Patrón | Propietario | Vista / acceso |
|---|---|---|
| /login | núcleo | acceso, sin shell privado |
| / | núcleo | inicio |
| /ajustes | núcleo | opciones, disponibilidad, sesión |
| /ajustes/respaldo | núcleo | respaldo existente y ampliación P3.4 |
| /contactos | contactos | lista/búsqueda/filtros |
| /contactos/nuevo | contactos | alta |
| /contactos/:id | contactos | detalle, seguimiento |
| /contactos/:id/editar | contactos | edición |
| /cotizaciones | cotizaciones | lista/filtros |
| /cotizaciones/nueva | cotizaciones | formulario |
| /cotizaciones/:id | cotizaciones | detalle, acciones y PDF |
| /cotizaciones/:id/editar | cotizaciones | solo borrador |
| /servicios | cotizaciones | catálogo |
| /servicios/nuevo | cotizaciones | alta |
| /servicios/:id | cotizaciones | detalle |
| /servicios/:id/editar | cotizaciones | edición/desactivación |

Detalle de servicio explícito añadido para coherencia con sitemap p. 6, sin duplicar pantalla. ID UUID estricto canónico (literal nuevo/nueva tiene precedencia; ningún parámetro puede absorber literal). Rutas de módulos con segmento propio; impedir colisión con rutas núcleo, duplicados/solapamientos ambiguos y manifiestos inválidos. Manifest v1 ampliado en listas de rutas, no nueva versión incompatible. Registro y adaptador UI en composition; núcleo no importa módulos concretos. Ruta desconocida 404 visual; inexistente/ajena error neutral idéntico; módulo apagado o fallido salida segura sin afectar los demás. Boundary de errores por módulo. No inferir HTTP 404 del SPA.

## Motor / estado
D-013 candidata: React Router declarativo BrowserRouter, MIT (https://github.com/remix-run/react-router/blob/main/LICENSE.md); nested routes https://reactrouter.com/start/declarative/routing y https://reactrouter.com/api/declarative-routers/BrowserRouter. Cloudflare wrangler.jsonc actual ya define assets.not_found_handling=single-page-application (https://developers.cloudflare.com/workers/static-assets/). Comparativa: hash router tolera hosting sin fallback pero URL menos canónica; artesanal reduce dependencia a costa de history, matching, guardas y mantenimiento propios. BrowserRouter preferido sin SSR, sin instalar hasta fijar versión estable compatible, lockfile, dependencias transitivas/licencias/advisories, prueba de build y rutas directas.
D-014 candidata: sesión y contexto en memoria, filtros enum estado/orden solamente permitidos en URL; búsqueda libre privada fuera de URL, history.state y persistencia. Scroll y filtros privados por entrada de historial, clave de sesión no sensible; acotar memoria y borrar al logout, identidad distinta o denegación. No guardar PII, credenciales ni UUID de operación en caché/localStorage; respetar mecanismo Auth existente. No service worker de datos; D-008 online. No alterar D-011.
Orden guardas: configuración/cargando -> sesión autorizada -> ruta válida y módulo habilitado -> petición RLS/RPC -> estado recurso. No iniciar consulta privada mientras sesión desconocida o excluida. Retorno tras login solo ruta interna reconocida + parámetros validados, no URL absoluta, //, backslash, escapes/control, credenciales ni query de destino arbitrario; fallback /. Logout cancela solicitudes, desmonta vistas y borra estado previo; respuesta tardía no puede repoblar. Navegación protegida contra escritura sin confirmar y borradores sucios, incluida atrás/adelante, recarga y cambio de módulo; en incertidumbre conservar UUID y payload exacto en memoria hasta reconciliar; sin nueva operación. No simular guard UI como RLS.

## Flujos y estados de interfaz
1. Contactos: lista -> buscar -> detalle -> crear/editar/registrar interacción -> confirmar servidor -> detalle actualizado; volver preserva filtro y scroll, entrada directa salida explícita. Mantener funcionalidades y exportación Fase 1, no regresiones.
2. Servicios: lista -> alta/detalle/editar -> guardar con revisión -> relectura. NULL distinto de cero; desactivar no borrar ni cambiar snapshots. Precio manual para NULL; datos sintéticos en pruebas.
3. Cotización: lista o CTA de contacto -> selector de cliente por puerto -> conceptos activos, precio explícito, unidades enteras 1–1000, máximo 50 líneas, centavos exactos MXN, máximo 9999999999 centavos -> revisión -> guardar por RPC P2 -> recibo confirmado -> detalle canónico. No enviar nombre cliente, folio, total ni propietario de cliente. Releer estado tras recibo histórico. Borrador editable/archivable; enviada solo a aceptada/rechazada; no reapertura. Cambiar a enviada NO envía externamente. UI de conflicto CAS relee, muestra diferencias, no sobreescribe. PDF vista previa/descarga local solo después de validación D-012; hasta definir tratamiento fiscal/identidad/condiciones, exclusivamente QA claramente rotulado. No crear precios comerciales.
4. Cada vista: carga, vacío inicial, sin resultados, error/reintentar, no disponible, éxito confirmado y conflicto. Formularios con labels, errores programáticos y foco visible; botón primario único por tarea; 48 CSS px meta interna zonas táctiles, 320 px reflow; teclado virtual/safe-area, lector de pantalla y contraste WCAG 2.2 AA como objetivos, no certificación.

## Wireframe de baja fidelidad
Móvil: cabecera CRM Modular · Ajustes; contenido desplazable con h1, acción y lista/tarjeta; barra inferior Inicio | Contactos | Cotizaciones | Servicios.
Ancho >=800: cabecera compartida, lateral Inicio/Contactos/Cotizaciones/Servicios, contenido con título, filtros, acción, lista/detalle; misma URL y taxonomía.
Maqueta HTML autónoma privada, 18132 bytes, SHA-256 c178a36aa05540133cc3f1a560f93e74b41f84f74f8932fa206cda41f0d37537, recuperada byte a byte desde Biblioteca. No contiene datos comerciales ni credenciales; no forma parte de src/dist. Hash únicamente para maqueta local, NO implementación BrowserRouter. Precios, IDs de servicio, folios, interacciones, sesión y cambios de estado son sintéticos. Incluye navegación, búsqueda, detalle, selector de contacto, conceptos, cálculo, estados, ajustes, desactivación, login simulado y 404. Alta/edición real de contactos/servicios, PDF, respaldo, CAS/RPC, sesión real, protección de formulario al Atrás del navegador y restauración por entrada no están acreditados por maqueta; son puertas posteriores. No usar como app comercial.

## Evidencia y puertas
QA prototipo: Chromium headless con contenido inyectado por Playwright set_content (about:blank, no HTTP/archivo real); 18 controles por ancho 320/390/1280 = 54/54. Cuatro destinos, sin overflow inicial, filtro, back conserva filtro, cliente preseleccionado, precio indefinido exige dato, 0.29 x 3 = 0.87, cero explícito, borrador, transición final, desactivación quita dos destinos, salida segura, sesión simulada oculta navegación, enlace privado sin sesión, retorno interno, 404 visual, cero errores JS y cero solicitudes externas. No mide todas las vistas ni WCAG ni dispositivo Android. FALL: file:// y localhost rechazados por política de navegador; alternativa inyección de documento de prueba, no alteró restricciones. Copia exacta comprobada; no nuevas dependencias ni servicios. 
P3.2: implementar shell/routing en rama candidata con React Router pinneado, compatibilidad y guardas, rutas módulo/errores, pruebas de router, pérdida de sesión, race, navegación, historial, deep links y Fase 1. 
P3.3: catálogo y cotizaciones UI conectada a adaptador P2 (pruebas con mocks hasta migración autorizada); estados y reconciliación. 
P3.4: PDF y respaldo: D-012 aún propuesta, revisar versiones y fuente Unicode licenciada; verificar PDF bytes, paginación y reapertura; ampliar D-011 formato versionado, contador/recibos/relaciones y recuperación sintética integral; nunca Auth/secretos. Definir fiscalidad, identidad, términos con titular antes de emisión real. 
P4: migración autorizada, advisors, PostgREST/Auth/RLS HTTP, despliegue condicionado, Android/TalkBack/teclado/descarga, verificación de custodia. Fase 2 abierta. P3.1 entregado y verificado como candidato, ratificación y aceptación física pendientes; no reabrir P1/P2.
