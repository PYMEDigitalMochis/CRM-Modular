import type { SupabaseClient } from '@supabase/supabase-js';
import { validarContacto, type Contacto, type ContactoInput, type ContactosRepository } from '../../modules/contactos/contract.ts';

const columns = 'id,nombre,empresa,telefono,correo,origen,estado,notas,actualizado_en';
const pageSize = 100;

export function createContactosRepository(client: SupabaseClient | null): ContactosRepository {
  // Solo identificadores técnicos, sin datos del contacto ni almacenamiento local.
  const pendingCreates = new Set<string>();
  return {
    async list(signal) {
      if (!client) throw new Error('Supabase no está configurado.');
      // Paginar por la PK inmutable; ordenar por fecha solo al terminar.
      // No es una instantánea transaccional: detectar cambios observables y no devolver parciales.
      for (let attempt = 0; attempt < 2; attempt++) {
        const contactos: Contacto[] = [];
        const seen = new Set<string>();
        let total: number | null = null;
        let inconsistent = false;
        do {
          signal?.throwIfAborted();
          const query = client.from('contacto').select(columns, { count: 'exact' })
            .is('eliminado_en', null).order('id', { ascending: true })
            .range(contactos.length, contactos.length + pageSize - 1);
          const { data, error, count, status } = await (signal ? query.abortSignal(signal) : query);
          signal?.throwIfAborted();
          if (status === 416) { inconsistent = true; break; }
          if (error || !data) throw new Error('No se pudieron cargar los contactos.');
          if (count === null || (total !== null && count !== total)) {
            inconsistent = true; break;
          }
          total = count;
          if (contactos.length + data.length > total || (!data.length && contactos.length < total)) {
            inconsistent = true; break;
          }
          for (const row of data) {
            if (seen.has(row.id)) { inconsistent = true; break; }
            seen.add(row.id);
            contactos.push(row);
          }
          if (inconsistent) break;
        } while (total === null || contactos.length < total);
        if (!inconsistent && contactos.length === total) {
          return contactos.sort((a, b) =>
            Date.parse(b.actualizado_en) - Date.parse(a.actualizado_en) || a.id.localeCompare(b.id));
        }
      }
      throw new Error('No se pudieron cargar los contactos: el listado cambió durante la lectura.');
    },
    async create(input, signal, operationId = crypto.randomUUID()) {
      const db = client;
      if (!db) throw new Error('Supabase no está configurado.');
      signal?.throwIfAborted();
      const payload = validarContacto(input);
      const id = operationId;
      // El UUID nace en la aplicación, nunca en los campos editables.
      // Una relectura exacta recupera una escritura confirmada sin sobrescribirla.
      async function reconcile(): Promise<Contacto | null> {
        signal?.throwIfAborted();
        const query = db!.from('contacto').select(columns).eq('id', id).is('eliminado_en', null);
        const { data, error } = await (signal ? query.abortSignal(signal) : query).maybeSingle();
        signal?.throwIfAborted();
        if (error) throw new Error('No se pudo crear el contacto.');
        if (!data) return null;
        if (data.id !== id || !(Object.keys(payload) as (keyof ContactoInput)[])
          .every(key => data[key] === payload[key])) {
          throw new Error('No se pudo crear el contacto.');
        }
        pendingCreates.delete(id);
        return data;
      }
      const wasPending = pendingCreates.has(id);
      if (wasPending) {
        const confirmed = await reconcile();
        if (confirmed) return confirmed;
      }
      pendingCreates.add(id);
      const query = db.from('contacto').insert({ ...payload, id }).select(columns);
      const response = await (signal ? query.abortSignal(signal) : query).single()
        .then(result => result, () => null);
      signal?.throwIfAborted();
      if (response && !response.error && response.data?.id === id) {
        pendingCreates.delete(id);
        return response.data;
      }
      if (response && [400, 401, 403, 404, 422].includes(response.status)) {
        if (!wasPending) pendingCreates.delete(id);
        throw new Error('No se pudo crear el contacto.');
      }
      const confirmed = await reconcile();
      if (confirmed) return confirmed;
      // Si el resultado sigue incierto, conservar el UUID para el próximo intento.
      throw new Error('No se pudo crear el contacto.');
    },
    async update(previous, input, signal) {
      if (!client) throw new Error('Supabase no está configurado.');
      signal?.throwIfAborted();
      const query = client.from('contacto')
        .update({ ...validarContacto(input), actualizado_en: new Date().toISOString() })
        .eq('id', previous.id).eq('actualizado_en', previous.actualizado_en)
        .eq('estado', previous.estado).is('eliminado_en', null).select(columns);
      const { data, error } = await (signal ? query.abortSignal(signal) : query).single();
      if (error || !data) throw new Error('No se pudo actualizar el contacto.');
      return data;
    },
  };
}
