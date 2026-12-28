/* PLUVIOMETRIA: leituras da manhã e da tarde, cada uma com foto tirada na hora e marca d'água. Guarda no aparelho e sobe sozinho. */
'use strict';
Ponte.exigir('PLUVIOMETRIA');
const $ = s => document.querySelector(s), G = Guarda('pluvio');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), br = d => d.split('-').reverse().join('/'), mmBR = n => String(n).replace('.', ',');
const E = { data: iso(new Date()), per: new Date().getHours() < 12 ? 'MANHÃ' : 'TARDE', nomes: [1, 2, 3, 4].map(n => 'Pluviômetro ' + n), L: [], rasc: {}, fila: [], erro: '', lendo: false, alvo: '', campo: 'foto', duas: false };
let tA; const aviso = (m, ms = 3000) => { const a = $('#aviso'); a.textContent = m; a.hidden = false; clearTimeout(tA); tA = setTimeout(() => { a.hidden = true; }, ms); };
const kk = (p, n) => E.data + '|' + p + '|' + n;
const feita = (p, n) => E.L.find(x => x.periodo === p && x.pluviometro === n);
const naFila = (p, n) => E.fila.find(x => x.data === E.data && x.periodo === p && x.pluviometro === n);
const gravarRasc = () => G.gravar('rasc', E.rasc).catch(() => aviso('O aparelho está sem espaço para guardar', 5000));
/* a nuvem é uma só: o que qualquer pessoa registrou aparece em todos os aparelhos. quieto = conferência de minuto em minuto, só redesenha se mudou */
async function ler(quieto) {
  if (E.lendo) return; const foto = () => JSON.stringify([E.L, E.nomes, E.erro, E.duas]), data = E.data, antes = foto(); E.lendo = true; if (!quieto) desenhar();
  try { const j = await Ponte.pedir(CONFIG.nuvens.PLUVIOMETRIA, 'dia', { data }); await G.gravar('nomes', j.pluviometros); if (E.duas !== !!j.duas_fotos) { E.duas = !!j.duas_fotos; await G.gravar('duas', E.duas); } await G.gravar('dia:' + data, j.leituras); if (E.data === data) { E.L = j.leituras; E.nomes = j.pluviometros; E.erro = ''; } } catch (e) { if (E.data === data) E.erro = e.message; }
  E.lendo = false; if (E.data !== data) return ler();
  if (!soltarRasc() && !digitando() && (!quieto || antes !== foto())) desenhar();
}
const quem = f => `${f.nome} (${mmBR(f.mm)} mm${f.hora ? ', ' + f.hora : ''})`;
/* outra pessoa registrou enquanto esta ainda preenchia: mostra a gravada no lugar do campo */
function soltarRasc() {
  const L = E.L.filter(f => { const r = f.data === E.data && E.rasc[kk(f.periodo, f.pluviometro)]; return r && !r.corrige; }); if (!L.length) return false;
  const tinha = L.filter(f => { const r = E.rasc[kk(f.periodo, f.pluviometro)]; delete E.rasc[kk(f.periodo, f.pluviometro)]; return r.txt || r.foto; }); gravarRasc();
  if (document.activeElement) document.activeElement.blur(); desenhar();
  if (tinha.length) { const f = tinha.find(x => x.periodo === E.per) || tinha[0]; aviso(`${f.pluviometro} (${f.periodo.toLowerCase()}) já foi registrado por ${quem(f)}.`, 6000); }
  return true;
}
const digitando = () => document.activeElement && document.activeElement.matches('input[data-mm],input[data-obs]');
async function trocarDia(d) { E.data = d; E.L = (await G.ler('dia:' + d)) || []; E.erro = ''; desenhar(); ler(); }
function desenhar() {
  $('#subtitulo').textContent = br(E.data); const ok = p => E.nomes.filter(n => feita(p, n) || (naFila(p, n) && !naFila(p, n).erro)).length;
  const soma = p => E.nomes.map(n => { const q = naFila(p, n); return q && !q.erro ? q : feita(p, n); }).filter(Boolean).map(x => x.mm);
  $('#tela').innerHTML = `<div class="card"><label class="campo" for="dia">Dia</label><input type="date" id="dia" value="${E.data}" max="${iso(new Date())}">${E.erro ? `<p class="mini">${esc(E.erro)}</p>` : ''}</div>
    <div class="abas3" role="tablist">${['MANHÃ', 'TARDE'].map(p => `<button role="tab" data-p="${p}" aria-selected="${E.per === p}">${p === 'MANHÃ' ? 'Manhã' : 'Tarde'}<small>${ok(p)} de ${E.nomes.length} leituras</small></button>`).join('')}</div>
    ${E.nomes.map((n, i) => { const f = feita(E.per, n), q = naFila(E.per, n), r = E.rasc[kk(E.per, n)];
      if ((f || q) && !r) { const x = q || f; return `<div class="card"><div class="linha" style="justify-content:space-between"><b>${esc(n)}</b><span class="selo ${q ? q.erro ? 'erro' : 'pend' : 'ok'}" style="flex:none">${q ? q.dono ? 'repetida' : q.erro ? 'não gravou' : 'na fila' : 'gravada'}</span></div>
          ${q && q.dono ? `<div class="mm">${mmBR(q.dono.mm)} mm</div><p>Já foi registrado por <b>${esc(quem(q.dono))}</b>. A sua leitura, de ${mmBR(q.mm)} mm, não entrou.</p><button class="bt prim" data-fica="${i}">Ficar com a gravada</button><button class="bt" data-troca="${i}" style="margin-top:8px">Trocar pela minha</button></div>` : `<div class="mm">${mmBR(x.mm)} mm</div>${q && q.erro ? `<div class="alerta BLOQUEIA">${esc(q.erro)}</div>` : ''}<p class="mini">${q ? `Guardada no aparelho${q.foto2 ? ', com 2 fotos' : ''}.` : `${esc(f.hora)} · ${esc(f.nome)}${f.fotos === 2 ? ' · 2 fotos' : ''}${f.obs ? ' · ' + esc(f.obs) : ''}`}</p><button class="bt" data-corr="${i}">Corrigir</button></div>`}`; }
      const v = r || {}; return `<div class="card"><b>${esc(n)}</b><label class="campo" for="mm${i}">Leitura em mm (sem chuva = 0)</label><input class="mm" id="mm${i}" data-mm="${i}" inputmode="decimal" autocomplete="off" value="${esc(v.txt || '')}" placeholder="0,0">
        ${v.foto ? `<div class="lt-par">${[v.foto, v.foto2].filter(Boolean).map((x, z) => `<img class="lt-foto" src="data:image/jpeg;base64,${x.b64}" alt="Foto ${z + 1} de ${esc(n)}">`).join('')}</div>` : ''}<div class="linha" style="margin-top:8px"><button class="bt" data-foto="${i}">${v.foto ? v.foto2 ? 'Trocar 1ª foto' : 'Trocar foto' : 'Tirar foto (obrigatória)'}</button>${v.foto && (E.duas || v.foto2) ? `<button class="bt" data-foto2="${i}">${v.foto2 ? 'Trocar 2ª foto' : 'Pôr 2ª foto'}</button>` : ''}</div>
        ${v.foto2 ? `<div class="linha" style="margin-top:8px"><button class="bt" data-semf2="${i}">Remover a 2ª foto</button></div>` : ''}
        <label class="campo" for="ob${i}">Observação</label><input id="ob${i}" data-obs="${i}" maxlength="200" value="${esc(v.obs || '')}">
        <button class="bt prim grande" data-grava="${i}" style="margin-top:10px">Gravar leitura</button>${f ? `<button class="bt" data-des="${i}" style="margin-top:8px">Desistir da correção</button>` : ''}</div>`; }).join('')}
    ${soma(E.per).length ? `<div class="card"><b>Média ${E.per === 'MANHÃ' ? 'da manhã' : 'da tarde'}: ${mmBR(Math.round(soma(E.per).reduce((a, b) => a + b, 0) / soma(E.per).length * 100) / 100)} mm</b><p class="mini">${soma(E.per).length === 1 ? 'Só 1 leitura lançada até agora.' : `Média simples das ${soma(E.per).length} leituras lançadas.`}</p></div>` : ''}
    <div class="alerta ATENCAO">O que qualquer pessoa registrar aparece aqui para todos. A leitura entra na tabela oficial quando o Planejamento usa “Puxar leituras do app”. O e-mail do dia sai de lá, como hoje.</div><div class="versao">versão ${VERSAO_APP}</div>`;
  const T = $('#tela'), on = (q, fn) => T.querySelectorAll(q).forEach(b => { b.onclick = () => fn(b); }), R = i => { const k = kk(E.per, E.nomes[i]); return E.rasc[k] || (E.rasc[k] = {}); };
  $('#dia').onchange = e => { if (e.target.value) trocarDia(e.target.value); };
  on('[data-p]', b => { E.per = b.dataset.p; desenhar(); });
  T.querySelectorAll('[data-mm]').forEach(x => { x.oninput = () => { R(+x.dataset.mm).txt = x.value; gravarRasc(); }; }); T.querySelectorAll('[data-obs]').forEach(x => { x.oninput = () => { R(+x.dataset.obs).obs = x.value; gravarRasc(); }; });
  const daFila = b => naFila(E.per, E.nomes[+(b.dataset.fica || b.dataset.troca)]);
  on('[data-fica]', async b => { const q = daFila(b); E.fila = E.fila.filter(x => x !== q); await G.gravar('fila', E.fila); Ponte.fila('PLUVIOMETRIA', E.fila.length); desenhar(); aviso('Ficou a que já estava gravada.'); ler(true); });
  on('[data-troca]', async b => { const q = daFila(b); q.substituir = true; delete q.erro; delete q.dono; await G.gravar('fila', E.fila); desenhar(); enviar(); });
  const tirar = (i, campo) => { ler(true); E.alvo = kk(E.per, E.nomes[i]); E.campo = campo; R(i); $('#arqFoto').click(); };
  on('[data-foto]', b => tirar(+b.dataset.foto, 'foto')); on('[data-foto2]', b => tirar(+b.dataset.foto2, 'foto2'));
  on('[data-semf2]', b => { delete R(+b.dataset.semf2).foto2; gravarRasc(); desenhar(); });
  on('[data-corr]', b => { const n = E.nomes[+b.dataset.corr], q = naFila(E.per, n), f = q || feita(E.per, n); E.rasc[kk(E.per, n)] = { txt: mmBR(f.mm), obs: f.obs || '', foto: q ? q.foto : null, foto2: q ? q.foto2 : null, corrige: true }; gravarRasc(); desenhar(); });
  on('[data-des]', b => { delete E.rasc[kk(E.per, E.nomes[+b.dataset.des])]; gravarRasc(); desenhar(); });
  on('[data-grava]', b => gravar(+b.dataset.grava));
}
async function gravar(i) {
  if (soltarRasc()) return;
  const n = E.nomes[i], k = kk(E.per, n), r = E.rasc[k] || {}, t = String(r.txt || '').trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t) || +t > 300) { aviso('Escreva a leitura em mm (de 0 a 300).'); return; }
  if (!r.foto) { aviso('Falta a foto deste pluviômetro.'); return; }
  if (+t > 100 && !confirm(`${t.replace('.', ',')} mm é muito alto. Está certo?`)) return;
  const reg = { rid: novoId(), data: E.data, periodo: E.per, pluviometro: n, mm: +t, obs: (r.obs || '').trim(), foto: r.foto, foto2: r.foto2 || null, substituir: !!r.corrige };
  E.fila = E.fila.filter(x => !(x.data === reg.data && x.periodo === reg.periodo && x.pluviometro === n)); E.fila.push(reg);
  try { await G.gravar('fila', E.fila); } catch (e) { E.fila.pop(); aviso('O aparelho está sem espaço: não guardei.', 5000); return; }
  delete E.rasc[k]; gravarRasc(); desenhar(); aviso('Leitura guardada.'); enviar();
}
let enviando = false;
async function enviar() {
  if (enviando) return; enviando = true; let foi = false;
  try { for (const reg of E.fila.filter(x => !x.erro)) {   // uma por vez: a foto pesa e o sinal da obra é fraco
    const j = await Ponte.pedir(CONFIG.nuvens.PLUVIOMETRIA, 'gravar', { registros: [reg] }, 120000), r = j.resultados[0];
    if (r.ok) { E.fila = E.fila.filter(x => x !== reg); foi = true; } else if (r.conflito) {   // alguém registrou antes: vale a primeira, e a pessoa decide com calma na tela
      const d = await Ponte.pedir(CONFIG.nuvens.PLUVIOMETRIA, 'dia', { data: reg.data }), f = d.leituras.find(x => x.periodo === reg.periodo && x.pluviometro === reg.pluviometro);
      if (f && f.mm === reg.mm) { E.fila = E.fila.filter(x => x !== reg); foi = true; aviso(`${reg.pluviometro} já estava registrado por ${quem(f)}. Não repeti.`, 6000); }
      else { if (!f) break; reg.erro = r.erro; reg.dono = { nome: f.nome, mm: f.mm, hora: f.hora }; }
    } else if (/^erro ao gravar/.test(r.erro)) break; else reg.erro = r.erro;
    await G.gravar('fila', E.fila); } } catch (e) { E.erro = e.message; }
  enviando = false; Ponte.fila('PLUVIOMETRIA', E.fila.length); if (foi) await ler(); else if (!digitando()) desenhar();
}
const lugar = () => new Promise(ok => { if (!navigator.geolocation) return ok(''); navigator.geolocation.getCurrentPosition(p => ok(`${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)} (±${Math.round(p.coords.accuracy)} m)`), () => ok(''), { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }); });
$('#arqFoto').onchange = async ev => {
  const f = ev.target.files && ev.target.files[0], alvo = E.alvo, campo = E.campo; ev.target.value = ''; if (!f || !alvo) return;
  try {
    aviso('Preparando a foto…', 9000); const agora = new Date(), gps = await lugar(), [data, per, nome] = alvo.split('|'), hora = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = URL.createObjectURL(f); });
    let lado = 1280, q = 0.72, b64 = '';
    for (let t = 0; t < 6; t++) {
      const e = Math.min(1, lado / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
      const l = [`${nome} · ${per} · ${br(data)}${campo === 'foto2' ? ' · 2ª foto' : ''}`, `Foto: ${agora.toLocaleDateString('pt-BR')} ${hora} · ${Ponte.usuario().nome}`, gps ? 'GPS ' + gps : 'sem GPS'], fs = Math.max(13, Math.round(c.width / 34)); g.font = `bold ${fs}px sans-serif`;
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, c.height - fs * 1.35 * 3 - fs * .5, c.width, fs * 1.35 * 3 + fs * .5); g.fillStyle = '#fff'; l.forEach((x, i) => g.fillText(x, fs * .6, c.height - fs * 1.35 * (2 - i) - fs * .5, c.width - fs));
      b64 = c.toDataURL('image/jpeg', q).split(',')[1]; if (b64.length * .75 <= 400 * 1024) break; lado = Math.round(lado * .82); q = Math.max(.45, q - .07);
    }
    URL.revokeObjectURL(img.src); (E.rasc[alvo] = E.rasc[alvo] || {})[campo] = { b64, hora }; await gravarRasc(); if (!soltarRasc()) { aviso('Foto pronta.', 1500); desenhar(); }
  } catch (e) { aviso('Não consegui ler a foto. Tente de novo.'); }
};
$('#btVoltar').onclick = Ponte.casa;
(async () => {
  try { E.rasc = (await G.ler('rasc')) || {}; E.fila = (await G.ler('fila')) || []; E.nomes = (await G.ler('nomes')) || E.nomes; E.duas = !!(await G.ler('duas')); } catch (e) { aviso('Este navegador não guarda dados: use o Chrome.', 6000); }
  Ponte.iniciar(); await trocarDia(E.data); enviar();
})();
window.addEventListener('online', () => { enviar(); ler(true); });
setInterval(() => { if (document.visibilityState !== 'visible') return; if (E.fila.some(x => !x.erro)) enviar(); else ler(true); }, 60000);
/* voltou para o app: busca o que os outros registraram; se ficou parado meia hora ou mais, vai para o dia e o período de agora */
let saiu = 0; document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') { saiu = Date.now(); return; }
  const hoje = iso(new Date()), per = new Date().getHours() < 12 ? 'MANHÃ' : 'TARDE';
  if (saiu && Date.now() - saiu > 18e5 && !Object.values(E.rasc).some(r => r.txt || r.foto) && (E.data !== hoje || E.per !== per)) { E.per = per; trocarDia(hoje); } else ler(true);
});
Ponte.antesDeSair = enviar;
