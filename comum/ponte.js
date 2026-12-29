/* PONTE – liga cada módulo ao login único do app da Obra 1312.
   O módulo não tem login próprio: usa a sessão do PORTAL que a casca guardou neste aparelho.
   Quem decide de verdade é a NUVEM do módulo, que confere a sessão no portal a cada pedido; aqui é só a tela. */
'use strict';
const VERSAO_APP = '0.4.10';
if (window.top !== window.self) { document.documentElement.innerHTML = ''; throw new Error('o app não abre dentro de outro site'); }
const Ponte = (() => {
  const CH = 'obra1312.sessao', DIAS_SEM_INTERNET = 3, RAIZ = '../../index.html';
  const expiraDe = tok => { try { const p = tok.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'); return Number(JSON.parse(decodeURIComponent(escape(atob(p)))).x) || 0; } catch (e) { return 0; } };
  const ler = () => { try { const o = JSON.parse(localStorage.getItem(CH) || 'null'); return o && o.sessao && o.usuario && expiraDe(o.sessao) + DIAS_SEM_INTERNET * 864e5 > Date.now() ? o : null; } catch (e) { return null; } };
  let recusada = false;   // a nuvem disse que a sessão não vale mais
  const eu = ler();
  let api = null;
  /* botão "voltar" do celular: volta UMA tela dentro do módulo (igual à seta de cima), em vez de sair dele */
  let calco = false, indo = false;
  const porCalco = () => { if (!calco && !indo) { history.pushState({ calco: 1 }, ''); calco = true; } };
  window.addEventListener('popstate', () => {
    calco = false; if (indo) { location.replace(RAIZ); return; }
    const b = document.getElementById('btVoltar'); if (b && !b.hidden) b.click(); setTimeout(porCalco, 0);
  });
  /* volta ao início; antes, dá até 4 s para o módulo terminar de enviar (Ponte.antesDeSair). O que não subir continua na fila. */
  const casa = () => {
    indo = true; const ir = () => { if (calco) { history.back(); setTimeout(() => location.replace(RAIZ), 300); } else location.replace(RAIZ); }, f = eu && api && api.antesDeSair;
    if (!f || navigator.onLine === false) { ir(); return; }
    Promise.race([Promise.resolve().then(f).catch(() => { /* fica na fila */ }), new Promise(ok => setTimeout(ok, 4000))]).then(ir);
  };
  function entrar() {     // volta para a tela de entrar e depois retorna a este módulo
    const p = location.pathname.split('/').slice(-3).join('/');
    try { sessionStorage.setItem('obra1312.voltar', p + location.hash); if (recusada || !eu || expiraDe(eu.sessao) <= Date.now()) sessionStorage.setItem('obra1312.reentrar', '1'); } catch (e) { /* só conforto */ }
    casa();
  }
  const mods = () => (eu ? eu.usuario.modulos || [] : []);
  const ehAdmin = () => !!(eu && eu.usuario.perfil === 'ADMIN');
  const tem = m => ehAdmin() || mods().indexOf(m) >= 0;
  /* um banco por conta: o rascunho e a fila de uma pessoa não aparecem para outra no mesmo celular */
  const marca = t => { let a = 0x811c9dc5, b = 5381; for (const c of String(t)) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 16777619); b = (Math.imul(b, 33) + n) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  const conta = eu ? marca(String(eu.usuario.email).toLowerCase()) : 'x';
  function usuario() {
    if (!eu) return null;
    const u = eu.usuario, x = expiraDe(eu.sessao), viva = !recusada && x > Date.now();
    return { nome: u.nome, email: String(u.email).toLowerCase(), perfil: u.perfil === 'ADMIN' ? 'ADMIN' : 'APONTADOR', perfil_portal: u.perfil, classes: u.classes || [],
      metodo: 'portal', sessao: viva ? eu.sessao : '', sessao_expira: x, expira: x, entrou_em: new Date().toISOString() };
  }
  function faixa(txt) {
    let f = document.getElementById('ponteFaixa');
    if (!f) { f = document.createElement('button'); f.id = 'ponteFaixa'; f.className = 'ponte-faixa sem-print'; f.onclick = entrar; const m = document.getElementById('tela'); m.parentNode.insertBefore(f, m); }
    f.textContent = txt;
  }
  function vencida() { recusada = true; faixa('Sua entrada venceu. O que você fez está guardado: toque aqui para entrar de novo e enviar.'); }
  function exigir(...ms) { if (!eu || !ms.some(tem)) { if (!eu) entrar(); else casa(); throw new Error('sem acesso a este módulo'); } }
  /* quantos lançamentos esperam internet (a tela inicial mostra no cartão do módulo) */
  function fila(mod, n) { try { const k = 'obra1312.fila.' + mod + '.' + conta; if (n) localStorage.setItem(k, String(n)); else localStorage.removeItem(k); } catch (e) { /* só conforto */ } }
  const t = localStorage.getItem('obra1312.tema');
  document.documentElement.classList.toggle('escuro', t === 'escuro'); document.documentElement.classList.toggle('claro', t === 'claro');
  window.addEventListener('storage', e => { if (e.key !== CH) return; const n = ler(); if (!n) casa(); else if (!eu || n.usuario.email !== eu.usuario.email || n.sessao !== eu.sessao) location.reload(); });
  function iniciar() { calco = !!(history.state && history.state.calco); porCalco();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('../../sw.js').catch(() => { /* sem cache offline */ });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    if (eu && expiraDe(eu.sessao) <= Date.now()) vencida();
    else if (eu) setTimeout(vencida, Math.min(expiraDe(eu.sessao) - Date.now(), 2147483000));
  }
  /* pedido à nuvem do módulo: mesma regra para todos (tempo limite, erro em português, sessão vencida) */
  /* Google cheio (página de erro no lugar da resposta) ou planilha ocupada: tenta de novo, cada celular num tempo diferente.
     Repetir é seguro: toda gravação leva um número próprio (rid ou nome do arquivo) e a nuvem não grava duas vezes. */
  /* falhou por internet ou Google cheio: tenta a fila de novo sozinho, em 15 a 45 s; se continuar ruim, vai espaçando até 5 min */
  let tRet = 0, vezes = 0;
  function retomar() {
    if (tRet) return; vezes = Math.min(vezes + 1, 4);
    tRet = setTimeout(async () => { tRet = 0; try { if (api.antesDeSair && document.visibilityState === 'visible') await api.antesDeSair(); } catch (e) { /* continua na fila */ } if (!tRet) vezes = 0; }, (15000 + Math.random() * 30000) * 2 ** (vezes - 1));
  }
  async function pedir(url, acao, dados = {}, espera = 60000) {
    for (let n = 1; ; n++) {
      try { return await pedir1(url, acao, dados, espera); }
      catch (e) { if (!['cheio', 'ocupado'].includes(e.codigo) || n >= 6 || navigator.onLine === false) { if (['cheio', 'ocupado', 'rede'].includes(e.codigo)) retomar(); throw e; } }
      await new Promise(ok => setTimeout(ok, 700 * n + Math.random() * 1500 * n));
    }
  }
  async function pedir1(url, acao, dados, espera) {
    if (!url) throw Object.assign(new Error('a nuvem deste módulo ainda não foi ligada (config.js)'), { codigo: 'config', nossa: true });
    if (navigator.onLine === false) throw Object.assign(new Error('sem internet'), { codigo: 'offline', nossa: true });
    const u = usuario(); if (!u || !u.sessao) { vencida(); throw Object.assign(new Error('a entrada venceu: entre de novo'), { codigo: 'sessao', nossa: true }); }
    const ctl = new AbortController(), tt = setTimeout(() => ctl.abort(), espera); let j;
    try {
      const r = await fetch(url, { method: 'POST', redirect: 'follow', credentials: 'omit', cache: 'no-store', signal: ctl.signal, headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({ acao, versao_app: VERSAO_APP }, dados, { sessao: u.sessao })) });
      const t = await r.text();
      try { j = JSON.parse(t); } catch (e) { throw Object.assign(new Error('a nuvem está cheia agora'), { codigo: 'cheio', nossa: true }); }
    } catch (e) { if (e.nossa) throw e; throw Object.assign(new Error('a nuvem não respondeu (internet fraca?)'), { codigo: 'rede', nossa: true }); } finally { clearTimeout(tt); }
    if (!j.ok) { if (j.codigo === 'sessao') vencida(); throw Object.assign(new Error(j.erro || 'a nuvem recusou'), { codigo: j.codigo || '', nossa: true }); }
    return j;
  }
  const LOGO = '../../logo_consorcio.png';
  api = { usuario, vale: () => !!eu, tem, ehAdmin, exigir, entrar, casa, vencida, fila, iniciar, pedir, conta, bd: n => 'obra1312_' + n + '_' + conta, chave: n => 'obra1312.' + n + '.' + conta, LOGO,
    logoHtml: () => `<div class="logo-imp"><img src="${LOGO}" alt="Consórcio Passarelli · Consbem · Engeform · Enfil"></div>` };
  return api;
})();
