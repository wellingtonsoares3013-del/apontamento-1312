/* CHAMADA DOS TERCEIROS – Obra 1312 (app SEPARADO dos apps de Parte Diária)
   O apontador escolhe a empresa, marca PRESENTE ou FALTA de cada pessoa da base de RH dos terceiros (aba TERCEIROS)
   e salva. A chamada sobe sozinha para a nuvem da chamada (pasta CHAMADA_NUVEM, privada) e vale direto
   (sem OK do ADMIN). No PC, o "8 - Gravar na planilha" grava na planilha de chamada pelo Excel.
   Impressão: a lista com presença/falta e o contador por função (quantos de cada cargo vieram), por empresa. */
'use strict';
const VERSAO = VERSAO_APP, TITULO = 'Chamada dos terceiros';
Ponte.exigir('CHAMADA');
const FORMATO = 'CHAMADA-TERC', FORMATO_LISTAS = 'CHAMADA-TERC-LISTAS';
const DIAS_GUARDA = 7;          // LGPD: o celular guarda só 1 semana
const DIAS_ATRAS = 7;           // chamada de até 7 dias atrás (esqueceu de salvar ontem, etc.)

/* ------------------------------------------------------------------ utilidades */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim().replace(/\s+/g, ' ');
const isoLocal = d => { d = new Date(d); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const hojeISO = () => isoLocal(new Date());
const br = iso => iso ? iso.slice(0, 10).split('-').reverse().join('/') : '';
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const dataLonga = iso => { const d = new Date(iso + 'T12:00:00'); return `${DIAS[d.getDay()]}, ${br(iso)}`; };
const agoraBR = (iso = new Date().toISOString()) => { const d = new Date(iso); return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const horaBR = iso => iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
const clone = o => JSON.parse(JSON.stringify(o));
const erroNosso = m => Object.assign(new Error(m), { nossa: true });
const emPortugues = (e, padrao) => (e && e.nossa) ? e.message : padrao;
const ordena = arr => arr.sort((a, b) => norm(a).localeCompare(norm(b)));
const slug = s => (norm(s).replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'X').slice(0, 60);
const carimbo = quando => { const d = quando ? new Date(quando) : new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().replace(/[-:T]/g, '').slice(0, 14); };
function aviso(msg, ms = 2600) {
  const el = $('#aviso'); el.textContent = msg; el.hidden = false;
  clearTimeout(aviso.t); aviso.t = setTimeout(() => { el.hidden = true; }, ms);
}

/* código de conferência: 10 primeiros caracteres do SHA-256 do conteúdo (o PC recalcula igual) */
async function sha256(txt) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}
function canonico(v) {
  if (Array.isArray(v)) return '[' + v.map(canonico).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonico(v[k])).join(',') + '}';
  return JSON.stringify(v ?? null);
}
const conteudoChamada = c => ({
  data: c.data, empresa: c.empresa, versao: c.versao, salvo_em: c.salvo_em, apontador: c.apontador?.nome || '',
  pessoas: c.pessoas.map(x => ({ nome: x.nome, funcao: x.funcao || '', presenca: x.presenca, obs: x.obs || '', fora_da_lista: !!x.fora_da_lista })),
});

/* ------------------------------------------------------------------ banco no aparelho (IndexedDB próprio deste app) */
const BD = {
  db: null,
  abrir() {
    return new Promise((ok, erro) => {
      const r = indexedDB.open(Ponte.bd('chamada'), 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('cfg')) db.createObjectStore('cfg');
        if (!db.objectStoreNames.contains('chamadas')) db.createObjectStore('chamadas', { keyPath: 'id' });
      };
      r.onsuccess = () => { BD.db = r.result; ok(); };
      r.onerror = () => erro(r.error);
    });
  },
  _tx(loja, modo, fn) {
    return new Promise((ok, erro) => {
      const t = BD.db.transaction(loja, modo); const r = fn(t.objectStore(loja));
      t.oncomplete = () => ok(r && r.result); t.onerror = () => erro(t.error);
    });
  },
  ler: (loja, k) => BD._tx(loja, 'readonly', s => s.get(k)),
  gravar: (loja, v, k) => BD._tx(loja, 'readwrite', s => (k === undefined ? s.put(v) : s.put(v, k))),
  apagar: (loja, k) => BD._tx(loja, 'readwrite', s => s.delete(k)),
  todos: loja => BD._tx(loja, 'readonly', s => s.getAll()),
};

/* ------------------------------------------------------------------ estado */
const E = {
  listas: null, usuario: null, aparelho: '', data: hojeISO(), chamadas: [], ch: null, tela: 'inicio',
  busca: '', buscaEmp: '', baixando: false,
  dia: new Map(),       // chamadas do dia na nuvem (de todos): norm(empresa) -> chamada
  diaDe: '', diaEm: '', imprimir: [],
};
const idCh = (data, emp) => data + '|' + norm(emp);
const chamadaDe = (data, emp) => E.chamadas.find(c => c.id === idCh(data, emp));

async function carregar() {
  E.listas = (await BD.ler('cfg', 'listas')) || null;
  E.usuario = Ponte.usuario();
  E.aparelho = (await BD.ler('cfg', 'aparelho')) || '';
  E.chamadas = (await BD.todos('chamadas')) || [];
  await limpezaLGPD();
}

/* LGPD: chamada já enviada fica 7 dias no celular; rascunho velho também sai; lista com nomes some depois de 7 dias sem baixar */
async function limpezaLGPD() {
  const corte = Date.now() - DIAS_GUARDA * 86400000;
  const velha = c => (c.exportado_em && Date.parse(c.exportado_em) < corte) || (!c.exportado_em && c.status !== 'salva' && Date.parse(c.data + 'T23:59:59') < corte);
  for (const c of E.chamadas.filter(velha)) await BD.apagar('chamadas', c.id);
  E.chamadas = E.chamadas.filter(c => !velha(c));
  if (E.listas && Date.parse(E.listas._baixado_em || E.listas.gerado_em || 0) < corte) { await BD.apagar('cfg', 'listas'); E.listas = null; }
}

/* ------------------------------------------------------------------ usuários e empresas */
const ehAdmin = () => norm(E.usuario?.perfil) === 'ADMIN';
const usuarioValido = () => Ponte.vale();
/* empresas que este usuário chama: "*" (ou nada definido) = todas */
function minhasEmpresas() {
  const todas = E.listas?.empresas || [];
  if (ehAdmin()) return todas;
  const meu = (E.listas?.apontadores || []).filter(a => (a.email && a.email === E.usuario?.email) || norm(a.apontador) === norm(E.usuario?.nome));
  if (!meu.length || meu.some(a => a.empresa === '*')) return todas;
  const set = new Set(meu.map(a => norm(a.empresa)));
  return todas.filter(e => set.has(norm(e.nome)));
}
const empresaDaLista = nome => (E.listas?.empresas || []).find(e => norm(e.nome) === norm(nome));

/* ------------------------------------------------------------------ navegação */
function ir(tela) { E.tela = tela; desenhar(); window.scrollTo(0, 0); }
function desenhar() {
  if (!E.listas && E.tela !== 'config') E.tela = 'semlistas';
  else if (E.listas && (!E.usuario || !usuarioValido(E.usuario, E.data)) && E.tela !== 'config') E.tela = 'login';
  const t = E.tela;
  $('#btVoltar').hidden = false;
  $('#btMenu').hidden = t === 'impressao';
  $('#rodape').hidden = true; $('#rodape').innerHTML = '';
  ({ semlistas: telaSemListas, login: Ponte.entrar, inicio: telaInicio, chamada: telaChamada, impressao: telaImpressao, config: telaConfig })[t]();
}
function rodape(html) { const r = $('#rodape'); r.innerHTML = html; r.hidden = false; }

function telaSemListas() {   // primeira vez neste aparelho (ou listas com mais de 7 dias): baixa da nuvem
  $('#titulo').textContent = TITULO; $('#subtitulo').textContent = '';
  $('#tela').innerHTML = `<div class="card vazio"><p><b>${E.baixando ? 'Baixando as listas da obra…' : 'Faltam as listas da obra'}</b></p>
    <p class="muted">${!Nuvem.ligada() ? 'A nuvem deste módulo ainda não foi ligada. Fale com o Planejamento.' : E.baixando ? 'Só na primeira vez. Depois funciona sem internet.' : esc(Nuvem.erro || 'Toque para baixar. Precisa de internet só agora.')}</p>
    ${Nuvem.ligada() && !E.baixando ? '<button class="bt prim grande" id="btListas">Baixar listas</button>' : ''}</div><div class="versao">versão ${VERSAO}</div>`;
  const b = $('#btListas'); if (b) b.onclick = () => baixarPrimeira();
}
async function baixarPrimeira() {
  if (E.baixando || !Nuvem.ligada()) return; E.baixando = true; E.tela = 'semlistas'; desenhar();
  try { await Nuvem.baixarListas(); Nuvem.erro = ''; } catch (e) { Nuvem.erro = emPortugues(e, 'não consegui baixar: tente de novo'); }
  E.baixando = false; if (E.listas) { ir('inicio'); Nuvem.sincronizar(); } else desenhar();
}

/* ------------------------------------------------------------------ NUVEM da chamada (Apps Script próprio, pasta CHAMADA_NUVEM) */
const Nuvem = {
  ligada: () => !!CONFIG.nuvens.CHAMADA,
  sessao: () => (Ponte.usuario() || {}).sessao || '',
  erro: '', enviando: false,
  chamar: (acao, dados = {}, espera = 60000) => Ponte.pedir(CONFIG.nuvens.CHAMADA, acao, { aparelho: E.aparelho || '', ...dados }, espera),
  async baixarListas() {
    const j = await Nuvem.chamar('listas', { sessao: Nuvem.sessao(), desde: E.listas?.gerado_em || '' });
    if (j.igual || !j.listas) { if (E.listas) { E.listas._baixado_em = new Date().toISOString(); await BD.gravar('cfg', E.listas, 'listas'); } return false; }
    if (j.listas.formato !== FORMATO_LISTAS) throw erroNosso('lista da nuvem em formato errado');
    j.listas._baixado_em = new Date().toISOString();
    await BD.gravar('cfg', j.listas, 'listas'); E.listas = j.listas;
    return true;
  },
  /* sobe as chamadas salvas e ainda não enviadas (1 arquivo por empresa/dia) */
  async enviarPendentes(mostrar = false) {
    estadoNuvem();
    if (!Nuvem.ligada() || !Nuvem.sessao() || Nuvem.enviando) return;
    if (navigator.onLine === false) { if (mostrar) aviso('Sem internet: a chamada fica guardada e sobe quando a internet voltar.', 4000); return; }
    Nuvem.enviando = true; estadoNuvem();
    let n = 0;
    try {
      for (const c of E.chamadas.filter(x => x.status === 'salva' && !x.exportado_em)) {
        const pk = pacote(c);
        await Nuvem.chamar('enviar', { sessao: Nuvem.sessao(), nome: pk.nome, conteudo: JSON.stringify(pk.conteudo) });
        const atual = E.chamadas.find(x => x.id === c.id);
        if (atual && atual.status === 'salva' && atual.salvo_em === c.salvo_em) {
          atual.exportado_em = new Date().toISOString(); await BD.gravar('chamadas', atual); n++;
          if (E.ch && E.ch.id === c.id && E.ch.salvo_em === c.salvo_em) E.ch.exportado_em = atual.exportado_em;
        }
      }
      Nuvem.erro = '';
      if (mostrar || n) aviso(n ? `☁ Enviado para a nuvem: ${n} chamada(s)` : '☁ Nada pendente: tudo já está na nuvem.', 3000);
    } catch (e) {
      Nuvem.erro = emPortugues(e, 'não consegui enviar');
      if (mostrar) aviso('Não enviou: ' + Nuvem.erro + '. Fica guardado e tenta de novo sozinho.', 5000);
    } finally { Nuvem.enviando = false; estadoNuvem(); }
  },
  /* chamadas do dia que já estão na nuvem (de todos os apontadores) */
  async buscarDia(data = E.data, mostrar = false) {
    if (!Nuvem.ligada() || !Nuvem.sessao()) return;
    try {
      const j = await Nuvem.chamar('dia', { sessao: Nuvem.sessao(), data });
      const m = new Map();
      for (const c of j.chamadas || []) if (c && c.formato === FORMATO && c.data === data) m.set(norm(c.empresa), c);
      E.corrige = !!j.corrige;
      for (const x of j.canceladas || []) {   // o ADMIN mudou o dia ou cancelou: a cópia antiga sai deste aparelho (só a que já estava na nuvem, igual)
        const l = chamadaDe(data, x.empresa); if (!l || l.status !== 'salva' || !l.exportado_em || !(x.codigos || []).includes(l.codigo) || (E.tela === 'chamada' && E.ch && E.ch.id === l.id)) continue;
        await BD.apagar('chamadas', l.id); E.chamadas = E.chamadas.filter(y => y.id !== l.id); aviso(`A chamada de ${l.empresa} de ${br(data)} ${x.para ? 'passou para ' + br(x.para) : 'foi cancelada'} pelo administrador.`, 6000);
      }
      E.dia = m; E.diaDe = data; E.diaEm = new Date().toISOString(); Nuvem.erro = '';
      if (mostrar) aviso(`☁ ${m.size} chamada(s) de ${br(data)} na nuvem`, 2500);
    } catch (e) { Nuvem.erro = emPortugues(e, 'não consegui consultar a nuvem'); if (mostrar) aviso(Nuvem.erro, 4000); }
    if (['inicio', 'chamada'].includes(E.tela)) desenhar();
  },
  async sincronizar() {
    if (!Nuvem.ligada() || !Nuvem.sessao()) return;
    try { if (await Nuvem.baixarListas()) aviso('Lista de terceiros atualizada', 2500); } catch (e) { Nuvem.erro = emPortugues(e, 'não consegui baixar a lista'); }
    await Nuvem.enviarPendentes();
    await Nuvem.buscarDia();
  },
};
function estadoNuvem() {
  const pend = E.chamadas.filter(c => c.status === 'salva' && !c.exportado_em).length; Ponte.fila('CHAMADA', pend);
  const el = $('#estNuvem'); if (!el) return;
  el.innerHTML = !Nuvem.ligada() ? '<span class="muted">A nuvem ainda não foi ligada</span>'
    : Nuvem.enviando ? '☁ Enviando…'
    : Nuvem.erro ? `<span style="color:var(--verm)">☁ ${esc(Nuvem.erro)}</span>${pend ? ` · ⏳ ${pend} na fila` : ''}`
    : pend ? `⏳ ${pend} chamada(s) esperando internet` : `☁ Tudo enviado${E.diaEm && E.diaDe === E.data ? ' · nuvem consultada às ' + horaBR(E.diaEm) : ''}`;
}
function pacote(c) {
  return { nome: `CHAMADA_${c.data}_${slug(c.empresa)}_${carimbo(c.salvo_em)}.json`,
    conteudo: { formato: FORMATO, versao_app: VERSAO, data: c.data, empresa: c.empresa, versao: c.versao, salvo_em: c.salvo_em,
      codigo: c.codigo, apontador: c.apontador, aparelho: E.aparelho || '', pessoas: conteudoChamada(c).pessoas } };
}

/* ------------------------------------------------------------------ início: empresas do dia */
const contar = c => { const r = { P: 0, F: 0, N: 0 }; (c?.pessoas || []).forEach(x => { r[x.presenca === 'P' ? 'P' : x.presenca === 'F' ? 'F' : 'N']++; }); return r; };
function seloEmpresa(e) {
  const c = chamadaDe(E.data, e.nome), nv = E.dia.get(norm(e.nome));
  const minha = c && c.status === 'salva';
  if (minha) { const k = contar(c); return `<span class="selo ok">✅ ${k.P} vieram · ${k.F} faltas ${c.exportado_em ? '☁' : '⏳'}</span>`; }
  if (nv && !(c && c.status !== 'salva')) { const k = contar(nv); return `<span class="selo ok">☁ ${k.P}/${nv.pessoas.length} · ${esc((nv.apontador?.nome || '').split(' ')[0])} ${horaBR(nv.salvo_em)}</span>`; }
  if (c) { const k = contar(c); return `<span class="selo rasc">✏ ${k.P + k.F} de ${c.pessoas.length}</span>`; }
  return '<span class="selo pend">a fazer</span>';
}
function telaInicio() {
  $('#titulo').textContent = 'Chamada dos Terceiros';
  $('#subtitulo').textContent = `${E.usuario.nome}${ehAdmin() ? ' · ADMIN' : ''}`;
  const emps = minhasEmpresas(), f = norm(E.buscaEmp);
  const vis = emps.filter(e => !f || norm(e.nome).includes(f));
  const feitas = emps.filter(e => (chamadaDe(E.data, e.nome)?.status === 'salva') || E.dia.has(norm(e.nome))).length;
  const min = isoLocal(Date.now() - (ehAdmin() ? 60 : DIAS_ATRAS) * 86400000);
  $('#tela').innerHTML = `
    <div class="card">
      <label class="campo" for="inData">Dia da chamada</label>
      <input type="date" id="inData" value="${E.data}" min="${min}" max="${hojeISO()}">
      <div class="mini" style="margin-top:4px">${esc(dataLonga(E.data))} · <b>${feitas}</b> de ${emps.length} empresa(s) com chamada</div>
      <div class="mini" id="estNuvem" style="margin-top:4px"></div>
    </div>
    <div class="card">
      <input type="search" id="inBuscaEmp" placeholder="Procurar empresa" value="${esc(E.buscaEmp)}">
      <ul class="lista-enc" style="margin-top:6px">${vis.map(e => `<li data-e="${esc(e.nome)}"><div class="nome">${esc(e.nome)}
        <div class="info">${e.pessoas.length} pessoa(s) na lista</div></div>${seloEmpresa(e)}</li>`).join('') || '<li class="muted">Nenhuma empresa.</li>'}</ul>
    </div>
    <div class="versao">versão ${VERSAO}</div>`;
  estadoNuvem();
  $('#inData').onchange = ev => { const v = ev.target.value; if (!v || v > hojeISO() || v < min) { ev.target.value = E.data; return; }
    E.data = v; E.dia = new Map(); E.diaDe = ''; desenhar(); Nuvem.buscarDia(); };
  $('#inBuscaEmp').oninput = ev => { E.buscaEmp = ev.target.value; const p = ev.target.selectionStart; desenhar(); const i = $('#inBuscaEmp'); i.focus(); i.setSelectionRange(p, p); };
  $('#tela').querySelectorAll('li[data-e]').forEach(li => li.onclick = () => abrirChamada(li.dataset.e));
  const daNuvem = [...E.dia.values()].length, minhas = E.chamadas.filter(c => c.data === E.data && c.status === 'salva').length;
  rodape(`${Nuvem.ligada() ? '<button class="bt estreito" id="btSync" aria-label="Atualizar">⟳</button>' : ''}
    <button class="bt prim" id="btImpDia" ${daNuvem + minhas ? '' : 'disabled'}>🖨 Imprimir o dia</button>`);
  const s = $('#btSync'); if (s) s.onclick = async () => { await Nuvem.enviarPendentes(true); await Nuvem.buscarDia(E.data, true); };
  $('#btImpDia').onclick = () => imprimirDia();
}

/* ------------------------------------------------------------------ uma chamada (empresa + dia) */
function novaChamada(emp, data) {
  const e = empresaDaLista(emp);
  return { id: idCh(data, emp), data, empresa: e ? e.nome : emp, versao: 0, status: 'rascunho', salvo_em: '', exportado_em: '', codigo: '',
    apontador: { nome: E.usuario.nome, email: E.usuario.email || '' },
    pessoas: ordena([...(e?.pessoas || [])].map(p => p.nome)).map(n => { const p = e.pessoas.find(x => x.nome === n); return { nome: p.nome, funcao: p.funcao || '', presenca: '', obs: '' }; }) };
}
async function abrirChamada(emp) {
  E.ch = clone(chamadaDe(E.data, emp) || novaChamada(emp, E.data));
  E.busca = ''; ir('chamada');
}
let tGravar;
function mudou() {
  if (E.ch.status === 'salva') E.ch.status = 'rascunho';
  clearTimeout(tGravar); tGravar = setTimeout(guardarRascunho, 300);
}
async function guardarRascunho() {
  const c = E.ch; if (!c) return;
  await BD.gravar('chamadas', c);
  const i = E.chamadas.findIndex(x => x.id === c.id);
  if (i >= 0) E.chamadas[i] = clone(c); else E.chamadas.push(clone(c));
}
/* pessoas da lista do RH que ainda não estão na chamada (lista nova depois de começar) */
function completarComLista(c) {
  const e = empresaDaLista(c.empresa); if (!e) return 0;
  const tem = new Set(c.pessoas.map(x => norm(x.nome))); let n = 0;
  e.pessoas.forEach(p => { if (!tem.has(norm(p.nome))) { c.pessoas.push({ nome: p.nome, funcao: p.funcao || '', presenca: '', obs: '' }); n++; } });
  return n;
}
function porFuncao(c) {
  const m = new Map();
  c.pessoas.forEach(x => { const k = (x.funcao || '').trim() || '(sem função)'; const r = m.get(k) || { P: 0, F: 0, N: 0 }; r[x.presenca === 'P' ? 'P' : x.presenca === 'F' ? 'F' : 'N']++; m.set(k, r); });
  return [...m.entries()].sort((a, b) => norm(a[0]).localeCompare(norm(b[0])));
}
function telaChamada() {
  const c = E.ch;
  if (c.status !== 'salva' && completarComLista(c)) mudou();
  $('#titulo').textContent = c.empresa; $('#subtitulo').textContent = dataLonga(c.data) + (c.versao ? ` · v${c.versao}` : '');
  const k = contar(c), nv = E.dia.get(norm(c.empresa)), f = norm(E.busca);
  const outra = nv && !(c.salvo_em && nv.salvo_em <= c.salvo_em && nv.codigo === c.codigo) && norm(nv.apontador?.email || nv.apontador?.nome) !== norm(E.usuario.email || E.usuario.nome);
  const lista = c.pessoas.map((x, i) => ({ x, i })).filter(({ x }) => !f || norm(x.nome).includes(f) || norm(x.funcao).includes(f));
  $('#tela').innerHTML = `
    ${outra ? `<div class="alerta ATENCAO">☁ Esta empresa já tem chamada de ${esc(br(c.data))} feita por <b>${esc(nv.apontador?.nome || '')}</b>
      às ${esc(horaBR(nv.salvo_em))} (${contar(nv).P} vieram). Se você salvar, <b>vale a sua</b> (a mais nova).
      ${c.versao ? '' : '<br><button class="bt peq" id="btUsarNuvem" style="margin-top:6px">Começar da chamada dele</button>'}</div>` : ''}
    ${c.status === 'salva' ? `<div class="alerta OK">✅ Salva às ${esc(horaBR(c.salvo_em))} (v${c.versao}, código ${esc(c.codigo)}) ${c.exportado_em ? '· ☁ na nuvem' : '· ⏳ esperando internet'}.
      Mexeu? Salve de novo (vira v${c.versao + 1}).</div>` : ''}
    <div class="placar"><div class="vp"><b>${k.P}</b>vieram</div><div class="vf"><b>${k.F}</b>faltas</div><div class="vn"><b>${k.N}</b>sem marcar</div></div>
    <div class="card">
      <div class="linha"><input type="search" id="inBusca" placeholder="Procurar nome ou função" value="${esc(E.busca)}"></div>
      <div class="bts-lado" style="margin-top:8px">
        <button class="bt peq" id="btTodosP" ${k.N ? '' : 'disabled'}>✔ Sem marcar = presente</button>
        <button class="bt peq" id="btNova">+ Pessoa fora da lista</button>
      </div>
      <ul class="pessoas" style="margin-top:6px">${lista.map(({ x, i }) => `<li class="${x.presenca}" data-i="${i}">
        <div class="nome" data-obs="${i}">${esc(x.nome)}<small>${esc(x.funcao || '—')}${x.fora_da_lista ? ' · <b>fora da lista do RH</b>' : ''}</small>
          ${x.obs ? `<small class="obs">obs.: ${esc(x.obs)}</small>` : ''}</div>
        <div class="pf"><button class="p ${x.presenca === 'P' ? 'on' : ''}" data-p="${i}" aria-label="Presente">P</button>
          <button class="f ${x.presenca === 'F' ? 'on' : ''}" data-f="${i}" aria-label="Falta">F</button></div></li>`).join('') || '<li class="muted">Ninguém com esse nome.</li>'}</ul>
      <p class="mini">Toque no nome para escrever uma observação (ex.: atestado, chegou 9h, saiu cedo).</p>
    </div>
    <div class="card"><h3>Contador por função (quem veio)</h3>
      <table class="cont-funcao"><tr><th>Função</th><th class="n">Vieram</th><th class="n">Faltas</th></tr>
      ${porFuncao(c).map(([fn, r]) => `<tr><td>${esc(fn)}</td><td class="n"><b>${r.P}</b></td><td class="n">${r.F}</td></tr>`).join('')}
      <tr><td><b>TOTAL</b></td><td class="n"><b>${k.P}</b></td><td class="n"><b>${k.F}</b></td></tr></table>
    </div>
    ${ehAdmin() && nv && E.corrige && E.diaDe === c.data ? `<details class="card" id="corr"><summary>Dia errado? Corrigir (ADMIN)</summary>
      <p class="mini">Na nuvem: chamada de ${esc(nv.apontador?.nome || '')}, ${contar(nv).P} vieram. Para mudar presença ou falta, marque acima e salve.</p>
      <label class="campo" for="coDia">Dia certo</label><input type="date" id="coDia" value="${c.data}" max="${hojeISO()}">
      <button class="bt grande" id="coMuda" style="margin-top:10px">Passar para o dia certo</button>
      <button class="bt grande perigo" id="coApaga" style="margin-top:8px">Cancelar esta chamada</button></details>` : ''}`;
  const cm = $('#coMuda'), ca = $('#coApaga');
  if (cm) { cm.onclick = () => corrigirChamada(nv, $('#coDia').value, false); ca.onclick = () => corrigirChamada(nv, '', true); }
  const marcar = (i, v) => { const x = c.pessoas[i]; x.presenca = x.presenca === v ? '' : v; mudou(); redesenharMantendo(); };
  $('#tela').querySelectorAll('[data-p]').forEach(b => b.onclick = () => marcar(+b.dataset.p, 'P'));
  $('#tela').querySelectorAll('[data-f]').forEach(b => b.onclick = () => marcar(+b.dataset.f, 'F'));
  $('#tela').querySelectorAll('[data-obs]').forEach(d => d.onclick = () => {
    const x = c.pessoas[+d.dataset.obs];
    const o = prompt(`Observação de ${x.nome} (em branco = sem observação):`, x.obs || '');
    if (o === null) return; x.obs = o.replace(/\s+/g, ' ').trim().slice(0, 200); mudou(); redesenharMantendo();
  });
  $('#inBusca').oninput = ev => { E.busca = ev.target.value; const p = ev.target.selectionStart; desenhar(); const i = $('#inBusca'); i.focus(); i.setSelectionRange(p, p); };
  $('#btTodosP').onclick = () => {
    if (!confirm(`Marcar as ${k.N} pessoa(s) SEM MARCAR como PRESENTE?`)) return;
    c.pessoas.forEach(x => { if (!x.presenca) x.presenca = 'P'; }); mudou(); redesenharMantendo();
  };
  $('#btNova').onclick = () => {
    const nome = (prompt('Nome completo da pessoa que veio e NÃO está na lista do RH:') || '').replace(/\s+/g, ' ').trim().toUpperCase();
    if (!nome) return;
    if (nome.split(' ').length < 2) { aviso('Escreva o nome completo'); return; }
    if (c.pessoas.some(x => norm(x.nome) === norm(nome))) { aviso('Essa pessoa já está na lista'); return; }
    const funcao = (prompt('Função (cargo) de ' + nome + ':') || '').replace(/\s+/g, ' ').trim().toUpperCase();
    c.pessoas.push({ nome, funcao, presenca: 'P', obs: '', fora_da_lista: true }); mudou(); redesenharMantendo();
    aviso('Incluída como PRESENTE. Avise o RH para pôr na base.', 3500);
  };
  const u = $('#btUsarNuvem'); if (u) u.onclick = () => {
    const m = new Map(nv.pessoas.map(x => [norm(x.nome), x]));
    c.pessoas.forEach(x => { const y = m.get(norm(x.nome)); if (y) { x.presenca = y.presenca; x.obs = y.obs || ''; } });
    nv.pessoas.filter(y => y.fora_da_lista && !c.pessoas.some(x => norm(x.nome) === norm(y.nome))).forEach(y => c.pessoas.push(clone(y)));
    mudou(); redesenharMantendo(); aviso('Marcações copiadas. Confira e salve.', 3000);
  };
  rodape(`<button class="bt estreito" id="btImp" aria-label="Imprimir" ${c.status === 'salva' ? '' : 'disabled'}>🖨</button>
    <button class="bt prim" id="btSalvar">${k.N ? `Faltam ${k.N} sem marcar` : (c.status === 'salva' ? 'Salva ✅' : 'Salvar e enviar')}</button>`);
  $('#btSalvar').onclick = salvarChamada;
  $('#btImp').onclick = () => { E.imprimir = [clone(c)]; ir('impressao'); };
}
async function corrigirChamada(nv, para, apagar) {
  const c = E.ch, l = chamadaDe(c.data, c.empresa);
  if (l && l.versao && !(l.status === 'salva' && l.exportado_em)) { aviso('Você mexeu nesta chamada: salve e espere subir antes de mudar o dia.', 5000); return; }
  if (!apagar && (!para || para === c.data || para > hojeISO())) { aviso('Escolha outro dia, até hoje.', 3000); return; }
  if (!confirm((apagar ? `Cancelar a chamada de ${c.empresa} de ${br(c.data)}?` : `Passar a chamada de ${c.empresa} de ${br(c.data)} para ${br(para)}?`) + `\n\nSe ela JÁ foi gravada na planilha, apague lá as linhas de ${br(c.data)} desta empresa.`)) return;
  const bs = document.querySelectorAll('#coMuda,#coApaga'); bs.forEach(b => { b.disabled = true; });
  try {
    await Nuvem.chamar('corrigir', { sessao: Nuvem.sessao(), data: c.data, empresa: c.empresa, visto: nv.codigo, para_data: para, apagar }, 90000);
    clearTimeout(tGravar); await BD.apagar('chamadas', c.id); E.chamadas = E.chamadas.filter(x => x.id !== c.id); E.ch = null;
    if (!apagar) E.data = para; E.dia = new Map(); E.diaDe = ''; ir('inicio'); aviso(apagar ? 'Chamada cancelada.' : `Agora está em ${br(para)}.`, 4000); Nuvem.buscarDia();
  } catch (e) { aviso('Não corrigiu: ' + emPortugues(e, 'tente de novo'), 6000); bs.forEach(b => { b.disabled = false; }); }
}
function redesenharMantendo() { const y = window.scrollY; desenhar(); window.scrollTo(0, y); }

async function salvarChamada() {
  const c = E.ch, k = contar(c);
  if (k.N) { aviso(`Marque todo mundo: faltam ${k.N} (P = presente, F = falta).`, 3500); return; }
  if (c.status === 'salva') { aviso('Já está salva. Mexa em alguém para salvar de novo.'); return; }
  if (!c.pessoas.length) { aviso('Lista vazia'); return; }
  c.versao = (c.versao || 0) + 1; c.salvo_em = new Date().toISOString(); c.status = 'salva'; c.exportado_em = '';
  c.apontador = { nome: E.usuario.nome, email: E.usuario.email || '' };
  c.codigo = (await sha256(canonico(conteudoChamada(c)))).slice(0, 10);
  clearTimeout(tGravar); await guardarRascunho();
  aviso(`✅ Chamada salva: ${k.P} vieram, ${k.F} faltas.`, 3000);
  redesenharMantendo();
  await Nuvem.enviarPendentes();
  if (E.tela === 'chamada') redesenharMantendo();
}

/* ------------------------------------------------------------------ impressão (lista com presença/falta + contador por função) */
function imprimirDia() {
  const m = new Map(E.dia);   // nuvem (todas) + as minhas salvas (mais novas valem)
  E.chamadas.filter(c => c.data === E.data && c.status === 'salva').forEach(c => {
    const nv = m.get(norm(c.empresa)); if (!nv || String(c.salvo_em) >= String(nv.salvo_em)) m.set(norm(c.empresa), c);
  });
  const vis = new Set(minhasEmpresas().map(e => norm(e.nome)));
  E.imprimir = [...m.values()].filter(c => ehAdmin() || vis.has(norm(c.empresa))).map(clone).sort((a, b) => norm(a.empresa).localeCompare(norm(b.empresa)));
  if (!E.imprimir.length) { aviso('Nenhuma chamada salva neste dia'); return; }
  ir('impressao');
}
function folhaChamada(c) {
  const k = contar(c);
  return `<section class="folha-ch">${Ponte.logoHtml()}
    <h2>LISTA DE CHAMADA – TERCEIROS · OBRA 1312</h2>
    <div class="sub"><b>Empresa:</b> ${esc(c.empresa)} &nbsp; <b>Dia:</b> ${esc(dataLonga(c.data))} &nbsp; <b>Apontador:</b> ${esc(c.apontador?.nome || '')}<br>
      Salva em ${esc(agoraBR(c.salvo_em))} · versão ${esc(c.versao)} · código ${esc(c.codigo)} · <b>${k.P} vieram · ${k.F} faltas · ${c.pessoas.length} na lista</b></div>
    <table><thead><tr><th class="c" style="width:7%">Nº</th><th style="width:33%">NOME</th><th style="width:24%">FUNÇÃO</th><th class="c" style="width:16%">PRESENÇA</th><th style="width:20%">OBSERVAÇÃO</th></tr></thead>
    <tbody>${c.pessoas.map((x, i) => `<tr class="${x.presenca === 'F' ? 'falta' : ''}"><td class="c">${i + 1}</td><td>${esc(x.nome)}</td><td>${esc(x.funcao || '')}</td>
      <td class="c"><b>${x.presenca === 'P' ? 'PRESENTE' : x.presenca === 'F' ? 'FALTA' : ''}</b></td>
      <td>${esc([x.fora_da_lista ? 'FORA DA LISTA DO RH' : '', x.obs || ''].filter(Boolean).join(' – '))}</td></tr>`).join('')}</tbody></table>
    <table><thead><tr><th>CONTADOR POR FUNÇÃO</th><th class="n">VIERAM</th><th class="n">FALTAS</th><th class="n">TOTAL</th></tr></thead>
    <tbody>${porFuncao(c).map(([fn, r]) => `<tr><td>${esc(fn)}</td><td class="n"><b>${r.P}</b></td><td class="n">${r.F}</td><td class="n">${r.P + r.F}</td></tr>`).join('')}
      <tr><td><b>TOTAL</b></td><td class="n"><b>${k.P}</b></td><td class="n"><b>${k.F}</b></td><td class="n"><b>${k.P + k.F}</b></td></tr></tbody></table>
    <div class="ass"><div><b>APONTADOR</b><br>${esc(c.apontador?.nome || '')}</div><div><b>RESPONSÁVEL DA EMPRESA</b><br>${esc(c.empresa)}</div></div>
    <div class="rod">Chamada dos Terceiros – app versão ${VERSAO} · impresso em ${esc(agoraBR())} por ${esc(E.usuario?.nome || '')}</div>
  </section>`;
}
function folhaResumo(lista) {
  const t = { P: 0, F: 0 };
  const linhas = lista.map(c => { const k = contar(c); t.P += k.P; t.F += k.F;
    return `<tr><td>${esc(c.empresa)}</td><td class="n"><b>${k.P}</b></td><td class="n">${k.F}</td><td class="n">${k.P + k.F}</td><td>${esc(c.apontador?.nome || '')} ${esc(horaBR(c.salvo_em))}</td></tr>`; }).join('');
  return `<section class="folha-ch">${Ponte.logoHtml()}<h2>RESUMO DA CHAMADA DOS TERCEIROS · OBRA 1312</h2>
    <div class="sub"><b>Dia:</b> ${esc(dataLonga(lista[0].data))} · ${lista.length} empresa(s) com chamada</div>
    <table><thead><tr><th>EMPRESA</th><th class="n">VIERAM</th><th class="n">FALTAS</th><th class="n">TOTAL</th><th>APONTADOR</th></tr></thead>
    <tbody>${linhas}<tr><td><b>TOTAL</b></td><td class="n"><b>${t.P}</b></td><td class="n"><b>${t.F}</b></td><td class="n"><b>${t.P + t.F}</b></td><td></td></tr></tbody></table>
    <div class="rod">Empresas sem chamada salva no dia não aparecem aqui. Impresso em ${esc(agoraBR())} por ${esc(E.usuario?.nome || '')}</div></section>`;
}
function telaImpressao() {
  const L = E.imprimir || [];
  $('#titulo').textContent = 'Imprimir'; $('#subtitulo').textContent = L.length > 1 ? `${L.length} empresas · ${br(L[0].data)}` : (L[0] ? L[0].empresa : '');
  $('#tela').innerHTML = `<div class="card sem-print"><p class="muted">Confira e toque em <b>Imprimir</b> (ou “Salvar como PDF”).</p>
      ${L.length > 1 ? '<label class="ck-linha"><input type="checkbox" id="ckResumo" checked> Incluir a folha de resumo do dia (1ª página)</label>' : ''}</div>
    <div id="folhas">${L.length > 1 ? folhaResumo(L) : ''}${L.map(folhaChamada).join('')}</div>`;
  const ck = $('#ckResumo'); if (ck) ck.onchange = () => { $('#folhas').innerHTML = (ck.checked ? folhaResumo(L) : '') + L.map(folhaChamada).join(''); };
  rodape('<button class="bt" id="btFechar">Voltar</button><button class="bt prim" id="btPrint">🖨 Imprimir</button>');
  $('#btFechar').onclick = () => voltar();
  $('#btPrint').onclick = () => window.print();
}

/* ------------------------------------------------------------------ configurações */
function telaConfig() {
  $('#titulo').textContent = 'Configurações'; $('#subtitulo').textContent = '';
  const L = E.listas;
  $('#tela').innerHTML = `<div class="card">
      <p><b>Usuário:</b> ${esc(E.usuario?.nome || '—')} ${E.usuario?.email ? '(' + esc(E.usuario.email) + ')' : ''} ${ehAdmin() ? '· ADMIN' : ''}</p>
      <p><b>Lista dos terceiros:</b> ${L ? `gerada em ${esc(agoraBR(L.gerado_em))} · ${L.empresas.length} empresas · ${L.empresas.reduce((s, e) => s + e.pessoas.length, 0)} pessoas` : '—'}</p>
      <p><b>Nuvem:</b> ${Nuvem.ligada() ? 'ligada' : 'desligada'} · <b>Aparelho:</b> ${esc(E.aparelho || '—')}</p>
      <p class="mini">O celular guarda as chamadas só ${DIAS_GUARDA} dias. Tudo fica na nuvem da obra (pasta privada) e na planilha do Planejamento.</p>
      ${E.usuario ? '<button class="bt" id="btSair" style="margin-top:8px">Voltar ao início do app</button>' : ''}
    </div><div class="versao">versão ${VERSAO}</div>`;
  const s = $('#btSair'); if (s) s.onclick = Ponte.casa;
}

function voltar() {
  if (['inicio', 'semlistas'].includes(E.tela)) { Ponte.casa(); return; }
  if (E.tela === 'impressao' && E.imprimir.length === 1 && E.ch && E.ch.id === E.imprimir[0].id) return ir('chamada');
  if (E.tela === 'chamada') { clearTimeout(tGravar); if (E.ch && (E.ch.versao || contar(E.ch).P + contar(E.ch).F)) guardarRascunho(); E.ch = null; }
  ir('inicio');
}

/* ------------------------------------------------------------------ partida */
(async function iniciar() {
  try { await BD.abrir(); await carregar(); }
  catch (e) { $('#tela').innerHTML = '<div class="card alerta BLOQUEIA">Este navegador não deixou guardar dados (modo anônimo?). Abra no Chrome normal.</div>'; return; }
  $('#btVoltar').onclick = voltar;
  $('#btMenu').onclick = () => ir(E.tela === 'config' ? 'inicio' : 'config');
  window.addEventListener('online', () => Nuvem.sincronizar());
  desenhar();
  Ponte.iniciar();
  if (!E.aparelho) { E.aparelho = 'APP-' + slug(E.usuario.nome).slice(0, 30); await BD.gravar('cfg', E.aparelho, 'aparelho'); }
  if (E.listas) Nuvem.sincronizar(); else baixarPrimeira();
  setInterval(() => { if (document.visibilityState === 'visible') Nuvem.enviarPendentes(); }, 180000);
})();
/* saiu do app no meio da chamada: grava na hora */
const gravarJa = () => { if (E.tela === 'chamada' && E.ch && E.ch.status !== 'salva' && (E.ch.versao || contar(E.ch).P + contar(E.ch).F)) { clearTimeout(tGravar); guardarRascunho(); } };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') gravarJa(); }); window.addEventListener('pagehide', gravarJa);
/* ao sair do módulo: espera o envio que está no meio, para não subir duas vezes */
Ponte.antesDeSair = async () => { await Nuvem.enviarPendentes(); while (Nuvem.enviando) await new Promise(ok => setTimeout(ok, 150)); };
