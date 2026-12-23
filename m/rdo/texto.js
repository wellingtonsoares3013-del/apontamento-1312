/* RDO POR CLASSIFICAÇÃO – monta o texto (mesmo formato do briefing do RDO, seção 5). Sem tela aqui: só regra. */
'use strict';
const RDOtxt = (() => {
  const ORDEM = ['CIVIL', 'HIDROMECÂNICO', 'ELÉTRICA', 'APOIO A OBRA'], SEM = 'SEM CLASSIFICAÇÃO';
  const NOME = { 'CIVIL': 'Civil', 'HIDROMECÂNICO': 'Hidromecânico', 'ELÉTRICA': 'Elétrica', 'APOIO A OBRA': 'Apoio à Obra', 'SEM CLASSIFICAÇÃO': 'Sem classificação' };
  const TITULO = { 'APOIO A OBRA': 'APOIO À OBRA' };
  /* ---- escrita igual à macro Mod_RDOPrincipal (Frase, Acento, Barras, ManterMaiuscula) ----
     Abreviações: tabela da aba RDO PRINCIPAL, colunas F:G. Mudou lá, mude aqui. */
  const par = t => Object.fromEntries(t.split('|').map(x => x.split('=')));
  const ABREV = par('pç=peça|pçs=peças|pc=peça|pcs=peças|qtd=quantidade|qtde=quantidade|tb=também|tbm=também|obs=observação|aux=auxiliar|mont=montagem|inst=instalação|manut=manutenção|tub=tubulação|elet=elétrica|estr=estrutura|equip=equipamento|equipto=equipamento|func=funcionário|funcs=funcionários|resp=responsável|ref=referente|prox=próximo|aprox=aproximadamente|exec=execução|serv=serviço|hr=hora|hrs=horas|und=unidade|un=unidade|cx=caixa|cxs=caixas|vlv=válvula|conf=conforme|cf=conforme|pav=pavimento|enc=encarregado|op=operador|ajud=ajudante|lig=ligação|elev=elevatória|galv=galvanizado|diam=diâmetro|pq=porque|q=que|dps=depois|hj=hoje|msm=mesmo|ent=entrada|esc=escavação|reg=registro');
  const ACENTO = par('valvula=válvula|valvulas=válvulas|eletrica=elétrica|eletricas=elétricas|eletrico=elétrico|eletricos=elétricos|conexao=conexão|regiao=região|inspecao=inspeção|poco=poço|pocos=poços|area=área|areas=áreas|hidraulica=hidráulica|hidraulico=hidráulico|metalica=metálica|metalicas=metálicas|metalico=metálico|calcada=calçada|elevatoria=elevatória|servico=serviço|servicos=serviços|aco=aço|tensao=tensão|paineis=painéis|caminhao=caminhão|caminhoes=caminhões|icamento=içamento|lancamento=lançamento|conexoes=conexões|nao=não|sao=são|apos=após|ate=até|tambem=também|ja=já|proximo=próximo|proxima=próxima|unico=único|agua=água|aguas=águas|pre=pré|saida=saída|rachao=rachão');
  const SIGLAS = new Set('DN|SPDA|PTA|PEAD|PVC|ETE|ETA|CCM|QGBT|QDC|QD|QDF|QDL|BT|MT|EPI|NR|TAG|HDPE|SABESP|BLBW|IBF|CXA|PV|ART|RDO|LED|UPS|CFTV|TI|MCC|II|III|IV|VI|VII|VIII|IX|CA|CC|PEX|PPR|INOX|PRFV|ABNT|CLP|PLC|IHM|SDAI|EAP|APR|PTW|RT|CPTM|SGR|URBE|GARJA|HBSP|LS|JCB|VW|DDS'.split('|'));
  const acento = w => Object.prototype.hasOwnProperty.call(ACENTO, w) ? ACENTO[w] : w.length > 4 && /[cç]ao$/.test(w) ? w.slice(0, -3) + 'ção' : w.length > 5 && /[cç]oes$/.test(w) ? w.slice(0, -4) + 'ções' : w;
  /* "MONTAGEM DE INFRA P/ VALVULAS DN800" → "Montagem de infra para válvulas DN 800" */
  function escrever(linha) {
    const s = String(linha || '').trim().replace(/\bDN(\d)/gi, 'DN $1').replace(/(^|[\s(])p\/\s*/gi, '$1para ').replace(/(^|[\s(])c\/\s*/gi, '$1com ').replace(/(^|[\s(])s\/\s*/gi, '$1sem ');
    let nova = true;
    return s.split(/\s+/).filter(Boolean).map(w => {
      const m = /^([("'[\-–]*)(.*?)([.,;:)"'!?\]]*)$/.exec(w); let nu = m[2], fim = m[3];
      if (nu && Object.prototype.hasOwnProperty.call(ABREV, nu.toLowerCase())) { nu = ABREV[nu.toLowerCase()]; fim = fim.replace(/^\./, ''); }
      if (nu) { if (/\d/.test(nu) || SIGLAS.has(norm(nu))) nu = nu.toUpperCase(); else { nu = acento(nu.toLowerCase()); if (nova) nu = nu.charAt(0).toUpperCase() + nu.slice(1); } nova = false; }
      if (/[.!?]/.test(fim)) nova = true;
      return m[1] + nu + fim;
    }).join(' ');
  }
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  const frase = s => { const t = String(s || '').trim().toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };   // função e equipamento
  const minuscula = s => { const t = escrever(s); return t.charAt(0).toLowerCase() + t.slice(1); };
  const pos = c => c === SEM ? 99 : ORDEM.indexOf(c) < 0 ? 50 : ORDEM.indexOf(c);
  const turno = h => { const m = /^(\d{1,2}):/.exec(h || ''); return !m ? 'D' : +m[1] >= 6 && +m[1] < 18 ? 'D' : 'N'; };
  const abrir = t => String(t || '').split('\n').map(escrever).filter(Boolean).join('\n');   // cada linha da atividade continua numa linha
  const soma = (m, k, n) => { if (k) m[k] = (m[k] || 0) + n; };
  /* PDs do dia → { classe: { frentes:[...], repetidos:{função:n}, avisos:[] } } */
  function montar(pds) {
    const R = {};
    pds.forEach(p => {
      const c = R[p.classe] || (R[p.classe] = { classe: p.classe, frentes: [], repetidos: {}, avisos: [] }), av = c.avisos, vis = {};
      if (p.classe === SEM) av.push(`${p.encarregado}: sem classificação na planilha`);
      const eq = [];
      p.frentes.forEach(f => {
        if (!f.inicio) av.push(`${f.frente}: sem hora de início, considerei turno diurno`);
        if (!String(f.atividade).trim()) av.push(`${f.frente} (${p.encarregado}): frente sem atividade`);
        const t = turno(f.inicio), k = t + '|' + norm(f.frente);
        let b = c.frentes.find(x => x.k === k); if (!b) { b = { k, turno: t, frente: escrever(f.frente), encs: [], atividades: [], funcoes: {}, equip: {}, paral: [], he: [], chuva: [] }; c.frentes.push(b); }
        if (!b.encs.includes(p.encarregado)) b.encs.push(p.encarregado);
        if (String(f.atividade).trim()) b.atividades.push(abrir(f.atividade));
        let gente = 0; p.equipe.filter(x => x.frente_n === f.n).forEach(x => { soma(b.funcoes, frase(x.funcao) || '(sem função)', 1); gente++; if (vis[x.p]) soma(c.repetidos, frase(x.funcao) || '(sem função)', 1); vis[x.p] = 1; });
        if (!gente) av.push(`${f.frente} (${p.encarregado}): atividade sem efetivo`);
        [...p.pesados, ...p.leves].filter(x => x.frente_n === f.n).forEach(x => { soma(b.equip, frase(x.maquina), Math.max(1, Math.round(+x.quantidade) || 1)); eq.push(x); });
        p.paralisacoes.filter(x => x.frente_n === f.n).forEach(x => b.paral.push(`${x.inicio || '?'} às ${x.termino || '?'}${x.classificacao ? ' – ' + x.classificacao.toLowerCase() : ''}${x.motivo ? ' – ' + minuscula(x.motivo) : ''}`));
        p.horas_extras.filter(x => x.frente_n === f.n).forEach(x => b.he.push(`${x.inicio || '?'} às ${x.termino || '?'}${x.justificativa ? ' – ' + minuscula(x.justificativa) : ''}`));
        const di = parseInt(f.inicio, 10), df = parseInt(f.termino, 10);
        p.chuva.forEach(h => { h = +h; const dentro = isNaN(di) || isNaN(df) || (df > di ? h >= di && h < df : h >= di || h < df); if (dentro && !b.chuva.includes(h)) b.chuva.push(h); });
      });
      const soltos = [...p.pesados, ...p.leves].filter(x => !eq.includes(x)).length + p.equipe.filter(x => !p.frentes.some(f => f.n === x.frente_n)).length;
      if (soltos) av.push(`${p.encarregado}: ${soltos} item(ns) sem frente, ficaram fora do texto`);
    });
    return Object.values(R).sort((a, b) => pos(a.classe) - pos(b.classe) || a.classe.localeCompare(b.classe));
  }
  const n2 = n => String(n).padStart(2, '0');
  const lista = m => Object.keys(m).filter(k => m[k] > 0).sort((a, b) => m[b] - m[a] || a.localeCompare(b, 'pt-BR')).map(k => `${n2(m[k])} ${k}`);
  /* [8,9,14] → "Chuva das 8h às 10h; das 14h às 15h" (dia da obra: 6h às 5h) */
  function horasChuva(hs) {
    const o = hs.map(h => (h - 6 + 24) % 24).sort((a, b) => a - b), r = [];
    o.forEach(h => { const u = r[r.length - 1]; if (u && u[1] === h) u[1] = h + 1; else r.push([h, h + 1]); });
    return r.length ? 'Chuva ' + r.map(([a, b]) => `das ${(a + 6) % 24}h às ${(b + 6) % 24}h`).join('; ') : '';
  }
  const titulo = c => TITULO[c] || c;
  function texto(R, data, op) {
    const L = [], F = R.frentes.slice();
    if (op.alfa) F.sort((a, b) => a.frente.localeCompare(b.frente, 'pt-BR'));
    const chuva = [...new Set(F.flatMap(f => f.chuva))];
    L.push(`*RDO ${titulo(R.classe)} – OBRA 1312*`, `*${data.split('-').reverse().join('/')}*`);
    if (!chuva.length) L.push('Pluviometria: sem chuva registrada');   // choveu = aparece em cada frente
    if (op.resumo) {
      const fn = {}, eq = {}; F.forEach(f => { Object.keys(f.funcoes).forEach(k => soma(fn, k, f.funcoes[k])); Object.keys(f.equip).forEach(k => soma(eq, k, f.equip[k])); });
      Object.keys(R.repetidos).forEach(k => { if (fn[k]) fn[k] = Math.max(0, fn[k] - R.repetidos[k]); });   // quem passou por 2 frentes conta 1 vez no resumo
      const tot = m => Object.values(m).reduce((s, x) => s + x, 0);
      L.push('', `*Resumo do dia – ${NOME[R.classe] || frase(R.classe)}*`, `Frentes: ${new Set(F.map(f => norm(f.frente))).size}`, `Mão de obra: ${tot(fn)}`, ...lista(fn).map(x => '  ' + x), `Equipamentos: ${tot(eq)}`, ...lista(eq).map(x => '  ' + x));
    }
    const noite = F.some(f => f.turno === 'N');
    ['D', 'N'].forEach(t => { const G = F.filter(f => f.turno === t); if (!G.length) return;
      if (noite) L.push('', t === 'D' ? '*TURNO DIURNO (06h às 18h)*' : '*TURNO NOTURNO (18h às 06h)*');
      G.forEach(f => {
        L.push('', `*${f.frente}*${op.enc && f.encs.length ? ' – Enc. ' + f.encs.join(' / ') : ''}`, ...f.atividades.filter(Boolean));
        const sec = (t2, x) => { if (x.length) L.push('', t2, ...x); };
        const mo = lista(f.funcoes); sec('Mão de obra', mo.length ? mo : ['(não lançada)']); sec('Equipamentos', lista(f.equip)); sec('Paralisações', f.paral); sec('Pluviometria', f.chuva.length ? [horasChuva(f.chuva)] : []); if (op.he) sec('Hora extra', f.he);
      }); });
    return L.join('\n');
  }
  return { montar, texto, escrever, nome: c => NOME[c] || frase(c), horasChuva, soma };
})();
if (typeof module !== 'undefined') module.exports = RDOtxt;
