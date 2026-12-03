export const estadosCotizacion = ['borrador', 'enviada', 'aceptada', 'rechazada'] as const;
export type EstadoCotizacion = typeof estadosCotizacion[number];
export interface Servicio {
  readonly id: string;
  readonly nombre: string;
  readonly descripcion: string;
  readonly precio_base_centavos: number | null;
  readonly activo: boolean;
}
export interface LineaCotizacion {
  readonly servicio_id: string;
  readonly descripcion: string;
  readonly cantidad: number;
  readonly precio_unitario_centavos: number;
}
export interface BorradorCotizacion {
  readonly contacto_id: string;
  readonly cliente_nombre: string;
  readonly vigencia: string;
  readonly notas: string;
  readonly lineas: readonly LineaCotizacion[];
}
export interface Cotizacion extends BorradorCotizacion {
  readonly id: string;
  readonly numero: string;
  readonly estado: EstadoCotizacion;
  readonly moneda: 'MXN';
  readonly total_centavos: number;
  readonly actualizado_en: string;
}
/** Puerto de salida: un adaptador deberá entregar bytes de PDF, no abrir una URL externa. */
export interface CotizacionPdfPort {
  generar(cotizacion: Cotizacion): Promise<Uint8Array>;
}
