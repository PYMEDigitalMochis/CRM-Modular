import { createClient } from '@supabase/supabase-js';
import { evaluateIdentity } from '../../core/auth/policy';
import type { AuthPort, AuthStatus } from '../../core/auth/contract';
import { readAuthConfig } from './config';

const { config } = readAuthConfig({
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  VITE_ALLOWED_USER_ID: import.meta.env.VITE_ALLOWED_USER_ID,
});

export function createAuthPort(): AuthPort {
  if (!config) {
    return { subscribe: (notify) => { notify({ kind: 'unconfigured' }); return () => {}; },
      signIn: async () => { throw new Error('Supabase no está configurado.'); },
      signOut: async () => {} };
  }
  const { url, publicKey, allowedId } = config;
  const client = createClient(url, publicKey, {
    auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  });
  return {
    subscribe(notify: (status: AuthStatus) => void) {
      let active = true;
      notify({ kind: 'loading' });
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        if (!active) return;
        const user = session?.user;
        notify(evaluateIdentity(user ? { id: user.id, email: user.email ?? null } : null, allowedId));
      });
      return () => { active = false; data.subscription.unsubscribe(); };
    },
    async signIn(email, password) {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error?.code === 'invalid_credentials') {
        throw new Error('El correo o la contraseña no son correctos.');
      }
      if (error) throw new Error('No se pudo iniciar sesión. Inténtalo de nuevo en unos minutos.');
      if (data.user?.id !== allowedId) {
        await client.auth.signOut();
        throw new Error('Esta cuenta no está autorizada.');
      }
    },
    async signOut() {
      const { error } = await client.auth.signOut();
      if (error) throw new Error('No se pudo cerrar la sesión.');
    },
  };
}
