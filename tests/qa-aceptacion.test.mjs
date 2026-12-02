import test from 'node:test';
import assert from 'node:assert/strict';
import {newReport,runQA} from '../src/modules/contactos/qa.ts';
const stamp='2026-12-02T00:00:00Z';
function mock(){let contacts=[],interactions=[],writes=0;const copy=x=>structuredClone(x);
 const c={list:async()=>copy(contacts),create:async(input,signal,id)=>{writes++;const a={...input,id,actualizado_en:stamp};contacts=[a];return copy(a);},update:async(prev,input)=>{writes++;contacts=[{...prev,...input}];return copy(contacts[0]);}};
 const i={list:async()=>copy(interactions),create:async(input,id)=>{writes++;interactions=[{...input,id,creado_en:stamp,actualizado_en:stamp}];return copy(interactions[0]);},update:async(prev,input)=>{writes++;interactions=[{...prev,...input}];return copy(interactions[0]);},snapshot:async()=>({formato:'crm-activos-v1',generado_en:stamp,contactos:contacts.map(x=>({...x,creado_en:stamp})),interacciones:copy(interactions)})};
 return {c,i,writes:()=>writes};
}
test('QA integral: diez controles, UUID previos a escrituras, no secretos ni confirmación física',async()=>{
 const m=mock(),r=newReport(),records=[],events=[];
 const result=await runQA(m.c,m.i,e=>events.push(e),r,x=>records.push(structuredClone(x)),new AbortController().signal);
 assert.equal(result.status,'PASS',JSON.stringify(result.tests));assert.equal(result.tests.length,10);assert.ok(result.tests.every(t=>t.pass));assert.equal(m.writes(),4);assert.equal(events.length,2);assert.equal(result.physicalConfirmed,false);assert.match(result.sqlSha256,/^[0-9a-f]{64}$/);assert.ok(records.some(x=>x.mutationsPossible&&x.tests.length===1));assert.ok(!JSON.stringify(result).includes('password'));
});
test('QA con base no vacía falla sin escrituras',async()=>{
 const m=mock();m.i.snapshot=async()=>({contactos:[{}],interacciones:[]});
 const r=await runQA(m.c,m.i,()=>{},newReport(),()=>{},new AbortController().signal);
 assert.equal(r.status,'FAIL');assert.equal(r.mutationsPossible,false);assert.equal(m.writes(),0);
});
test('QA con diario no persistible no escribe',async()=>{
 const m=mock();await assert.rejects(runQA(m.c,m.i,()=>{},newReport(),()=>{throw Error('storage');},new AbortController().signal));assert.equal(m.writes(),0);
});
test('QA abortada no escribe ni pasa',async()=>{
 const m=mock(),controller=new AbortController();controller.abort();
 const r=await runQA(m.c,m.i,()=>{},newReport(),()=>{},controller.signal);
 assert.equal(r.status,'FAIL');assert.equal(m.writes(),0);
});
test('QA tras respuesta incierta conserva identificadores y marca fallo',async()=>{
 const m=mock();m.i.create=async()=>{throw Error('lost');};
 const r=newReport();const id=r.interactionId;
 const out=await runQA(m.c,m.i,()=>{},r,()=>{},new AbortController().signal);
 assert.equal(out.status,'FAIL');assert.equal(out.mutationsPossible,true);assert.equal(out.interactionId,id);assert.equal(out.physicalConfirmed,false);
});

test('QA no exporta snapshot con registro inesperado',async()=>{
 const m=mock(),original=m.i.snapshot;let n=0;
 m.i.snapshot=async()=>{const s=await original();if(++n===2)s.contactos.push({...s.contactos[0],id:crypto.randomUUID()});return s;};
 const r=await runQA(m.c,m.i,()=>{},newReport(),()=>{},new AbortController().signal);
 assert.equal(r.status,'FAIL');assert.equal(r.sqlSha256,undefined);assert.equal(r.tests.at(-1).name,'Relectura persistente y relación exacta');assert.equal(r.tests.at(-1).pass,false);
});
test('QA con pérdida de diario antes de primera escritura conserva seguridad',async()=>{
 const m=mock();let n=0;
 const r=await runQA(m.c,m.i,()=>{},newReport(),()=>{if(++n===3)throw Error('disk');},new AbortController().signal);
 assert.equal(r.status,'FAIL');assert.equal(m.writes(),0);
});
