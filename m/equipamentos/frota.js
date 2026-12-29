/* FROTA · mobilização e desmobilização. O apontador avisa (PENDENTE); a planilha FROTA só muda quando o ADMIN confirma. */
'use strict';
const Frota = (() => {
  const G = Guarda('frota'); let d = null, erro = '', lendo = false, enviando = false, aba = 'na', busca = '', f = null, fila = [];
  const nomeTipo = { SAIDA: 'Saída', VOLTA: 'Volta', NOVO: 'Equipamento novo' };
  const pend = () => fila.filter(x => !x.recusado).length;
  async function iniciar() { try { d = (await G.ler('dados')) || null; fila = (await G.ler('fila')) || []; f = (await G.ler('rascunho')) || null; } catch (e) { /* aparelho sem banco */ } }
  async function ler() {
    if (lendo) return; lendo = true; pinta();
    try { d = await Ponte.pedir(CONFIG.nuvens.EQUIPAMENTOS, 'frota', { aparelho: E.aparelho }); d.em = Date.now(); erro = ''; await G.gravar('dados', d); } catch (e) { erro = e.message; }
    lendo = false; pinta();
  }
  const pinta = () => { if (E.tela === 'frota') tela(); };
  async function enviar() {
    if (enviando || !fila.length || !sessao()) return; enviando = true; let foi = 0;
    for (const m of fila.filter(x => !x.recusado)) {
      try { await Ponte.pedir(CONFIG.nuvens.EQUIPAMENTOS, 'frota_mover', { ...m, aparelho: E.aparelho }, 90000); fila = fila.filter(x => x.rid !== m.rid); foi++; }
      catch (e) { if (['rede', 'offline', 'sessao', 'config', 'ocupado', 'permissao'].includes(e.codigo) || /^erro na nuvem/.test(e.message)) { erro = e.message; break; } m.recusado = e.message; }
      await G.gravar('fila', fila);
    }
    enviando = false; redesenharFaixa(); if (foi) { await ler(); buscarDados(); } else pinta();
  }
  const sel = (t, k, n) => `<button role="tab" data-ab3="${k}" aria-selected="${aba === k}">${t}<small>${n}</small></button>`;
  const casa = e => { const q = norm(busca).split(' ').filter(Boolean), t = norm([e.id, e.maquina, e.empresa, e.modelo, e.placa, e.operador].join(' ')); return q.every(x => t.includes(x)); };
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
  function tela() {
    $('#titulo').textContent = 'Frota · mobilização'; $('#subtitulo').textContent = d ? 'lida às ' + new Date(d.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
    if (f) return folha();
    if (!d) { $('#tela').innerHTML = `<div class="card vazio"><p>${lendo ? 'Lendo a frota…' : esc(erro || 'Toque para ler a frota.')}</p><button class="bt prim grande" id="frLer">Ler a frota</button></div>`; $('#frLer').onclick = ler; if (!lendo && !erro) ler(); return; }
    const aviso_ = {}; d.movimentos.filter(m => m.situacao === 'PENDENTE' && m.id).forEach(m => { aviso_[m.id] = m; }); fila.filter(x => !x.recusado && x.id).forEach(m => { aviso_[m.id] = m; });
    const p = d.movimentos.filter(m => m.situacao === 'PENDENTE').length, hoje = hojeISO();
    const selo = id => aviso_[id] ? `<span class="selo pend">${aviso_[id].tipo === 'SAIDA' ? 'saída avisada' : 'chegada avisada'}</span>` : '';
    const lista = aba === 'na' ? d.na_obra.filter(casa).map(e => `<button class="fr-it" data-sai="${esc(e.id)}"><div class="n"><b>${esc(e.maquina)}</b><span>${esc([e.id, e.empresa, e.modelo, e.placa].filter(Boolean).join(' · '))}</span></div>${selo(e.id)}</button>`)
      : aba === 'fora' ? d.fora.filter(casa).map(e => { const v = e.volta_prevista && e.volta_prevista < hoje; return `<button class="fr-it" data-volta="${esc(e.id)}"><div class="n"><b>${esc(e.maquina)}</b><span>${esc([e.id, e.empresa, e.modelo].filter(Boolean).join(' · '))}</span>
          <span class="az">${esc(e.motivo)} desde ${br(e.desde)}</span>${e.volta_prevista ? `<span class="${v ? 'al' : ''}">${v ? 'Volta vencida: era ' : 'Volta prevista: '}${br(e.volta_prevista)}</span>` : ''}</div>${selo(e.id)}</button>`; })
      : fila.map(m => `<div class="fr-it"><div class="n"><b>${nomeTipo[m.tipo]} · ${esc(m.id || m.maquina)}</b><span>${br(m.data)}</span>${m.recusado ? `<span class="al">Não gravou: ${esc(m.recusado)}</span>` : '<span class="az">na fila, sobe quando houver internet</span>'}</div>${m.recusado ? `<button class="bt peq" data-tira="${esc(m.rid)}">Corrigir</button>` : ''}</div>`)
        .concat(d.movimentos.filter(casa).map(m => `<div class="fr-it"><div class="n"><b>${nomeTipo[m.tipo] || esc(m.tipo)} · ${esc(m.id || '(ID a definir)')} · ${esc(m.maquina)}</b><span>${br(m.data)}${m.motivo ? ' · ' + esc(m.motivo) : ''}${m.volta_prevista ? ' · volta ' + br(m.volta_prevista) : ''}</span>
          <span>${esc(m.empresa)}${m.obs ? ' · ' + esc(m.obs) : ''}</span><span>avisado por ${esc(m.por)} em ${esc(m.em)}</span>${m.recusa ? `<span class="al">Recusado: ${esc(m.recusa)}</span>` : ''}
          ${d.admin && m.situacao === 'PENDENTE' ? `<div class="dupla" style="margin-top:8px"><button class="bt" data-rec="${esc(m.rid)}">Recusar</button><button class="bt prim" data-conf="${esc(m.rid)}">Confirmar</button></div>` : ''}
          ${d.admin && d.corrige && ['PENDENTE', 'CONFIRMADO'].includes(m.situacao) ? `<button class="bt peq" data-cor="${esc(m.rid)}" style="margin-top:8px">Corrigir</button>` : ''}</div>
          <span class="selo ${m.situacao === 'CONFIRMADO' ? 'ok' : m.situacao === 'PENDENTE' ? 'pend' : 'erro'}">${m.situacao === 'PENDENTE' ? 'espera ADMIN' : m.situacao.toLowerCase()}</span></div>`));
    $('#tela').innerHTML = `<div class="abas3" role="tablist">${sel('Na obra', 'na', d.na_obra.length)}${sel('Fora', 'fora', d.fora.length)}${sel('Movimentos', 'mov', p + pend() + ' esperando')}</div>
      <div class="card"><input type="search" id="frBusca" placeholder="Procurar ID, máquina, placa ou empresa" value="${esc(busca)}" aria-label="Procurar">
        <p class="mini">${aba === 'na' ? 'Toque na máquina que vai sair (manutenção externa ou fora temporário).' : aba === 'fora' ? 'Toque na máquina que voltou. O ID continua o mesmo.' : d.admin ? 'O que você confirmar entra na FROTA na hora.' : 'A FROTA só muda depois que o ADMIN confirma.'}</p>
        ${lista.join('') || '<p class="vazio muted">Nada aqui.</p>'}</div>
      ${erro ? `<div class="alerta ATENCAO">${esc(erro)}</div>` : ''}
      <button class="bt prim grande" id="frNovo">+ Equipamento novo chegando</button><button class="bt grande" id="frLer" style="margin-top:8px">${lendo ? 'Lendo…' : '↻ Ler de novo'}</button>
      <p class="mini">Fim de contrato ou de diária continua sendo feito direto na planilha FROTA.</p>`;
    const T = $('#tela'), on = (q, fn) => T.querySelectorAll(q).forEach(b => { b.onclick = () => fn(b); });
    on('[data-ab3]', b => { aba = b.dataset.ab3; tela(); }); $('#frLer').onclick = ler; $('#frNovo').onclick = () => abrir('NOVO', {});
    $('#frBusca').oninput = ev => { busca = ev.target.value; const k = ev.target.selectionStart; tela(); const i = $('#frBusca'); i.focus(); i.setSelectionRange(k, k); };
    const ab = (lst, id, t) => { if (aviso_[id]) { aviso(id + ' já tem movimento esperando o ADMIN', 3000); return; } abrir(t, lst.find(e => e.id === id)); };
    on('[data-sai]', b => ab(d.na_obra, b.dataset.sai, 'SAIDA')); on('[data-volta]', b => ab(d.fora, b.dataset.volta, 'VOLTA'));
    on('[data-tira]', async b => { const m = fila.find(x => x.rid === b.dataset.tira); fila = fila.filter(x => x !== m); await G.gravar('fila', fila); delete m.recusado; m.rid = novoId(); f = m; await G.gravar('rascunho', f); tela(); });
    on('[data-cor]', b => { const m = d.movimentos.find(x => x.rid === b.dataset.cor); f = { corr: 'MOV', rid: m.rid, tipo: m.tipo, situacao: m.situacao, id: m.id, maquina: m.maquina, data: m.data, motivo: m.motivo, volta_prevista: m.volta_prevista, obs: m.obs }; window.scrollTo(0, 0); tela(); });
    on('[data-conf]', b => decidir(b.dataset.conf, 'CONFIRMADO', b)); on('[data-rec]', b => decidir(b.dataset.rec, 'RECUSADO', b));
  }
  async function decidir(rid, decisao, b) {
    const m = d.movimentos.find(x => x.rid === rid), q = { rid, decisao };
    if (decisao === 'RECUSADO') { q.motivo = prompt('Motivo da recusa (o apontador vai ver):') || ''; if (q.motivo.trim().length < 3) return; }
    else if (m.tipo === 'NOVO') { q.id = (prompt(`ID do equipamento novo (${m.maquina}):`, m.id || d.sugestoes[m.maquina] || '') || '').trim(); if (!q.id) return; }
    else if (!confirm(`Confirmar ${nomeTipo[m.tipo].toLowerCase()} de ${m.id} em ${br(m.data)}? Isso muda a planilha FROTA.`)) return;
    b.disabled = true;
    try { await Ponte.pedir(CONFIG.nuvens.EQUIPAMENTOS, 'frota_decidir', { ...q, aparelho: E.aparelho }, 90000); aviso(decisao === 'CONFIRMADO' ? 'Confirmado: a FROTA foi atualizada.' : 'Recusado.', 3500); await ler(); buscarDados(); }
    catch (e) { aviso('Não gravou: ' + e.message, 5000); b.disabled = false; }
  }
  function abrir(tipo, e) { f = { rid: novoId(), tipo, id: e.id || '', maquina: e.maquina || '', empresa: e.empresa || '', modelo: e.modelo || '', placa: e.placa || '', operador: e.operador || '', data: hojeISO(), motivo: '', volta_prevista: '', obs: '' }; G.gravar('rascunho', f); window.scrollTo(0, 0); tela(); }
  /* CORRIGIR (só ADMIN, com internet): data de um movimento já lançado, desfazer uma saída, ou o cadastro da máquina na FROTA */
  function folhaCorrigir() {
    const cad = f.corr === 'CAD', campo = (k, r) => `<label class="campo" for="fr_${k}">${r}</label><input id="fr_${k}" data-fr="${k}" value="${esc(f[k])}" maxlength="80" autocapitalize="characters">`, saida = f.tipo === 'SAIDA';
    $('#subtitulo').textContent = 'Corrigir (ADMIN)';
    $('#tela').innerHTML = `<div class="card"><h3>${cad ? 'Cadastro' : nomeTipo[f.tipo]} · ${esc(f.id || f.maquina)}</h3>
      ${cad ? campo('maquina', 'Máquina') + campo('empresa', 'Empresa') + campo('modelo', 'Modelo') + campo('placa', 'Placa ou identificação') + campo('operador', 'Operador') + '<p class="mini">Muda a linha mais nova desta máquina na FROTA. O ID não muda. O que já foi apontado continua com o texto antigo.</p>'
        : `<label class="campo" for="fr_data">${saida ? 'Saiu em' : 'Chegou em'}</label><input type="date" id="fr_data" data-fr="data" value="${f.data}" max="${hojeISO()}">
          ${saida ? `<label class="campo">Motivo</label><div class="chips">${d.motivos.map(m => `<button data-mot="${esc(m)}" class="${f.motivo === m ? 'on' : ''}">${esc(m.charAt(0) + m.slice(1).toLowerCase())}</button>`).join('')}</div>
          <label class="campo" for="fr_volta_prevista">Volta prevista (se souber)</label><input type="date" id="fr_volta_prevista" data-fr="volta_prevista" value="${f.volta_prevista}">` : ''}${campo('obs', 'Observação')}`}</div>
      <div class="dupla"><button class="bt" id="frCanc">Cancelar</button><button class="bt prim" id="frGrav">Gravar correção</button></div>
      ${!cad && saida && f.situacao === 'CONFIRMADO' ? '<button class="bt grande perigo" id="frDesf" style="margin-top:10px">Desfazer esta saída (a máquina não saiu)</button>' : ''}
      ${!cad && !saida && f.situacao === 'CONFIRMADO' ? '<p class="mini">Para tirar esta linha da FROTA, apague direto na planilha.</p>' : ''}`;
    $('#tela').querySelectorAll('[data-fr]').forEach(i => { i.oninput = () => { f[i.dataset.fr] = i.value; }; });
    $('#tela').querySelectorAll('[data-mot]').forEach(b => { b.onclick = () => { f.motivo = b.dataset.mot; tela(); }; });
    $('#frCanc').onclick = () => { f = null; tela(); };
    const manda = async (b, q, ok) => { b.disabled = true; try { await Ponte.pedir(CONFIG.nuvens.EQUIPAMENTOS, 'frota_corrigir', { ...q, aparelho: E.aparelho }, 90000); f = null; aviso(ok, 3500); await ler(); await BD.apagar('dados', E.data); buscarDados(); } catch (e) { aviso('Não corrigiu: ' + e.message, 6000); b.disabled = false; } };
    $('#frGrav').onclick = ev => { if (cad && (!f.maquina.trim() || !f.empresa.trim())) { aviso('Preencha máquina e empresa', 3000); return; } if (!cad && (!f.data || f.data > hojeISO())) { aviso('Escolha um dia até hoje', 3000); return; }
      if (confirm(`Gravar a correção de ${f.id || f.maquina}?${f.situacao === 'PENDENTE' ? '' : ' Isso muda a planilha FROTA.'}`)) manda(ev.target, f, 'Corrigido.'); };
    const x = $('#frDesf'); if (x) x.onclick = () => { if (confirm(`Desfazer a saída de ${f.id} em ${br(f.data)}?\n\nA data de desmobilização sai da FROTA e a máquina volta para a lista.`)) manda(x, { ...f, desfazer: true }, 'Saída desfeita: a máquina voltou para a lista.'); };
  }
  function folha() {
    if (f.corr) return folhaCorrigir();
    const nv = f.tipo === 'NOVO', campo = (k, r, x = '') => `<label class="campo" for="fr_${k}">${r}</label><input id="fr_${k}" data-fr="${k}" value="${esc(f[k])}" maxlength="80" ${x}>`;
    $('#subtitulo').textContent = nomeTipo[f.tipo];
    $('#tela').innerHTML = `<div class="card"><h3>${nomeTipo[f.tipo]}${nv ? '' : ' · ' + esc(f.id)}</h3>${nv ? '' : `<p>${esc([f.maquina, f.empresa, f.modelo, f.placa].filter(Boolean).join(' · '))}</p>`}
      ${f.tipo === 'SAIDA' ? `<label class="campo">Motivo</label><div class="chips">${d.motivos.map(m => `<button data-mot="${esc(m)}" class="${f.motivo === m ? 'on' : ''}">${esc(m.charAt(0) + m.slice(1).toLowerCase())}</button>`).join('')}</div>` : ''}
      ${nv ? campo('maquina', 'Máquina', 'list="frMaq" autocapitalize="characters"') + `<datalist id="frMaq">${d.maquinas.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` + campo('empresa', 'Empresa', 'list="frEmp" autocapitalize="characters"') + `<datalist id="frEmp">${d.empresas.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`
        + campo('modelo', 'Modelo') + campo('placa', 'Placa ou identificação') + campo('id', `ID ${d.admin ? '' : '(o ADMIN confere)'}`) + '<p class="mini" id="frSug"></p>' : ''}
      ${f.tipo !== 'SAIDA' ? campo('operador', 'Operador (se souber)') : ''}
      <label class="campo" for="fr_data">${f.tipo === 'SAIDA' ? 'Saiu em' : 'Chegou em'}</label><input type="date" id="fr_data" data-fr="data" value="${f.data}" max="${hojeISO()}">
      ${f.tipo === 'SAIDA' ? `<label class="campo" for="fr_volta_prevista">Volta prevista (se souber)</label><input type="date" id="fr_volta_prevista" data-fr="volta_prevista" value="${f.volta_prevista}" min="${f.data}">` : ''}
      ${campo('obs', 'Observação')}</div>
      <div class="dupla"><button class="bt" id="frCanc">Cancelar</button><button class="bt prim" id="frGrav">${d.admin ? 'Gravar na FROTA' : 'Avisar o ADMIN'}</button></div>
      ${d.admin && d.corrige && !nv ? '<button class="bt grande" id="frCad" style="margin-top:10px">Corrigir o cadastro desta máquina</button>' : ''}
      <p class="mini">${d.admin ? 'Você é ADMIN: vai direto para a planilha.' : 'A lista do dia só muda depois que o ADMIN confirmar.'}</p>`;
    const sug = () => { const s = d.sugestoes[f.maquina.toUpperCase().trim()], el = $('#frSug'); if (el) { el.innerHTML = s ? `Próximo da sequência: <a href="#" id="frUsa">${esc(s)}</a>` : 'Sem sequência para esta máquina: escreva o ID ou deixe para o ADMIN.'; const u = $('#frUsa'); if (u) u.onclick = ev => { ev.preventDefault(); f.id = s; $('#fr_id').value = s; G.gravar('rascunho', f); }; } }; sug();
    $('#tela').querySelectorAll('[data-fr]').forEach(i => { i.oninput = () => { f[i.dataset.fr] = i.value; G.gravar('rascunho', f); if (i.dataset.fr === 'maquina') sug(); }; });
    $('#tela').querySelectorAll('[data-mot]').forEach(b => { b.onclick = () => { f.motivo = b.dataset.mot; G.gravar('rascunho', f); tela(); }; });
    const cd = $('#frCad'); if (cd) cd.onclick = async () => { const e = d.na_obra.concat(d.fora).find(x => x.id === f.id); if (!e) return; await G.apagar('rascunho'); f = { corr: 'CAD', id: e.id, maquina: e.maquina, empresa: e.empresa, modelo: e.modelo, placa: e.placa, operador: e.operador }; window.scrollTo(0, 0); tela(); };
    $('#frCanc').onclick = async () => { f = null; await G.apagar('rascunho'); tela(); };
    $('#frGrav').onclick = async () => {
      const falta = !f.data ? 'escolha a data' : f.data > hojeISO() ? 'a data não pode ser futura' : f.tipo === 'SAIDA' && !f.motivo ? 'escolha o motivo' : f.volta_prevista && f.volta_prevista < f.data ? 'a volta prevista é antes da saída' : nv && (!f.maquina.trim() || !f.empresa.trim()) ? 'preencha máquina e empresa' : nv && d.admin && !f.id.trim() ? 'escreva o ID' : '';
      if (falta) { aviso(falta.charAt(0).toUpperCase() + falta.slice(1), 3000); return; }
      fila.push(f); await G.gravar('fila', fila); f = null; await G.apagar('rascunho'); aba = 'mov'; tela(); aviso(d.admin ? 'Gravando na FROTA…' : 'Guardado. Enviando para o ADMIN…', 2500); enviar();
    };
  }
  /* voltar: da folha para a lista; da lista, sai do módulo */
  function voltar() { if (f) { f = null; G.apagar('rascunho'); tela(); return true; } return false; }
  return { iniciar, tela, enviar, voltar, pend, comErro: () => fila.some(x => x.recusado) };
})();
