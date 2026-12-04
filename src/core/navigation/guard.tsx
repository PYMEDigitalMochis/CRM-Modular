import {createContext,useContext,useLayoutEffect,useRef} from 'react';
import type {Protection,ProtectionStore} from './protection.ts';
export const ProtectionContext=createContext<ProtectionStore|null>(null);
export function useProtection(mode:Protection){
 const store=useContext(ProtectionContext),token=useRef(Symbol('view')).current;
 useLayoutEffect(()=>{if(!store)return;store.set(token,mode);return ()=>store.set(token,'none');},[store,token,mode]);
 return (next:Protection='none')=>store?.set(token,next);
}
