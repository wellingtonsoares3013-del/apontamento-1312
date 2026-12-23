/* RDO por classificação: lê as PDs do dia na nuvem, monta o texto e deixa ajustar. Ajuste aqui não muda a PD nem a planilha. */
'use strict';
Ponte.exigir('RDO');
const $ = s => document.querySelector(s), G = Guarda('rdo');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), br = d => d.split('-').reverse().join('/');
const E = { data: iso(new Date()), d: null, R: [], classe: '', ed: -1, lendo: false, erro: '', editado: {}, op: { resumo: false, enc: false, alfa: false, he: false }, fila: [] };
let tA; const aviso = (m, ms = 3000) => { const a = $('#aviso'); a.textContent = m; a.hidden = false; clearTimeout(tA); tA = setTimeout(() => { a.hidden = true; }, ms); };
const atual = () => E.R.find(x => x.classe === E.classe) || E.R[0];
const guardar = () => G.gravar('ed:' + E.data, { R: E.R, editado: E.editado, base: E.base }).catch(() => aviso('O aparelho está sem espaço para guardar'));
const mudou = () => { E.editado[atual().classe] = true; guardar(); desenhar(); };

async function trocarDia(data) { E.data = data; E.d = (await G.ler('dia:' + data)) || null; E.ed = -1; E.erro = ''; await montar(); desenhar(); ler(); }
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
  try { const j = await Ponte.pedir(CONFIG.nuvens.EFETIVO_GERAL, 'rdo_dia', { data }, 120000); delete j.ok; await G.gravar('dia:' + data, j); if (E.data === data) { E.d = j; E.erro = ''; if (E.ed < 0) await montar(); } }
  catch (e) { E.erro = e.message; }
  E.lendo = false; if (E.data !== data) return ler(); if (E.ed < 0) desenhar();
}
function desenhar() {
  const R = atual(); $('#titulo').textContent = R ? 'RDO ' + RDOtxt.nome(R.classe) : 'RDO por classificação'; $('#subtitulo').textContent = br(E.data);
  if (R && E.ed >= 0 && R.frentes[E.ed]) return editar(R, R.frentes[E.ed]);
  const env = c => (E.d?.enviados || []).filter(x => x.classe === c).slice(-1)[0], falta = R && E.d.sem_pd ? E.d.sem_pd[R.classe] : 0;
  const op = (k, t) => `<button data-op="${k}" class="${E.op[k] ? 'on' : ''}" aria-pressed="${E.op[k]}">${t}</button>`;
  $('#tela').innerHTML = `<div class="card"><label class="campo" for="dia">Dia</label><input type="date" id="dia" value="${E.data}" max="${iso(new Date())}">
      ${E.lendo ? '<p class="mini">Lendo as PDs do dia…</p>' : E.erro ? `<p class="mini">${esc(E.erro)}${E.d ? '. Mostrando o que está guardado no aparelho.' : ''} <a href="#" id="denovo">Tentar de novo</a></p>` : ''}</div>
    ${!R ? (E.lendo ? '' : `<div class="card vazio"><b>${E.d ? 'Nenhuma PD deste dia nas suas classificações.' : 'Ainda sem dados deste dia.'}</b></div>`) : `
    ${E.R.length > 1 ? `<div class="abas-classe" role="tablist">${E.R.map(x => `<button role="tab" data-c="${esc(x.classe)}" aria-selected="${x === R}">${esc(RDOtxt.nome(x.classe))}<small>${x.frentes.length} frente(s)${E.editado[x.classe] ? ' · ajustado' : ''}</small></button>`).join('')}</div>` : ''}
    ${falta ? `<div class="alerta ATENCAO">Faltam ${falta} PD(s) desta classificação. O RDO só tem o que já foi enviado.</div>` : ''}
    ${E.velho && E.editado[R.classe] ? '<div class="alerta ATENCAO">Chegou PD nova depois do seu ajuste. Para incluir, use “Refazer do zero”.</div>' : ''}
    ${R.avisos.length ? `<details class="card"><summary><b>Conferir (${R.avisos.length})</b> · não sai no texto</summary><ul>${R.avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul></details>` : ''}
    <div class="card"><b>Frentes</b> <span class="mini">toque para ajustar</span>${R.frentes.map((f, i) => `<button class="fr-it" data-f="${i}"><div class="n"><b>${esc(f.frente)}</b><span>${esc(f.encs.join(' / '))}${f.turno === 'N' ? ' · noturno' : ''}</span></div><span class="selo ok">${Object.values(f.funcoes).reduce((s, x) => s + x, 0)} pessoas</span></button>`).join('')}</div>
    <div class="card"><div class="chips">${op('resumo', 'Resumo do dia')}${op('enc', 'Encarregado')}${op('alfa', 'Ordem alfabética')}${op('he', 'Hora extra')}</div>
      <div class="rdo-txt" id="txt">${esc(RDOtxt.texto(R, E.data, E.op))}</div>
      <div class="dupla"><button class="bt" id="copiar">Copiar</button><button class="bt prim" id="zap">WhatsApp</button></div>
      <p class="mini">${env(R.classe) ? `Último enviado: ${esc(env(R.classe).quando)} por ${esc(env(R.classe).nome)}` : 'Ainda não enviado.'}${E.fila.length ? ` · ${E.fila.length} cópia(s) esperando internet` : ''}</p>
      ${E.editado[R.classe] ? '<button class="bt" id="refazer">Refazer do zero (perde os ajustes)</button>' : ''}</div>`}
    <div class="versao">versão ${VERSAO_APP}</div>`;
  const T = $('#tela'), on = (q, fn) => T.querySelectorAll(q).forEach(b => { b.onclick = ev => { ev.preventDefault(); fn(b); }; });
  $('#dia').onchange = e => { if (e.target.value) trocarDia(e.target.value); };
  on('#denovo', ler); on('[data-c]', b => { E.classe = b.dataset.c; desenhar(); }); on('[data-f]', b => { E.ed = +b.dataset.f; desenhar(); window.scrollTo(0, 0); });
  on('[data-op]', b => { E.op[b.dataset.op] = !E.op[b.dataset.op]; G.gravar('op', E.op); desenhar(); });
  on('#refazer', async () => { if (!confirm('Voltar ao texto das PDs e perder os ajustes desta classificação?')) return; const c = R.classe; E.R = E.R.map(x => x.classe === c ? RDOtxt.montar(E.d.pds).find(n => n.classe === c) : x).filter(Boolean); delete E.editado[c]; E.velho = false; E.base = JSON.stringify(E.d.pds.map(p => [p.encarregado, p.salvo_em])); await guardar(); desenhar(); });
  on('#copiar', async () => { const t = RDOtxt.texto(R, E.data, E.op); try { await navigator.clipboard.writeText(t); aviso('Texto copiado.'); registrar(R.classe, t); } catch (e) { aviso('Não consegui copiar: segure o texto e copie.'); } });
  on('#zap', async () => { const t = RDOtxt.texto(R, E.data, E.op);
    try { if (navigator.share) await navigator.share({ text: t }); else window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener'); registrar(R.classe, t); } catch (e) { if (e.name !== 'AbortError') aviso('Não abriu o WhatsApp: use Copiar.'); } });
}
/* guarda na nuvem (RDO_ENVIADOS) o texto que saiu */
async function registrar(classe, texto) {
  if (E.fila.some(x => x.texto === texto && x.data === E.data) || (E.ultimo === E.data + texto)) return;
  E.ultimo = E.data + texto; E.fila.push({ data: E.data, classe, texto }); await G.gravar('fila', E.fila); subir();
}
let subindo = false;
async function subir() {
  if (subindo) return; subindo = true;
  try { while (E.fila.length) { const x = E.fila[0]; try { await Ponte.pedir(CONFIG.nuvens.EFETIVO_GERAL, 'rdo_guardar', x); } catch (e) { if (e.codigo !== 'permissao' && e.message !== 'RDO inválido') throw e; aviso('A nuvem recusou guardar: ' + e.message); }
    E.fila.shift(); await G.gravar('fila', E.fila); if (E.d && x.data === E.data) (E.d.enviados = E.d.enviados || []).push({ classe: x.classe, quando: 'agora', nome: Ponte.usuario().nome }); } } catch (e) { /* fica na fila */ }
  subindo = false; Ponte.fila('RDO', E.fila.length); if (E.ed < 0) desenhar();
}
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
  txt('#nmF', v => { f.frente = v.trim() || f.frente; }); txt('#atv', v => { f.atividades = ls(v); }); txt('#par', v => { f.paral = ls(v); }); txt('#hex', v => { f.he = ls(v); });
  const T = $('#tela'), on = (q, fn) => T.querySelectorAll(q).forEach(b => { b.onclick = () => { fn(b.dataset); const y = scrollY; mudou(); scrollTo(0, y); }; });
  on('[data-t]', d => { f.turno = d.t; }); on('[data-ma]', d => { f[d.ma][d.k]++; }); on('[data-me]', d => { if (--f[d.me][d.k] <= 0) delete f[d.me][d.k]; });
  on('[data-novo]', d => { const n = (prompt(d.novo === 'funcoes' ? 'Nome da função:' : 'Nome do equipamento:') || '').trim(); if (n) RDOtxt.soma(f[d.novo], n.charAt(0).toUpperCase() + n.slice(1), 1); });
  T.querySelectorAll('[data-mv]').forEach(s => { s.onchange = () => { if (s.value === '') return; const g = s.dataset.mv, k = s.dataset.k, tem = f[g][k]; let q = tem;
    if (tem > 1) { q = Math.round(+(prompt(`Quantos “${k}” mover? (de 1 a ${tem})`, tem) || 0)); if (!(q >= 1 && q <= tem)) { s.value = ''; return; } }
    RDOtxt.soma(R.frentes[+s.value][g], k, q); f[g][k] -= q; if (!f[g][k]) delete f[g][k]; mudou(); }; });
  $('#pronto').onclick = () => { E.ed = -1; desenhar(); window.scrollTo(0, 0); };
}
$('#btVoltar').onclick = () => { if (E.ed >= 0) { E.ed = -1; desenhar(); } else Ponte.casa(); };
(async () => {
  try { Object.assign(E.op, (await G.ler('op')) || {}); E.fila = (await G.ler('fila')) || []; } catch (e) { aviso('Este navegador não guarda dados: use o Chrome.', 6000); }
  Ponte.iniciar(); await trocarDia(E.data); subir();
})();
window.addEventListener('online', () => { subir(); ler(); });
Ponte.antesDeSair = subir;
