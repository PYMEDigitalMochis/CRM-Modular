import type { BorradorCotizacion, EstadoCotizacion, LineaCotizacion, Servicio } from './contract.ts';

export const catalogoInicial = ['Página web sencilla (una página, 5 bloques)', 'Chatbot de WhatsApp', 'Automatización de procesos puntuales', 'Herramienta personalizada'] as const;
export const MAX_CENTAVOS = 9_999_999_999;
export const MAX_LINEAS = 50;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function id(v: string): string {
  if (typeof v !== 'string' || !uuid.test(v)) throw new Error('Identificador inválido.');
  return v.toLowerCase();
}
function texto(v: string, limite: number, requerido = true): string {
  if (typeof v !== 'string' || v.includes('\0')) throw new Error('Texto inválido.');
  const s = v.trim();
  if ((requerido && !s) || Array.from(s).length > limite) throw new Error('Longitud de texto inválida.');
  return s;
}
function monto(v: number): number {
  if (!Number.isSafeInteger(v) || v < 0 || v > MAX_CENTAVOS) throw new Error('Importe fuera de rango.');
  return v;
}
/** Conversión decimal exacta: no usa coma flotante ni redondea entradas. */
export function pesosACentavos(v: string): number {
  if (typeof v !== 'string' || !/^\d{1,8}(?:\.\d{1,2})?$/.test(v.trim())) throw new Error('Introduce pesos con hasta dos decimales.');
  const [entero, decimal = ''] = v.trim().split('.');
  return monto(Number(entero) * 100 + Number(decimal.padEnd(2, '0')));
}
export function validarServicio(s: Servicio): Servicio {
  if (typeof s.activo !== 'boolean') throw new Error('Disponibilidad inválida.');
  return { id: id(s.id), nombre: texto(s.nombre, 200), descripcion: texto(s.descripcion, 3000, false), precio_base_centavos: s.precio_base_centavos === null ? null : monto(s.precio_base_centavos), activo: s.activo };
}
export function validarLinea(l: LineaCotizacion): LineaCotizacion {
  if (!Number.isSafeInteger(l.cantidad) || l.cantidad < 1 || l.cantidad > 1000) throw new Error('Cantidad de 1 a 1000 unidades.');
  const linea = { servicio_id: id(l.servicio_id), descripcion: texto(l.descripcion, 3201), cantidad: l.cantidad, precio_unitario_centavos: monto(l.precio_unitario_centavos) };
  monto(linea.cantidad * linea.precio_unitario_centavos);
  return linea;
}
export function lineaDesdeServicio(servicio: Servicio, cantidad: number, precioManual?: number): LineaCotizacion {
  const s = validarServicio(servicio);
  if (!s.activo) throw new Error('Servicio inactivo.');
  const precio = precioManual ?? s.precio_base_centavos;
  if (precio === null) throw new Error('Define el precio de este servicio.');
  return validarLinea({ servicio_id: s.id, descripcion: s.nombre + (s.descripcion ? '\n' + s.descripcion : ''), cantidad, precio_unitario_centavos: precio });
}
export function totalCentavos(lineas: readonly LineaCotizacion[]): number {
  if (!Array.isArray(lineas) || lineas.length < 1 || lineas.length > MAX_LINEAS) throw new Error('Incluye de 1 a 50 conceptos.');
  return lineas.reduce((total, raw) => { const l = validarLinea(raw); return monto(total + l.cantidad * l.precio_unitario_centavos); }, 0);
}
function fecha(v: string): string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || v.startsWith('0000')) throw new Error('Fecha inválida.');
  const d = new Date(v + 'T00:00:00Z');
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== v) throw new Error('Fecha inválida.');
  return v;
}
export function validarBorrador(b: BorradorCotizacion): BorradorCotizacion & { total_centavos: number } {
  const total = totalCentavos(b.lineas);
  return { contacto_id: id(b.contacto_id), cliente_nombre: texto(b.cliente_nombre, 200), vigencia: fecha(b.vigencia), notas: texto(b.notas, 3000, false), lineas: b.lineas.map(validarLinea), total_centavos: total };
}
/** Las cotizaciones emitidas conservan su contenido; no se reabren ni se editan. */
export function puedeTransicionar(origen: EstadoCotizacion, destino: EstadoCotizacion): boolean {
  return (origen === 'borrador' && destino === 'enviada') || (origen === 'enviada' && (destino === 'aceptada' || destino === 'rechazada'));
}
