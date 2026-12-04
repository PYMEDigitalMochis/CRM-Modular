import type { ModuleManifest } from '../../core/modules/contract';
export const contactosManifest: ModuleManifest = {
  id: 'contactos', nombre: 'Contactos y prospectos', version: '0.4.0',
  contrato_version: 1, depende_de: ['nucleo'],
  rutas: ['/contactos', '/contactos/nuevo', '/contactos/:id', '/contactos/:id/editar'],
  entidades: ['contacto','interaccion'],
  eventos_que_emite: ['contacto.creado', 'contacto.estado_cambiado', 'interaccion.creada', 'interaccion.actualizada'],
  eventos_que_escucha: [], permisos: ['leer', 'escribir']
};