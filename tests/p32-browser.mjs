import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname,sep} from 'node:path';
import {createServer} from 'node:http';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
const temp=await mkdtemp(join(tmpdir(),'crm-p32-')),dist=join(temp,'dist');
let browser,server,ws,seq=0;const pending=new Map(),exceptions=[],requests=[];let checks=0;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function pass(label){checks++;console.log('P32_BROWSER_PASS: '+label);}
async function until(fn,label,ms=8000){const end=Date.now()+ms;let last;while(Date.now()<end){try{last=await fn();if(last)return last;}catch(e){last=e.message;}await sleep(50);}throw Error('Timeout: '+label+' '+String(last));}
function cdp(method,params={}){return new Promise((resolve,reject)=>{const id=++seq;const timeout=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},8000);pending.set(id,{resolve,reject,timeout});ws.send(JSON.stringify({id,method,params}));});}
async function evalIn(expression){const r=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;}
const wait=async(expr,label)=>until(()=>evalIn(expr),label);
const heading=s=>'[...document.querySelectorAll("h1")].some(x=>x.textContent.includes('+JSON.stringify(s)+'))';
const body=s=>'document.body.innerText.includes('+JSON.stringify(s)+')';
async function button(label,scope='body'){await evalIn('(()=>{const b=[...document.querySelectorAll('+JSON.stringify(scope+' button')+')].find(x=>x.textContent.trim()==='+JSON.stringify(label)+');if(!b||b.disabled)throw Error("Botón ausente/deshabilitado");b.click()})()');}
async function link(label,scope='nav'){await evalIn('(()=>{const a=[...document.querySelectorAll('+JSON.stringify(scope+' a')+')].find(x=>x.textContent.trim()==='+JSON.stringify(label)+');if(!a)throw Error("Enlace ausente");a.click()})()');}
async function field(selector,value){await evalIn('(()=>{const x=document.querySelector('+JSON.stringify(selector)+');if(!x)throw Error("Campo ausente");const proto=x.tagName==="SELECT"?HTMLSelectElement.prototype:x.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,"value").set.call(x,'+JSON.stringify(value)+');x.dispatchEvent(new Event(x.tagName==="SELECT"?"change":"input",{bubbles:true}));})()');}
async function route(path){await evalIn('qa.router.navigate('+JSON.stringify(path)+')');}
try{
 const build=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build','--config','tests/p32-vite.config.mts','--outDir',dist],{stdio:'inherit'});assert.equal(build.status,0,'build harness');
 server=createServer(async(req,res)=>{try{
   const pathname=new URL(req.url,'http://127.0.0.1').pathname;const file=resolve(dist,'.'+pathname);if(file!==dist&&!file.startsWith(dist+sep)){res.writeHead(403).end();return;}
   let actual=file;try{if(!(await stat(file)).isFile())actual=join(dist,'index.html');}catch{actual=join(dist,'index.html');}
   const bytes=await readFile(actual),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.txt':'text/plain; charset=utf-8'}[extname(actual)]??'application/octet-stream';
   res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'}).end(bytes);
 }catch{res.writeHead(500).end();}});
 server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;
 const chrome=process.env.CHROME_BIN||['google-chrome','chromium','chromium-browser'].map(x=>spawnSync('which',[x],{encoding:'utf8'}).stdout.trim()).find(Boolean);assert.ok(chrome,'Chromium instalado en runner');
 browser=spawn(chrome,['--headless=new','--remote-debugging-port=0','--user-data-dir='+join(temp,'profile'),'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-dev-shm-usage',...((process.env.CI==='true'||process.getuid?.()===0)?['--no-sandbox']:[]),'about:blank'],{stdio:['ignore','ignore','pipe']});
 let browserDiagnostics='';browser.stderr.on('data',chunk=>{browserDiagnostics=(browserDiagnostics+String(chunk)).slice(-4000);});browser.on('error',e=>{browserDiagnostics+=' '+e.message;});
 const port=await until(async()=>{try{return Number((await readFile(join(temp,'profile','DevToolsActivePort'),'utf8')).split('\n')[0]);}catch{return 0;}},'DevTools',20000).catch(e=>{throw Error(e.message+'; Chromium: '+browserDiagnostics);});
 const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(targets.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){clearTimeout(p.timeout);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}}else if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails.text+' '+(m.params.exceptionDetails.exception?.description??''));else if(m.method==='Network.requestWillBeSent')requests.push(m.params.request.url);else if(m.method==='Page.javascriptDialogOpening')void cdp('Page.handleJavaScriptDialog',{accept:false});});
 await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Network.enable');
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
 const cid='d2f53a2a-9429-45b6-8325-f6f608f225ee';
 await cdp('Page.navigate',{url:origin+'/contactos/'+cid});await wait('!!window.qa && '+body('Comprobando sesión'),'loading');
 assert.equal(await evalIn('qa.calls.list'),0);assert.equal(await evalIn('!!document.querySelector("nav")'),false);pass('sesión desconocida no consulta datos');
 await evalIn('qa.emit("signed-out")');await wait('location.pathname==="/login" && '+heading('Acceso privado'),'login');
 assert.equal(await evalIn('qa.calls.list'),0);pass('deep link protegido sin autenticación');
 await field('#email','qa@example.test');await field('#password','clave-sintetica');await button('Iniciar sesión');await wait('location.pathname==="/contactos/'+cid+'" && '+heading('Seguimiento'),'retorno');
 assert.equal(await evalIn('qa.calls.login'),1);await wait('qa.calls.interactions>0','seguimiento');pass('login y retorno canónico');
 await route('/contactos/50000000-0000-4000-8000-000000000009');await wait(heading('Contacto no disponible'),'recurso no disponible');pass('recurso inexistente neutral');
 await link('Contactos');await wait(heading('Contactos y prospectos'),'listado');await field('input[type=search]','Alfa');await field('.contactos-filters select','nuevo');await wait('location.search==="?estado=nuevo"','filtro URL');
 assert.equal(await evalIn('location.href.includes("Alfa")'),false);assert.equal(await evalIn('document.querySelector("input[type=search]").value'),'Alfa');pass('query enumerada y búsqueda privada');
 await button('Seguimiento');await wait(heading('Seguimiento'),'detalle');await evalIn('history.back()');await wait(heading('Contactos y prospectos'),'POP');
 assert.equal(await evalIn('document.querySelector("input[type=search]").value'),'Alfa');assert.equal(await evalIn('location.search'),'?estado=nuevo');pass('Atrás real conserva contexto');
 await button('Seguimiento');await wait(heading('Seguimiento'),'detalle retorno');await button('Volver a contactos');await wait(heading('Contactos y prospectos'),'volver');
 assert.equal(await evalIn('document.querySelector("input[type=search]").value'),'Alfa');pass('volver explícito conserva contexto');
 await button('Nuevo contacto');await wait(heading('Nuevo contacto'),'nuevo');await field('input[required]','Borrador QA');await link('Inicio');await wait(body('Operación sin cerrar'),'bloqueo PUSH');
 assert.equal(await evalIn('location.pathname'),'/contactos/nuevo');await button('Permanecer');await wait('!'+body('Operación sin cerrar'),'permanecer');assert.equal(await evalIn('document.querySelector("input[required]").value'),'Borrador QA');pass('guarda formulario PUSH');
 await evalIn('history.back()');await wait(body('Operación sin cerrar'),'bloqueo POP');assert.equal(await evalIn('location.pathname'),'/contactos/nuevo');await button('Descartar y continuar');await wait(heading('Contactos y prospectos'),'descartar');pass('guarda formulario POP');
 await button('Nuevo contacto');await wait(heading('Nuevo contacto'),'nuevo 2');await field('input[required]','Creación sintética');await evalIn('qa.failNext()');await button('Guardar');await wait(body('No se confirmó la creación'),'incertidumbre');
 assert.equal(await evalIn('document.querySelector("fieldset").disabled'),true);await link('Cotizaciones');await wait(body('Operación sin cerrar'),'bloqueo incierto');assert.equal(await evalIn('[...document.querySelectorAll("button")].some(b=>b.textContent==="Descartar y continuar")'),false);await button('Permanecer');await button('Reintentar misma operación');await wait(heading('Seguimiento: Creación sintética'),'reconciliación');
 const c=await evalIn('qa.calls.create');assert.equal(c.length,2);assert.equal(c[0].id,c[1].id);assert.deepEqual(c[0].input,c[1].input);assert.equal(await evalIn('qa.rows.size'),2);pass('reintento exacto, sin duplicar y bloqueo incierto');
 await link('Inicio');await wait(heading('Inicio'),'inicio');await evalIn('qa.delayNext()');await link('Contactos');await wait('qa.hasPending()','lectura pendiente');await evalIn('qa.emit("signed-out")');await wait('location.pathname==="/login" && '+heading('Acceso privado'),'pérdida sesión');await evalIn('qa.resolveList()');await sleep(100);assert.equal(await evalIn('qa.calls.aborted'),1);assert.equal(await evalIn('!!document.querySelector("nav")'),false);assert.equal(await evalIn(body('Contacto sintético Alfa')),false);pass('pérdida sesión aborta y rechaza respuesta tardía');
 await evalIn('qa.emit("signed-in")');await wait(heading('Inicio'),'nueva sesión');await link('Contactos');await wait(heading('Contactos y prospectos'),'nuevo contexto');assert.equal(await evalIn('document.querySelector("input[type=search]").value'),'');pass('nueva sesión limpia contexto');
 await button('Exportación y respaldo');await wait(heading('Exportación y respaldo'),'respaldo');await button('Volver a ajustes');await wait(heading('Ajustes'),'ajustes');pass('respaldo accesible');
 await evalIn('[...document.querySelectorAll(".module-row")].find(x=>x.textContent.includes("Cotizaciones y servicios")).querySelector("button").click()');await wait('document.querySelectorAll("nav a").length===2','deshabilitar');await route('/servicios');await wait(heading('Módulo desactivado'),'guard módulo');pass('deshabilitar módulo oculta ambos destinos');
 await link('Ajustes','header');await wait(heading('Ajustes'),'ajustes 2');await evalIn('[...document.querySelectorAll(".module-row")].find(x=>x.textContent.includes("Cotizaciones y servicios")).querySelector("button").click()');await link('Servicios');await wait(heading('Servicios — en preparación'),'placeholder');pass('catálogo no ejecuta API en P3.2');
 await route('/no-existe');await wait(heading('Página no encontrada'),'404');await route('/contactos/NO-UUID');await wait(heading('Página no encontrada'),'uuid inválido');pass('rutas inválidas neutras');
 await route('/contactos?q=privado');await wait('location.search==="" && '+heading('Contactos y prospectos'),'sanear');pass('query ajena eliminada');
 for(const width of [320,390,1280]){await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await sleep(80);const m=await evalIn('({overflow:document.documentElement.scrollWidth>innerWidth,nav:getComputedStyle(document.querySelector("nav")).position,min:[...document.querySelectorAll("nav a")].every(x=>x.getBoundingClientRect().height>=48)})');assert.equal(m.overflow,false,'overflow '+width);assert.equal(m.nav,width<800?'fixed':'sticky');assert.equal(m.min,true);pass('layout '+width+' px');}
 await evalIn('qa.emit("denied")');await wait(heading('Acceso no autorizado'),'denegado');assert.equal(await evalIn('!!document.querySelector("nav")'),false);pass('identidad denegada desmonta shell');
 await cdp('Page.navigate',{url:origin+'/contactos?q=privado'});await wait('!!window.qa && '+body('Comprobando sesión'),'recarga');await evalIn('qa.emit("signed-out")');await wait('location.pathname==="/login"','login recarga');await evalIn('qa.emit("signed-in")');await wait('location.pathname==="/" && '+heading('Inicio'),'retorno no permitido');pass('retorno con búsqueda libre descartado tras recarga');
 assert.deepEqual(exceptions,[],'excepciones JS');assert.ok(requests.every(x=>x.startsWith(origin+'/')||x.startsWith('data:')),'peticiones externas');pass('sin excepciones JS ni peticiones externas');console.log('P32_BROWSER_TOTAL='+checks);
}finally{ws?.close();if(browser){browser.kill('SIGTERM');await Promise.race([once(browser,'exit'),sleep(1000)]);}if(server)await new Promise(r=>server.close(r));await rm(temp,{recursive:true,force:true});}
