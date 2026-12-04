/** Puerto preparado para la etapa CRM; no constituye persistencia implementada. */
export interface EntityRepository<T extends { id: string }> {
  get(id: string): Promise<T | null>;
  list(): Promise<readonly T[]>;
  save(entity: T): Promise<T>;
}

/** Lectura paginada sin acoplar módulos a proveedores ni a otros módulos. */
export interface Pagina<T> {
  readonly registros: readonly T[];
  readonly siguiente: string | null;
}
export interface ContactoReferencia {
  readonly id: string;
  readonly nombre: string;
}
export interface ContactosConsultaPort {
  listarContactos(cursor?: string, limite?: number, signal?: AbortSignal): Promise<Pagina<ContactoReferencia>>;
}
