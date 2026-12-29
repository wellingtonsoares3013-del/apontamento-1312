/* Cache do app (só arquivos do próprio app; nada da nuvem). TODA publicação nova: subir a versão aqui.
   Abre primeiro do celular (não trava com sinal fraco). config.js é atualizado por trás, para a próxima abertura. */
const CACHE = 'obra1312-v0.4.12';
const ARQ = ['./', 'index.html', 'estilo.css', 'app.js', 'config.js', 'manifest.json',
  'logo_consorcio.png', 'icone-192.png', 'icone-512.png', 'comum/base.css', 'comum/entregar.js', 'comum/guarda.js', 'comum/ponte.js',
  'comum/simples.css', 'comum/tema.css', 'm/chamada/app.js', 'm/chamada/estilo.css', 'm/chamada/index.html', 'm/efetivo_geral/app.js',
  'm/efetivo_geral/estilo.css', 'm/efetivo_geral/impressao.js', 'm/efetivo_geral/index.html', 'm/efetivo_geral/nuvem.js', 'm/efetivo_geral/qrcode.js', 'm/efetivo_geral/rdo.js',
  'm/efetivo_terc/app.js', 'm/efetivo_terc/estilo.css', 'm/efetivo_terc/impressao.js', 'm/efetivo_terc/index.html', 'm/efetivo_terc/nuvem.js', 'm/efetivo_terc/qrcode.js',
  'm/efetivo_terc/rdo.js', 'm/equipamentos/app.js', 'm/equipamentos/corrigir.js', 'm/equipamentos/estilo.css', 'm/equipamentos/frota.js', 'm/equipamentos/horimetro.js', 'm/equipamentos/index.html', 'm/pluviometria/app.js',
  'm/pluviometria/index.html', 'm/rdo/app.js', 'm/rdo/feitos.js', 'm/rdo/fotos.js', 'm/rdo/index.html', 'm/rdo/texto.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQ.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('obra1312-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;   // portal e Google: sempre pela rede
  e.respondWith(caches.open(CACHE).then(async c => {
    let tem = await c.match(e.request, { ignoreSearch: true });
    if (!tem && e.request.mode === 'navigate') tem = await c.match('index.html');
    if (tem) {
      if (u.pathname.endsWith('/config.js')) e.waitUntil(fetch(new Request('config.js', { cache: 'reload' })).then(r => { if (r.ok && /javascript/.test(r.headers.get('content-type') || '')) return c.put('config.js', r); }).catch(() => { /* sem internet */ }));
      return tem;
    }
    return fetch(e.request);
  }));
});
