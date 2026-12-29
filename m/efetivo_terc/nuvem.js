/* NUVEM do módulo: listas, fila de envio e PDs já lançadas. A sessão é a do login único (comum/ponte.js). */
'use strict';

const Nuvem = {
  ligada: () => !!CONFIG.nuvens.EFETIVO_TERC,
  sessao: () => (Ponte.usuario() || {}).sessao || '',
  erro: '',          // último problema (mostrado na tela inicial)
  enviando: false,

  chamar: (acao, dados = {}, espera = 60000) => Ponte.pedir(CONFIG.nuvens.EFETIVO_TERC, acao, { aparelho: E.aparelho || '', ...dados }, espera),

  /* listas novas? baixa e troca. Devolve true se trocou. */
  async baixarListas() {
    const j = await Nuvem.chamar('listas', { sessao: Nuvem.sessao(), desde: E.listas?.gerado_em || '' });
    if (j.igual || !j.listas) return false;
    if (j.listas.formato !== 'PD-BLBW-LISTAS') throw erroNosso('listas da nuvem em formato errado');
    await BD.gravar('cfg', j.listas, 'listas'); E.listas = j.listas; montarCadastro();
    await registrar('listas', { detalhe: 'nuvem: listas de ' + (j.listas.gerado_em || '') });
    return true;
  },

  /* envia o que estiver pendente: PDs salvas e ainda não enviadas (por dia) e depois as fotos, uma por vez */
  async enviarPendentes(mostrar = false) {
    Nuvem.desenharEstado();   // o contador da tela inicial vale também sem internet
    if (!Nuvem.ligada() || !Nuvem.sessao() || Nuvem.enviando) return;   // 1.0.5: o ADMIN também lança e envia
    if (navigator.onLine === false) { if (mostrar) aviso('Sem internet: as PDs ficam guardadas e sobem quando a internet voltar.', 4000); return; }
    Nuvem.enviando = true; Nuvem.desenharEstado();
    let nPD = 0, nFoto = 0;
    try {
      const pend = E.pds.filter(p => p.status === 'salva' && !p.exportado_em);
      for (const data of [...new Set(pend.map(p => p.data))].sort()) {
        const pk = await montarExportacao(data, true);
        if (!pk) continue;
        await Nuvem.chamar('enviar', { sessao: Nuvem.sessao(), nome: pk.nome, conteudo: JSON.stringify(pk.conteudo) });
        const agora = new Date().toISOString();
        for (const p of pk.pds) {   // só marca se a PD não mudou durante o envio
          const atual = E.pds.find(x => x.id === p.id);
          if (atual && atual.status === 'salva' && atual.salvo_em === p.salvo_em) { atual.exportado_em = agora;
            if (atual.troca) { const v = chave(atual.troca.data, atual.encarregado); E.conf.delete(v); E.confNuvem.delete(atual.data); delete atual.troca; if (E.pd && E.pd.id === p.id) delete E.pd.troca; }
            await BD.gravar('pds', atual); nPD++;
            // a PD aberta na tela é uma cópia: marca nela também, senão o “Voltar” grava a cópia sem a marca e ela sobe de novo
            if (E.pd && E.pd.id === p.id && E.pd.salvo_em === p.salvo_em) E.pd.exportado_em = agora; }
        }
        for (const r of pk.registro) { r.exportado_em = agora; await BD.gravar('log', r); }
      }
      const salvas = new Map(E.pds.filter(p => p.status === 'salva').map(p => [p.id, p]));
      for (const f of (await BD.todos('fotos')) || []) {
        const p = salvas.get(f.pd);
        const fr = p ? p.frentes.find(x => x.n === f.frente_n)?.frente || '' : '';
        if (!p || (f.exportada_em && (f.frente_env === undefined || f.frente_env === fr))) continue;   // trocou a frente depois de enviar: sobe de novo e a foto muda de pasta
        const pk = await pacoteFoto(p, f);
        await Nuvem.chamar('enviar', { sessao: Nuvem.sessao(), nome: pk.nome, conteudo: pk.conteudo }, 120000);
        f.exportada_em = new Date().toISOString(); f.frente_env = fr; await BD.gravar('fotos', f); nFoto++;
      }
      Nuvem.erro = '';
      if (mostrar || nPD || nFoto) aviso(nPD || nFoto ? `☁ Enviado para a nuvem: ${nPD} PD(s)${nFoto ? `, ${nFoto} foto(s)` : ''}` : '☁ Nada pendente: tudo já está na nuvem.', 3500);
    } catch (e) {
      Nuvem.erro = emPortugues(e, 'não consegui enviar');
      if (mostrar) aviso('Não enviou: ' + Nuvem.erro + '. Fica guardado no celular e tenta de novo sozinho.', 5000);
    } finally { Nuvem.enviando = false; Nuvem.desenharEstado(); if (nPD && !Nuvem.erro && Nuvem.pendentes()) setTimeout(() => Nuvem.enviarPendentes(), 4000); }   // PD salva durante o envio: não espera a próxima rodada
  },

  pendentes: () => E.pds.filter(p => p.status === 'salva' && !p.exportado_em).length,

  /* faixa de situação na tela inicial do apontador */
  html() {
    if (!Nuvem.ligada() || !E.usuario) return '';
    const n = Nuvem.pendentes();
    let cls = 'OK', txt = '☁ Nuvem: tudo enviado.';
    if (Nuvem.enviando) { cls = 'ATENCAO'; txt = '☁ Enviando para a nuvem…'; }
    else if (!Nuvem.sessao()) { cls = 'BLOQUEIA'; txt = `☁ A entrada de hoje venceu${n ? ` (${n} PD(s) esperando)` : ''}: <a href="#" id="lnReentrar">entre de novo</a> para enviar.`; }
    else if (n) { cls = 'ATENCAO'; txt = `☁ ${n} PD(s) esperando envio${Nuvem.erro ? ' (' + esc(Nuvem.erro) + ')' : ''}. Sobe sozinho quando houver internet.`; }
    return `<div class="alerta ${cls}" id="nuvemEstado">${txt}</div>`;
  },
  desenharEstado() {
    Ponte.fila('EFETIVO_TERC', Nuvem.pendentes());
    const el = document.getElementById('nuvemEstado');
    if (el) { el.outerHTML = Nuvem.html() || '<div id="nuvemEstado"></div>'; Nuvem.ligarEstado(); }
  },
  ligarEstado() {
    const l = document.getElementById('lnReentrar');
    if (l) l.onclick = ev => { ev.preventDefault(); Ponte.entrar(); };
  },

  /* ao abrir o app, ao voltar a internet, ao voltar para o app e a cada 3 minutos: listas novas + fila de envio */
  async sincronizar(agora = false) {
    if (!Nuvem.ligada() || !Nuvem.sessao() || navigator.onLine === false || Nuvem.sincronizando) return;
    if (!agora && Date.now() - (Nuvem.ultimoSinc || 0) < 60000) { await Nuvem.enviarPendentes(); return; }   // abrir e fechar o app várias vezes não vira enxurrada de consultas
    Nuvem.sincronizando = true; Nuvem.ultimoSinc = Date.now();
    try { await Nuvem.sincronizar1(); } finally { Nuvem.sincronizando = false; }
  },
  async sincronizar1() {
    if (Date.now() - (Nuvem.ultimaLista || 0) > 1200000) try {   // listas: no máximo a cada 20 min
      Nuvem.ultimaLista = Date.now(); if (await Nuvem.baixarListas() && !['pd', 'impressao', 'rdo', 'confpd'].includes(E.tela)) { aviso('Listas atualizadas pela nuvem', 2500); desenhar(); } }
    catch (e) { Nuvem.erro = emPortugues(e, 'não consegui baixar as listas'); }
    await Nuvem.enviarPendentes();
    await Nuvem.buscarFeitas(E.data);
    await Nuvem.buscarUltimas();
    await Nuvem.buscarBase();
    await Nuvem.buscarFrota();
    await Nuvem.buscarDecisoes();
  },

  /* BLBW: o OK (ou a devolução) do Planejamento para as PDs deste apontador */
  async buscarDecisoes() {
    if (!Nuvem.ligada() || !Nuvem.sessao() || ehAdmin() || navigator.onLine === false) return;
    if (Date.now() - (Nuvem.ultimaDecisao || 0) < 300000) return; Nuvem.ultimaDecisao = Date.now();   // no máximo a cada 5 min
    try {
      const j = await Nuvem.chamar('minhas', { sessao: Nuvem.sessao() });
      const antes = JSON.stringify(E.decisoes || []), agora = JSON.stringify(j.decisoes || []);
      if (antes === agora) return;
      const novasDev = (j.decisoes || []).filter(d => d.decisao === 'DEVOLVIDA' && !(E.decisoes || []).some(x => x.em === d.em));
      E.decisoes = j.decisoes || []; await BD.gravar('cfg', E.decisoes, 'decisoes');
      if (novasDev.length) aviso(`↩ ${novasDev.length} PD(s) devolvida(s) pelo Planejamento: veja o motivo e corrija.`, 6000);
      if (!['pd', 'impressao', 'rdo'].includes(E.tela)) desenhar();
    } catch (e) { /* tenta de novo na próxima sincronização */ }
  },

  /* quem já lançou no dia (só nome e hora, sem o conteúdo): evita duas PDs do mesmo encarregado */
  async buscarFeitas(data) {
    if (!Nuvem.ligada() || !Nuvem.sessao() || navigator.onLine === false) return;
    try {
      const j = await Nuvem.chamar('feitas', { data });
      E.feitas = new Map((j.feitas || []).map(x => [norm(x.encarregado), x])); E.feitasDe = data;
      for (const c of j.canceladas || []) {   // o ADMIN passou a PD para outro dia: a cópia antiga sai deste aparelho (só se já estava na nuvem, igual e sem foto por enviar)
        const l = pdDe(data, c.encarregado); if (!l || l.status !== 'salva' || !l.exportado_em || l.troca || !(c.codigos || []).includes(l.codigo) || (E.pd && E.tela !== 'inicio' && E.pd.id === l.id)) continue;
        if ((await fotosDaPD(l.id)).some(f => !f.exportada_em)) continue;
        await BD.apagar('pds', l.id); E.pds = E.pds.filter(x => x.id !== l.id); E.conf.delete(l.id); aviso(`A PD de ${c.encarregado} de ${br(data)} passou para ${br(c.para)} (corrigida pelo administrador).`, 6000);
      }
      if (E.tela === 'inicio' && E.data === data) desenhar();
    } catch (e) { /* a lista de pendentes continua com o que há no aparelho */ }
  },
  /* lista de equipamentos (FROTA), da nuvem de Equipamentos. Sem ela, os equipamentos continuam escritos à mão. */
  async buscarFrota() {
    if (!CONFIG.nuvens.EQUIPAMENTOS || !Nuvem.sessao() || navigator.onLine === false || Date.now() < (Nuvem.proxFrota || 0)) return;
    Nuvem.proxFrota = Date.now() + 600000;   // no máximo a cada 10 min
    try {
      const j = await Ponte.pedir(CONFIG.nuvens.EQUIPAMENTOS, 'maquinas', { aparelho: E.aparelho || '' }, 60000);
      if (Array.isArray(j.maquinas)) { const antes = (E.frota || []).length; E.frota = j.maquinas; await BD.gravar('cfg', E.frota, 'frota'); if (!antes && E.frota.length && E.tela === 'pd' && PASSOS[E.passo] === 'Equipamentos' && !document.activeElement?.matches('input,select,textarea')) desenhar(); }
    } catch (e) { /* tenta na próxima; vale a última lista guardada */ }
  },
  /* o último lançamento de cada encarregado, seja quem for que lançou: serve de base para a PD nova. Fica separado das PDs do aparelho
     (não conta, não exporta, não imprime). Nuvem antiga não conhece a ação: segue tudo como antes. */
  async buscarBase(espera = 120000) {
    if (!Nuvem.ligada() || !Nuvem.sessao() || navigator.onLine === false || Date.now() < (Nuvem.proxBase || 0)) return;
    if (Nuvem.baseIndo) return Nuvem.baseIndo;
    return Nuvem.baseIndo = (async () => {
      try {
        const antes = E.base || [], j = await Nuvem.chamar('base', { tem: antes.map(p => p.marca) }, espera), vale = new Set(j.vale || []), veio = new Set((j.base || []).map(p => p.marca));
        const nova = antes.filter(p => vale.has(p.marca) && !veio.has(p.marca)).concat(j.base || []);
        Nuvem.proxBase = Date.now() + (j.parcial ? 0 : 300000);   // no máximo a cada 5 min
        E.base = nova; await BD.gravar('cfg', { em: Date.now(), pds: nova }, 'base');
        if ((j.base || []).length && E.tela === 'inicio' && !document.activeElement?.matches('input,select,textarea')) desenhar();
      } catch (e) { Nuvem.proxBase = Date.now() + (/ação desconhecida/.test(e.message || '') ? 3600000 : 60000); } finally { Nuvem.baseIndo = null; }
    })();
  },
  /* celular novo: traz da nuvem os últimos lançamentos DA PRÓPRIA pessoa, para servirem de base */
  async buscarUltimas() {
    if (!Nuvem.sessao() || navigator.onLine === false || await BD.ler('cfg', 'ultimas_ok')) return;
    try {
      const j = await Nuvem.chamar('ultimas', {}, 120000); let n = 0;
      for (const p of j.pds || []) {
        if (E.pds.some(x => x.id === p.id)) continue;
        ['equipe', 'desmarcados', 'pesados', 'leves', 'paralisacoes', 'horas_extras', 'chuva'].forEach(k => { if (!Array.isArray(p[k])) p[k] = []; });
        p.frentes_iniciadas = p.frentes.map(f => f.n);   // já montadas: não refaz a pré-lista em cima do que foi lançado
        Object.assign(p, { status: 'salva', exportado_em: p.salvo_em || new Date().toISOString(), impressoes: [], historico: [], alertas: [], fotos: [], fotos_nuvem: p.fotos || [] });
        await BD.gravar('pds', p); E.pds.push(p); n++;
      }
      await BD.gravar('cfg', new Date().toISOString(), 'ultimas_ok');
      if (n && E.tela === 'inicio') desenhar();
    } catch (e) { /* tenta na próxima */ }
  },
};

window.addEventListener('online', () => Nuvem.sincronizar());
setInterval(() => { if (document.visibilityState === 'visible') Nuvem.sincronizar(); }, 180000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Nuvem.sincronizar(); });
/* ao sair do módulo: espera o envio que está no meio, para não subir duas vezes */
Ponte.antesDeSair = async () => { await Nuvem.enviarPendentes(); while (Nuvem.enviando) await new Promise(ok => setTimeout(ok, 150)); };
