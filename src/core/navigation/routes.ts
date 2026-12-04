import type { RegisteredModule } from '../modules/contract.ts';

export const UUID_CANONICO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const RUTAS_NUCLEO = ['/', '/login', '/ajustes', '/ajustes/respaldo'] as const;
const RESERVED = new Set(['login','ajustes']);
export const isModulePattern = (pattern: string): boolean =>
  /^\/[a-z][a-z0-9_-]*(?:\/(?:[a-z][a-z0-9_-]*|:id))*$/.test(pattern) &&
  !RESERVED.has(pattern.split('/')[1]) &&
  pattern.split('/').filter(x=>x===':id').length<=1;

export function routeNamespace(pattern: string): string { return pattern.split('/')[1] ?? ''; }
export type RouteMatch =
 | { kind:'core'; pattern:typeof RUTAS_NUCLEO[number]; path:string }
 | { kind:'module'; moduleId:string; enabled:boolean; pattern:string; path:string; id?:string }
 | { kind:'not-found' };
function match(pattern:string,path:string): {id?:string}|null {
  const a=pattern.split('/'),b=path.split('/');
  if(a.length!==b.length) return null;
  let id:string|undefined;
  for(let i=0;i<a.length;i++){
    if(a[i]===':id'){ if(!UUID_CANONICO.test(b[i])) return null; id=b[i]; }
    else if(a[i]!==b[i]) return null;
  }
  return id===undefined?{}:{id};
}
/** Resolver rutas sin decodificar valores hostiles ni consultar datos. */
export function resolveRoute(path:string, modules:readonly RegisteredModule[]):RouteMatch {
  if(path.length>240 || !/^\/[a-z0-9_/-]*$/.test(path) || path.includes('//') || (path.length>1&&path.endsWith('/'))) return {kind:'not-found'};
  const core=RUTAS_NUCLEO.find(p=>p===path);
  if(core!==undefined)return {kind:'core',pattern:core,path};
  for(const entry of modules){
    for(const pattern of [...entry.manifest.rutas].sort((a,b)=>Number(a.includes(':id'))-Number(b.includes(':id')))){
      if(!isModulePattern(pattern))continue;
      const result=match(pattern,path);
      if(result)return {kind:'module',moduleId:entry.manifest.id,enabled:entry.enabled,pattern,path,...result};
    }
  }
  return {kind:'not-found'};
}
export interface QueryRule { readonly key:string; readonly values:readonly string[]; }
/** Solo parámetros expresamente enumerados; no búsquedas, datos personales ni destinos. */
export function canonicalQuery(search:string,rules:readonly QueryRule[]=[]):string|null {
  if(search==='')return '';
  if(search.length>240||!search.startsWith('?')||!(/^\?[a-z0-9_-]+=[a-z0-9_-]+(?:&[a-z0-9_-]+=[a-z0-9_-]+)*$/).test(search))return null;
  const params=new URLSearchParams(search), seen=new Set<string>();
  for(const [key,value] of params){
    const r=rules.find(x=>x.key===key);
    if(seen.has(key)||!r||!r.values.includes(value))return null;
    seen.add(key);
  }
  params.sort();
  return '?'+params.toString();
}
export function safeReturn(raw:string,modules:readonly RegisteredModule[],rulesFor:(m:RouteMatch)=>readonly QueryRule[]=()=>[]):string {
  if(typeof raw!=='string'||raw.length>480||!raw.startsWith('/')||raw.startsWith('//')||/[%\\#\s\u0000-\u001f\u007f]/.test(raw))return '/';
  const i=raw.indexOf('?'),path=i<0?raw:raw.slice(0,i),search=i<0?'':raw.slice(i);
  const route=resolveRoute(path,modules);
  if(route.kind==='not-found'||(route.kind==='core'&&route.pattern==='/login')||(route.kind==='module'&&!route.enabled))return '/';
  const query=canonicalQuery(search,rulesFor(route));
  return query===null?'/':path+query;
}
export type Gate = 'wait'|'unconfigured'|'login'|'denied'|'private'|'disabled'|'not-found';
export function routeGate(auth:'loading'|'unconfigured'|'signed-out'|'denied'|'signed-in',route:RouteMatch,closing=false):Gate {
  if(closing||auth==='loading')return 'wait';
  if(auth==='unconfigured')return 'unconfigured';
  if(auth==='signed-out')return 'login';
  if(auth==='denied')return 'denied';
  if(route.kind==='not-found')return 'not-found';
  if(route.kind==='module'&&!route.enabled)return 'disabled';
  return 'private';
}
