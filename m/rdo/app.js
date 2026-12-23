/* RDO por classificação: lê as PDs do dia na nuvem, monta o texto e deixa ajustar. Ajuste aqui não muda a PD nem a planilha. */
'use strict';
Ponte.exigir('RDO', 'RDO_FEITOS', 'PLANEJAMENTO');
const PLAN = (Ponte.tem('RDO_FEITOS') || Ponte.tem('PLANEJAMENTO')) && (location.hash === '#feitos' || !Ponte.tem('RDO'));   // tela do Planejamento: só RDOs concluídos
const $ = s => document.querySelector(s), G = Guarda('rdo');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), br = d => d.split('-').reverse().join('/');
const E = { data: iso(new Date()), d: null, R: [], classe: '', ed: -1, lendo: false, erro: '', editado: {}, op: { resumo: false, enc: false, alfa: false, he: false }, fila: [], conc: [], ft: { l: [], tirar: [] }, okTxt: '' };
let tA; const aviso = (m, ms = 3000) => { const a = $('#aviso'); a.textContent = m; a.hidden = false; clearTimeout(tA); tA = setTimeout(() => { a.hidden = true; }, ms); };
const atual = () => E.R.find(x => x.classe === E.classe) || E.R[0];
const guardar = () => G.gravar('ed:' + E.data, { R: E.R, editado: E.editado, base: E.base }).catch(() => aviso('O aparelho está sem espaço para guardar'));
const mudou = () => { E.editado[atual().classe] = true; guardar(); desenhar(); };

async function trocarDia(data) { E.data = data; E.okTxt = ''; E.d = (await G.ler('dia:' + data)) || null; E.ed = -1; E.erro = ''; await montar(); await lerFotos(); desenhar(); ler(); }
async function montar(refazer) {
  if (!E.d) { E.R = []; return; }
  const novo = RDOtxt.montar(E.d.pds), base = JSON.stringify(E.d.pds.map(p => [p.encarregado, p.salvo_em])), g = refazer ? null : await G.ler('ed:' + E.data);
  E.base = base; E.editado = {}; E.velho = false;
  E.R = novo.map(n => { const a = g && g.editado[n.classe] && g.R.find(x => x.classe === n.classe); if (!a) return n; E.editado[n.classe] = true; if (g.base !== base) E.velho = true; return a; });
  if (E.velho) E.base = g.base;
  if (!E.R.some(x => x.classe === E.classe)) E.classe = E.R[0] ? E.R[0].classe : '';
}
async function ler() {
  if (E.lendo) return; const data = E.data; E.lendo = true; desenhar();
  try { const j = await Ponte.pedir(CONFIG.nuvens.EFETIVO_GERAL, 'rdo_dia', { data }, 120000); delete j.ok; await G.gravar('dia:' + data, j); if (E.data === data) { E.d = j; E.erro = ''; if (E.ed < 0) { await montar(); if (atual() && E.ftDe !== chFt(atual().classe)) await lerFotos(); } } }
  catch (e) { E.erro = e.message; }
  E.lendo = false; if (E.data !== data) return ler(); if (E.ed < 0) desenhar();
}
/* fotos de cada RDO (dia + classificação), guardadas no aparelho até concluir */
const chFt = c => 'ft:' + E.data + '|' + c;
async function lerFotos() { const R = atual(); E.ft = { l: [], tirar: [] }; E.ftDe = ''; if (!R) return; const k = chFt(R.classe), g = await G.ler(k); if (atual() === R && chFt(R.classe) === k && g) E.ft = g; E.ftDe = k; }
const gravarFotos = () => G.gravar(E.ftDe, E.ft).catch(() => aviso('O aparelho está sem espaço para guardar as fotos', 5000));
const concDe = c => (E.d?.concluidos || []).find(x => x.classe === c), pendente = c => E.conc.find(x => x.data === E.data && x.classe === c);
function mandarTexto(t) { return navigator.share ? navigator.share({ text: t }).then(() => true, e => { if (e.name !== 'AbortError') aviso('Não abriu o WhatsApp: use Copiar.'); return false; }) : (window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener'), Promise.resolve(true)); }
/* frentes deste RDO (dia e noite na mesma frente contam como uma) e o que já foi concluído com outra frente */
const frentesDe = R => [...new Set(R.frentes.map(f => f.frente))];
const trocou = x => x.up && (x.frente || '') !== (x.upF || '');
const ordenadas = R => Fotos.porFrente(E.ft.l, frentesDe(R));
function cartaoFotos(R) {
  const f = E.ft.l, FR = frentesDe(R), sem = f.filter(x => !x.frente).length, porF = !E.op.juntas, fora = [...new Set(f.map(x => x.frente).filter(x => x && !FR.includes(x)))];
  const opc = v => `<option value="">Sem frente</option>${[...FR, ...fora].map(x => `<option ${x === v ? 'selected' : ''} value="${esc(x)}">${esc(x)}</option>`).join('')}`;
  const grade = L => L.length ? `<div class="ft-gr ft-m">${L.map(x => { const i = f.indexOf(x); return `<div><div class="ft-i"><img src="data:image/jpeg;base64,${x.b64}" alt="Foto ${i + 1}"><button data-tf="${i}" aria-label="Tirar a foto ${i + 1}">✕</button></div><select data-ff="${i}" aria-label="Frente da foto ${i + 1}" class="${x.frente ? '' : 'falta'}">${opc(x.frente || '')}</select></div>`; }).join('')}</div>` : '';
  const par = (k, d) => `<div class="dupla"><button class="bt" ${k}="${esc(d)}" data-de="cam">Tirar foto</button><button class="bt" ${k}="${esc(d)}" data-de="gal">Escolher fotos</button></div>`;
  return `<div class="card" id="cFt"><h3>Fotos${f.length ? ' (' + f.length + ')' : ''}</h3>
    <div class="chips" style="margin-bottom:12px"><button data-modo="" class="${porF ? 'on' : ''}" aria-pressed="${porF}">Por frente</button><button data-modo="1" class="${porF ? '' : 'on'}" aria-pressed="${!porF}">Todas juntas</button></div>
    ${sem && f.length ? `<div class="alerta ATENCAO">${sem} foto(s) sem frente. Escolha embaixo de cada foto${FR.length > 1 ? ' ou marque todas de uma vez' : ''}.<select id="marca" aria-label="Marcar todas as fotos sem frente" style="width:100%;margin-top:8px"><option value="">Marcar as sem frente como…</option>${FR.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}</select></div>` : ''}
    ${porF ? [...FR, ...fora].map(x => { const L = f.filter(y => y.frente === x); return `<div class="ft-fr"><b>${esc(x)}</b>${L.length ? ` <span class="mini">${L.length} foto(s)</span>` : ''}${grade(L)}${FR.includes(x) ? par('data-pf', x) : ''}</div>`; }).join('') + (sem ? `<div class="ft-fr"><b>Sem frente</b> <span class="mini">${sem} foto(s)</span>${grade(f.filter(x => !x.frente))}</div>` : '')
      : grade(f) + par('data-pf', '') + '<p class="mini">Escolha várias fotos e depois marque a frente de cada uma.</p>'}
    ${f.length ? '<div class="ft-fr">' + Fotos.botoes() + '</div>' : '<p class="mini">As fotos ficam junto com o RDO concluído e podem ir para o WhatsApp.</p>'}</div>`;
}
function cartaoConcluir(R, t) {
  const c = concDe(R.classe), q = pendente(R.classe), novas = E.ft.l.filter(x => !x.up || trocou(x)).length + E.ft.tirar.length, igual = c && c.texto === t && !novas;
  if (E.d && !E.d.concluidos) return '<div class="alerta ATENCAO">Para concluir o RDO, falta publicar o EfetivoGeral.gs novo no Google.</div>';
  return `<div class="card" id="cConc"><h3>Conclusão</h3>
    ${c ? `<div class="alerta OK">✓ RDO concluído por ${esc(c.nome)} em ${esc(c.quando)}${c.versao > 1 ? ' · versão ' + c.versao : ''}</div><button class="bt" id="verC" style="width:100%">Ver o RDO concluído</button>` : ''}
    ${q ? (q.erro ? `<div class="alerta BLOQUEIA">Não foi concluído: ${esc(q.erro)}</div><div class="dupla"><button class="bt" id="desC">Deixar como está</button><button class="bt prim" id="subC">${q.conflito ? 'Concluir a minha' : 'Tentar de novo'}</button></div>`
      : `<div class="alerta ATENCAO">${E.subindoConc ? esc(E.subindoConc) : 'Conclusão guardada no aparelho. Sobe sozinha quando a internet voltar.'}</div>`)
    : igual ? '' : `${c ? '<p class="mini">O que está na tela é diferente do que foi concluído. Se esta é a certa, confira e conclua de novo: fica como nova versão.</p>' : ''}
      <label class="ok-l"><input type="checkbox" id="okC" ${E.okTxt === R.classe + t ? 'checked' : ''}><span>Conferi as frentes, a mão de obra, os equipamentos e as fotos deste RDO.</span></label>
      <button class="bt prim grande" id="concl" ${E.okTxt === R.classe + t ? '' : 'disabled'}>${c ? 'Concluir de novo' : 'Concluir RDO'}</button>`}</div>`;
}
async function concluir(R, t, falta) {
  if (falta && !confirm(`Ainda faltam ${falta} PD(s) desta classificação. Concluir mesmo assim?`)) return;
  const c = concDe(R.classe), L = ordenadas(R);
  E.conc = E.conc.filter(x => !(x.data === E.data && x.classe === R.classe));
  E.conc.push({ rid: novoId(), data: E.data, classe: R.classe, texto: t, base: c ? c.versao : 0, faltam: falta || 0, fotos: L.filter(x => !x.up).map(x => x.rid), frentes: Object.fromEntries(L.map(x => [x.rid, x.frente || ''])), tirar: E.ft.tirar.slice(), ft: E.ftDe });
  await G.gravar('conc', E.conc); E.editado[R.classe] = true; guardar(); E.okTxt = ''; desenhar(); subir();   // o que foi concluído fica congelado neste aparelho
}
function desenhar() {
  if (PLAN || Feitos.aberto()) return;
  const R = atual(); $('#titulo').textContent = R ? 'RDO ' + RDOtxt.nome(R.classe) : 'RDO por classificação'; $('#subtitulo').textContent = br(E.data);
  if (R && E.ed >= 0 && R.frentes[E.ed]) return editar(R, R.frentes[E.ed]);
  const env = c => (E.d?.enviados || []).filter(x => x.classe === c).slice(-1)[0], falta = R && E.d.sem_pd ? E.d.sem_pd[R.classe] : 0;
  const op = (k, t) => `<button data-op="${k}" class="${E.op[k] ? 'on' : ''}" aria-pressed="${E.op[k]}">${t}</button>`;
  $('#tela').innerHTML = `<div class="card"><label class="campo" for="dia">Dia</label><input type="date" id="dia" value="${E.data}" max="${iso(new Date())}">
      ${E.lendo ? '<p class="mini">Lendo as PDs do dia…</p>' : E.erro ? `<p class="mini">${esc(E.erro)}${E.d ? '. Mostrando o que está guardado no aparelho.' : ''} <a href="#" id="denovo">Tentar de novo</a></p>` : ''}</div>
    ${!R ? (E.lendo ? '' : `<div class="card vazio"><b>${E.d ? 'Nenhuma PD deste dia nas suas classificações.' : 'Ainda sem dados deste dia.'}</b></div>`) : `
    ${E.R.length > 1 ? `<div class="abas-classe" role="tablist">${E.R.map(x => `<button role="tab" data-c="${esc(x.classe)}" aria-selected="${x === R}">${esc(RDOtxt.nome(x.classe))}<small>${x.frentes.length} frente(s)${concDe(x.classe) ? ' · concluído ✓' : E.editado[x.classe] ? ' · ajustado' : ''}</small></button>`).join('')}</div>` : ''}
    ${falta ? `<div class="alerta ATENCAO">Faltam ${falta} PD(s) desta classificação. O RDO só tem o que já foi enviado.</div>` : ''}
    ${E.velho && E.editado[R.classe] ? '<div class="alerta ATENCAO">Chegou PD nova depois do seu ajuste. Para incluir, use “Refazer do zero”.</div>' : ''}
    ${R.avisos.length ? `<details class="card"><summary><b>Conferir (${R.avisos.length})</b> · não sai no texto</summary><ul>${R.avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul></details>` : ''}
    <div class="card"><b>Frentes</b> <span class="mini">toque para ajustar</span>${R.frentes.map((f, i) => `<button class="fr-it" data-f="${i}"><div class="n"><b>${esc(f.frente)}</b><span>${esc(f.encs.join(' / '))}${f.turno === 'N' ? ' · noturno' : ''}</span></div><span class="selo ok">${Object.values(f.funcoes).reduce((s, x) => s + x, 0)} pessoas</span></button>`).join('')}</div>
    <div class="card"><div class="chips">${op('resumo', 'Resumo do dia')}${op('enc', 'Encarregado')}${op('alfa', 'Ordem alfabética')}${op('he', 'Hora extra')}</div>
      <div class="rdo-txt" id="txt">${esc(RDOtxt.texto(R, E.data, E.op))}</div>
      <div class="dupla"><button class="bt" id="copiar">Copiar</button><button class="bt prim" id="zap">WhatsApp</button></div>
      <p class="mini">${env(R.classe) ? `Último enviado: ${esc(env(R.classe).quando)} por ${esc(env(R.classe).nome)}` : 'Ainda não enviado.'}${E.fila.length ? ` · ${E.fila.length} cópia(s) esperando internet` : ''}</p>
      ${E.editado[R.classe] ? '<button class="bt" id="refazer">Refazer do zero (perde os ajustes)</button>' : ''}</div>
    ${cartaoFotos(R)}${cartaoConcluir(R, RDOtxt.texto(R, E.data, E.op))}`}
    <div class="versao">versão ${VERSAO_APP}</div>`;
  const T = $('#tela'), on = (q, fn) => T.querySelectorAll(q).forEach(b => { b.onclick = ev => { ev.preventDefault(); fn(b); }; });
  $('#dia').onchange = e => { if (e.target.value) trocarDia(e.target.value); };
  on('#denovo', ler); on('[data-c]', async b => { E.classe = b.dataset.c; await lerFotos(); desenhar(); }); on('[data-f]', b => { E.ed = +b.dataset.f; desenhar(); window.scrollTo(0, 0); });
  on('[data-op]', b => { E.op[b.dataset.op] = !E.op[b.dataset.op]; G.gravar('op', E.op); desenhar(); });
  on('#refazer', async () => { if (!confirm('Voltar ao texto das PDs e perder os ajustes desta classificação?')) return; const c = R.classe; E.R = E.R.map(x => x.classe === c ? RDOtxt.montar(E.d.pds).find(n => n.classe === c) : x).filter(Boolean); delete E.editado[c]; E.velho = false; E.base = JSON.stringify(E.d.pds.map(p => [p.encarregado, p.salvo_em])); await guardar(); desenhar(); });
  on('#copiar', async () => { const t = RDOtxt.texto(R, E.data, E.op); try { await navigator.clipboard.writeText(t); aviso('Texto copiado.'); registrar(R.classe, t); } catch (e) { aviso('Não consegui copiar: segure o texto e copie.'); } });
  on('#zap', async () => { const t = RDOtxt.texto(R, E.data, E.op); if (await mandarTexto(t)) registrar(R.classe, t); });
  if (!R) return; const t = RDOtxt.texto(R, E.data, E.op);
  const FR = frentesDe(R), marcar = async (L, v) => { L.forEach(x => { x.frente = v; }); await gravarFotos(); const y = scrollY; desenhar(); scrollTo(0, y); };
  on('[data-pf]', b => { E.ftPara = b.dataset.pf || (FR.length === 1 ? FR[0] : ''); $(b.dataset.de === 'cam' ? '#arqCam' : '#arqGal').click(); });
  on('[data-modo]', b => { E.op.juntas = !!b.dataset.modo; G.gravar('op', E.op); const y = scrollY; desenhar(); scrollTo(0, y); });
  T.querySelectorAll('[data-ff]').forEach(s => { s.onchange = () => marcar([E.ft.l[+s.dataset.ff]], s.value); });
  if ($('#marca')) $('#marca').onchange = e => { if (e.target.value) marcar(E.ft.l.filter(x => !x.frente), e.target.value); };
  Fotos.ligar(T, () => ordenadas(R), R.classe, E.data);
  on('[data-tf]', async b => { const x = E.ft.l[+b.dataset.tf]; if (!confirm('Tirar esta foto do RDO?')) return; E.ft.l = E.ft.l.filter(y => y !== x); if (x.up) E.ft.tirar.push(x.rid); await gravarFotos(); desenhar(); });
  if ($('#okC')) $('#okC').onchange = e => { E.okTxt = e.target.checked ? R.classe + t : ''; $('#concl').disabled = !e.target.checked; };
  on('#concl', () => concluir(R, t, falta)); on('#verC', () => Feitos.abrir(concDe(R.classe), () => { desenhar(); }));
  on('#desC', async () => { E.conc = E.conc.filter(x => x !== pendente(R.classe)); await G.gravar('conc', E.conc); subir(); desenhar(); });
  on('#subC', async () => { const q = pendente(R.classe); if (!q) return; if (q.conflito) { const c = concDe(R.classe); q.base = c ? c.versao : 0; } q.erro = ''; q.conflito = false; await G.gravar('conc', E.conc); desenhar(); subir(); });
}
/* guarda na nuvem (RDO_ENVIADOS) o texto que saiu */
async function registrar(classe, texto) {
  if (E.fila.some(x => x.texto === texto && x.data === E.data) || (E.ultimo === E.data + texto)) return;
  E.ultimo = E.data + texto; E.fila.push({ data: E.data, classe, texto }); await G.gravar('fila', E.fila); subir();
}
let subindo = false, repetir = false;
async function subir() {
  if (subindo) { repetir = true; return; } subindo = true; repetir = false;
  try { while (E.fila.length) { const x = E.fila[0]; try { await Ponte.pedir(CONFIG.nuvens.EFETIVO_GERAL, 'rdo_guardar', x); } catch (e) { if (e.codigo !== 'permissao' && e.message !== 'RDO inválido') throw e; aviso('A nuvem recusou guardar: ' + e.message); }
    E.fila.shift(); await G.gravar('fila', E.fila); if (E.d && x.data === E.data) (E.d.enviados = E.d.enviados || []).push({ classe: x.classe, quando: 'agora', nome: Ponte.usuario().nome }); } await subirConc(); } catch (e) { /* fica na fila */ }
  subindo = false; E.subindoConc = ''; Ponte.fila('RDO', E.fila.length + E.conc.length); if (repetir) return subir(); if (E.ed < 0) desenhar();
}
/* conclusão: primeiro as fotos, uma por vez; depois o texto. Repetir é seguro (cada foto e cada conclusão tem código próprio) */
async function subirConc() {
  const N = CONFIG.nuvens.EFETIVO_GERAL, mostra = m => { E.subindoConc = m; if (E.ed < 0) desenhar(); };
  for (const q of E.conc.filter(x => !x.erro)) {
    try {
      const g = (await G.ler(q.ft)) || { l: [], tirar: [] }, fr = q.frentes || {}, F = q.fotos.map(r => g.l.find(x => x.rid === r)).filter(Boolean); q.no = q.no || [];
      for (const [i, x] of F.entries()) { if (q.no.includes(x.rid)) continue; mostra(`Mandando a foto ${i + 1} de ${F.length}…`); await Ponte.pedir(N, 'rdo_foto', { data: q.data, classe: q.classe, rid: x.rid, frente: fr[x.rid] || '', b64: x.b64 }, 120000); q.no.push(x.rid); await G.gravar('conc', E.conc); }
      mostra('Concluindo…');
      const j = await Ponte.pedir(N, 'rdo_concluir', { rid: q.rid, data: q.data, classe: q.classe, texto: q.texto, base: q.base, faltam: q.faltam, fotos: F.map(x => x.rid), frentes: fr, tirar: q.tirar }, 120000);
      E.conc = E.conc.filter(x => x !== q); await G.gravar('conc', E.conc);
      const h = E.ftDe === q.ft ? E.ft : (await G.ler(q.ft)) || g; h.l.forEach(x => { if (q.fotos.includes(x.rid)) x.up = true; if (j.frentes && x.rid in fr) x.upF = fr[x.rid]; }); h.tirar = h.tirar.filter(x => !q.tirar.includes(x)); await G.gravar(q.ft, h);
      const c = Object.assign({}, j.concluido, { texto: q.texto }), poe = d => { if (d) d.concluidos = (d.concluidos || []).filter(x => x.classe !== c.classe).concat(c); };
      if (E.data === q.data) { poe(E.d); if (E.d) await G.gravar('dia:' + q.data, E.d); } else { const d = await G.ler('dia:' + q.data); if (d) { poe(d); await G.gravar('dia:' + q.data, d); } }
      if (!j.frentes && Object.values(fr).some(Boolean)) aviso('RDO concluído ✓ A frente das fotos só fica guardada depois de publicar o EfetivoGeral.gs novo.', 7000); else aviso('RDO concluído ✓');
    } catch (e) {
      if (['cheio', 'ocupado', 'rede', 'offline', 'sessao', 'config'].includes(e.codigo)) throw e;   // tenta de novo depois
      if (e.codigo === 'falta_foto' && !q.refez) { q.refez = true; q.no = []; await G.gravar('conc', E.conc); return subirConc(); }
      if (!e.nossa && !e.codigo) console.error(e);
      q.erro = /ação desconhecida/.test(e.message) ? 'falta publicar o EfetivoGeral.gs novo no Google' : e.message; q.conflito = e.codigo === 'conflito'; await G.gravar('conc', E.conc); if (q.conflito && E.data === q.data) ler();
    }
  }
}
async function receberFotos(ev) {
  const L = [...(ev.target.files || [])], frente = E.ftPara || '', k = E.ftDe, R = atual(); ev.target.value = ''; if (!L.length || !R || !k) return;
  const cabe = 30 - E.ft.l.length; let ruins = 0; if (L.length > cabe) aviso('No máximo 30 fotos por RDO.', 5000);
  for (const [i, f] of L.slice(0, Math.max(0, cabe)).entries()) { aviso(`Preparando foto ${i + 1} de ${Math.min(L.length, cabe)}…`, 20000); let b64; try { b64 = await Fotos.preparar(f); } catch (e) { ruins++; continue; }
    const x = { rid: novoId(), b64, frente }; if (E.ftDe === k) { E.ft.l.push(x); await gravarFotos(); } else { const g = (await G.ler(k)) || { l: [], tirar: [] }; g.l.push(x); await G.gravar(k, g); } }
  aviso(ruins ? ruins + ' arquivo(s) não abriram como foto.' : 'Fotos prontas.', ruins ? 5000 : 1500); if (E.ed < 0) desenhar();
}
$('#arqCam').onchange = $('#arqGal').onchange = receberFotos;
/* fotos com mais de 30 dias, já fora da fila, saem do aparelho */
async function faxina() { const lim = iso(new Date(Date.now() - 30 * 864e5)); for (const k of await G.chaves()) if (/^ft:/.test(k) && k.slice(3, 13) < lim && !E.conc.some(x => x.ft === k)) await G.apagar(k); }
function editar(R, f) {
  const outras = R.frentes.map((x, i) => [x, i]).filter(([x]) => x !== f);
  const linhas = (m, g) => Object.keys(m).sort((a, b) => a.localeCompare(b, 'pt-BR')).map(k => `<div class="qt"><span class="nm">${esc(k)}</span>
    ${outras.length ? `<select data-mv="${g}" data-k="${esc(k)}" aria-label="Mover ${esc(k)}" style="max-width:104px"><option value="">Mover…</option>${outras.map(([x, i]) => `<option value="${i}">${esc(x.frente)}${x.turno === 'N' ? ' (noite)' : ''}</option>`).join('')}</select>` : ''}
    <button data-me="${g}" data-k="${esc(k)}" aria-label="Menos">−</button><span class="v">${m[k]}</span><button data-ma="${g}" data-k="${esc(k)}" aria-label="Mais">+</button></div>`).join('') || '<p class="mini">Nenhum.</p>';
  $('#titulo').textContent = f.frente; $('#subtitulo').textContent = 'Ajustar só o texto do RDO';
  $('#tela').innerHTML = `<div class="card"><label class="campo" for="nmF">Frente</label><input id="nmF" value="${esc(f.frente)}" maxlength="120">
      <label class="campo" for="atv">Atividade</label><textarea id="atv" rows="6">${esc(f.atividades.join('\n'))}</textarea>
      <label class="campo">Turno</label><div class="chips"><button data-t="D" class="${f.turno === 'D' ? 'on' : ''}">Diurno</button><button data-t="N" class="${f.turno === 'N' ? 'on' : ''}">Noturno</button></div></div>
    <div class="card"><h3>Mão de obra</h3>${linhas(f.funcoes, 'funcoes')}<button class="bt" data-novo="funcoes" style="margin-top:10px">+ Função</button></div>
    <div class="card"><h3>Equipamentos</h3>${linhas(f.equip, 'equip')}<button class="bt" data-novo="equip" style="margin-top:10px">+ Equipamento</button></div>
    <div class="card"><label class="campo" for="par">Paralisações (uma por linha)</label><textarea id="par" rows="3">${esc(f.paral.join('\n'))}</textarea>
      <label class="campo" for="hex">Hora extra (uma por linha)</label><textarea id="hex" rows="2">${esc(f.he.join('\n'))}</textarea></div>
    <button class="bt prim grande" id="pronto">Pronto</button><p class="mini">A PD do apontador e a planilha não mudam.</p>`;
  const txt = (id, fn) => { $(id).oninput = e => { fn(e.target.value); E.editado[R.classe] = true; guardar(); }; }, ls = v => v.split('\n').map(x => x.trim()).filter(Boolean);
  txt('#nmF', v => { const velho = f.frente, n = v.trim() || velho; f.frente = n;   // as fotos da frente acompanham o nome novo
    if (n !== velho && !R.frentes.some(x => x.frente === velho)) { const L = E.ft.l.filter(x => x.frente === velho); if (L.length) { L.forEach(x => { x.frente = n; }); gravarFotos(); } } }); txt('#atv', v => { f.atividades = ls(v); }); txt('#par', v => { f.paral = ls(v); }); txt('#hex', v => { f.he = ls(v); });
  const T = $('#tela'), on = (q, fn) => T.querySelectorAll(q).forEach(b => { b.onclick = () => { fn(b.dataset); const y = scrollY; mudou(); scrollTo(0, y); }; });
  on('[data-t]', d => { f.turno = d.t; }); on('[data-ma]', d => { f[d.ma][d.k]++; }); on('[data-me]', d => { if (--f[d.me][d.k] <= 0) delete f[d.me][d.k]; });
  on('[data-novo]', d => { const n = (prompt(d.novo === 'funcoes' ? 'Nome da função:' : 'Nome do equipamento:') || '').trim(); if (n) RDOtxt.soma(f[d.novo], n.charAt(0).toUpperCase() + n.slice(1), 1); });
  T.querySelectorAll('[data-mv]').forEach(s => { s.onchange = () => { if (s.value === '') return; const g = s.dataset.mv, k = s.dataset.k, tem = f[g][k]; let q = tem;
    if (tem > 1) { q = Math.round(+(prompt(`Quantos “${k}” mover? (de 1 a ${tem})`, tem) || 0)); if (!(q >= 1 && q <= tem)) { s.value = ''; return; } }
    RDOtxt.soma(R.frentes[+s.value][g], k, q); f[g][k] -= q; if (!f[g][k]) delete f[g][k]; mudou(); }; });
  $('#pronto').onclick = () => { E.ed = -1; desenhar(); window.scrollTo(0, 0); };
}
$('#btVoltar').onclick = () => { if (Feitos.fechar()) return; if (E.ed >= 0) { E.ed = -1; desenhar(); } else Ponte.casa(); };
(async () => {
  try { Object.assign(E.op, (await G.ler('op')) || {}); E.fila = (await G.ler('fila')) || []; E.conc = (await G.ler('conc')) || []; } catch (e) { aviso('Este navegador não guarda dados: use o Chrome.', 6000); }
  Ponte.iniciar(); if (PLAN) { Feitos.ler(); subir(); return; } await trocarDia(E.data); subir(); faxina().catch(() => { /* na próxima */ });
})();
window.addEventListener('online', () => { subir(); if (!PLAN) ler(); });
Ponte.antesDeSair = subir;
