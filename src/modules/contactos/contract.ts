export const origenes = ['referido', 'redes', 'web', 'otro'] as const;
export const estados = ['nuevo', 'contactado', 'cotizado', 'cerrado', 'perdido'] as const;

export interface ContactoInput {
  nombre: string;
  empresa: string | null;
  telefono: string | null;
  correo: string | null;
  origen: typeof origenes[number];
  estado: typeof estados[number];
  notas: string | null;
}

export interface Contacto extends ContactoInput {
  id: string;
  actualizado_en: string;
}

export interface ContactosRepository {
  list(signal?: AbortSignal): Promise<Contacto[]>;
  create(input: ContactoInput, signal?: AbortSignal, operationId?: string): Promise<Contacto>;
  update(previous: Pick<Contacto, 'id' | 'estado' | 'actualizado_en'>, input: ContactoInput, signal?: AbortSignal): Promise<Contacto>;
}

export function validarContacto(input: ContactoInput): ContactoInput {
  const nombre = input.nombre.trim();
  if (!nombre || Array.from(nombre).length > 200) {
    throw new Error('Escribe un nombre de 1 a 200 caracteres.');
  }
  if (!origenes.includes(input.origen) || !estados.includes(input.estado)) {
    throw new Error('Selecciona un origen y un estado válidos.');
  }
  return {
    nombre,
    empresa: input.empresa?.trim() || null,
    telefono: input.telefono?.trim() || null,
    correo: input.correo?.trim() || null,
    origen: input.origen,
    estado: input.estado,
    notas: input.notas?.trim() || null,
  };
}
