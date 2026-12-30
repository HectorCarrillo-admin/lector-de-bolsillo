/* Lector de bolsillo sin internet: guarda la página y sus tipografías. Los libros ya viven en IndexedDB.
   Con conexión siempre se pide la página a la red, así que no hay que subir ninguna versión al publicar. */
const CACHE='lector-v1',PAGINA=new URL('./',self.registration.scope).href;
const LETRAS='https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@75..100,400..800&family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400;1,700&family=Literata:ital,opsz,wght@0,7..72,400..700;1,7..72,400..700&display=swap';

async function pagina(){const r=await fetch(PAGINA,{cache:'no-cache'});if(r.ok&&!r.redirected)await(await caches.open(CACHE)).put(PAGINA,r.clone());return r}
async function letras(){const c=await caches.open(CACHE),r=await fetch(LETRAS);if(!r.ok)return;const css=await r.clone().text();
  const us=[...css.matchAll(/\/\* latin \*\/[^}]*?url\((https:[^)]+)\)/g)].map(m=>m[1]);
  await Promise.all(us.map(async u=>{const f=await fetch(u);if(f.ok)await c.put(u,f)}));await c.put(LETRAS,r)}

self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(Promise.all([
  pagina().then(r=>{if(!r.ok)throw new Error('página '+r.status)}),letras().catch(()=>{})]))});
/* Las demás apps de esta cuenta comparten almacén: solo se borran las cachés propias */
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('lector-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));

self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET')return;
  if(q.mode==='navigate'&&(u.origin+u.pathname===PAGINA||u.origin+u.pathname===PAGINA+'index.html')){
    const red=pagina(),copia=()=>caches.open(CACHE).then(c=>c.match(PAGINA));e.waitUntil(red.catch(()=>{}));
    const espera=new Promise(k=>setTimeout(k,4000)).then(copia).then(r=>r||red); /* con mala señal no se queda en blanco */
    e.respondWith(Promise.race([red.then(async r=>r.ok?r:await copia()||r),espera]).catch(async()=>await copia()||Response.error()));return}
  if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.host))
    e.respondWith(caches.open(CACHE).then(async c=>await c.match(q.url)||fetch(q).then(r=>{if(r.ok)e.waitUntil(c.put(q.url,r.clone()));return r})))});
