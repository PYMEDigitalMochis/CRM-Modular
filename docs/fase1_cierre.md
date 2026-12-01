# Bloque único C2 + exportación/respaldo + seguridad

## Aceptación
- Historial por contacto con tipo, resumen, fecha de registro, próxima acción y fecha opcional; crear/editar, cerrar acción sin borrar historia, persistencia tras recarga.
- CSV de contactos e interacciones, explícitamente en claro y protección de fórmulas; cifrado autenticado JSON con contraseña independiente, lectura y validación de relaciones, rechazo de daño/contraseña errónea. Probar recuperación de contenido sintético con script SQL generado; por defecto ROLLBACK, comprobar base vacía y un único autorizado, no sobreescribir. Confirmar restauración real con autorización, copia segura y comparación de filas; no utilizar SQL sensible en chat o repositorio.
- Negativo HTTP: requiere una segunda cuenta Auth temporal expresamente autorizada, no incorporarla a lista privada. Mantener registro público deshabilitado. Con sesión real de cuenta excluida, comprobar SELECT vacío y rechazo INSERT/UPDATE de contacto e interacción, con fixture sintético de propietario existente. Revocar sesión y eliminar solo cuenta temporal con autorización específica. No exponer tokens ni contraseñas. El SQL simulado existente no sustituye este control.
- Regresión C1, límites, build, QA móvil consolidado en una aceptación, limpieza exacta y respaldo operativo previo a publicación. No fusionar ni desplegar hasta autorización aplicable y D-011/recuperación verificada. No iniciar cotizaciones.

FALL: reducir fragmentación; conservar una misión, pruebas al cierre y compuertas de seguridad sin bloquear ingeniería independiente. Si falla CI, corregir mismo PR, no rehacer C1. Si falta cuenta temporal, dejar seguridad HTTP bloqueada y continuar candidato con datos sintéticos. Cuotas no medidas, $0 MXN, no nuevas dependencias.

## FALL preventivo
Normalizar UUID de respaldo antes de unicidad y FK, rechazar fechas imposibles antes de restaurar, mantener precisión PostgreSQL hasta seis decimales. Ensayo bloquea lista privada durante la transacción y coteja todas las columnas exportadas mediante EXCEPT, además de propietario, archivado y conteos. Formulario permite fecha/hora local, aborta operaciones al desmontar la vista y sanitiza fallos de guardado. Ajustes de controles móviles. Regresiones agrupadas en la misma PR; no cambios en producción.

## Ratificación y autorización
D-011 aceptada por titular el 01/12/2026. Cuenta temporal excluida, prueba, revocación, baja exacta y publicación autorizadas bajo compuerta de seguridad HTTP real, respaldo y costo cero. Acceso administrativo oficial aún no disponible desde herramientas de este chat. No nueva autorización requerida para esas acciones; falta capacidad efectiva. Mantener datos reales fuera de QA y no utilizar secretos en frontend o repositorio. No declarar fase cerrada.
