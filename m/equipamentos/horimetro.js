/* HORÍMETROS (0.3.4) · no dia seguinte: leitura, horas trabalhadas, operador e parte diária. Só máquinas com operador.
   A leitura fica no dia em que foi feita; horas, operador e parte ficam no dia trabalhado (o último apontado antes dela). */
'use strict';
const Hor = (() => {
  const G = Guarda('horimetro'), DIAS_PEND = 7, SALTO = 1000; let fila = [], enviando = false, erro = '', busca = '', falta = true;
  const pend = () => fila.length, ruins = () => fila.filter(x => x.erro).length;
  async function iniciar() { try { fila = (await G.ler('fila')) || []; } catch (e) { /* aparelho sem banco */ } }
  const trabalhou = u => !!u && !!u.frente && (!u.situacao || u.situacao.startsWith('TRABALHOU'));
  const temHoras = u => !!(u && u.operador1 && u.inicio);
  /* dia trabalhado a completar: o último apontado antes da leitura (até 7 dias) */
  const ontem = eq => { const u = eq.ultimo; return trabalhou(u) && diasEntre(u.data, E.data) <= DIAS_PEND ? u : null; };
  const lido = eq => eq.hoje && eq.hoje.horimetro !== '' && eq.hoje.horimetro != null ? eq.hoje.horimetro : '';
  const naFila = eq => fila.find(x => x.id === eq.id && x.data === E.data);
  const lista = () => ((E.dados && E.dados.data === E.data && E.dados.equipamentos) || []).filter(e => e.horimetro);
  const nLeitura = v => String(v).replace('.', ',');
  function estado(eq) {
    const f = naFila(eq); if (f) return f.erro ? ['erro', '⛔ ' + f.erro] : ['fila', '☁ na fila'];
    const u = ontem(eq), l = lido(eq), fh = u && !temHoras(u);
    if (l !== '' && !fh) return ['ok', '✓ horímetro ' + nLeitura(l) + (u ? ' · horas de ' + br(u.data).slice(0, 5) + ' ok' : '')];
    return ['', [l === '' ? 'falta horímetro' : 'horímetro ' + nLeitura(l), fh ? 'faltam as horas de ' + br(u.data).slice(0, 5) : ''].filter(Boolean).join(' · ')];
  }
  function tela() {
    $('#titulo').textContent = 'Horímetros – ' + br(E.data); $('#subtitulo').textContent = (E.usuario?.nome || '') + ' · v' + VERSAO;
    const d = E.dados && E.dados.data === E.data ? E.dados : null, topo = `<div class="linha"><input type="date" id="inData" value="${E.data}" max="${hojeISO()}" aria-label="Dia da leitura"><button class="bt" id="btLer">${E.buscando ? 'Lendo…' : '↻ Ler planilha'}</button></div>`;
    const fim = () => { $('#inData').onchange = trocarDia; $('#btLer').onclick = () => buscarDados(true); };
    if (!d) { $('#tela').innerHTML = `<div class="card">${topo}<p>${E.buscando ? 'Lendo a planilha…' : esc(E.erroNuvem || 'Sem dados deste dia no celular.')}</p></div>${faixaHtml()}`; return fim(); }
    if (!cfg().horimetros) { $('#tela').innerHTML = `<div class="card">${topo}<div class="alerta BLOQUEIA">A nuvem de Equipamentos ainda está na versão antiga. O Planejamento precisa atualizar o Equipamentos.gs.</div></div>`; return fim(); }
    const L = lista(), st = new Map(L.map(e => [e.id, estado(e)])), feitos = L.filter(e => st.get(e.id)[0]).length, b = norm(busca);
    const v = L.filter(e => (!falta || !['ok', 'fila'].includes(st.get(e.id)[0])) && (!b || norm([e.id, e.maquina, e.empresa, e.modelo, e.placa, e.operador, e.ult_operador].join(' ')).includes(b)))
      .sort((a, c) => String(a.maquina).localeCompare(String(c.maquina)) || a.id.localeCompare(c.id, 'pt', { numeric: true }));
    $('#tela').innerHTML = `<div class="card">${topo}
        <div class="placar">Feitos ${feitos} de ${L.length} · faltam ${L.length - feitos}<small>só máquinas com operador · a data é o dia em que você leu o horímetro</small></div>
        <div class="barra"><div style="width:${L.length ? Math.round(feitos / L.length * 100) : 0}%"></div></div></div>
      ${faixaHtml()}${erro ? `<div class="alerta ATENCAO">${esc(erro)}</div>` : ''}
      <div class="card"><input type="search" id="hoBusca" placeholder="Procurar máquina, placa, operador…" value="${esc(busca)}" aria-label="Procurar">
        <div class="chips" style="margin-top:8px"><button data-hf="1" class="${falta ? 'on' : ''}">Só o que falta</button><button data-hf="" class="${falta ? '' : 'on'}">Todas</button></div></div>
      <div id="lista">${v.map(e => { const [cls, txt] = st.get(e.id), l = e.ult_leitura; return `<div class="eq ${cls}" data-hor="${esc(e.id)}"><div class="corpo"><div class="t">${esc(e.maquina)} · ${esc(e.id)}</div>
        <div class="s">${esc(e.empresa)} · ${esc(e.modelo || '—')} · placa ${esc(e.placa || '—')} · op. ${esc(opPadrao(e) || '—')}</div>
        <div class="s">Última leitura: ${l ? nLeitura(l.h) + ' (' + br(l.data) + ')' : '—'}</div><div class="s"><b>${esc(txt)}</b></div></div></div>`; }).join('') || `<div class="card vazio">${L.length && falta && !b ? 'Tudo lançado neste dia.' : 'Nenhuma máquina.'}</div>`}</div>
      <div class="versao">v${VERSAO}</div>`;
    fim();
    $('#hoBusca').oninput = ev => { busca = ev.target.value; const k = ev.target.selectionStart; tela(); const i = $('#hoBusca'); i.focus(); i.setSelectionRange(k, k); };
    document.querySelectorAll('[data-hf]').forEach(x => x.onclick = () => { falta = !!x.dataset.hf; tela(); });
    document.querySelectorAll('[data-hor]').forEach(x => x.onclick = () => abrir(x.dataset.hor));
  }
  /* abre a mesma tela do apontamento, no modo horímetro. dia = '' escolhe sozinho */
  function abrir(id, dia, leitura) {
    const eq = lista().find(x => x.id === id); if (!eq) return;
    const f = naFila(eq), hj = eq.hoje && eq.hoje.apontada && trabalhou(eq.hoje) ? { ...eq.hoje, data: E.data } : null, on = ontem(eq);
    const u = dia ? [on, hj].find(x => x && x.data === dia) : on || hj;
    let r;
    if (f && !dia) r = JSON.parse(JSON.stringify(f.r));
    else r = { rid: uid(), id, data: u ? u.data : E.data, sem_trab: !u, dia_leitura: E.data, leitura: leitura !== undefined ? leitura : lido(eq), situacao: u && u.situacao || 'TRABALHOU', encarregado: u ? u.encarregado : '', frente: u ? u.frente : '',
      inicio: u && u.inicio || JORNADA.inicio, termino: u && u.termino || JORNADA.termino, almoco: '', parada_inicio: u && u.parada_inicio || '', parada_termino: u && u.parada_termino || '', motivo: u && u.motivo || '',
      operador1: u && u.operador1 || opPadrao(eq), horas_op1: u ? u.horas_op1 ?? '' : '', operador2: u && u.operador2 || '', horas_op2: u ? u.horas_op2 ?? '' : '', parte: u && u.parte || '' };
    if (r.almoco === '') r.almoco = u && temHoras(u) && u.almoco !== '' && u.almoco != null ? u.almoco : almocoAuto(r);
    E.ap = { r, eq, hor: true, dias: [on, hj].filter(Boolean).map(x => x.data), inicio: Date.now(), base: JSON.stringify(r), mudou: false, foto: null, confirmouAvisos: false,
      jaApontado: !f && (temHoras(u) || lido(eq) !== ''), conflito: !!(f && f.conflito), msgErro: f && f.erro || '' };
    voltarRascunho('aph', E.ap);
    E.ap.almManual = Number(E.ap.r.almoco) !== almocoAuto(E.ap.r);
    ir('apontar');
  }
  function cabecalho(r, ap) {
    const l = ap.eq.ult_leitura, v = numBR(r.leitura), dif = l && r.leitura !== '' && v >= l.h ? v - l.h : null;
    return `${ap.msgErro ? `<div class="alerta BLOQUEIA">${esc(ap.msgErro)}</div>` : ''}${ap.jaApontado ? '<div class="alerta ATENCAO">Já lançado. Ao gravar, substitui.</div>' : ''}
      <div class="card"><h3>1. Horímetro / km em ${br(r.dia_leitura)}</h3><input type="number" id="inLeit" inputmode="decimal" step="0.1" min="0" value="${esc(r.leitura)}" aria-label="Horímetro ou km">
        <p class="mini">Última leitura: <b>${l ? nLeitura(l.h) + '</b> (' + br(l.data) + ')' : 'nenhuma</b>'}${dif != null ? ` · diferença ${nLeitura(Math.round(dif * 10) / 10)}` : ''}</p></div>
      ${r.sem_trab ? '<div class="card"><p class="mini">Sem dia trabalhado para completar: só a leitura será gravada. Para lançar as horas, aponte antes o encarregado e a frente em Equipamentos.</p></div>'
        : `<div class="card"><h3>2. Trabalho de ${br(r.data)}</h3>${ap.dias.length > 1 ? `<div class="chips">${ap.dias.map(d => `<button data-hdia="${d}" class="${d === r.data ? 'on' : ''}">${br(d).slice(0, 5)}</button>`).join('')}</div>` : ''}
          <p class="mini">${esc(r.encarregado || '—')} · ${esc(r.frente || '—')}</p></div>`}`;
  }
  function ligar(r, muda) {
    const i = $('#inLeit'); if (i) i.onchange = () => { r.leitura = i.value; muda(); telaApontar(); };
    document.querySelectorAll('[data-hdia]').forEach(b => b.onclick = () => { if (b.dataset.hdia !== r.data) abrir(r.id, b.dataset.hdia, r.leitura); });
  }
  function avisosLeitura(r, eq, B, A) {
    const l = eq.ult_leitura, v = numBR(r.leitura);
    if (r.leitura === '' || r.leitura == null) { if (r.sem_trab) B.push('Escreva o horímetro.'); else A.push('Sem horímetro: grava só as horas.'); return; }
    if (!(v > 0)) B.push('Horímetro inválido.');
    else if (l && v < l.h) A.push(`Horímetro/km menor que o último (${nLeitura(l.h)}).`);
    else if (l && v - l.h > SALTO) A.push(`Horímetro/km subiu ${nLeitura(Math.round(v - l.h))} desde ${br(l.data)}: confira os números.`);
  }
  async function guardar(r, ap) {
    const reg = { rid: uid(), id: r.id, data: r.dia_leitura, leitura: r.leitura === '' || r.leitura == null ? '' : numBR(r.leitura), versao_app: VERSAO, substituir: !!(ap.jaApontado || ap.conflito), r: null, trab: null };
    if (!r.sem_trab) {
      const t = { ...r }; if (t.situacao !== 'TRABALHOU COM PARADA') { t.parada_inicio = ''; t.parada_termino = ''; t.motivo = ''; }
      if (!temDoisOp(t)) { t.operador2 = ''; t.horas_op2 = ''; t.horas_op1 = Math.round(horasDoDia(t) * 100) / 100; }
      reg.trab = Object.fromEntries(['data', 'situacao', 'inicio', 'termino', 'almoco', 'parada_inicio', 'parada_termino', 'motivo', 'operador1', 'horas_op1', 'operador2', 'horas_op2', 'parte'].map(k => [k, t[k]]));
      ['operador1', 'operador2'].forEach(k => { reg.trab[k] = String(reg.trab[k] || '').toUpperCase().trim(); });
    }
    reg.r = JSON.parse(JSON.stringify(r));
    fila = fila.filter(x => !(x.id === reg.id && x.data === reg.data)); fila.push(reg); await G.gravar('fila', fila);
    tirarRascunho('aph', r); E.ap = null; Ponte.fila('EQUIPAMENTOS', E.fila.length + E.filaAb.length + Frota.pend() + pend());
    const prox = lista().sort((a, c) => String(a.maquina).localeCompare(String(c.maquina)) || a.id.localeCompare(c.id, 'pt', { numeric: true })).find(e => !estado(e)[0] && e.id !== reg.id);
    if (prox) { abrir(prox.id); aviso('Guardado. Próximo: ' + prox.id, 2000); } else { ir('hor'); aviso('Guardado. Não falta nenhum!', 2500); }
    enviar();
  }
  function marcar(q) {   // já mostra como feito, sem esperar reler a planilha
    if (!E.dados || E.dados.data !== q.data) return; const eq = E.dados.equipamentos.find(x => x.id === q.id); if (!eq) return;
    if (q.leitura !== '') eq.hoje = Object.assign(eq.hoje || { apontada: false }, { horimetro: q.leitura });
    if (q.trab) { const alvo = eq.ultimo && eq.ultimo.data === q.trab.data ? eq.ultimo : q.trab.data === q.data ? eq.hoje : null; if (alvo) Object.assign(alvo, q.trab, { data: alvo.data }); }
    BD.gravar('dados', E.dados, E.dados.data);
  }
  async function enviar(tudo) {
    if (enviando || !fila.length || !sessao() || navigator.onLine === false) return; enviando = true;
    try {
      await enviarFila();   // o apontamento do dia (encarregado e frente) tem de chegar antes das horas
      const espera = q => q.trab && E.fila.some(x => x.id === q.id && x.data === q.trab.data);
      const lote = fila.filter(x => (tudo || !x.erro) && !espera(x)).slice(0, 20);
      if (lote.length) {
        const j = await nuvem('horimetros', { sessao: sessao(), registros: lote.map(x => ({ ...x, r: undefined, erro: undefined, conflito: undefined })) }, 120000);
        for (const z of j.resultados || []) { const q = fila.find(x => x.rid === z.rid); if (!q) continue; if (z.ok) { fila = fila.filter(x => x !== q); marcar(q); } else { q.erro = z.erro || 'não gravou'; q.conflito = !!z.conflito; } }
        await G.gravar('fila', fila);
      }
      erro = '';
    } catch (e) { erro = e.message === 'ação desconhecida' ? 'A nuvem de Equipamentos precisa ser atualizada. O lançamento está guardado no celular.' : e.message; }
    enviando = false; if (E.tela === 'hor') desenhar(); else redesenharFaixa();
  }
  return { iniciar, tela, abrir, cabecalho, ligar, avisosLeitura, guardar, enviar, pend, ruins };
})();
