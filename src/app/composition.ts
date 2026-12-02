import { createAuthPort } from '../adapters/supabase/auth';
import { client } from '../adapters/supabase/client';
import { createContactosRepository } from '../adapters/supabase/contactos';
import { createSeguimientoRepository } from '../adapters/supabase/seguimiento';
import { EventBus, type CoreEvent } from '../core/events/bus';
import { ModuleRegistry } from '../core/modules/registry';
import { contactosManifest } from '../modules/contactos/manifest';

/** Único lugar donde la aplicación enlaza el núcleo con módulos concretos. */
export const registry = new ModuleRegistry([contactosManifest]);
export const bus = new EventBus();
export const auth = createAuthPort();
export const contactos = createContactosRepository(client);
export const seguimiento = createSeguimientoRepository(client);
export const publish = (event: CoreEvent) => bus.publish(event);
