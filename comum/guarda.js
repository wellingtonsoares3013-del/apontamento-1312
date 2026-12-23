/* GUARDA – banco simples no aparelho (por conta) e fila de envio, usado por RDO, pluviometria e frota. */
'use strict';
function Guarda(nome) {
  let bd;
  const abrir = () => bd ? Promise.resolve(bd) : new Promise((ok, falha) => {
    const r = indexedDB.open(Ponte.bd(nome), 1); r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => { bd = r.result; ok(bd); }; r.onerror = () => falha(r.error); });
  const tx = (modo, fn) => abrir().then(b => new Promise((ok, falha) => { const t = b.transaction('kv', modo), q = fn(t.objectStore('kv')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => falha(t.error); }));
  return { ler: k => tx('readonly', s => s.get(k)), gravar: (k, v) => tx('readwrite', s => s.put(v, k)), apagar: k => tx('readwrite', s => s.delete(k)), chaves: () => tx('readonly', s => s.getAllKeys()) };
}
const novoId = () => { const a = crypto.getRandomValues(new Uint8Array(9)); return Date.now().toString(36) + '-' + [...a].map(x => x.toString(16).padStart(2, '0')).join(''); };
