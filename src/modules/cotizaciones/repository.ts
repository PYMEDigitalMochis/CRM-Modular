import type { Pagina } from '../../core/ports/data.ts';
import type { BorradorCotizacion, CotizacionPersistida, CotizacionResumen, EstadoCotizacion, ReciboOperacion, Servicio, ServicioPersistido } from './contract.ts';
/** La UI mantiene el UUID de operación y el payload exactos hasta resolver su resultado.
 * Un recibo histórico confirma la mutación original, no el estado actual de la entidad. */
export interface CotizacionesRepository {
  listarServicios(cursor?: string, limite?: number, signal?: AbortSignal): Promise<Pagina<ServicioPersistido>>;
  listarCotizaciones(cursor?: string, limite?: number, signal?: AbortSignal): Promise<Pagina<CotizacionResumen>>;
  obtenerCotizacion(id: string, signal?: AbortSignal): Promise<CotizacionPersistida | null>;
  crearServicio(operacion: string, servicio: Servicio, signal?: AbortSignal): Promise<ReciboOperacion>;
  editarServicio(operacion: string, servicio: Servicio, revision: number, signal?: AbortSignal): Promise<ReciboOperacion>;
  crearCotizacion(operacion: string, id: string, borrador: BorradorCotizacion, signal?: AbortSignal): Promise<ReciboOperacion>;
  editarCotizacion(operacion: string, id: string, borrador: BorradorCotizacion, revision: number, signal?: AbortSignal): Promise<ReciboOperacion>;
  cambiarEstado(operacion: string, id: string, revision: number, estado: EstadoCotizacion, signal?: AbortSignal): Promise<ReciboOperacion>;
  archivarBorrador(operacion: string, id: string, revision: number, signal?: AbortSignal): Promise<ReciboOperacion>;
}
