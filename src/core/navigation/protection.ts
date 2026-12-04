export type Protection = 'none'|'dirty'|'pending'|'uncertain';
const priority: Record<Protection,number>={none:0,dirty:1,pending:2,uncertain:3};
export function createProtectionStore(){
 const entries=new Map<symbol,Protection>(),listeners=new Set<()=>void>();
 let snapshot:Protection='none';
 function update(){let next:Protection='none';for(const v of entries.values())if(priority[v]>priority[next])next=v;if(next!==snapshot){snapshot=next;for(const fn of [...listeners])fn();}}
 return {get:()=>snapshot,subscribe(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn);};},set(token:symbol,mode:Protection){if(mode==='none')entries.delete(token);else entries.set(token,mode);update();},clear(){entries.clear();update();}};
}
export type ProtectionStore=ReturnType<typeof createProtectionStore>;
export interface ListContext {query:string;scroll:number;}
export class NavigationMemory {
 private readonly rows=new Map<string,ListContext>();
 private fallback:ListContext|undefined;
 private readonly limit:number;
 constructor(limit=64){this.limit=limit;}
 read(key:string):ListContext|undefined {const v=this.rows.get(key);return v?{...v}:undefined;}
 write(key:string,value:ListContext){this.rows.delete(key);this.rows.set(key,{query:value.query.slice(0,500),scroll:Math.max(0,Number.isFinite(value.scroll)?value.scroll:0)});while(this.rows.size>Math.max(1,this.limit)){const first=this.rows.keys().next();if(first.done)break;this.rows.delete(first.value);}}
 prepareReturn(key:string){this.fallback=this.read(key);}
 consumeReturn(){const v=this.fallback;this.fallback=undefined;return v;}
 clear(){this.rows.clear();this.fallback=undefined;}
}
