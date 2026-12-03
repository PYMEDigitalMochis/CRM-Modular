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

export interface ServicioPersistido extends Servicio {
  readonly revision: number;
  readonly actualizado_en: string;
}
export interface CotizacionPersistida extends Cotizacion {
  readonly revision: number;
}
export type CotizacionResumen = Omit<CotizacionPersistida, 'lineas' | 'notas'>;
export type AccionCotizacion = 'servicio.crear' | 'servicio.editar' | 'cotizacion.crear' | 'cotizacion.editar' | 'cotizacion.estado' | 'cotizacion.archivar';
export interface ReciboOperacion {
  readonly operacion_id: string;
  readonly accion: AccionCotizacion;
  readonly id: string;
  readonly revision: number;
  readonly numero?: string;
  readonly estado?: EstadoCotizacion;
  readonly archivada?: boolean;
  readonly total_centavos?: number;
}
