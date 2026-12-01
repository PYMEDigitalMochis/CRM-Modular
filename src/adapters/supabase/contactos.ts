import type { SupabaseClient } from '@supabase/supabase-js';
import { validarContacto, type Contacto, type ContactosRepository } from '../../modules/contactos/contract.ts';

const columns = 'id,nombre,empresa,telefono,correo,origen,estado,notas,actualizado_en';
const pageSize = 100;

export function createContactosRepository(client: SupabaseClient | null): ContactosRepository {
  return {
    async list(signal) {
      if (!client) throw new Error('Supabase no está configurado.');
      const contactos: Contacto[] = [];
      let total: number | null = null;
      do {
        signal?.throwIfAborted();
        const query = client.from('contacto').select(columns, contactos.length === 0 ? { count: 'exact' } : {})
          .is('eliminado_en', null)
          .order('actualizado_en', { ascending: false }).order('id', { ascending: true })
          .range(contactos.length, contactos.length + pageSize - 1);
        const { data, error, count, status } = await (signal ? query.abortSignal(signal) : query);
        if (status === 416 && contactos.length > 0) break;
        if (error || !data) throw new Error('No se pudieron cargar los contactos.');
        total ??= count;
        if (!data.length) break;
        contactos.push(...data);
      } while (total === null || contactos.length < total);
      return contactos;
    },
    async create(input, signal) {
      if (!client) throw new Error('Supabase no está configurado.');
      signal?.throwIfAborted();
      const query = client.from('contacto').insert(validarContacto(input)).select(columns);
      const { data, error } = await (signal ? query.abortSignal(signal) : query).single();
      if (error || !data) throw new Error('No se pudo crear el contacto.');
      return data;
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
