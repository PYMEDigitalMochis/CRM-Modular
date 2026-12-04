import {createAuthPort} from '../adapters/supabase/auth';
import {client} from '../adapters/supabase/client';
import {createContactosRepository} from '../adapters/supabase/contactos';
import {createSeguimientoRepository} from '../adapters/supabase/seguimiento';
import {EventBus,type CoreEvent} from '../core/events/bus';
import type {AuthPort} from '../core/auth/contract';
import {ModuleRegistry} from '../core/modules/registry';
import {contactosManifest} from '../modules/contactos/manifest';
import {cotizacionesManifest} from '../modules/cotizaciones/manifest';
import type {ContactosRepository} from '../modules/contactos/contract';
import type {SeguimientoRepository} from '../modules/contactos/seguimiento';
export function createRegistry(){return new ModuleRegistry([contactosManifest,cotizacionesManifest]);}
export interface AppServices {auth:AuthPort;createRegistry:()=>ModuleRegistry;contactos:ContactosRepository;seguimiento:SeguimientoRepository;publish:(event:CoreEvent)=>void;}
export function createAppServices():AppServices{
 const bus=new EventBus();
 return {auth:createAuthPort(),createRegistry,contactos:createContactosRepository(client),seguimiento:createSeguimientoRepository(client),publish:event=>bus.publish(event)};
}
