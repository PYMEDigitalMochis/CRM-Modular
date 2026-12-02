# QA de aceptación reutilizable

Herramienta de diagnóstico dentro de Contactos, accesible únicamente tras autenticar al propietario mediante las reglas existentes. No cambia Auth, RLS, esquema ni dependencias.

## Ejecución
1. Conservar el respaldo recuperable y comprobar que no hay operaciones simultáneas ni datos comerciales. La herramienta exige cero contactos e interacciones activos.
2. En Android con HTTPS, abrir Contactos → QA de aceptación, aceptar el consentimiento explícito y pulsar Ejecutar QA una sola vez.
3. La herramienta ejecuta diez controles mediante los mismos repositorios de la aplicación. Incluye escrituras sintéticas reales bajo la sesión del propietario, lectura posterior, CSV, cifrado, rechazo de contraseña incorrecta y alteración, y generación de ensayo SQL ROLLBACK.
4. Conservar el informe JSON y el diario local. Revisar visualmente el fixture y su historial, recargar y cerrar/reabrir sesión. Confirmar esta observación en QA y descargar el informe final.
5. La limpieza definitiva exige una operación administrativa por UUID exacto, previa comprobación de identidad, relaciones y contenido sintético, en transacción. Si se interrumpe o falla, reconciliar los UUID guardados antes de repetir; no borrar mediante criterios generales. Reiniciar el diario solo tras verificar la ausencia de registros.

## Alcance y límites
- No es una prueba física automatizada de Android. El campo physicalConfirmed es una declaración explícita del titular.
- No descarga automáticamente CSV o respaldo cifrado comerciales; verifica las funciones de exportación y cifrado en memoria con los dos fixtures. El informe solo contiene resultados, identificadores técnicos, fechas y hash del ensayo; no contiene tokens, contraseña ni filas comerciales.
- El ensayo SQL generado termina en ROLLBACK; su ejecución y verificación de recuperación administrativa son independientes.
- Web Locks y diario local limitan ejecuciones concurrentes de QA del mismo navegador. No coordinan otros dispositivos; se requiere base de prueba vacía y ninguna otra actividad. Si falta Web Locks o almacenamiento, no iniciar.
- No habilitar DELETE al cliente. La limpieza administrativa exacta y la evidencia física siguen siendo condiciones de cierre de la Fase 1.
- Las pruebas de tests/qa-aceptacion.test.mjs usan repositorios simulados; CI verifica la lógica y compilación, no sustituye HTTP autenticado ni prueba física.
