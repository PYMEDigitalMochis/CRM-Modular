import type { CoreEvent } from '../../core/events/bus.ts';
import { validarContacto, type Contacto, type ContactoInput, type ContactosRepository } from './contract.ts';

export function filtrarContactos(contactos: Contacto[], query: string, estado: Contacto['estado'] | '') {
  const term = query.trim().toLocaleLowerCase('es');
  return contactos.filter(contacto =>
    (!estado || contacto.estado === estado) &&
    [contacto.nombre, contacto.empresa, contacto.telefono, contacto.correo]
      .some(value => value?.toLocaleLowerCase('es').includes(term)),
  );
}

/** Una operación a la vez, vinculada a la vista y sesión que la iniciaron. */
export function createContactSave(repository: ContactosRepository, publish: (event: CoreEvent) => void) {
  let saving = false;
  return async (input: ContactoInput, previous: Contacto | null, signal: AbortSignal, operationId?: string) => {
    if (saving || signal.aborted) return;
    saving = true;
    try {
      const payload = validarContacto(input);
      const saved = previous
        ? await repository.update(previous, payload, signal)
        : await repository.create(payload, signal, operationId);
      if (signal.aborted) return;
      const tipo = previous ? 'contacto.estado_cambiado' : 'contacto.creado';
      if (!previous || previous.estado !== saved.estado) {
        publish({ tipo, version: 1, origen: 'contactos', id_entidad: saved.id, ocurrido_en: new Date().toISOString() });
      }
      return saved;
    } finally {
      saving = false;
    }
  };
}
