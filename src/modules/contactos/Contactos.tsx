import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import type { CoreEvent } from '../../core/events/bus';
import { estados, origenes, validarContacto, type Contacto, type ContactoInput, type ContactosRepository } from './contract';
import { createContactSave, filtrarContactos } from './workflow';
import { Seguimiento } from './Seguimiento';
import { Respaldo } from './Respaldo';
import { QA } from './QAAceptacion';
import type { SeguimientoRepository } from './seguimiento';
import './contactos.css';

const empty: ContactoInput = {
  nombre: '', empresa: null, telefono: null, correo: null, origen: 'otro', estado: 'nuevo', notas: null,
};

type LoadState = { kind: 'loading' | 'error' } | { kind: 'ready'; contactos: Contacto[] };
type Editor = { previous: Contacto | null; input: ContactoInput; operationId?: string };

export function Contactos({ repository, seguimiento, publish }: {
  repository: ContactosRepository;
  seguimiento: SeguimientoRepository;
  publish: (event: CoreEvent) => void;
}) {
  const [detail,setDetail]=useState<Contacto|null>(null);
  const [backup,setBackup]=useState(false);
  const [qa,setQA]=useState(false);
  const [list, setList] = useState<LoadState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [estado, setEstado] = useState<Contacto['estado'] | ''>('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const scope = useRef<AbortController | null>(null);
  const pending = useRef(false);
  const [save] = useState(() => createContactSave(repository, publish));

  useLayoutEffect(() => {
    const controller = new AbortController();
    scope.current = controller;
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const signal = scope.current?.signal;
    let active = true;
    repository.list(signal).then(
      contactos => { if (active && !signal?.aborted) setList({ kind: 'ready', contactos }); },
      () => { if (active && !signal?.aborted) setList({ kind: 'error' }); },
    );
    return () => { active = false; };
  }, [repository, attempt]);

  function reload() {
    setList({ kind: 'loading' });
    setAttempt(value => value + 1);
  }

  function openEditor(previous: Contacto | null) {
    setError('');
    setNotice('');
    setEditor({ previous, input: previous ?? empty, operationId: previous ? undefined : crypto.randomUUID() });
  }

  function change<K extends keyof ContactoInput>(key: K, value: ContactoInput[K]) {
    setEditor(current => current && { ...current, input: { ...current.input, [key]: value } });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const signal = scope.current?.signal;
    if (!editor || !signal || signal.aborted || pending.current) return;
    setError('');
    let input: ContactoInput;
    try {
      input = validarContacto(editor.input);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Revisa los datos.');
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      const saved = await save(input, editor.previous, signal, editor.operationId);
      if (!saved || signal.aborted) return;
      setList(current => current.kind === 'ready' ? {
        kind: 'ready',
        contactos: [saved, ...current.contactos.filter(contact => contact.id !== saved.id)]
          .sort((a, b) => Date.parse(b.actualizado_en) - Date.parse(a.actualizado_en) || a.id.localeCompare(b.id)),
      } : current);
      setEditor(null);
      setNotice(editor.previous ? 'Cambios guardados.' : 'Contacto creado.');
    } catch {
      if (!signal.aborted) setError(editor.previous
        ? 'No se pudieron confirmar los cambios. Revisa tu conexión o vuelve al listado para recargar el contacto.'
        : 'No se pudo confirmar la creación. Reintentar conserva el identificador de esta operación. Si cancelas, revisa el listado antes de crear otro contacto.');
    } finally {
      pending.current = false;
      if (!signal.aborted) setBusy(false);
    }
  }

  if(detail)return <Seguimiento key={detail.id} contacto={detail} repository={seguimiento} publish={publish} close={()=>{setDetail(null);reload();}}/>;
  if(qa)return <QA repository={repository} seguimiento={seguimiento} publish={publish} close={()=>{setQA(false);reload();}}/>;
  if(backup)return <Respaldo repository={seguimiento} close={()=>{setBackup(false);reload();}}/>;
  const results = list.kind === 'ready' ? filtrarContactos(list.contactos, query, estado) : [];
  return <section className="panel contactos" aria-labelledby="contactos-title">
    <h1 id="contactos-title">Contactos y prospectos</h1>
    {list.kind === 'loading' && <p role="status">Cargando contactos…</p>}
    {list.kind === 'error' && <>
      <p className="error" role="alert">No se pudieron cargar los contactos.</p>
      <button type="button" onClick={reload}>Reintentar</button>
    </>}
    {notice && <p role="status">{notice}</p>}
    {editor && <form onSubmit={submit}>
      <h2>{editor.previous ? 'Editar contacto' : 'Nuevo contacto'}</h2>
      <fieldset disabled={busy}>
        <label>Nombre <input required autoFocus value={editor.input.nombre} onChange={e => change('nombre', e.target.value)} /></label>
        <label>Empresa <input value={editor.input.empresa ?? ''} onChange={e => change('empresa', e.target.value)} /></label>
        <label>Teléfono <input type="tel" value={editor.input.telefono ?? ''} onChange={e => change('telefono', e.target.value)} /></label>
        <label>Correo <input type="email" value={editor.input.correo ?? ''} onChange={e => change('correo', e.target.value)} /></label>
        <div className="contactos-field"><label htmlFor="contacto-origen">Origen</label><select id="contacto-origen" value={editor.input.origen} onChange={e => change('origen', e.target.value as ContactoInput['origen'])}>
          {origenes.map(value => <option key={value} value={value}>{value}</option>)}
        </select></div>
        <div className="contactos-field"><label htmlFor="contacto-estado">Estado</label><select id="contacto-estado" value={editor.input.estado} onChange={e => change('estado', e.target.value as ContactoInput['estado'])}>
          {estados.map(value => <option key={value} value={value}>{value}</option>)}
        </select></div>
        <label>Notas <textarea rows={3} value={editor.input.notas ?? ''} onChange={e => change('notas', e.target.value)} /></label>
        <div className="contactos-actions">
          <button type="submit">{error && !editor.previous ? 'Reintentar misma creación' : 'Guardar'}</button>
          <button type="button" onClick={() => { setEditor(null); setError(''); if (error) reload(); }}>Cancelar</button>
        </div>
      </fieldset>
      {busy && <p role="status">Guardando…</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </form>}
    {list.kind === 'ready' && !editor && <>
      <div className="contactos-actions"><button type="button" onClick={() => openEditor(null)}>Nuevo contacto</button><button type="button" onClick={()=>setBackup(true)}>Exportación y respaldo</button><button type="button" onClick={()=>setQA(true)}>QA de aceptación</button></div>
      {list.contactos.length === 0 ? <p>Aún no hay contactos.</p> : <>
        <div className="contactos-filters">
          <label>Buscar por nombre, empresa, teléfono o correo
            <input type="search" value={query} onChange={e => setQuery(e.target.value)} />
          </label>
          <div className="contactos-field"><label htmlFor="contactos-filtro-estado">Filtrar por estado</label>
            <select id="contactos-filtro-estado" value={estado} onChange={e => setEstado(e.target.value as typeof estado)}>
              <option value="">Todos</option>
              {estados.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
          </div>
        </div>
        {!results.length && <p role="status">No hay contactos que coincidan con la búsqueda y el filtro.</p>}
        {results.length > 0 && <ul>
          {results.map(contact => <li key={contact.id}>
            <div><strong>{contact.nombre}</strong><span>{contact.empresa && `${contact.empresa} · `}{contact.estado}</span></div>
            <div className="contactos-actions"><button type="button" aria-label={`Editar a ${contact.nombre}`} onClick={() => openEditor(contact)}>Editar</button><button type="button" aria-label={`Seguimiento de ${contact.nombre}`} onClick={()=>setDetail(contact)}>Seguimiento</button></div>
          </li>)}
        </ul>}
      </>}
    </>}
  </section>;
}
