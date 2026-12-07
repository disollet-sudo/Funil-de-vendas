// Puxar novos prospects da base para "A chamar"
const Puxar = {
  UFS: ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'],
  ultimo: null, // lembra os filtros usados

  abrir() {
    const s = Auth.sessao();
    const ufs = s.perfil !== 'admin' && s.ufs && s.ufs.length ? s.ufs : this.UFS;
    const u = this.ultimo || {};
    const ufIni = u.uf || (s.ufs && s.ufs[0]) || 'RS';
    Janela.abrir(`
      <h2>Puxar prospects</h2>
      <p style="color:var(--cinza);margin-top:0">Traz empresas da base para a coluna “A chamar”. Quem já é cliente ou já está no quadro fica de fora.</p>
      <div class="linha">
        <div class="campo" style="flex:0 0 90px">Estado
          <select id="px-uf">${ufs.map(x => `<option ${x === ufIni ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="campo" style="flex:1">Cidade (opcional)
          <input id="px-cidade" list="px-cidades" placeholder="Todas" value="${U.esc(u.cidade || '')}"><datalist id="px-cidades"></datalist></div>
      </div>
      <div class="campo">Segmento (opcional)<select id="px-seg"><option value="">Todos</option></select></div>
      <div class="linha">
        <div class="campo" style="flex:0 0 110px">Quantos<input id="px-qtd" type="number" min="1" max="50" value="${u.qtd || 20}"></div>
        <label class="chave" style="margin-top:8px"><input type="checkbox" id="px-cel" ${u.soCelular === false ? '' : 'checked'}> só quem tem celular (WhatsApp)</label>
      </div>
      <p id="px-info" style="color:var(--cinza);font-size:13px"></p>
      <button class="btn primario" id="px-ok">Puxar</button>
    `);
    const el = Janela.el;
    el('px-uf').onchange = () => this.carregarFiltros(el('px-uf').value);
    el('px-ok').onclick = () => this.puxar();
    this.carregarFiltros(ufIni, u.segmento);
  },

  async carregarFiltros(uf, segSel) {
    const info = Janela.el('px-info');
    info.textContent = 'Carregando cidades e segmentos de ' + uf + '... (a primeira vez demora um pouco)';
    const r = await Api.chamar('filtros', { uf: uf });
    if (!Janela.el('px-info')) return;
    if (!r.ok) { info.textContent = r.erro; return; }
    Janela.el('px-cidades').innerHTML = r.cidades.map(c => `<option value="${U.esc(c.nome)}">${c.qtd}</option>`).join('');
    Janela.el('px-seg').innerHTML = '<option value="">Todos</option>' +
      r.segmentos.map(s => `<option value="${U.esc(s.nome)}" ${s.nome === segSel ? 'selected' : ''}>${U.esc(s.nome)} (${s.qtd})</option>`).join('');
    info.textContent = r.total.toLocaleString('pt-BR') + ' empresas na base de ' + uf + '.';
  },

  async puxar() {
    const el = Janela.el;
    const dados = {
      uf: el('px-uf').value, cidade: el('px-cidade').value.trim(), segmento: el('px-seg').value,
      qtd: +el('px-qtd').value || 20, soCelular: el('px-cel').checked
    };
    this.ultimo = dados;
    const r = await Api.chamar('puxar', dados);
    if (!r.ok) return U.aviso(r.erro, true);
    if (!r.qtd) {
      el('px-info').textContent = 'Nenhum prospect novo com esses filtros. Tente outra cidade ou segmento.';
      return;
    }
    Janela.fechar();
    U.aviso(r.qtd + ' prospects adicionados. Ainda restam ' + r.restam.toLocaleString('pt-BR') + ' com esses filtros.');
    Quadro.carregar();
  }
};
