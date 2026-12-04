import {Component,useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore,type ReactNode,type FormEvent} from 'react';
import {Link,useLocation,useNavigate,useNavigationType,useBlocker} from 'react-router';
import type {AppServices} from './composition';
import type {AuthStatus} from '../core/auth/contract';
import {canonicalQuery,resolveRoute,safeReturn,routeGate,type RouteMatch,type QueryRule} from '../core/navigation/routes';
import {createProtectionStore,NavigationMemory} from '../core/navigation/protection';
import {ProtectionContext} from '../core/navigation/guard';
import {Contactos} from '../modules/contactos/Contactos';
import {Respaldo} from '../modules/contactos/Respaldo';
import {estados} from '../modules/contactos/contract';
import './styles.css';

function Login({auth}: {auth: AppServices['auth']}) {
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

const queryRules=(route:RouteMatch):readonly QueryRule[]=>route.kind==='module'&&route.pattern==='/contactos'?[{key:'estado',values:estados}]:[];
class ModuleBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<section className="panel"><h1>Módulo no disponible</h1><p role="alert">No se pudo mostrar esta vista.</p><Link to="/">Volver a Inicio</Link></section>:this.props.children;}
}
function Neutral({title,children}:{title:string;children:ReactNode}){
 return <section className="panel"><h1>{title}</h1><p>{children}</p><Link className="route-link" to="/">Volver a Inicio</Link></section>;
}
function PrivateShell({services,identity,registry,close,logoutError}:{services:AppServices;identity:{id:string;email:string|null};registry:ReturnType<AppServices['createRegistry']>;close:()=>void;logoutError:string}){
 const loc=useLocation(),go=useNavigate(),navType=useNavigationType();
 const [store]=useState(createProtectionStore),[memory]=useState(()=>new NavigationMemory());
 const mode=useSyncExternalStore(store.subscribe,store.get,store.get),blocker=useBlocker(()=>store.get()!=='none');
 const [,refresh]=useState(0),[notice,setNotice]=useState('');
 const main=useRef<HTMLElement>(null),first=useRef(true);
 useLayoutEffect(()=>()=>{store.clear();memory.clear();},[store,memory]);
 useEffect(()=>{if(blocker.state==='blocked'&&mode==='none')blocker.reset();},[blocker,mode]);
 useEffect(()=>{
   if(mode==='none')return;
   function before(e:BeforeUnloadEvent){if(store.get()!=='none'){e.preventDefault();e.returnValue='';}}
   window.addEventListener('beforeunload',before);return ()=>window.removeEventListener('beforeunload',before);
 },[mode,store]);
 useEffect(()=>{
   if(first.current){first.current=false;return;}
   if(document.activeElement?.tagName!=='INPUT'&&document.activeElement?.tagName!=='TEXTAREA')main.current?.focus({preventScroll:true});
 },[loc.pathname]);
 function toggle(id:string){
   if(store.get()!=='none'){setNotice('Resuelve la operación actual antes de cambiar módulos.');return;}
   const current=registry.get(id);if(!current)return;
   registry.setEnabled(id,!current.enabled);refresh(x=>x+1);
 }
 function logout(){
   const protection=store.get();
   if(protection==='pending'||protection==='uncertain'){setNotice('Resuelve la escritura pendiente antes de cerrar la sesión.');return;}
   if(protection==='dirty'&&!window.confirm('¿Descartar el formulario sin guardar y cerrar sesión?'))return;
   store.clear();memory.clear();close();
 }
 const entries=[{label:'Inicio',to:'/',id:''},{label:'Contactos',to:'/contactos',id:'contactos'},{label:'Cotizaciones',to:'/cotizaciones',id:'cotizaciones'},{label:'Servicios',to:'/servicios',id:'cotizaciones'}].filter(x=>!x.id||registry.get(x.id)?.enabled);
 const active=resolveRoute(loc.pathname,registry.list());
 const routeView=active.kind==='not-found'?<Neutral title="Página no encontrada">La ruta no está disponible.</Neutral>:
 active.kind==='module'&&!active.enabled?<Neutral title="Módulo desactivado">Actívalo desde Ajustes para utilizarlo.</Neutral>:
 active.kind==='module'&&active.moduleId==='contactos'?<ModuleBoundary key="contactos"><Contactos repository={services.contactos} seguimiento={services.seguimiento} publish={services.publish} route={active} navigate={(path,replace=false)=>void go(path,{replace})} entryKey={loc.key} search={loc.search} navigationType={navType} memory={memory}/></ModuleBoundary>:
 active.kind==='module'&&active.moduleId==='cotizaciones'?<Neutral title={active.pattern.startsWith('/servicios')?'Servicios — en preparación':'Cotizaciones — en preparación'}>La interfaz operativa corresponde a P3.3. Esta vista no realiza consultas ni escrituras.</Neutral>:
 active.kind==='core'&&active.pattern==='/ajustes/respaldo'?<ModuleBoundary key="respaldo"><Respaldo repository={services.seguimiento} close={()=>void go('/ajustes')} closeLabel="Volver a ajustes"/></ModuleBoundary>:
 active.kind==='core'&&active.pattern==='/ajustes'?<section className="panel"><h1>Ajustes</h1><div className="session-bar"><span>{identity.email??'Cuenta autorizada'}</span><button onClick={logout}>Cerrar sesión</button></div><h2>Módulos</h2>{registry.list().map(entry=><div className="module-row" key={entry.manifest.id}><div><strong>{entry.manifest.nombre}</strong><small>Contrato v1 · módulo compilado</small></div><button aria-pressed={entry.enabled} onClick={()=>toggle(entry.manifest.id)}>{entry.enabled?'Desactivar':'Activar'}</button></div>)}<p><Link className="route-link" to="/ajustes/respaldo">Exportación y respaldo de Contactos</Link></p><p><a className="route-link" href="/third-party-routing.txt" target="_blank" rel="noopener noreferrer">Licencias del motor de navegación</a></p></section>:
 <section className="panel"><h1>Inicio</h1><p>Selecciona un módulo para continuar.</p><div className="quick-links">{entries.filter(x=>x.id).map(x=><Link key={x.to} className="route-link" to={x.to}>{x.label}</Link>)}</div><p className="hint">Versión candidata. Contactos operativo; catálogo y cotizaciones en preparación.</p></section>;
 return <ProtectionContext.Provider value={store}><div className="layout private-layout">
 <button className="skip-link" onClick={()=>main.current?.focus()}>Saltar al contenido</button>
 <header><div className="brand">CRM Modular</div><Link className="header-link" to="/ajustes" aria-current={active.kind==='core'&&active.pattern.startsWith('/ajustes')?'page':undefined}>Ajustes</Link></header>
 <nav className="primary-nav" aria-label="Principal">{entries.map(x=><Link key={x.to} to={x.to} aria-current={x.to==='/'?loc.pathname==='/'?'page':undefined:loc.pathname===x.to||loc.pathname.startsWith(x.to+'/')?'page':undefined}>{x.label}</Link>)}</nav>
 <main id="contenido" ref={main} tabIndex={-1}>
 {logoutError&&<p role="alert" className="error">{logoutError}</p>}{notice&&<p role="status">{notice}</p>}
 {blocker.state==='blocked'&&<section className="panel navigation-warning" role="alert" aria-label="Navegación interrumpida"><h2>Operación sin cerrar</h2><p>{mode==='dirty'?'Hay datos sin guardar. Puedes permanecer o descartarlos.':'La escritura debe resolverse antes de cambiar de vista.'}</p><div className="quick-links"><button autoFocus onClick={()=>blocker.reset()}>Permanecer</button>{mode==='dirty'&&<button onClick={()=>{store.clear();blocker.proceed();}}>Descartar y continuar</button>}</div></section>}
 {routeView}{!!registry.rejected.length&&<p role="alert" className="banner">Se rechazaron módulos incompatibles.</p>}
 </main><footer>CRM Modular · candidato P3.2</footer></div></ProtectionContext.Provider>;
}
export function App({services}:{services:AppServices}){
 const location=useLocation(),navigate=useNavigate();
 const [registry,setRegistry]=useState(()=>services.createRegistry());
 const [status,setStatus]=useState<AuthStatus>({kind:'loading'});
 const previous=useRef<AuthStatus>({kind:'loading'}),[epoch,setEpoch]=useState(0);
 const initial=useRef(safeReturn(location.pathname+location.search+location.hash,registry.list(),queryRules));
 const identityChanged=useRef(false);
 const [closing,setClosing]=useState(false),[logoutError,setLogoutError]=useState('');
 useEffect(()=>services.auth.subscribe(next=>{
   const old=previous.current;
   if(old.kind==='signed-in'&&(next.kind!=='signed-in'||next.identity.id!==old.identity.id)){
     initial.current='/';identityChanged.current=true;setEpoch(x=>x+1);setRegistry(services.createRegistry());
   }
   previous.current=next;setStatus(next);
 }),[services]);
 const route=resolveRoute(location.pathname,registry.list()),gate=routeGate(status.kind,route,closing);
 const cleanQuery=canonicalQuery(location.search,queryRules(route));
 const needsSanitize=cleanQuery===null||cleanQuery!==location.search||location.hash!=='';
 useEffect(()=>{
   if(closing||status.kind==='loading'||status.kind==='unconfigured')return;
   if(status.kind==='signed-out'||status.kind==='denied'){
     if(status.kind==='denied')initial.current='/';
     if(location.pathname!=='/login'||location.search||location.hash)void navigate('/login',{replace:true});
     identityChanged.current=false;return;
   }
   if(identityChanged.current){identityChanged.current=false;initial.current='/';void navigate('/',{replace:true});return;}
   if(location.pathname==='/login'){const dest=safeReturn(initial.current,registry.list(),queryRules);initial.current='/';void navigate(dest,{replace:true});return;}
   if(needsSanitize)void navigate(location.pathname+(cleanQuery??''),{replace:true});
 },[status,closing,location.pathname,location.search,location.hash,registry,navigate,needsSanitize,cleanQuery]);
 async function close(){
   initial.current='/';setLogoutError('');setClosing(true);
   try{await services.auth.signOut();void navigate('/login',{replace:true});}
   catch{setLogoutError('No fue posible confirmar el cierre de sesión. Inténtalo de nuevo.');}
   finally{setClosing(false);}
 }
 if(status.kind==='signed-in'&&!closing&&!identityChanged.current&&!needsSanitize&&location.pathname!=='/login')
   return <PrivateShell key={epoch+':'+status.identity.id} services={services} identity={status.identity} registry={registry} close={()=>void close()} logoutError={logoutError}/>;
 return <div className="layout"><header><div className="brand">CRM Modular</div></header><main>
 {gate==='unconfigured'?<section className="panel"><h1>Configuración pendiente</h1><p role="alert">El acceso estará disponible cuando se configure la autenticación.</p></section>:
 gate==='login'?<Login auth={services.auth}/>:
 gate==='denied'?<section className="panel"><h1>Acceso no autorizado</h1><p>La sesión no corresponde a la cuenta permitida.</p><button disabled={closing} onClick={()=>void close()}>Cerrar sesión</button></section>:
 <p role="status">Comprobando sesión…</p>}
 {logoutError&&<p role="alert" className="error">{logoutError}</p>}</main></div>;
}
