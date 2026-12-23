/* APONTAMENTO 1312 – casca: login, cadastro, início por permissão e Admin.        versão 0.4.0
   Fala só com o PORTAL (CONFIG.portal_url). Nenhuma senha fica guardada no celular:
   guarda só a sessão assinada (vence no fim do dia) e os dados públicos da pessoa. */
'use strict';
const VERSAO = '0.4.0';
const CHAVE_LOCAL = 'obra1312.sessao';
const DIAS_SEM_INTERNET = 3;   // depois que a sessão vence, ainda abre SEM INTERNET por estes dias (não envia nada sem entrar de novo)
if (window.top !== window.self) { document.documentElement.innerHTML = ''; throw new Error('o app não abre dentro de outro site'); }
const I = {
  casa: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  gente: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.6c3 .1 5.5 2 5.5 5"/>',
  maq: '<path d="M3 17h11v-4H8l-2-4H3z"/><path d="M14 13h3l4-6"/><path d="M19 7l2 4"/><circle cx="6" cy="19" r="1.6"/><circle cx="12" cy="19" r="1.6"/>',
  comb: '<path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16"/><path d="M3 21h13"/><path d="M7 8h5"/><path d="M15 10h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
  chuva: '<path d="M7 15a4.5 4.5 0 1 1 1-8.9A5.5 5.5 0 0 1 18.5 8 3.8 3.8 0 0 1 18 15.5"/><path d="M8 18l-1 2.5M12 17l-1 3.5M16 18l-1 2.5"/>',
  lista: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M8.5 10l1.5 1.5L13 8.5M8.5 15.5l1.5 1.5 3-3"/><path d="M15 11h1.5M15 16.5h1.5"/>',
  rdo: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h7M9 15.5h7M9 19h4"/>',
  grafico: '<path d="M4 20h16"/><path d="M7 20v-6M12 20V5M17 20v-9"/>',
  volta: '<path d="M15 5l-7 7 7 7"/>',
  capacete: '<path d="M3 17h18"/><path d="M5 17v-3a7 7 0 0 1 14 0v3"/><path d="M10 7.5V11M14 7.5V11"/>',
  escudo: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  engr: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M2.5 12h3M18.5 12h3M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"/>',
  frota: '<path d="M7 7h13l-3-3M17 17H4l3 3"/>',
  email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6l8.5 7 8.5-7"/>',
  relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  cadeado: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  sair: '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h10"/>',
  lua: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ''}</svg>`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = id => document.getElementById(id);
const val = id => ($(id) ? $(id).value.trim() : '');

/* Módulos: cada um é uma página do app (pasta m/). A permissão vem do PORTAL e a nuvem de cada módulo confere de novo. */
const MOD = {
  EFETIVO_GERAL: { t: 'Efetivo geral', d: 'PD do consórcio', i: 'gente', u: 'efetivo_geral', n: 'EFETIVO_GERAL' },
  EFETIVO_TERC: { t: 'Efetivo terceirizados', d: 'PD das terceiras', i: 'gente', u: 'efetivo_terc', n: 'EFETIVO_TERC' },
  CHAMADA: { t: 'Chamada', d: 'Presença do dia', i: 'lista', u: 'chamada', n: 'CHAMADA' },
  EQUIPAMENTOS: { t: 'Equipamentos', d: 'Apontamento diário', i: 'maq', u: 'equipamentos', h: '#hoje', n: 'EQUIPAMENTOS' },
  HORIMETROS: { t: 'Horímetros', d: 'Horas, operador e parte', i: 'relogio', u: 'equipamentos', h: '#hor', n: 'EQUIPAMENTOS', de: 'EQUIPAMENTOS' },   // dia seguinte, só máquinas com operador
  ABASTECIMENTO: { t: 'Abastecimento', d: 'Combustível e galão', i: 'comb', u: 'equipamentos', h: '#abast', n: 'EQUIPAMENTOS' },
  FROTA: { t: 'Frota', d: 'Mobilização', i: 'frota', u: 'equipamentos', h: '#frota', n: 'EQUIPAMENTOS', de: 'EQUIPAMENTOS' },   // vem junto com Equipamentos
  PLUVIOMETRIA: { t: 'Pluviometria', d: 'Leituras e fotos', i: 'chuva', u: 'pluviometria', n: 'PLUVIOMETRIA' },
  RDO: { t: 'RDO', d: 'Por classificação', i: 'rdo', u: 'rdo', n: 'EFETIVO_GERAL' },
  PLANEJAMENTO: { t: 'Planejamento', d: 'Números da obra', i: 'grafico', tela: 'plan', n: 'EFETIVO_GERAL' },   // tela desta casca; os RDOs concluídos ficam dentro
  RDO_FEITOS: { t: 'RDOs concluídos', d: 'Consulta', i: 'lista', u: 'rdo', h: '#feitos', n: 'EFETIVO_GERAL' },   // consulta; só as classificações da pessoa
};
const URL_VOLTA = /^m\/(efetivo_geral|efetivo_terc|chamada|equipamentos|pluviometria|rdo)\/index\.html(#[a-z]{0,10})?$/;
/* conta → marca usada nas filas dos módulos (a mesma da comum/ponte.js) */
const marcaConta = t => { let a = 0x811c9dc5, b = 5381; for (const c of String(t)) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 16777619); b = (Math.imul(b, 33) + n) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const naFila = m => E.usuario && MOD[m] && !['ABASTECIMENTO', 'FROTA', 'HORIMETROS', 'RDO_FEITOS', 'PLANEJAMENTO'].includes(m) ? Number(localStorage.getItem('obra1312.fila.' + m + '.' + marcaConta(String(E.usuario.email).toLowerCase()))) || 0 : 0;
const PERFIL_NOME = { ADMIN: 'Administrador', APONTADOR: 'Apontador', EXTERNO: 'Apontador externo', ENGENHARIA: 'Engenharia' };
const CLASSE_NOME = { 'CIVIL': 'Civil', 'HIDROMECÂNICO': 'Hidromecânico', 'ELÉTRICA': 'Elétrica', 'APOIO A OBRA': 'Apoio à Obra' };
const FUNCOES = ['APONTADOR', 'ENCARREGADO', 'ENGENHEIRO', 'TÉCNICO', 'ADMINISTRATIVO', 'PLANEJAMENTO', 'ABASTECEDOR', 'OUTRA'];

const E = { tela: 'carregando', sessao: '', usuario: null, tmp: {}, adm: null, aba: 'PENDENTE', ocupado: false };

/* ------------------------------------------------------------------ sessão local */
function expiraDe(tok) {
  try { const p = tok.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'); return Number(JSON.parse(decodeURIComponent(escape(atob(p)))).x) || 0; } catch (e) { return 0; }
}
function lerLocal() {
  try { const o = JSON.parse(localStorage.getItem(CHAVE_LOCAL) || 'null'); if (o && o.sessao && o.usuario && expiraDe(o.sessao) + DIAS_SEM_INTERNET * 864e5 > Date.now()) return o; } catch (e) { /* nada */ }
  localStorage.removeItem(CHAVE_LOCAL); return null;
}
function gravarLocal() { localStorage.setItem(CHAVE_LOCAL, JSON.stringify({ sessao: E.sessao, usuario: E.usuario })); }
function limparLocal() { localStorage.removeItem(CHAVE_LOCAL); E.sessao = ''; E.usuario = null; E.adm = null; }

/* ------------------------------------------------------------------ portal */
const PODE_REPETIR = ['entrar_senha', 'sessao', 'adm_lista', 'adm_config_ler', 'adm_log'];   // repetir estas não muda nada na planilha
const dormir = ms => new Promise(r => setTimeout(r, ms));
async function portal(acao, dados = {}, espera = 45000, tentativas = 6) {
  for (let n = 1; ; n++) {
    try { return await portal1(acao, dados, espera); }
    catch (e) {
      const cheio = e.codigo === 'ocupado' || (PODE_REPETIR.indexOf(acao) >= 0 && (e.codigo === 'rede' || e.codigo === 'interno'));
      if (!cheio || n >= tentativas || navigator.onLine === false) throw e;
      if (E.ocupado) aviso('Muita gente usando agora. Tentando de novo…');
      await dormir(Math.min(8000, 700 * Math.pow(1.7, n - 1)) * (0.5 + Math.random()));   // tempo sorteado: os celulares não voltam todos juntos
    }
  }
}
async function portal1(acao, dados, espera) {
  if (!CONFIG.portal_url) throw new Error('o app ainda não foi configurado (falta o endereço do portal)');
  if (navigator.onLine === false) throw Object.assign(new Error('sem internet'), { codigo: 'offline' });
  const ctl = new AbortController(); let venceu = false; const t = setTimeout(() => { venceu = true; ctl.abort(); }, espera);
  let r, j;
  try {
    r = await fetch(CONFIG.portal_url, { method: 'POST', redirect: 'follow', credentials: 'omit', cache: 'no-store', signal: ctl.signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ acao, versao_app: VERSAO }, dados)) });
    j = await r.json();
  } catch (e) { throw Object.assign(new Error('o portal não respondeu (internet fraca ou muita gente usando)'), { codigo: venceu ? 'demorou' : 'rede' }); }
  finally { clearTimeout(t); }
  if (!j.ok) {
    if (j.codigo === 'sessao') { limparLocal(); ir('entrar'); }
    throw Object.assign(new Error(j.erro || 'o portal recusou'), { codigo: j.codigo || '' });
  }
  return j;
}
async function acao(fn) {   // evita clique duplo e mostra o erro
  if (E.ocupado) return; E.ocupado = true; ocupar(true);
  try { await fn(); } catch (e) { aviso(e.message, true); } finally { E.ocupado = false; ocupar(false); }
}
function ocupar(s) { document.querySelectorAll('[data-a],.btn').forEach(b => { if (b.tagName === 'BUTTON') b.disabled = s; }); }
let tAviso;
function aviso(msg, erro) { const a = $('aviso'); a.textContent = msg; a.className = 'aviso' + (erro ? ' erro' : ''); a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => { a.hidden = true; }, erro ? 6000 : 3500); }

/* ------------------------------------------------------------------ navegação */
function ir(t, extra) { E.tela = t; if (extra) Object.assign(E.tmp, extra); desenhar(); window.scrollTo(0, 0); }
function temModulo(m) { return !!(E.usuario && (E.usuario.perfil === 'ADMIN' || (E.usuario.modulos || []).indexOf(m) >= 0)); }
const ehAdmin = () => !!(E.usuario && E.usuario.perfil === 'ADMIN');

function desenhar() {
  const T = TELAS[E.tela] || TELAS.entrar;
  $('tela').innerHTML = T();
  desenharPill();
  if (E.tela === 'entrar') montarGoogle();
  const f = document.querySelector('[autofocus]'); if (f) f.focus();
}
function desenharPill() {
  const p = $('pill'); const dentro = E.usuario && ['inicio', 'adm', 'config', 'log', 'semanal', 'perfil', 'plan'].indexOf(E.tela) >= 0;
  if (!dentro) { p.hidden = true; return; }
  const itens = [['inicio', 'casa', 'Início']];
  if (ehAdmin()) itens.push(['adm', 'escudo', 'Admin']);
  itens.push(['perfil', 'engr', 'Conta']);
  const atual = E.tela === 'config' || E.tela === 'log' || E.tela === 'semanal' ? 'adm' : E.tela === 'plan' ? 'inicio' : E.tela;
  p.innerHTML = itens.map(([t, i, n]) => `<button data-a="ir" data-t="${t}" aria-label="${n}" ${atual === t ? 'aria-current="page"' : ''}>${ic(i)}<span>${n}</span></button>`).join('');
  p.hidden = false;
}
const marca = () => `<div class="marca"><img src="logo_consorcio.png" alt="Consórcio Passarelli · Consbem · Engeform · Enfil"></div>`;
const mini = (titulo, sub, volta) => `<div class="mini-topo"><button class="v" data-a="ir" data-t="${volta}" aria-label="Voltar">${ic('volta')}</button><div><h2>${esc(titulo)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div></div>`;
const campo = (id, rot, tipo, extra = '') => `<div class="campo"><label for="${id}">${esc(rot)}</label><input id="${id}" type="${tipo}" ${extra}></div>`;
/* regra da senha: a mesma do Portal.gs (conferirSenhaNova_). A lista fica verde enquanto a pessoa digita */
const REGRAS_SENHA = [['pelo menos 6 caracteres', s => s.length >= 6], ['uma letra maiúscula', s => /\p{Lu}/u.test(s)], ['um número', s => /\d/.test(s)], ['um caractere especial, como @ # ! %', s => /[^\p{L}\d\s]/u.test(s)]];
const regrasSenha = id => `<ul class="regras" data-senha="${id}" aria-label="A senha precisa ter">${REGRAS_SENHA.map(([t]) => `<li>${t}</li>`).join('')}</ul>`;
const senhaOk = s => { const f = REGRAS_SENHA.filter(([, ok]) => !ok(s)).map(([t]) => t); if (f.length) throw new Error('falta na senha: ' + f.join(', ')); };
document.addEventListener('input', ev => { const ul = document.querySelector(`.regras[data-senha="${ev.target.id}"]`); if (ul) REGRAS_SENHA.forEach(([, ok], i) => ul.children[i].classList.toggle('ok', ok(ev.target.value))); });
const iniciais = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
const primeiro = n => { const p = String(n || '').split(/\s+/)[0] || ''; return p.charAt(0) + p.slice(1).toLowerCase(); };
function saudacao() { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
const hoje = () => new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });

/* ------------------------------------------------------------------ telas */
const TELAS = {
  carregando: () => `<div class="carregando">Abrindo…</div>`,
  sem_config: () => `${marca()}<div class="logo">${ic('capacete')}</div><div class="centro"><h1>APONTAMENTO 1312</h1><p>O app ainda não foi configurado.<br>Falta o endereço do portal no arquivo config.js.</p></div><p class="rodape">versão ${VERSAO}</p>`,

  entrar: () => `${marca()}<div class="logo">${ic('capacete')}</div>
    <div class="centro"><h1>APONTAMENTO 1312</h1><p>ETE Parque Novo Mundo · Obra 1312</p></div>
    <div style="height:22px"></div>
    ${CONFIG.google_client_id ? `<div id="gbt"></div><div class="ou">ou com e-mail e senha</div>` : ''}
    ${campo('em', 'E-mail', 'email', 'autocomplete="username" inputmode="email"')}
    ${campo('se', 'Senha', 'password', 'autocomplete="current-password"')}
    <button class="btn p" data-a="entrar_senha">Entrar</button>
    <div class="lado" style="margin-top:6px"><button class="btn lk" data-a="ir" data-t="cadastro">Criar cadastro</button><button class="btn lk" data-a="ir" data-t="esqueci">Esqueci a senha</button></div>
    <p class="rodape">${ic('cadeado')} Acesso liberado pelo administrador · versão ${VERSAO}</p>`,

  cadastro: () => `${mini('Criar cadastro', 'O administrador libera o que você vai usar', 'entrar')}
    <div class="c">${campo('cn', 'Nome completo', 'text', 'autocomplete="name" autocapitalize="characters" maxlength="80"')}
    ${campo('ce', 'Empresa', 'text', 'autocapitalize="characters" maxlength="60" placeholder="ex.: PASSARELLI, nome da terceira…"')}
    <div class="campo"><label for="cf">Função</label><select id="cf"><option value="">Escolha…</option>${FUNCOES.map(f => `<option>${f}</option>`).join('')}</select></div>
    ${campo('cm', 'E-mail', 'email', 'autocomplete="email" inputmode="email"')}
    ${campo('cs', 'Crie uma senha', 'password', 'autocomplete="new-password"')}${regrasSenha('cs')}
    ${campo('cs2', 'Repita a senha', 'password', 'autocomplete="new-password"')}</div>
    <button class="btn p" data-a="cadastro_iniciar">Receber código no e-mail</button>`,

  codigo: () => `${mini('Confirme o e-mail', E.tmp.email, 'cadastro')}
    <div class="c"><p style="font-size:14px;color:var(--suave);margin-bottom:12px">${esc(E.tmp.msg || '')}</p>
    ${campo('cc', 'Código de 6 dígitos', 'text', 'inputmode="numeric" autocomplete="one-time-code" maxlength="6" class="cod" autofocus')}</div>
    <button class="btn p" data-a="cadastro_confirmar">Confirmar</button>
    <button class="btn lk" data-a="ir" data-t="cadastro">Não chegou? Voltar e pedir de novo</button>`,

  pedido_google: () => `${mini('Pedir acesso', E.tmp.email, 'entrar')}
    <div class="c">${campo('gn', 'Nome completo', 'text', `autocomplete="name" maxlength="80" value="${esc((E.tmp.nome_google || '').toUpperCase())}"`)}
    ${campo('ge', 'Empresa', 'text', 'maxlength="60"')}
    <div class="campo"><label for="gf">Função</label><select id="gf"><option value="">Escolha…</option>${FUNCOES.map(f => `<option>${f}</option>`).join('')}</select></div></div>
    <button class="btn p" data-a="pedido_google">Enviar pedido</button>`,

  pendente: () => `${marca()}<div class="logo">${ic('relogio')}</div><div class="centro"><h1>Aguardando liberação</h1>
    <p>Seu cadastro (${esc(E.tmp.email || '')}) foi recebido.<br>O administrador vai liberar os módulos que você vai usar.<br>Quando liberar, chega um e-mail.</p></div>
    <div style="height:20px"></div><div class="c" style="font-size:13.5px;color:var(--suave)">Dúvida? ${esc(CONFIG.contato_admin)}</div>
    <button class="btn s" data-a="ir" data-t="entrar">Voltar para o início</button>`,

  esqueci: () => `${mini('Esqueci a senha', 'Vamos mandar um código para o seu e-mail', 'entrar')}
    <div class="c">${campo('xe', 'E-mail do cadastro', 'email', 'autocomplete="email" inputmode="email" autofocus')}</div>
    <button class="btn p" data-a="esqueci">Mandar código</button>`,

  redefinir: () => `${mini('Senha nova', E.tmp.email, 'esqueci')}
    <div class="c"><p style="font-size:14px;color:var(--suave);margin-bottom:12px">${esc(E.tmp.msg || '')}</p>
    ${campo('rc', 'Código de 6 dígitos', 'text', 'inputmode="numeric" autocomplete="one-time-code" maxlength="6" class="cod" autofocus')}
    ${campo('rs', 'Senha nova', 'password', 'autocomplete="new-password"')}${regrasSenha('rs')}${campo('rs2', 'Repita a senha nova', 'password', 'autocomplete="new-password"')}</div>
    <button class="btn p" data-a="redefinir">Criar senha nova</button>`,

  inicio: () => {
    const u = E.usuario; const lib = Object.keys(MOD).filter(m => temModulo(MOD[m].de || m) && !(m === 'RDO_FEITOS' && temModulo('PLANEJAMENTO')));
    return `${marca()}<div class="topo"><div class="tx"><div class="ola">${saudacao()}, ${esc(primeiro(u.nome))}</div><h1>APONTAMENTO 1312</h1><div class="sub">${esc(hoje())} · ${esc(PERFIL_NOME[u.perfil] || u.perfil)}</div></div>
      <button class="av" data-a="ir" data-t="perfil" aria-label="Sua conta">${esc(iniciais(u.nome))}</button></div>
      ${E.semNet ? `<button class="faixa" data-a="reconectar">${ic('relogio')} ${expiraDe(E.sessao) > Date.now() ? 'Sem internet. Você continua dentro do app; toque para tentar de novo' : 'Sem internet e a sessão venceu. O app abre, mas para enviar será preciso entrar de novo'}</button>` : ''}
      ${ehAdmin() && E.tmp.pendentes ? `<button class="faixa" data-a="ir" data-t="adm">${ic('gente')} ${E.tmp.pendentes} pedido(s) de acesso esperando você</button>` : ''}
      ${ehAdmin() && E.frota && E.frota.pend ? `<button class="faixa" data-a="modulo" data-m="FROTA">${ic('frota')} ${E.frota.pend} movimento(s) da frota esperando você</button>` : ''}
      ${ehAdmin() && E.frota && E.frota.venc ? `<button class="faixa" data-a="modulo" data-m="FROTA">${ic('relogio')} ${E.frota.venc} máquina(s) com a volta vencida</button>` : ''}
      ${lib.length ? `<div class="mods">${lib.map(m => `<button class="mod" data-a="modulo" data-m="${m}"><div class="ic">${ic(MOD[m].i)}</div>${naFila(m) ? `<span class="tag al">${naFila(m)} na fila</span>` : !CONFIG.nuvens[MOD[m].n] ? '<span class="tag">falta ligar</span>' : ''}<div class="t">${esc(MOD[m].t)}</div><div class="d">${esc(MOD[m].d)}</div></button>`).join('')}</div>`
        : `<div class="c vazio">Nenhum módulo liberado ainda.<br>Fale com o administrador.</div>`}
      <p class="rodape">APONTAMENTO 1312 · versão ${VERSAO}</p>`;
  },

  semanal: () => { const s = E.tmp.sem || (E.tmp.sem = semanaPassada()); return `${mini('Relatório semanal', 'Todos os módulos em um PDF', 'adm')}
    <div class="c"><div class="campo"><label for="sd">De</label><input id="sd" type="date" value="${s.de}"></div><div class="campo"><label for="sa">Até</label><input id="sa" type="date" value="${s.ate}"></div>
    <p style="font-size:13px;color:var(--suave)">Vem preenchido com a semana passada (segunda a domingo). No máximo 62 dias.</p></div>
    <button class="btn p" data-a="sem_pdf">Gerar PDF</button><button class="btn s" data-a="sem_mail">Mandar por e-mail para a lista</button>
    <p class="rodape">O envio automático de segunda às 7h fica em Configurações.</p>`; },

  plan: () => telaPlan(),

  perfil: () => { const u = E.usuario; return `${mini('Sua conta', u.email, 'inicio')}
    <div class="c"><div class="li" style="cursor:default"><div class="av2">${esc(iniciais(u.nome))}</div><div class="tx"><b>${esc(u.nome)}</b><span>${esc(u.empresa)} · ${esc(u.funcao)}</span></div><span class="st ok">${esc(PERFIL_NOME[u.perfil] || u.perfil)}</span></div></div>
    <div class="sec">Módulos liberados</div><div class="c"><div class="chips">${(u.modulos || []).map(m => `<span class="chip" style="cursor:default">${esc((MOD[m] || {}).t || m)}</span>`).join('') || '<span class="vazio">nenhum</span>'}</div>
    ${(u.classes || []).length ? `<div class="sec" style="margin-top:14px">Classificações</div><div class="chips">${u.classes.map(c => `<span class="chip" style="cursor:default">${esc(CLASSE_NOME[c] || c)}</span>`).join('')}</div>` : ''}</div>
    <div class="c"><div class="linha-tg"><div class="tx"><b>Modo escuro</b><span>Bom para a noite e economiza bateria</span></div><button class="tg" role="switch" aria-checked="${temaEscuro()}" data-a="tema" aria-label="Modo escuro"></button></div></div>
    <button class="btn r" data-a="sair">${ic('sair')} Sair deste aparelho</button>
    <p class="rodape">A sessão termina sozinha no fim do dia · versão ${VERSAO}</p>`; },

  adm: () => {
    if (!E.adm) { carregarAdm(); return `${mini('Administração', 'Pessoas e acessos', 'inicio')}<div class="carregando">Carregando pessoas…</div>`; }
    const L = E.adm.usuarios; const n = s => L.filter(u => u.status === s).length;
    const abas = [['PENDENTE', 'Pedidos'], ['ATIVO', 'Ativos'], ['DESATIVADO', 'Desativados']];
    const lista = L.filter(u => E.aba === 'DESATIVADO' ? (u.status === 'DESATIVADO' || u.status === 'RECUSADO') : u.status === E.aba);
    return `${mini('Administração', 'Pessoas e acessos', 'inicio')}
      <div class="abas" role="tablist">${abas.map(([s, t]) => `<button role="tab" data-a="aba" data-s="${s}" aria-selected="${E.aba === s}">${t}<small>${s === 'DESATIVADO' ? n('DESATIVADO') + n('RECUSADO') : n(s)}</small>${s === 'PENDENTE' && n(s) ? '<i></i>' : ''}</button>`).join('')}</div>
      <div class="c" style="padding:4px 14px">${lista.length ? lista.map(u => `<button class="li" data-a="pessoa" data-e="${esc(u.email)}"><div class="av2">${esc(iniciais(u.nome))}</div><div class="tx"><b>${esc(u.nome)}</b><span>${esc(u.empresa)} · ${esc(u.funcao)}</span><span>${u.perfil === 'ADMIN' ? 'Administrador' : (u.modulos || []).map(m => (MOD[m] || {}).t || m).join(' · ') || esc(u.email)}</span></div>
        <span class="st ${u.status === 'ATIVO' ? 'ok' : u.status === 'PENDENTE' ? 'pe' : 'ne'}">${u.perfil === 'ADMIN' ? 'ADMIN' : esc(u.status.toLowerCase())}</span></button>`).join('') : '<div class="vazio">Ninguém aqui.</div>'}</div>
      <div class="lado"><button class="btn s" data-a="ir" data-t="config">${ic('engr')} Configurações</button><button class="btn s" data-a="ir" data-t="log">${ic('relogio')} Registro</button></div>
      <button class="btn s" data-a="ir" data-t="semanal">${ic('rdo')} Relatório semanal</button>`;
  },

  config: () => {
    if (!E.tmp.cfg) { carregarCfg(); return `${mini('Configurações', 'Somente administrador', 'adm')}<div class="carregando">Carregando…</div>`; }
    const c = E.tmp.cfg;
    return `${mini('Configurações', 'Somente administrador', 'adm')}
      <div class="sec">Relatório semanal · segunda às 7h</div>
      <div class="c"><div class="linha-tg"><div class="tx"><b>Enviar toda segunda</b><span>PDF da semana anterior por e-mail</span></div><button class="tg" role="switch" aria-checked="${c.relatorio_ativo}" data-a="cfg_tg" data-k="relatorio_ativo" aria-label="Enviar relatório semanal"></button></div>
      ${c.relatorio_emails.map((m, i) => `<div class="mail">${ic('email')}<span>${esc(m)}</span><button class="x" data-a="cfg_rm" data-i="${i}" aria-label="Tirar ${esc(m)}">×</button></div>`).join('') || '<div class="vazio">Nenhum e-mail na lista.</div>'}
      <div class="campo" style="margin:12px 0 8px"><label for="nm">Adicionar e-mail</label><input id="nm" type="email" inputmode="email" placeholder="nome@empresa.com.br"></div>
      <div class="lado"><button class="btn s" data-a="cfg_add">Adicionar</button><button class="btn s" data-a="cfg_teste">Mandar teste</button></div></div>
      <div class="sec">Pluviometria</div>
      <div class="c"><div class="linha-tg"><div class="tx"><b>Fotos do Timemark</b><span>${c.timemark_ativo ? 'ATIVAS: entram junto com as fotos do app' : 'DESATIVADAS: a equipe usa só o app. Foto do Timemark que chegar ao Drive ainda entra no e-mail.'}</span></div><button class="tg" role="switch" aria-checked="${c.timemark_ativo}" data-a="cfg_tg" data-k="timemark_ativo" aria-label="Fotos do Timemark"></button></div></div>
      <button class="btn p" data-a="cfg_salvar">Salvar configurações</button>`;
  },

  log: () => {
    if (!E.tmp.log) { carregarLog(); return `${mini('Registro', 'Últimas 100 ações', 'adm')}<div class="carregando">Carregando…</div>`; }
    return `${mini('Registro', 'Últimas 100 ações', 'adm')}<div class="c" style="padding:4px 14px">${E.tmp.log.map(l => `<div class="li" style="cursor:default"><div class="tx"><b>${esc(String(l.acao).replace(/_/g, ' '))}</b><span>${esc(l.email)}${l.detalhe ? ' · ' + esc(l.detalhe) : ''}</span></div><span class="st ne">${esc(l.data)}</span></div>`).join('') || '<div class="vazio">Vazio.</div>'}</div>`;
  },
};

/* ------------------------------------------------------------------ folha de liberar pessoa (ADMIN) */
function abrirPessoa(email) {
  const u = E.adm.usuarios.find(x => x.email === email); if (!u) return;
  if (u.perfil === 'ADMIN') { aviso('Administrador só se altera direto na planilha do portal.'); return; }
  if (u.email === E.usuario.email) { aviso('Você não pode alterar o próprio acesso pelo app.'); return; }
  E.tmp.ed = { email: u.email, perfil: u.perfil && u.perfil !== 'ADMIN' ? u.perfil : 'APONTADOR', modulos: (u.modulos || []).slice(), classes: (u.classes || []).slice(), status: u.status, u };
  desenharFolha();
}
function desenharFolha() {
  const ed = E.tmp.ed; const u = ed.u; let f = $('folha');
  if (!f) { f = document.createElement('div'); f.id = 'folha'; f.className = 'folha'; document.body.appendChild(f); }
  const chip = (grupo, v, nome, on) => `<button class="chip" data-a="chip" data-g="${grupo}" data-v="${esc(v)}" aria-pressed="${on}">${esc(nome)}</button>`;
  f.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Acesso de ${esc(u.nome)}"><div class="puxa"></div>
    <h3>${esc(u.nome)}</h3><div class="sub">${esc(u.email)} · ${esc(u.empresa)} · ${esc(u.funcao)}<br>Cadastro: ${esc(u.criado || '—')} · Último acesso: ${esc(u.ultimo || '—')} · Entra com: ${esc((u.login || '').toLowerCase())}</div>
    <div class="sec" style="margin-top:4px">Perfil</div><div class="chips">${E.adm.perfis.map(p => chip('perfil', p, PERFIL_NOME[p] || p, ed.perfil === p)).join('')}</div>
    <div class="sec">Módulos que pode usar</div><div class="chips">${E.adm.modulos.map(m => chip('modulos', m, (MOD[m] || {}).t || m, ed.modulos.indexOf(m) >= 0)).join('')}</div>
    <div class="sec">Classificações ${ed.modulos.some(m => /^RDO/.test(m)) ? '(obrigatório para RDO)' : '(RDO / engenharia)'}</div><div class="chips">${E.adm.classes.map(c => chip('classes', c, CLASSE_NOME[c] || c, ed.classes.indexOf(c) >= 0)).join('')}</div>
    <div style="height:16px"></div>
    <button class="btn p" data-a="liberar">${u.status === 'ATIVO' ? 'Salvar acesso' : 'Liberar acesso'}</button>
    ${u.status === 'PENDENTE' ? '<button class="btn r" data-a="recusar">Recusar pedido</button>' : ''}
    ${u.status === 'ATIVO' ? '<button class="btn r" data-a="desativar">Desativar (perde o acesso na hora)</button>' : ''}
    ${u.status === 'DESATIVADO' ? '<button class="btn s" data-a="reativar">Reativar com os mesmos módulos</button>' : ''}
    <button class="btn lk" data-a="fechar">Fechar</button></div>`;
}
function fecharFolha() { const f = $('folha'); if (f) f.remove(); }

/* ------------------------------------------------------------------ cargas */
async function carregarAdm() {
  try { const r = await portal('adm_lista', { sessao: E.sessao }); E.adm = r; E.tmp.pendentes = r.usuarios.filter(u => u.status === 'PENDENTE').length; if (E.tela === 'adm') desenhar(); }
  catch (e) { aviso(e.message, true); if (E.tela === 'adm') ir('inicio'); }
}
async function carregarCfg() {
  try { const r = await portal('adm_config_ler', { sessao: E.sessao }); E.tmp.cfg = r.config; if (E.tela === 'config') desenhar(); }
  catch (e) { aviso(e.message, true); if (E.tela === 'config') ir('adm'); }
}
async function carregarLog() {
  try { const r = await portal('adm_log', { sessao: E.sessao }); E.tmp.log = r.log; if (E.tela === 'log') desenhar(); }
  catch (e) { aviso(e.message, true); if (E.tela === 'log') ir('adm'); }
}
function entrou(r) {
  if (r.estado === 'PENDENTE') { ir('pendente', { email: r.email }); return; }
  if (r.estado === 'NOVO') { ir('pedido_google', { email: r.email, nome_google: r.nome_google, pre: r.pre }); return; }
  E.sessao = r.sessao; E.usuario = r.usuario; E.semNet = false; gravarLocal(); E.tmp = {}; E.adm = null;
  const v = sessionStorage.getItem('obra1312.voltar'); sessionStorage.removeItem('obra1312.voltar');
  if (v && URL_VOLTA.test(v)) { location.replace(v); return; }   // entrada venceu no meio do módulo: volta para onde estava
  ir(voltaPlan() ? 'plan' : 'inicio');
  if (ehAdmin()) { carregarAdm().then(() => { if (E.tela === 'inicio') desenhar(); }); verFrota(); }
}

/* ------------------------------------------------------------------ Planejamento: números de todos os módulos */
function voltaPlan() { const v = sessionStorage.getItem('obra1312.plan'); sessionStorage.removeItem('obra1312.plan'); return v === '1' && temModulo('PLANEJAMENTO'); }   // saiu dos RDOs concluídos
const diaLocal = n => { const d = new Date(); d.setDate(d.getDate() + n); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const PERIODOS = { hoje: ['Hoje', () => [diaLocal(0), diaLocal(0)]], ontem: ['Ontem', () => [diaLocal(-1), diaLocal(-1)]], semana: ['Semana', () => [diaLocal(-((new Date().getDay() + 6) % 7)), diaLocal(0)]], mes: ['Mês', () => [diaLocal(0).slice(0, 8) + '01', diaLocal(0)]], outro: ['Datas', () => [E.tmp.plan.de, E.tmp.plan.ate]] };
async function buscarPlan() {
  const p = E.tmp.plan, k = p.de + p.ate; p.r = null; p.erro = ''; if (E.tela === 'plan') desenhar();
  try { const r = await portal('plan_numeros', { sessao: E.sessao, de: p.de, ate: p.ate }, 120000, 2); if (p.de + p.ate !== k) return; p.r = r; }
  catch (e) { if (p.de + p.ate !== k) return; p.erro = /ação desconhecida/.test(e.message) ? 'Falta publicar o Portal.gs novo no Google.' : e.message; }
  if (E.tela === 'plan') desenhar();
}
const num = (v, c) => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: c || 0 }), brCurto = d => d.slice(8) + '/' + d.slice(5, 7);
function telaPlan() {
  const p = E.tmp.plan || (E.tmp.plan = { q: 'hoje', de: diaLocal(0), ate: diaLocal(0) }), r = p.r;
  if (!r && !p.erro && !p.indo) { p.indo = true; setTimeout(() => buscarPlan().finally(() => { p.indo = false; }), 0); }
  const topo = `${mini('Planejamento', 'Números da obra', 'inicio')}
    <div class="abas" role="tablist">${Object.keys(PERIODOS).map(q => `<button role="tab" data-a="plan_q" data-q="${q}" aria-selected="${p.q === q}">${PERIODOS[q][0]}</button>`).join('')}</div>
    ${p.q === 'outro' ? `<div class="c"><div class="lado"><div class="campo"><label for="pd1">De</label><input id="pd1" type="date" value="${p.de}"></div><div class="campo"><label for="pd2">Até</label><input id="pd2" type="date" value="${p.ate}"></div></div><button class="btn s" data-a="plan_ver">Ver o período</button></div>` : ''}
    <button class="btn s" data-a="plan_rdos" style="margin-bottom:12px">${ic('lista')} Abrir os RDOs concluídos</button>`;
  if (p.erro) return `${topo}<div class="c vazio">${esc(p.erro)}</div><button class="btn p" data-a="plan_novo">Tentar de novo</button>`;
  if (!r) return `${topo}<div class="carregando">Somando os números…</div>`;
  const um = r.de === r.ate, M = r.m, media = x => x.dias ? num(x.pessoas / x.dias, 1) : '0';
  const card = (t, i, x, big, leg, lin) => `<div class="c pl"><div class="pl-t">${ic(i)}<b>${esc(t)}</b></div>${x.falta ? `<div class="vazio">${esc(x.falta)}</div>` : `<div class="pl-n"><strong>${big(x)}</strong><span>${esc(leg(x))}</span></div>${lin(x).filter(Boolean).map(l => `<div class="pl-l"><span>${esc(l[0])}</span><b>${esc(l[1])}</b></div>`).join('')}`}</div>`;
  const pd = (t, x) => card(t, 'gente', x, y => num(y.pds), y => um ? `PD(s) de ${num(y.encarregados)} encarregados na lista` : 'PDs entregues', y => [um ? ['Efetivo apontado', num(y.pessoas) + ' pessoas'] : ['Efetivo médio por dia com PD', media(y)], um ? null : ['Dias com PD', num(y.dias)],
    ...Object.keys(y.classes).sort().map(c => [CLASSE_NOME[c] || 'Sem classificação', `${num(y.classes[c].pds)} PD · ${num(y.classes[c].pessoas)} ${um ? 'pessoas' : 'pessoas-dia'}`]), ['Pessoas com hora extra', num(y.he)], ['Paralisações', num(y.paral)]]);
  const L = r.dias, c = (v, d) => v == null ? '–' : num(v, d);
  return `${topo}<p class="pl-as">${um ? brCurto(r.de) : brCurto(r.de) + ' a ' + brCurto(r.ate)} · números das ${esc(r.as)}</p>
    <div class="pls">${pd('Efetivo geral', M.geral)}${pd('Efetivo terceirizados', M.terc)}
    ${card('Presença externa (chamada)', 'lista', M.chamada, x => num(x.presentes), x => um ? 'presentes' : 'presenças', x => [['Faltas', num(x.faltas)], ['Empresas com chamada', num(x.empresas)], um ? null : ['Média por dia com chamada', x.dias ? num(x.presentes / x.dias, 1) : '0']])}
    ${card('Equipamentos', 'maq', M.equip, x => num(x.maquinas), x => 'máquinas apontadas', x => [um ? null : ['Apontamentos', num(x.apontamentos)], [um ? 'Falta apontar' : 'Dias de máquina sem apontar', num(x.falta_apontar)], ['Horas trabalhadas', num(x.horas, 1) + ' h'], ['Horas paradas', num(x.paradas, 1) + ' h']])}
    ${card('Abastecimento', 'comb', M.comb, x => num(Object.values(x.litros).reduce((a, b) => a + b, 0), 1), x => 'litros nas máquinas', x => [...Object.keys(x.litros).sort().map(t => [t, num(x.litros[t], 1) + ' L']), ['Máquinas abastecidas', num(x.maquinas)], ['Galão reserva (fora do total)', num(x.galao, 1) + ' L'], ['Sem horímetro', num(x.sem_horimetro)]])}
    ${card('Frota', 'frota', M.frota, x => num(x.ativas), x => 'máquinas na obra', x => [['Saídas', num(x.saidas)], ['Voltas', num(x.voltas)], ['Equipamentos novos', num(x.novos)], ['Esperando o ADMIN', num(x.pendentes)]])}
    ${card('Pluviometria', 'chuva', M.chuva, x => x.leituras ? num(x.mm, 1) : '–', x => x.leituras ? 'mm de chuva (média dos pluviômetros)' : 'sem leitura', x => [['Leituras feitas', num(x.leituras) + ' de ' + num(x.esperadas)], um ? null : ['Dias com chuva', num(x.dias_chuva)]])}
    ${card('RDOs concluídos', 'rdo', M.rdo, x => num(x.concluidos), x => um ? 'no dia' : 'no período', x => Object.keys(x.classes).sort().map(k => [CLASSE_NOME[k] || k, num(x.classes[k])]))}</div>
    ${!um && L.length ? `<div class="sec">Dia a dia</div><div class="c pl-r"><table class="pl-d"><thead><tr><th>Dia</th><th>PD geral</th><th>Efetivo</th><th>PD terc.</th><th>Efetivo terc.</th><th>Chamada</th><th>Chuva mm</th><th>RDO</th></tr></thead><tbody>${L.map(d => `<tr><td>${brCurto(d.data)}</td><td>${c(d.g)}</td><td>${c(d.g_p)}</td><td>${c(d.t)}</td><td>${c(d.t_p)}</td><td>${c(d.c)}</td><td>${c(d.mm, 1)}</td><td>${c(d.r)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <button class="btn s" data-a="plan_novo">Atualizar</button>`;
}
function semanaPassada() { const d = new Date(), f = x => new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), seg = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) - 7); return { de: f(seg), ate: f(new Date(seg.getFullYear(), seg.getMonth(), seg.getDate() + 6)) }; }
function lerSemana() { const de = val('sd'), ate = val('sa'); if (!de || !ate || ate < de) throw new Error('confira as datas'); E.tmp.sem = { de, ate }; aviso('Montando o relatório. Pode levar até 2 minutos…'); return { sessao: E.sessao, de, ate }; }
/* ADMIN: fila da frota no início (só conta; a tela é a do módulo) */
async function verFrota() {
  if (!ehAdmin() || !CONFIG.nuvens.EQUIPAMENTOS || navigator.onLine === false) return;
  try {
    const r = await fetch(CONFIG.nuvens.EQUIPAMENTOS, { method: 'POST', redirect: 'follow', credentials: 'omit', cache: 'no-store', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ acao: 'frota', sessao: E.sessao, versao_app: VERSAO }) }), j = await r.json();
    if (!j.ok) return; E.frota = { pend: j.movimentos.filter(m => m.situacao === 'PENDENTE').length, venc: j.fora.filter(f => f.volta_prevista && f.volta_prevista < j.hoje).length }; if (E.tela === 'inicio') desenhar();
  } catch (e) { /* só um aviso */ }
}

/* ------------------------------------------------------------------ Google */
function montarGoogle() {
  if (!CONFIG.google_client_id || !$('gbt')) return;
  const desenharBt = () => {
    try {
      google.accounts.id.initialize({ client_id: CONFIG.google_client_id, callback: g => acao(async () => entrou(await portal('entrar_google', { id_token: g.credential }))), auto_select: false, ux_mode: 'popup', use_fedcm_for_prompt: true });
      google.accounts.id.renderButton($('gbt'), { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'pt-BR', width: 300 });
    } catch (e) { /* sem GSI: fica só e-mail e senha */ }
  };
  if (window.google && google.accounts) { desenharBt(); return; }
  if (document.getElementById('gsi')) return;
  const s = document.createElement('script'); s.id = 'gsi'; s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => { if ($('gbt')) desenharBt(); };
  document.head.appendChild(s);
}

/* ------------------------------------------------------------------ tema */
function temaEscuro() { const t = localStorage.getItem('obra1312.tema'); return t ? t === 'escuro' : matchMedia('(prefers-color-scheme: dark)').matches; }
function aplicarTema() { const t = localStorage.getItem('obra1312.tema'); document.documentElement.classList.toggle('escuro', t === 'escuro'); document.documentElement.classList.toggle('claro', t === 'claro'); }

/* ------------------------------------------------------------------ ações */
const A = {
  ir: el => { fecharFolha(); if (el.dataset.t === 'config') E.tmp.cfg = null; if (el.dataset.t === 'log') E.tmp.log = null; if (el.dataset.t === 'adm' && E.tela === 'inicio') E.adm = null; ir(el.dataset.t); },
  entrar_senha: () => acao(async () => {
    const email = val('em'), senha = $('se').value;
    if (!email || !senha) throw new Error('preencha e-mail e senha');
    const r = await portal('entrar_senha', { email, senha }); $('se').value = ''; entrou(r);
  }),
  cadastro_iniciar: () => acao(async () => {
    const d = { nome: val('cn'), empresa: val('ce'), funcao: val('cf'), email: val('cm'), senha: $('cs').value };
    if (!d.nome || !d.empresa || !d.funcao || !d.email || !d.senha) throw new Error('preencha todos os campos');
    senhaOk(d.senha);
    if (d.senha !== $('cs2').value) throw new Error('as duas senhas não são iguais');
    const r = await portal('cadastro_iniciar', d);
    ir('codigo', { email: d.email, msg: r.msg, pedido: r.pedido });
  }),
  cadastro_confirmar: () => acao(async () => {
    const codigo = val('cc'); if (!/^\d{6}$/.test(codigo)) throw new Error('o código tem 6 números');
    entrou(await portal('cadastro_confirmar', { email: E.tmp.email, codigo, pedido: E.tmp.pedido }));
  }),
  pedido_google: () => acao(async () => {
    const d = { pre: E.tmp.pre, nome: val('gn'), empresa: val('ge'), funcao: val('gf') };
    if (!d.nome || !d.empresa || !d.funcao) throw new Error('preencha todos os campos');
    entrou(await portal('pedido_google', d));
  }),
  esqueci: () => acao(async () => {
    const email = val('xe'); if (!email) throw new Error('escreva o e-mail');
    const r = await portal('esqueci', { email }); ir('redefinir', { email, msg: r.msg });
  }),
  redefinir: () => acao(async () => {
    const codigo = val('rc'), senha = $('rs').value;
    if (!/^\d{6}$/.test(codigo)) throw new Error('o código tem 6 números');
    senhaOk(senha);
    if (senha !== $('rs2').value) throw new Error('as duas senhas não são iguais');
    const r = await portal('redefinir', { email: E.tmp.email, codigo, senha }); aviso(r.msg); ir('entrar');
  }),
  plan_q: el => { const p = E.tmp.plan; p.q = el.dataset.q; [p.de, p.ate] = PERIODOS[p.q][1](); if (p.q === 'outro') desenhar(); else buscarPlan(); },
  plan_ver: () => { const de = val('pd1'), ate = val('pd2'); if (!de || !ate || ate < de) { aviso('Confira as datas.', true); return; } if ((Date.parse(ate) - Date.parse(de)) / 864e5 > 61) { aviso('No máximo 62 dias.', true); return; } Object.assign(E.tmp.plan, { de, ate }); buscarPlan(); },
  plan_novo: () => buscarPlan(),
  plan_rdos: () => { sessionStorage.setItem('obra1312.plan', '1'); location.replace('m/rdo/index.html#feitos'); },
  modulo: el => { const m = MOD[el.dataset.m]; if (m.tela) { E.tmp.plan = null; ir(m.tela); return; } if (!CONFIG.nuvens[m.n]) { aviso('A nuvem de ' + m.t + ' ainda não foi ligada.', true); return; } location.replace('m/' + m.u + '/index.html' + (m.h || '')); },
  sem_pdf: () => acao(async () => {
    const r = await portal('adm_relatorio_semanal', lerSemana(), 330000, 1), b = Uint8Array.from(atob(r.pdf), c => c.charCodeAt(0)), arq = new File([b], r.nome, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [arq] }) && /Android|iPhone|iPad/.test(navigator.userAgent)) { try { await navigator.share({ files: [arq] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(arq); a.download = r.nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); aviso(r.avisos ? 'PDF pronto. ' + r.avisos : 'PDF pronto.');
  }),
  sem_mail: () => acao(async () => { const r = await portal('adm_relatorio_semanal', Object.assign(lerSemana(), { enviar: true }), 330000, 1); aviso('Enviado para ' + r.enviados + ' e-mail(s).' + (r.avisos ? ' ' + r.avisos : '')); }),
  reconectar: () => acao(conferirSessao),
  sair: () => acao(async () => { const nf = Object.keys(MOD).reduce((s, m) => s + naFila(m), 0); if (nf && !confirm(`Ainda há ${nf} lançamento(s) sem enviar. Eles ficam guardados neste aparelho e só sobem quando você entrar de novo aqui. Sair?`)) return; if (!navigator.onLine && !confirm('Você está sem internet. Se sair agora, só consegue entrar de novo com internet. Sair mesmo assim?')) return; const s = E.sessao; limparLocal(); portal('sair', { sessao: s }, 8000, 1).catch(() => { /* sem internet: já saiu deste aparelho */ }); try { google.accounts.id.disableAutoSelect(); } catch (e) { /* sem GSI */ } E.tmp = {}; ir('entrar'); }),
  tema: () => { localStorage.setItem('obra1312.tema', temaEscuro() ? 'claro' : 'escuro'); aplicarTema(); desenhar(); },
  aba: el => { E.aba = el.dataset.s; desenhar(); },
  pessoa: el => abrirPessoa(el.dataset.e),
  fechar: () => fecharFolha(),
  chip: el => {
    const ed = E.tmp.ed, g = el.dataset.g, v = el.dataset.v;
    if (g === 'perfil') ed.perfil = v;
    else { const i = ed[g].indexOf(v); if (i >= 0) ed[g].splice(i, 1); else ed[g].push(v); }
    desenharFolha();
  },
  liberar: () => acao(async () => {
    const ed = E.tmp.ed;
    if (!ed.modulos.length) throw new Error('escolha pelo menos 1 módulo');
    await portal('adm_liberar', { sessao: E.sessao, email: ed.email, perfil: ed.perfil, modulos: ed.modulos, classes: ed.classes });
    fecharFolha(); aviso('Acesso salvo. A pessoa precisa entrar de novo para ver a mudança.'); E.adm = null; desenhar();
  }),
  recusar: () => acao(async () => { if (!confirm('Recusar este pedido?')) return; await portal('adm_recusar', { sessao: E.sessao, email: E.tmp.ed.email }); fecharFolha(); aviso('Pedido recusado.'); E.adm = null; desenhar(); }),
  desativar: () => acao(async () => { if (!confirm('Desativar? A pessoa perde o acesso na hora.')) return; await portal('adm_desativar', { sessao: E.sessao, email: E.tmp.ed.email }); fecharFolha(); aviso('Desativado.'); E.adm = null; desenhar(); }),
  reativar: () => acao(async () => { await portal('adm_reativar', { sessao: E.sessao, email: E.tmp.ed.email }); fecharFolha(); aviso('Reativado.'); E.adm = null; desenhar(); }),
  cfg_tg: el => { E.tmp.cfg[el.dataset.k] = !E.tmp.cfg[el.dataset.k]; desenhar(); },
  cfg_add: () => {
    const m = val('nm').toLowerCase();
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(m)) { aviso('e-mail inválido', true); return; }
    if (E.tmp.cfg.relatorio_emails.indexOf(m) < 0) E.tmp.cfg.relatorio_emails.push(m);
    desenhar(); aviso('Adicionado. Toque em “Salvar configurações”.');
  },
  cfg_rm: el => { E.tmp.cfg.relatorio_emails.splice(Number(el.dataset.i), 1); desenhar(); },
  cfg_salvar: () => acao(async () => {
    const m = val('nm').toLowerCase();   // digitou e não tocou em Adicionar: entra junto
    if (m) { if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(m)) throw new Error('o e-mail digitado é inválido'); if (E.tmp.cfg.relatorio_emails.indexOf(m) < 0) E.tmp.cfg.relatorio_emails.push(m); }
    const r = await portal('adm_config_salvar', Object.assign({ sessao: E.sessao }, E.tmp.cfg)); E.tmp.cfg = r.config; desenhar(); aviso('Configurações salvas.'); }),
  cfg_teste: () => acao(async () => { const r = await portal('adm_teste_relatorio', { sessao: E.sessao }); aviso('Teste enviado para ' + r.enviados + ' e-mail(s).'); }),
};
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-a]'); if (!el || el.disabled) return;
  if (el.id === 'folha' && ev.target !== el) return;
  const f = A[el.dataset.a]; if (f) { ev.preventDefault(); f(el); }
});
document.addEventListener('click', ev => { if (ev.target.id === 'folha') fecharFolha(); });
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') fecharFolha();
  if (ev.key === 'Enter' && ev.target.id === 'nm') { ev.preventDefault(); A.cfg_add(); return; }
  if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { const b = document.querySelector('#tela .btn.p'); if (b) b.click(); }
});

/* ------------------------------------------------------------------ início */
(async function iniciar() {
  aplicarTema();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { /* sem cache offline */ });
  if (!CONFIG.portal_url) { ir('sem_config'); return; }
  const l = lerLocal();
  const reentrar = sessionStorage.getItem('obra1312.reentrar'); sessionStorage.removeItem('obra1312.reentrar');
  if (!l || (reentrar && navigator.onLine)) { ir('entrar'); if (reentrar) aviso('Entre de novo. O que você fez está guardado.'); return; }
  sessionStorage.removeItem('obra1312.voltar');
  E.sessao = l.sessao; E.usuario = l.usuario; E.semNet = !navigator.onLine; ir(voltaPlan() ? 'plan' : 'inicio');   // abre na hora, sem esperar a internet
  conferirSessao();
})();
/* confere no portal se o acesso ainda vale (desativado, mudou ou venceu = volta para entrar). Sem internet, segue com o acesso salvo. */
async function conferirSessao() {
  if (!E.usuario) return;
  const s = E.sessao;
  try {
    const r = await portal('sessao', { sessao: s }, 15000, 3); if (E.sessao !== s) return;
    E.usuario = r.usuario; E.semNet = false; gravarLocal();
    if (ehAdmin()) { verFrota(); await carregarAdm(); }
  } catch (e) { if (e.codigo === 'sessao' || E.sessao !== s) return; E.semNet = true; }
  if (E.tela === 'inicio') desenhar();
}
window.addEventListener('online', conferirSessao);
window.addEventListener('offline', () => { E.semNet = true; if (E.tela === 'inicio') desenhar(); });
