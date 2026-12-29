/* CORRIGIR (só ADMIN): passa um lançamento já gravado para outro dia ou outra máquina, ou apaga. Mexe direto na planilha, com internet.
   O conteúdo (horas, litros, situação…) continua sendo corrigido na própria tela, tocando em Gravar. O que saiu fica na aba CORRECOES. */
'use strict';
const Corrigir = (() => {
  let ocupado = false;
  const html = (oque, r, eq) => {
    if (E.usuario?.perfil !== 'ADMIN') return '';
    const comb = oque === 'COMB', hor = !comb && eq.hoje && eq.hoje.horimetro !== '' && eq.hoje.horimetro != null ? eq.hoje.horimetro : '';
    const L = E.dados.equipamentos.slice().sort((a, b) => a.id.localeCompare(b.id, 'pt', { numeric: true }));
    return `<details class="card" id="corr" style="margin-top:14px"><summary>Dia ou máquina errada? Corrigir (ADMIN)</summary>
      <label class="campo" for="coDia">Dia certo</label><input type="date" id="coDia" value="${r.data}" max="${hojeISO()}">
      ${eq.galao ? '' : `<label class="campo" for="coId">Máquina certa</label><select id="coId">${L.map(x => `<option value="${esc(x.id)}" ${x.id === r.id ? 'selected' : ''}>${esc(x.id)} · ${esc(x.maquina)}${x.placa ? ' · ' + esc(x.placa) : ''}</option>`).join('')}</select>`}
      ${hor !== '' ? `<label class="mini" style="display:block;margin-top:8px"><input type="checkbox" id="coHor" style="width:auto;min-height:0"> Levar também o horímetro lido neste dia (${esc(String(hor).replace('.', ','))})</label>` : ''}
      <button class="bt grande" id="coMuda" style="margin-top:10px">Passar para o dia ou a máquina certa</button>
      <button class="bt grande perigo" id="coApaga" style="margin-top:8px">Apagar este lançamento</button>
      <p class="mini">${comb ? 'Muda só o abastecimento.' : 'Leva situação, horas, operador, parte diária e foto. O abastecimento é corrigido na tela dele.'}</p></details>`;
  };
  function ligar(oque, r, eq, mudou) {
    if (!$('#corr')) return;
    const vai = async apagar => {
      if (ocupado) return;
      if (mudou()) { aviso('Você mexeu neste lançamento: grave primeiro, depois corrija o dia ou a máquina.', 5000); return; }
      const para_data = $('#coDia').value, para_id = $('#coId') ? $('#coId').value : r.id, levar = !!($('#coHor') && $('#coHor').checked), nome = oque === 'COMB' ? 'o abastecimento' : 'o apontamento';
      if (!apagar && (!para_data || para_data > hojeISO())) { aviso('Escolha um dia até hoje.', 3000); return; }
      if (!apagar && para_data === r.data && para_id === r.id) { aviso('Escolha outro dia ou outra máquina.', 3000); return; }
      if (!confirm(apagar ? `Apagar ${nome} de ${r.id} em ${br(r.data)}?\n\nSai da planilha. Uma cópia fica na aba CORRECOES.`
        : `Passar ${nome}\n\nde ${r.id} em ${br(r.data)}\npara ${para_id} em ${br(para_data)}?\n\nMuda direto na planilha.`)) return;
      const atual = oque === 'COMB' ? eq.comb_dia : eq.hoje; ocupado = true; document.querySelectorAll('#coMuda,#coApaga').forEach(b => { b.disabled = true; });
      try {
        await nuvem('corrigir', { sessao: sessao(), oque, data: r.data, id: r.id, visto: (atual && atual.rid) || '', apagar, para_data, para_id, levar_horimetro: levar }, 90000);
        const dias = [r.data, para_data]; for (const d of dias) await BD.apagar('dados', d);
        if (oque === 'COMB') { tirarRascunho('ab', r); E.ab = null; } else { tirarRascunho('ap', r); E.ap = null; }
        if (!apagar) E.data = para_data;
        E.dados = null; ir(oque === 'COMB' ? 'abast' : 'hoje'); aviso(apagar ? 'Apagado da planilha.' : `Agora está em ${br(para_data)}, ${para_id}.`, 4000); buscarDados();
      } catch (e) {
        aviso(e.message === 'ação desconhecida' ? 'Atualize a nuvem de Equipamentos para poder corrigir (Nova versão no Apps Script).' : 'Não corrigiu: ' + e.message, 6000);
        document.querySelectorAll('#coMuda,#coApaga').forEach(b => { b.disabled = false; });
      } finally { ocupado = false; }
    };
    $('#coMuda').onclick = () => vai(false); $('#coApaga').onclick = () => vai(true);
  }
  return { html, ligar };
})();
