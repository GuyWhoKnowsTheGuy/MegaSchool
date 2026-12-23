// Separate admin scope; never serve offline copies of pages or records.
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  event.respondWith(fetch(event.request,{cache:'no-store'}));
});