# 05 - Registro de decisiones

> Actualizar este archivo cada vez que se tome una decisión. La IA debe respetarlo y avisar si una propuesta lo contradice.

## Formato
```
### D-000 | Título corto
- Fecha:
- Estado: propuesta | aceptada | reemplazada
- Contexto:
- Decisión:
- Alternativas descartadas:
- Consecuencias:
```

---

### D-001 | Web app/PWA antes que app Android
- Fecha: [completar]
- Estado: aceptada
- Contexto: trabajo solo desde el móvil y no quiero depender de créditos de compilación.
- Decisión: construir primero como web app/PWA; empaquetar como app Android solo si hace falta.
- Alternativas descartadas: app nativa desde el inicio.
- Consecuencias: no se necesita compilar APK en cada cambio; algunas funciones del teléfono pueden quedar limitadas.

### D-002 | Arquitectura de núcleo + módulos
- Fecha: [completar]
- Estado: aceptada
- Contexto: el sistema crecerá con muchas utilidades.
- Decisión: un núcleo central y módulos independientes con contrato definido y comunicación por eventos.
- Alternativas descartadas: aplicación monolítica.
- Consecuencias: más disciplina al inicio, pero permite agregar o quitar módulos sin romper el resto.

### D-003 | Presupuesto cero
- Fecha: [completar]
- Estado: aceptada
- Contexto: etapa de idea, sin ingresos aún.
- Decisión: usar solo servicios con plan gratuito y revisar sus límites.
- Alternativas descartadas: VPS propia.
- Consecuencias: hay que vigilar cuotas y posibles cambios en los planes.

### D-004 | Base de datos y hosting
- Fecha: 2026-11-25
- Estado: aceptada
- Contexto: se necesita una infraestructura de costo inicial cero, operable desde Android y compatible con una PWA modular que podría comercializarse después.
- Decisión: usar Supabase PostgreSQL como base de datos, Supabase Auth para autenticación y Cloudflare Workers + Static Assets para alojar la PWA. Utilizar GitHub como repositorio. En la primera etapa, la PWA podrá consumir directamente la API de Supabase con autorización y políticas RLS; utilizar Workers para lógica de servidor cuando sea necesario.
- Alternativas descartadas para la primera etapa: Cloudflare Pages y Vercel como hosting principal; backend y base de datos autogestionados.
- Consecuencias: arquitectura viable bajo las cuotas gratuitas disponibles; revisar las cuotas y condiciones vigentes al implementar, habilitar RLS y establecer una estrategia de exportación, respaldo y restauración antes de alojar datos comerciales importantes. Esta decisión no equivale a validar infraestructura de producción multiagencia.

### D-005 | Primer módulo a construir
- Fecha: 2026-11-25
- Estado: aceptada
- Contexto: la Fase 1 de la visión del proyecto requiere registrar y dar seguimiento a prospectos.
- Decisión: construir primero el núcleo mínimo y el módulo Contactos y prospectos.
- Alternativas descartadas: comenzar por Cotizaciones, Proyectos u otros módulos.
- Consecuencias: se validarán primero persistencia, navegación, seguridad básica y contrato modular.

### D-006 | Alcance inicial de usuarios
- Fecha: 2026-11-25
- Estado: aceptada
- Contexto: inicialmente solo el propietario tendrá acceso a la aplicación; se desea comercializarla en el futuro.
- Decisión: implementar inicialmente acceso para un único usuario, evitando introducir desde ahora roles complejos o multiagencia. Mantener la arquitectura extensible para futura comercialización.
- Alternativas descartadas: implementar desde el inicio un sistema multiusuario/multiagencia completo.
- Consecuencias: menor complejidad inicial; antes de comercializar deberán diseñarse aislamiento de datos, roles y administración de organizaciones.

### D-007 | Distribución de módulos en la primera etapa
- Fecha: 2026-11-25
- Estado: aceptada
- Contexto: se busca reducir complejidad manteniendo independencia lógica de los módulos.
- Decisión: módulos independientes en código, compilados y desplegados junto con el núcleo (opción A).
- Alternativas descartadas: instalación y actualización dinámica e individual de módulos desde el inicio.
- Consecuencias: un solo despliegue por versión; se mantienen contratos, eventos y capacidad de activar/desactivar módulos para preservar independencia lógica.

### D-008 | Conectividad inicial
- Fecha: 2026-11-25
- Estado: aceptada
- Contexto: el objetivo es entregar una primera versión funcional con costos y complejidad mínimos.
- Decisión: la primera versión funcionará con conexión a internet (opción A), con persistencia centralizada.
- Alternativas descartadas: modo sin conexión y sincronización automática desde el inicio.
- Consecuencias: menor complejidad; soporte offline puede evaluarse en fases posteriores.

### D-009 | Framework frontend
- Fecha: 2026-11-25
- Estado: aceptada
- Contexto: necesitamos una base modular para una PWA desarrollable desde Android y compatible con Supabase y Cloudflare.
- Decisión: usar React + Vite + TypeScript.
- Alternativas descartadas: no se realizó una evaluación formal de frameworks alternativos.
- Consecuencias: se definirán contratos tipados y una compilación web; quedan por verificar versiones, licencias y flujo de trabajo desde navegador móvil.

### D-010 | Organización del repositorio
- Fecha: 2026-11-25
- Estado: aceptada
- Contexto: D-007 exige módulos independientes en código, compilados y desplegados juntos.
- Decisión: mantener un único repositorio GitHub para el núcleo y los módulos, separados por carpetas y contratos explícitos.
- Alternativas descartadas para la primera etapa: repositorios separados para módulos.
- Consecuencias: simplifica el desarrollo móvil y el despliegue conjunto; exige límites de importación y pruebas de aislamiento.

## Pendientes por decidir
- Método de generación de PDF para cotizaciones.


### D-011 | Exportación y recuperación CRM activos
- Fecha: 2026-12-01
- Estado: aceptada
- Ratificación: expresa del titular, 01/12/2026; integración/publicación condicionadas a seguridad verificada, respaldo recuperable y costo adicional cero.
- Decisión: CSV explícitamente no cifrado y JSON cifrado AES-GCM con PBKDF2 local; validación estricta de formato, referencias e integridad y ensayo SQL administrativo en tablas vacías, con ROLLBACK por defecto. Sin nuevas dependencias, sin cambios de esquema ni roles. No exportar Auth ni credenciales.
- Alternativas: dump administrativo integral (no accesible desde la app), restauración automática (requiere RPC/migración y controles adicionales).
- Consecuencias: alcance activos visibles, no backup de plataforma; límite de 5 MiB y 20 000 filas por tabla, doble lectura sin garantía de snapshot transaccional. Antes de datos comerciales importantes, acreditar recuperación real y custodia segura.

### D-012 | PDF de cotizaciones local detrás de adaptador
- Fecha: 2026-12-02
- Estado: propuesta
- Contexto: descarga PDF desde Android, presupuesto cero, privacidad y separación de módulos.
- Decisión candidata: pdf-lib MIT detrás de CotizacionPdfPort. Verificación de licencia oficial: https://github.com/Hopding/pdf-lib/blob/master/LICENSE.md (02/12/2026); conservar aviso de copyright/licencia. Antes de instalar, fijar versión, revisar mantenimiento y licencias transitivas, fuente Unicode e incrustación, lockfile y pruebas. Generar bytes localmente, sin enviar datos a servicios externos.
- Alternativas: impresión del navegador (depende del soporte de Android y no entrega bytes directamente); servicio PDF remoto (costo y privacidad).
- Consecuencias: pendiente de validación técnica y ratificación. No se introdujo dependencia ni PDF real en P1. Mantener decisiones D-001–D-011.

### D-013 | Shell adaptativo y routing (candidato refinado)
- Fecha: 2026-12-03
- Estado: propuesta candidata, pendiente de ratificación
- Contexto: investigación UX entregada y P3.1; cuatro destinos, Servicios pertenece a Cotizaciones.
- Decisión candidata: shell único, cuatro destinos con barra inferior compacta/lateral ancho, Ajustes secundario, rutas canónicas UUID, React Router 7.18.7 MIT, createBrowserRouter + RouterProvider en Data mode sin SSR/loaders privados; refinamiento técnico de la propuesta declarativa del 03/12 por requisito useBlocker. Configuración SPA existente. Inventario y guardas en docs/fase2_p3_1_navegacion.md.
- Alternativas: hash (menos semántico), router artesanal (mayor mantenimiento).
- Consecuencias: versión fijada, licencias MIT transitivas, avisos y lockfile verificados en candidato P3.2; 85/85 tests, 23/23 controles Chromium sintéticos, compilación PASS. Sin ratificación ni merge/despliegue; revisar vigencia antes de producción.

### D-014 | Contexto de navegación privado y online
- Fecha: 2026-12-03
- Estado: propuesta candidata, pendiente de ratificación
- Decisión candidata: filtros enumerados en URL, búsqueda libre y estado privado en memoria aislada por sesión, purga/cancelación al logout, retorno interno por allowlist, guardas no sustituyen RLS. Sin caché de datos ni sincronización offline; D-008/D-011 intactas.
- Consecuencias: P3.2 candidato verificado para Atrás/retorno explícito, reintento exacto, bloqueo borrador PUSH/POP, limpieza de contexto y pérdida de identidad, recarga con retorno inválido, en Chromium sintético. No acredita seguridad real, recuperación tras cierre forzado, accesibilidad/Android ni integración P3.3. Pendiente ratificación.
