// Raise V on every release: the phone then downloads all files together, never a mix.
const V='safespace-2',FILES=['./','index.html','style.css','geo.js','direction.js','safety.js','scan.js','ui.js','measure.js','app.js','guidelines.json','manifest.webmanifest','fonts/he.woff2','fonts/latin.woff2','icon-180.png','icon-192.png','icon-512.png'];
addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('safespace-')&&x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method==='GET'&&e.request.url.startsWith(registration.scope))e.respondWith(caches.open(V).then(async c=>await c.match(e.request,{ignoreSearch:true})||fetch(e.request)))});
