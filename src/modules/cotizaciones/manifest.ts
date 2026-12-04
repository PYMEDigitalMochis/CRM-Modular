import type {ModuleManifest} from '../../core/modules/contract.ts';
export const cotizacionesManifest:ModuleManifest={
 id:'cotizaciones',nombre:'Cotizaciones y servicios',version:'0.1.0',contrato_version:1,depende_de:['nucleo'],
 rutas:['/cotizaciones','/cotizaciones/nueva','/cotizaciones/:id','/cotizaciones/:id/editar','/servicios','/servicios/nuevo','/servicios/:id','/servicios/:id/editar'],
 entidades:['cotizacion','cotizacion_linea','servicio'],eventos_que_emite:[],eventos_que_escucha:[],permisos:['leer','escribir'],
};
