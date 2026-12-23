/* Keeps every file of the app on the device, so it opens with no internet. Records are not handled here. */
const FILES=__FILES__,NAME='expense-tracker-__VERSION__';
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
/* Each file is checked against its hash, so an old copy from a web cache is never mixed with new files. */
self.addEventListener('install',e=>e.waitUntil((async()=>{const got=await Promise.all(Object.entries(FILES).map(async([f,h])=>{const r=await fetch(`${f}?v=${h.slice(0,12)}`,{cache:'reload'});if(!r.ok)throw Error(f);const b=await r.arrayBuffer();if(hex(await crypto.subtle.digest('SHA-256',b))!==h)throw Error('old copy of '+f);return[f,new Response(b,{headers:{'content-type':r.headers.get('content-type')}})]}));
 const c=await caches.open(NAME);await Promise.all(got.map(([f,r])=>c.put(f,r)));await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('expense-tracker-')&&k!==NAME)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 const f=e.request.mode==='navigate'?'index.html':u.href.slice(self.registration.scope.length).split('?')[0];if(!Object.hasOwn(FILES,f))return;
 e.respondWith(caches.open(NAME).then(c=>c.match(f)).then(r=>r||fetch(e.request)))});
