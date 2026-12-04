import React from 'react';
import {createRoot} from 'react-dom/client';
import {createBrowserRouter} from 'react-router';
import {RouterProvider} from 'react-router/dom';
import {App} from '../../src/app/App';
import type {AppServices} from '../../src/app/composition';
import type {AuthStatus} from '../../src/core/auth/contract';
import type {Contacto,ContactoInput} from '../../src/modules/contactos/contract';
import {ModuleRegistry} from '../../src/core/modules/registry';
import {contactosManifest} from '../../src/modules/contactos/manifest';
import {cotizacionesManifest} from '../../src/modules/cotizaciones/manifest';
const cid='d2f53a2a-9429-45b6-8325-f6f608f225ee',stamp='2026-12-03T00:00:00Z';
const base:Contacto={id:cid,nombre:'Contacto sintético Alfa',empresa:null,telefono:null,correo:null,origen:'otro',estado:'nuevo',notas:null,actualizado_en:stamp};
let status:AuthStatus={kind:'loading'};
const listeners=new Set<(s:AuthStatus)=>void>(),rows=new Map<string,Contacto>([[cid,base]]);
const calls={list:0,interactions:0,create:[] as {id:string;input:ContactoInput}[],aborted:0,login:0};
let failOnce=false,delayList=false,releaseList:(()=>void)|null=null;
function emit(kind:AuthStatus['kind']){
 status=kind==='signed-in'?{kind,identity:{id:'10000000-0000-4000-8000-000000000001',email:'qa@example.test'}}:{kind};
 for(const fn of [...listeners])fn(status);
}
const services:AppServices={
 auth:{subscribe(fn){listeners.add(fn);fn(status);return()=>{listeners.delete(fn);};},async signIn(){calls.login++;emit('signed-in');},async signOut(){emit('signed-out');}},
 createRegistry:()=>new ModuleRegistry([contactosManifest,cotizacionesManifest]),
 contactos:{
  async list(signal){calls.list++;if(delayList){delayList=false;return new Promise(resolve=>{signal?.addEventListener('abort',()=>calls.aborted++,{once:true});releaseList=()=>resolve([...rows.values()]);});}signal?.throwIfAborted();return [...rows.values()];},
  async create(input,signal,id){signal?.throwIfAborted();if(!id)throw Error('operación ausente');calls.create.push({id,input:{...input}});const found=rows.get(id);if(found){for(const k of Object.keys(input) as (keyof ContactoInput)[])if(found[k]!==input[k])throw Error('payload cambiado');return found;}const c={...input,id,actualizado_en:stamp};rows.set(id,c);if(failOnce){failOnce=false;throw Error('respuesta sintética perdida');}return c;},
  async update(old,input,signal){signal?.throwIfAborted();const c={...input,id:old.id,actualizado_en:stamp};rows.set(old.id,c);return c;},
 },
 seguimiento:{async list(_id,signal){signal?.throwIfAborted();calls.interactions++;return [];},async create(){throw Error('fuera de QA');},async update(){throw Error('fuera de QA');},async snapshot(){return {formato:'crm-activos-v1',generado_en:stamp,contactos:[...rows.values()].map(c=>({...c,creado_en:stamp})),interacciones:[]};}},
 publish:()=>{},
};
const router=createBrowserRouter([{path:'*',element:<App services={services}/>}]);
Object.assign(window,{qa:{emit,calls,router,cid,rows,failNext:()=>{failOnce=true;},delayNext:()=>{delayList=true;},hasPending:()=>!!releaseList,resolveList:()=>{releaseList?.();releaseList=null;}}});
createRoot(document.getElementById('root')!).render(<React.StrictMode><RouterProvider router={router}/></React.StrictMode>);
