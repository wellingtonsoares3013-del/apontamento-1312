/* FOTOS DO RDO: prepara (galeria ou câmera), junta em PDF e manda para o WhatsApp. Sem tela aqui. */
'use strict';
const Fotos = (() => {
  const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  /* reduz para 1600 px (boa para ver detalhe, leve para o sinal da obra) */
  async function preparar(arq) {
    const url = URL.createObjectURL(arq);
    try {
      const img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = url; });
      let lado = 1600, q = 0.82, b64 = '';
      for (let t = 0; t < 7; t++) {
        const e = Math.min(1, lado / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * e)); c.height = Math.max(1, Math.round(img.height * e));
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        b64 = c.toDataURL('image/jpeg', q).split(',')[1]; if (b64.length * .75 <= 700 * 1024) break; lado = Math.round(lado * .85); q = Math.max(.5, q - .07);
      }
      return b64;
    } finally { URL.revokeObjectURL(url); }
  }
  /* largura e altura, lidas do próprio JPG */
  function tamanho(b) {
    for (let i = 2; i < b.length - 9;) { if (b[i] !== 0xFF) { i++; continue; } const m = b[i + 1]; if (m === 0xFF) { i++; continue; }
      if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m)) return { h: b[i + 5] << 8 | b[i + 6], w: b[i + 7] << 8 | b[i + 8] };
      i += 2 + (b[i + 2] << 8 | b[i + 3]); }
    return { w: 4, h: 3 };
  }
  /* junta as fotos da mesma frente, na ordem das frentes do RDO; as sem frente ficam no fim. A foto é { b64, frente } */
  const porFrente = (lista, ordem) => { const o = [...new Set([...(ordem || []), ...lista.map(x => x.frente).filter(Boolean)])], p = x => x.frente ? o.indexOf(x.frente) : 1e6; return lista.map((x, i) => [x, i]).sort((a, b) => p(a[0]) - p(b[0]) || a[1] - b[1]).map(a => a[0]); };
  /* PDF A4 com 2 fotos por folha. As fotos entram como estão (sem perder qualidade) */
  function pdf(lista, titulo) {
    const enc = new TextEncoder(), partes = [], pos = []; let n = 0;
    const poe = x => { const b = typeof x === 'string' ? enc.encode(x) : x; partes.push(b); n += b.length; };
    const obj = (i, fn) => { pos[i] = n; poe(i + ' 0 obj\n'); fn(); poe('\nendobj\n'); };
    const tx = s => [...String(s).replace(/[–—]/g, '-')].map(c => { const k = c.charCodeAt(0); return k > 255 ? '?' : k > 126 || '()\\'.includes(c) ? '\\' + k.toString(8).padStart(3, '0') : c; }).join('');
    const F = lista.map(x => { const b = bytes(x.b64); return Object.assign({ b, fr: x.frente || '' }, tamanho(b)); }), P = Math.ceil(F.length / 2), pg = i => 4 + i * 2, im = i => 4 + P * 2 + i;
    poe('%PDF-1.4\n%'); poe(new Uint8Array([226, 227, 207, 211, 10]));
    obj(1, () => poe('<</Type/Catalog/Pages 2 0 R>>'));
    obj(2, () => poe(`<</Type/Pages/Count ${P}/Kids[${Array.from({ length: P }, (_, i) => pg(i) + ' 0 R').join(' ')}]>>`));
    obj(3, () => poe('<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>'));
    for (let i = 0; i < P; i++) {
      const L = F.slice(i * 2, i * 2 + 2); let c = `BT /F1 12 Tf 36 806 Td (${tx(titulo)}) Tj ET\n`;
      L.forEach((f, j) => { const H = L.length === 1 ? 730 : 355, topo = 794 - j * 378, e = Math.min(523 / f.w, H / f.h), w = f.w * e, h = f.h * e;
        c += `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${((595 - w) / 2).toFixed(2)} ${(topo - h).toFixed(2)} cm /I${j} Do Q\nBT /F1 9 Tf 36 ${(topo - h - 11).toFixed(2)} Td (Foto ${i * 2 + j + 1} de ${F.length}${f.fr ? tx(' - ' + f.fr.slice(0, 80)) : ''}) Tj ET\n`; });
      obj(pg(i), () => poe(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents ${pg(i) + 1} 0 R/Resources<</Font<</F1 3 0 R>>/XObject<<${L.map((_, j) => `/I${j} ${im(i * 2 + j)} 0 R`).join('')}>>>>>>`));
      obj(pg(i) + 1, () => poe(`<</Length ${enc.encode(c).length}>>stream\n${c}\nendstream`));
    }
    F.forEach((f, i) => obj(im(i), () => { poe(`<</Type/XObject/Subtype/Image/Width ${f.w}/Height ${f.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${f.b.length}>>stream\n`); poe(f.b); poe('\nendstream'); }));
    const x = n; poe(`xref\n0 ${pos.length}\n0000000000 65535 f \n${pos.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${pos.length}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
    return new Blob(partes, { type: 'application/pdf' });
  }
  const base = (classe, data) => 'RDO_' + RDOtxt.nome(classe).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-') + '_' + data.split('-').reverse().join('-');
  const limpa = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  const arquivos = (tipo, lista, classe, data) => { const n = base(classe, data);
    return tipo === 'pdf' ? [new File([pdf(lista, 'RDO ' + RDOtxt.nome(classe) + ' - ' + data.split('-').reverse().join('/') + ' - ETE Parque Novo Mundo')], n + '_fotos.pdf', { type: 'application/pdf' })]
      : lista.map((x, i) => new File([bytes(x.b64)], `${n}_foto${String(i + 1).padStart(2, '0')}${x.frente ? '_' + limpa(x.frente) : ''}.jpg`, { type: 'image/jpeg' })); };
  /* abre o "compartilhar" do aparelho com os arquivos; se ele não aceita arquivo, baixa. Volta: 'foi', 'baixou' ou '' (cancelou) */
  async function mandar(tipo, lista, classe, data) {
    return Entregar(arquivos(tipo, lista, classe, data), { pc: true });
  }
  /* botões iguais no RDO e no arquivo de concluídos */
  const botoes = () => '<div class="dupla"><button class="bt prim" data-mf="pdf">Fotos em arquivo (PDF)</button><button class="bt" data-mf="jpg">Fotos como imagem</button></div><p class="mini">Escolha o WhatsApp na tela que abrir. O PDF chega como documento, sem o WhatsApp piorar as fotos.</p>';
  const ligar = (el, lista, classe, data) => el.querySelectorAll('[data-mf]').forEach(b => { b.onclick = async () => { b.disabled = true;
    try { if (await mandar(b.dataset.mf, lista(), classe, data) === 'baixou') aviso('Arquivo baixado. No WhatsApp, use o clipe › Documento.', 6000); } catch (e) { aviso('Não consegui montar o arquivo das fotos.'); } b.disabled = false; }; });
  return { preparar, porFrente, pdf, mandar, arquivos, botoes, ligar };
})();
