/* Entrega de arquivos: abre o "compartilhar" do aparelho ou baixa. Volta: 'foi', 'baixou' ou '' (cancelou).
   O navegador só deixa compartilhar logo depois de um toque. Se o arquivo demorou para ficar pronto (veio da nuvem),
   aparece um aviso "Arquivo pronto" e o toque nele abre o compartilhar. No computador baixa direto (a não ser com pc: true). */
'use strict';
const Entregar = (() => {
  const celular = () => /Android|iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  function baixar(arqs) {
    arqs.forEach((f, i) => setTimeout(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }, i * 350));
    return 'baixou';
  }
  function painel(arqs) {
    return new Promise(fim => {
      const velho = document.getElementById('entregar'); if (velho) velho.fechar();
      const v = document.createElement('div'), c = document.createElement('div'); v.id = 'entregar'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Arquivo pronto');
      v.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px';
      c.style.cssText = 'background:#fff;color:#1B1D20;border-radius:20px;padding:20px;width:100%;max-width:380px;box-sizing:border-box';
      const t = document.createElement('b'), n = document.createElement('p'); t.textContent = arqs.length > 1 ? arqs.length + ' arquivos prontos' : 'Arquivo pronto'; t.style.fontSize = '18px'; n.textContent = arqs.length > 1 ? 'Toque para enviar.' : arqs[0].name; n.style.cssText = 'font-size:14px;margin:6px 0 16px;overflow-wrap:anywhere;color:#55585E';
      const sai = r => { v.remove(); fim(r); }; v.fechar = () => sai('');
      const bt = (nome, css, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = nome; b.style.cssText = 'display:block;width:100%;min-height:50px;border-radius:14px;font:inherit;font-weight:700;font-size:15.5px;margin-top:10px;cursor:pointer;' + css; b.onclick = fn; return b; };
      c.append(t, n,
        bt('Enviar (WhatsApp, e-mail…)', 'background:#F5B700;color:#1B1D20;border:0', async () => { try { await navigator.share({ files: arqs }); sai('foi'); } catch (e) { if (e.name !== 'AbortError') sai(baixar(arqs)); } }),
        bt('Baixar', 'background:#fff;color:#1B1D20;border:1.5px solid #C9C7C0', () => sai(baixar(arqs))),
        bt('Fechar', 'background:none;color:#55585E;border:0', () => sai('')));
      v.append(c); document.body.append(v); c.querySelector('button').focus();
    });
  }
  return async function (arqs, o = {}) {
    let pode = false; try { pode = (o.pc || celular()) && !!(navigator.canShare && navigator.canShare({ files: arqs })); } catch (e) { /* não aceita arquivo */ }
    if (!pode) return baixar(arqs);
    try { await navigator.share({ files: arqs }); return 'foi'; }
    catch (e) { return e.name === 'AbortError' ? '' : e.name === 'NotAllowedError' ? painel(arqs) : baixar(arqs); }
  };
})();
