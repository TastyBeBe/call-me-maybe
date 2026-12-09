// Scope is the directory containing this worker. Never cache client data, queue
// mutations, replace a failed API response, or serve a stale copy of the app.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate' ||
      !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(fetch(request).catch(() => new Response(`<!doctype html>
<html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Bez připojení · Call me maybe</title>
<style>body{margin:0;min-height:100svh;display:grid;place-items:center;background:linear-gradient(145deg,#d9edff,#f3f5fc);color:#172235;font:16px/1.5 system-ui}main{max-width:22rem;margin:20px;padding:26px;border-radius:26px;background:#fffd;box-shadow:0 12px 40px #17356214}h1{font-size:26px;letter-spacing:-.03em}button{border:0;border-radius:24px;padding:13px 22px;background:#0066d6;color:white;font:inherit}</style></head>
<body><main><strong>Call me maybe</strong><h1>Chybí připojení</h1><p>Pro aktuální údaje o klientech potřebuješ internet. Zkontroluj připojení a zkus to znovu.</p>
<button onclick="location.reload()">Zkusit znovu</button></main></body></html>`, {
    status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  })));
});
