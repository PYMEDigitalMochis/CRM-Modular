import { useEffect, useState, type FormEvent } from 'react';
import { registry, auth, contactos, seguimiento, publish } from './composition';
import type { AuthStatus } from '../core/auth/contract';
import { Contactos } from '../modules/contactos/Contactos';
import './styles.css';

function Login({ hidden }: { hidden: boolean }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setError(''); setBusy(true);
    try { await auth.signIn(email.trim(), password); setPassword(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Error de acceso.'); }
    finally { setBusy(false); }
  };
  if (hidden) return null;
  return <section className="panel"><h1>Acceso privado</h1>
    <p>Solo la cuenta autorizada puede utilizar este prototipo.</p>
    <form onSubmit={submit} className="login-form">
      <label htmlFor="email">Correo electrónico</label>
      <input id="email" type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} />
      <label htmlFor="password">Contraseña</label>
      <input id="password" type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
      <button type="submit" disabled={busy}>{busy ? 'Comprobando...' : 'Iniciar sesión'}</button>
    </form>
    {error && <p role="alert" className="error">{error}</p>}
  </section>;
}

export function App() {
  const [status, setStatus] = useState<AuthStatus>({ kind: 'loading' });
  const [enabled, setEnabled] = useState(registry.get('contactos')?.enabled ?? false);
  const [page, setPage] = useState<'inicio' | 'contactos'>('inicio');
  const [logoutError, setLogoutError] = useState('');
  const [closingSession, setClosingSession] = useState(false);
  useEffect(() => auth.subscribe(next => {
    setStatus(next);
    if (next.kind !== 'signed-in') setPage('inicio');
  }), []);
  const toggle = () => {
    const next = !enabled; registry.setEnabled('contactos', next); setEnabled(next);
    if (!next) setPage('inicio');
  };
  const closeSession = async () => {
    setLogoutError('');
    setClosingSession(true);
    try {
      await auth.signOut();
      setPage('inicio');
    } catch {
      setLogoutError('No fue posible cerrar la sesión. Inténtalo de nuevo.');
    } finally {
      setClosingSession(false);
    }
  };
  const loggedIn = status.kind === 'signed-in';
  return <div className="layout">
    <header><div className="brand">Agencia <span>· Núcleo</span></div><span className="version">Prototipo 0.4</span></header>
    <main>
      {status.kind === 'unconfigured' && <section className="panel"><h1>Configuración pendiente</h1><p role="alert">El acceso estará disponible cuando se complete la configuración de autenticación de esta versión.</p></section>}
      {status.kind === 'loading' && <p role="status">Comprobando sesión…</p>}
      {(status.kind === 'signed-out' || status.kind === 'denied') && <Login hidden={status.kind === 'denied'} />}
      {status.kind === 'denied' && <section className="panel"><h1>Acceso no autorizado</h1><p>La sesión no corresponde a la cuenta permitida.</p><button disabled={closingSession} onClick={closeSession}>Cerrar sesión</button></section>}
      {loggedIn && <>
        <div className="session-bar"><span>{status.identity.email ?? 'Cuenta autorizada'}</span> <button disabled={closingSession} onClick={closeSession}>Cerrar sesión</button></div>
        <nav aria-label="Principal"><button aria-current={page === 'inicio' ? 'page' : undefined} onClick={() => setPage('inicio')}>Inicio</button>
          {enabled && <button aria-current={page === 'contactos' ? 'page' : undefined} onClick={() => setPage('contactos')}>Contactos</button>}
        </nav>
        {page === 'inicio' ? <section className="panel"><h1>Núcleo mínimo</h1>
          <p>Consulta los módulos disponibles y activa Contactos para gestionar prospectos.</p>
          <div className="module-row"><div><strong>Contactos y prospectos</strong><small>Contrato v1 · Módulo compilado</small></div>
            <button onClick={toggle} aria-pressed={enabled}>{enabled ? 'Desactivar' : 'Activar'}</button></div>
        </section> : enabled && !closingSession ? <Contactos key={status.identity.id} repository={contactos} seguimiento={seguimiento} publish={publish} /> : null}</>}
      {logoutError && <p role="alert" className="error">{logoutError}</p>}
      {!!registry.rejected.length && <div role="alert" className="banner">Módulos rechazados: {registry.rejected.join('; ')}</div>}
    </main><footer>CRM Modular</footer>
  </div>;
}
