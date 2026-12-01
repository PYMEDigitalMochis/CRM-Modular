import { evaluateIdentity } from '../../core/auth/policy';
import type { AuthPort, AuthStatus } from '../../core/auth/contract';
import { allowedId as configuredId, client as sharedClient } from './client';

export function createAuthPort(): AuthPort {
  const client = sharedClient;
  const allowedId = configuredId;
  if (!client || !allowedId) {
    return { subscribe: (notify) => { notify({ kind: 'unconfigured' }); return () => {}; },
      signIn: async () => { throw new Error('Supabase no está configurado.'); },
      signOut: async () => {} };
  }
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
