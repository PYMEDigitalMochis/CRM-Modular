import {useEffect,useLayoutEffect,useRef,useState,type FormEvent} from 'react';
import type {CoreEvent} from '../../core/events/bus';
import type {RouteMatch} from '../../core/navigation/routes';
import type {NavigationMemory} from '../../core/navigation/protection';
import {useProtection} from '../../core/navigation/guard';
import {estados,origenes,validarContacto,type Contacto,type ContactoInput,type ContactosRepository} from './contract';
import {createContactSave,filtrarContactos} from './workflow';
import {Seguimiento} from './Seguimiento';
import {QA} from './QAAceptacion';
import type {SeguimientoRepository} from './seguimiento';
import './contactos.css';
const empty:ContactoInput={nombre:'',empresa:null,telefono:null,correo:null,origen:'otro',estado:'nuevo',notas:null};
type LoadState={kind:'loading'}|{kind:'error'}|{kind:'ready';contactos:Contacto[]};
type Nav=(path:string,replace?:boolean)=>void;
type EditorMode='dirty'|'pending'|'uncertain';
function Editor({previous,repository,publish,complete,cancel}:{previous:Contacto|null;repository:ContactosRepository;publish:(e:CoreEvent)=>void;complete:(c:Contacto)=>void;cancel:()=>void}){
 const [input,setInput]=useState<ContactoInput>(previous??empty),[operationId]=useState(()=>previous?undefined:crypto.randomUUID());
 const [mode,setMode]=useState<EditorMode>('dirty'),[error,setError]=useState('');
 const guard=useProtection(mode),scope=useRef<AbortController|null>(null),pending=useRef(false);
 const [save]=useState(()=>createContactSave(repository,publish));
 useLayoutEffect(()=>{const c=new AbortController();scope.current=c;return()=>c.abort();},[]);
 function change<K extends keyof ContactoInput>(key:K,value:ContactoInput[K]){setInput(x=>({...x,[key]:value}));}
 async function submit(e:FormEvent){
  e.preventDefault();const signal=scope.current?.signal;if(!signal||signal.aborted||pending.current)return;
  let payload:ContactoInput;try{payload=validarContacto(input);}catch(c){setError(c instanceof Error?c.message:'Revisa los datos.');return;}
  pending.current=true;guard('pending');setMode('pending');setError('');
  try{const result=await save(payload,previous,signal,operationId);if(!result||signal.aborted)return;guard();complete(result);}
  catch{if(!signal.aborted){guard('uncertain');setMode('uncertain');setError(previous?'No se confirmaron los cambios. Reintenta o vuelve a leer el contacto.':'No se confirmó la creación. Reintenta exactamente el mismo borrador para reconciliar el identificador.');}}
  finally{pending.current=false;}
 }
 function discard(){if(mode==='pending'||(mode==='uncertain'&&!previous))return;if(!window.confirm(mode==='uncertain'?'¿Volver al listado y recargar el contacto antes de editar de nuevo?':'¿Descartar los datos sin guardar?'))return;guard();cancel();}
 return <section className="panel contactos"><h1>{previous?'Editar contacto':'Nuevo contacto'}</h1><form onSubmit={submit}>
 <fieldset disabled={mode!=='dirty'}>
 <label>Nombre <input required autoFocus value={input.nombre} onChange={e=>change('nombre',e.target.value)}/></label>
 <label>Empresa <input value={input.empresa??''} onChange={e=>change('empresa',e.target.value)}/></label>
 <label>Teléfono <input type="tel" value={input.telefono??''} onChange={e=>change('telefono',e.target.value)}/></label>
 <label>Correo <input type="email" value={input.correo??''} onChange={e=>change('correo',e.target.value)}/></label>
 <label>Origen<select value={input.origen} onChange={e=>change('origen',e.target.value as ContactoInput['origen'])}>{origenes.map(v=><option key={v}>{v}</option>)}</select></label>
 <label>Estado<select value={input.estado} onChange={e=>change('estado',e.target.value as ContactoInput['estado'])}>{estados.map(v=><option key={v}>{v}</option>)}</select></label>
 <label>Notas<textarea rows={3} value={input.notas??''} onChange={e=>change('notas',e.target.value)}/></label>
 </fieldset><div className="contactos-actions"><button type="submit" disabled={mode==='pending'}>{mode==='uncertain'?'Reintentar misma operación':'Guardar'}</button><button type="button" disabled={mode==='pending'||(mode==='uncertain'&&!previous)} onClick={discard}>{mode==='uncertain'?'Cancelar y recargar':'Cancelar'}</button></div>
 {mode==='pending'&&<p role="status">Guardando…</p>}{error&&<p role="alert" className="error">{error}</p>}</form></section>;
}
function ContactList({contactos,entryKey,memory,navigationType,search,navigate,openQA,notice}:{contactos:Contacto[];entryKey:string;memory:NavigationMemory;navigationType:string;search:string;navigate:Nav;openQA:()=>void;notice:string}){
 const [query,setQuery]=useState(()=>memory.read(entryKey)?.query??''),queryRef=useRef(query);
 const selected=new URLSearchParams(search).get('estado')??'',estado=estados.includes(selected as Contacto['estado'])?selected as Contacto['estado']:'';
 useLayoutEffect(()=>{
  const fallback=memory.consumeReturn(),saved=memory.read(entryKey)??fallback,next=saved?.query??(navigationType==='REPLACE'?queryRef.current:'');
  queryRef.current=next;setQuery(next);window.scrollTo(0,saved?.scroll??0);
  function remember(){memory.write(entryKey,{query:queryRef.current,scroll:window.scrollY});}
  remember();window.addEventListener('scroll',remember,{passive:true});return()=>{remember();window.removeEventListener('scroll',remember);};
 },[entryKey,memory,navigationType]);
 const results=filtrarContactos(contactos,query,estado);
 return <section className="panel contactos"><h1>Contactos y prospectos</h1>{notice&&<p role="status">{notice}</p>}
 <div className="contactos-actions"><button onClick={()=>navigate('/contactos/nuevo')}>Nuevo contacto</button><button onClick={()=>navigate('/ajustes/respaldo')}>Exportación y respaldo</button><button onClick={openQA}>QA de aceptación</button></div>
 {!contactos.length?<p>Aún no hay contactos.</p>:<>
 <div className="contactos-filters"><label>Buscar por nombre, empresa, teléfono o correo<input type="search" maxLength={500} value={query} onChange={e=>{queryRef.current=e.target.value;setQuery(e.target.value);memory.write(entryKey,{query:e.target.value,scroll:window.scrollY});}}/></label><label>Filtrar por estado<select value={estado} onChange={e=>navigate('/contactos'+(e.target.value?'?estado='+e.target.value:''),true)}><option value="">Todos</option>{estados.map(v=><option key={v}>{v}</option>)}</select></label></div>
 {!results.length?<p role="status">No hay contactos que coincidan con la búsqueda y el filtro.</p>:<ul>{results.map(c=><li key={c.id}><div><strong>{c.nombre}</strong><span>{c.empresa&&c.empresa+' · '}{c.estado}</span></div><div className="contactos-actions"><button aria-label={'Editar a '+c.nombre} onClick={()=>navigate('/contactos/'+c.id+'/editar')}>Editar</button><button aria-label={'Seguimiento de '+c.nombre} onClick={()=>navigate('/contactos/'+c.id)}>Seguimiento</button></div></li>)}</ul>}</>}
 </section>;
}
export function Contactos({repository,seguimiento,publish,route,navigate,entryKey,search,navigationType,memory}:{
 repository:ContactosRepository;seguimiento:SeguimientoRepository;publish:(event:CoreEvent)=>void;route:Extract<RouteMatch,{kind:'module'}>;navigate:Nav;entryKey:string;search:string;navigationType:string;memory:NavigationMemory;
}){
 const [list,setList]=useState<LoadState>({kind:'loading'}),[attempt,setAttempt]=useState(0),[qa,setQA]=useState(false),[notice,setNotice]=useState('');
 const lastList=useRef<{key:string;search:string}|null>(null);
 useLayoutEffect(()=>{if(route.pattern==='/contactos')lastList.current={key:entryKey,search};},[route.pattern,entryKey,search]);
 useEffect(()=>{const c=new AbortController();repository.list(c.signal).then(v=>{if(!c.signal.aborted)setList({kind:'ready',contactos:v});},()=>{if(!c.signal.aborted)setList({kind:'error'});});return()=>c.abort();},[repository,attempt]);
 useEffect(()=>{setQA(false);},[entryKey]);
 useLayoutEffect(()=>()=>{memory.consumeReturn();},[memory]);
 function reload(){setList({kind:'loading'});setAttempt(x=>x+1);}
 function toList(){const last=lastList.current;if(last)memory.prepareReturn(last.key);navigate('/contactos'+(last?.search??''));}
 function saved(c:Contacto){setList(old=>old.kind==='ready'?{kind:'ready',contactos:[c,...old.contactos.filter(x=>x.id!==c.id)].sort((a,b)=>Date.parse(b.actualizado_en)-Date.parse(a.actualizado_en)||a.id.localeCompare(b.id))}:old);setNotice('Cambios guardados.');navigate('/contactos/'+c.id,true);}
 if(list.kind==='loading')return <section className="panel"><h1>Contactos</h1><p role="status">Cargando contactos…</p></section>;
 if(list.kind==='error')return <section className="panel"><h1>Contactos</h1><p role="alert">No se pudieron cargar los contactos.</p><button onClick={reload}>Reintentar</button></section>;
 if(route.pattern==='/contactos/nuevo')return <Editor key="nuevo" previous={null} repository={repository} publish={publish} complete={saved} cancel={()=>{reload();toList();}}/>;
 if(route.id){const c=list.contactos.find(x=>x.id===route.id);if(!c)return <section className="panel"><h1>Contacto no disponible</h1><p>El recurso no está disponible.</p><button onClick={toList}>Volver a contactos</button></section>;if(route.pattern.endsWith('/editar'))return <Editor key={c.id} previous={c} repository={repository} publish={publish} complete={saved} cancel={()=>{reload();toList();}}/>;return <Seguimiento key={c.id} contacto={c} repository={seguimiento} publish={publish} close={toList}/>;}
 if(qa)return <QA repository={repository} seguimiento={seguimiento} publish={publish} close={()=>{setQA(false);reload();}}/>;
 return <ContactList contactos={list.contactos} entryKey={entryKey} memory={memory} search={search} navigationType={navigationType} navigate={navigate} openQA={()=>setQA(true)} notice={notice}/>;
}
