/* RDOs CONCLUÍDOS: consulta do Planejamento (por mês ou por palavra) e a tela de um RDO concluído, usada também no RDO do dia. */
'use strict';
const Feitos = (() => {
  const S = { mes: '', busca: '', classe: '', r: null, lendo: false, erro: '', aberto: null, volta: null };
  const pedir = (a, d) => Ponte.pedir(CONFIG.nuvens.EFETIVO_GERAL, a, d, 120000), MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const nomeMes = m => MES[+m.slice(5) - 1] + ' de ' + m.slice(0, 4), semana = d => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long' });
  const antiga = e => /ação desconhecida/.test(e.message) ? 'A nuvem do Efetivo geral ainda está na versão antiga. Falta publicar o EfetivoGeral.gs novo.' : e.message;
  let vez = 0;
  /* controle por área: último RDO concluído e os dias que faltam */
  const dm = d => d.slice(8) + '/' + d.slice(5, 7), dsem = d => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  async function lerAreas() {
    if (S.lendoA) return; S.lendoA = true; S.erroA = ''; if (!S.ar) S.ar = (await G.ler('devendo').catch(() => null)) || null; poeAreas();
    try { let j, n = 0; do { j = await pedir('rdo_devendo', {}); } while (j.parcial && ++n < 5); delete j.ok; S.ar = j; G.gravar('devendo', j).catch(() => { /* só conforto */ }); }
    catch (e) { S.erroA = antiga(e); }
    S.lendoA = false; poeAreas();
  }
  const poeAreas = () => { const c = $('#areas'); if (c) c.innerHTML = cartaoAreas(); };   // só este cartão: não apaga o que a pessoa está digitando na procura
  function cartaoAreas() {
    const a = S.ar, L = (a ? a.areas : []).slice().sort((x, y) => y.devendo.length - x.devendo.length);
    if (!a && !S.lendoA && !S.erroA) return '';
    return `<div class="card" id="cAreas"><h3>Último RDO por área</h3>${S.erroA ? `<div class="alerta ATENCAO">${esc(S.erroA)}${a ? ' Mostrando o que está guardado no aparelho.' : ''}</div>` : ''}${S.lendoA ? '<p class="mini">Conferindo os dias…</p>' : ''}
      ${L.map(x => { const n = x.devendo.length; return `<div class="ar-l"><div class="ar-t"><b>${esc(RDOtxt.nome(x.classe))}</b><span class="selo ${n ? 'pend' : 'ok'}">${n ? (n === 1 ? 'falta 1 dia' : `faltam ${n} dias`) : x.ultimo ? 'em dia' : 'sem RDO'}</span></div>
        <div class="mini">${x.ultimo ? `Último: <b>${br(x.ultimo.data)}</b> (${esc(dsem(x.ultimo.data))}) · concluído por ${esc(x.ultimo.nome)}` : 'Nenhum RDO concluído ainda.'}</div>
        ${n ? `<div class="ar-d">${x.devendo.map(d => `<span title="${d.pds} parte(s) diária(s)">${dm(d.data)} ${esc(dsem(d.data))}</span>`).join('')}</div>` : ''}${x.hoje === 'falta' ? '<div class="mini">O de hoje ainda não foi concluído.</div>' : ''}</div>`; }).join('')}
      ${a ? `<p class="mini">Falta = dia com parte diária da área e sem RDO concluído. Conta até ontem, desde ${br(a.desde)}.${a.parcial ? ' Ainda lendo dias antigos: abra de novo daqui a pouco.' : ''}</p>` : ''}</div>`;
  }
  async function ler() {
    const eu = ++vez, k = 'feitos:' + S.mes; S.lendo = true; S.erro = ''; lista();
    try { const j = await pedir('rdo_feitos', { mes: S.mes, busca: S.busca }); delete j.ok; if (eu !== vez) return; S.r = j; if (!S.busca) await G.gravar(k, j); }
    catch (e) { if (eu !== vez) return; S.erro = antiga(e); S.r = S.busca ? null : (await G.ler(k)) || null; }
    S.lendo = false; if (!S.aberto) lista();
  }
  function lista() {
    $('#titulo').textContent = 'RDOs concluídos'; $('#subtitulo').textContent = 'Planejamento';
    const r = S.r, mes = S.mes || (r && r.meses[0]) || '', classes = [...new Set((r ? r.itens : []).map(x => x.classe))]; if (!classes.includes(S.classe)) S.classe = '';
    const L = (r ? r.itens : []).filter(x => !S.classe || x.classe === S.classe);
    $('#tela').innerHTML = `<div id="areas" ${S.busca ? 'hidden' : ''}>${cartaoAreas()}</div><div class="card"><label class="campo" for="mes">Mês</label><select id="mes" style="width:100%" ${S.busca ? 'disabled' : ''}>${(r && r.meses.length ? r.meses : [mes || iso(new Date()).slice(0, 7)]).map(m => `<option value="${esc(m)}" ${m === mes ? 'selected' : ''}>${esc(nomeMes(m))}</option>`).join('')}</select>
        <label class="campo" for="busca">Procurar em todos os meses</label><form id="fb" style="display:flex;gap:8px"><input type="search" id="busca" value="${esc(S.busca)}" maxlength="80" placeholder="ex.: concretagem, guindaste…" style="flex:1;min-width:0"><button class="bt" style="flex:none">Procurar</button></form>
        ${S.busca ? '<button class="bt" id="limpar" style="margin-top:8px;width:100%">Limpar a procura</button>' : ''}</div>
      ${S.erro ? `<div class="alerta ATENCAO">${esc(S.erro)}${r ? ' Mostrando o que está guardado no aparelho.' : ''}</div>` : ''}
      ${classes.length > 1 ? `<div class="chips" style="margin:0 0 12px"><button data-fc="" class="${S.classe ? '' : 'on'}">Todas</button>${classes.map(c => `<button data-fc="${esc(c)}" class="${S.classe === c ? 'on' : ''}">${esc(RDOtxt.nome(c))}</button>`).join('')}</div>` : ''}
      <div class="card">${S.lendo ? '<p class="mini">Buscando…</p>' : ''}${L.map((x, i) => `<button class="fr-it" data-ab="${i}"><div class="n"><b>${br(x.data)} · ${esc(RDOtxt.nome(x.classe))}</b><span>${esc(semana(x.data))} · concluído por ${esc(x.nome)} em ${esc(x.quando)}</span>${x.faltavam ? `<span class="al">faltavam ${x.faltavam} PD(s)</span>` : ''}</div><span class="selo ok">${x.fotos ? x.fotos + ' foto(s)' : 'sem foto'}${x.versao > 1 ? ' · v' + x.versao : ''}</span></button>`).join('') || (S.lendo ? '' : `<div class="vazio">${S.busca ? 'Nada encontrado.' : 'Nenhum RDO concluído ainda.'}</div>`)}
        ${r && r.total > r.itens.length ? `<p class="mini">Mostrando ${r.itens.length} de ${r.total}. Escreva algo mais específico.</p>` : ''}</div>
      <div class="versao">versão ${VERSAO_APP}</div>`;
    $('#mes').onchange = e => { S.mes = e.target.value; ler(); };
    $('#fb').onsubmit = e => { e.preventDefault(); const b = $('#busca').value.trim(); if (b && b.length < 3) return aviso('Escreva pelo menos 3 letras.'); S.busca = b; ler(); };
    if ($('#limpar')) $('#limpar').onclick = () => { S.busca = ''; ler(); };
    $('#tela').querySelectorAll('[data-fc]').forEach(b => { b.onclick = () => { S.classe = b.dataset.fc; lista(); }; });
    $('#tela').querySelectorAll('[data-ab]').forEach(b => { b.onclick = () => abrir(L[+b.dataset.ab], () => { lista(); scrollTo(0, S.y || 0); }, S.y = scrollY); });
  }
  /* um RDO concluído: texto, fotos e versões. volta = o que fazer ao fechar */
  async function abrir(x, volta) {
    const a = S.aberto = { x }; S.volta = volta; tela(a); scrollTo(0, 0);
    const k = `ver:${x.data}|${x.classe}|${x.versao}`;
    try { const j = await pedir('rdo_ver', { data: x.data, classe: x.classe, versao: x.versao }); delete j.ok; a.d = j; G.gravar(k, j).catch(() => { /* só conforto */ }); }
    catch (e) { a.d = (await G.ler(k).catch(() => null)) || null; a.erro = antiga(e); }
    if (S.aberto !== a) return; a.f = Array(a.d ? a.d.fotos : 0).fill(''); tela(a); fotos(a);
  }
  async function fotos(a) {
    a.falha = false;
    for (let i = 0; i < a.f.length && S.aberto === a; i++) { if (a.f[i]) continue;
      try { a.f[i] = (await pedir('rdo_foto_ver', { data: a.x.data, classe: a.x.classe, versao: a.d.versao, i })).b64; } catch (e) { a.falha = e.message; } if (S.aberto === a) tela(a); }
  }
  /* as fotos na ordem das frentes, cada uma com a posição dela no RDO */
  const itens = a => Fotos.porFrente((a.f || []).map((b64, i) => ({ b64, i, frente: ((a.d && a.d.frentes) || [])[i] || '' })));
  function tela(a) {
    const d = a.d, x = d || a.x, f = a.f || [], I = itens(a), grupos = [...new Set(I.map(y => y.frente))], prontas = f.filter(Boolean).length;
    $('#titulo').textContent = 'RDO ' + RDOtxt.nome(x.classe); $('#subtitulo').textContent = br(x.data) + ' · concluído';
    $('#tela').innerHTML = `<div class="alerta OK">✓ Concluído por ${esc(x.nome)} em ${esc(x.quando)} · versão ${x.versao}</div>${x.faltavam ? `<div class="alerta ATENCAO">Quando foi concluído, faltavam ${x.faltavam} PD(s).</div>` : ''}
      ${a.erro ? `<div class="alerta ATENCAO">${esc(a.erro)}</div>` : ''}
      ${d && d.versoes && d.versoes.length > 1 ? `<div class="card"><label class="campo" for="ver">Versão</label><select id="ver" style="width:100%">${d.versoes.map(v => `<option value="${v.versao}" ${v.versao === d.versao ? 'selected' : ''}>Versão ${v.versao} · ${esc(v.quando)} · ${esc(v.nome)}</option>`).join('')}</select></div>` : ''}
      ${!d ? `<div class="card vazio">${a.erro ? 'Não consegui abrir.' : 'Abrindo…'}</div>` : `<div class="card"><div class="rdo-txt" id="txtC">${esc(d.texto)}</div><div class="dupla"><button class="bt" id="cpC">Copiar</button><button class="bt prim" id="zapC">WhatsApp</button></div></div>
      ${f.length ? `<div class="card"><h3>Fotos (${f.length})</h3>${grupos.map(g => `${g || grupos.length > 1 ? `<b class="ft-t">${esc(g || 'Sem frente')}</b>` : ''}<div class="ft-gr">${I.filter(y => y.frente === g).map(y => y.b64 ? `<img src="data:image/jpeg;base64,${y.b64}" alt="Foto ${I.indexOf(y) + 1}${g ? ' – ' + esc(g) : ''}">` : `<div class="ft-v">${a.falha ? 'não abriu' : 'abrindo…'}</div>`).join('')}</div>`).join('')}
        ${prontas === f.length ? Fotos.botoes() : a.falha ? `<p class="mini">${esc(a.falha)}</p><button class="bt" id="maisF">Tentar de novo</button>` : ''}</div>` : '<p class="mini" style="text-align:center">Este RDO foi concluído sem fotos.</p>'}`}`;
    if (!d) return;
    if ($('#ver')) $('#ver').onchange = e => abrir(d.versoes.find(v => v.versao === +e.target.value), S.volta);
    $('#cpC').onclick = async () => { try { await navigator.clipboard.writeText(d.texto); aviso('Texto copiado.'); } catch (e) { aviso('Não consegui copiar: segure o texto e copie.'); } };
    $('#zapC').onclick = () => mandarTexto(d.texto);
    if ($('#maisF')) $('#maisF').onclick = () => { fotos(a); tela(a); };
    Fotos.ligar($('#tela'), () => itens(a), d.classe, d.data);
  }
  const fechar = () => { if (!S.aberto) return false; S.aberto = null; S.volta(); return true; };
  return { ler: () => { lerAreas(); return ler(); }, abrir, fechar, aberto: () => !!S.aberto };
})();
