// Monta o kanban na tela
const Quadro = {
  cartoes: [],
  hoje: U.hoje(),
  MAX_FINAL: 50, // cartões mostrados em Pedido/Repre e Descartado
  CORES: {
    chamar: '#1f3b57', contato: '#5b7fa6', conversando: '#e9a825',
    interessado: '#b08d57', orcamento: '#7a5cc2', ganho: '#2f9e62', descartado: '#9aa1ab'
  },

  async carregar() {
    const dados = {};
    const sel = document.getElementById('ver-quem');
    if (Auth.ehAdmin() && sel.value) dados.ver = sel.value;
    const r = await Api.chamar('quadro', dados);
    if (!r.ok) { U.aviso(r.erro || 'Erro ao carregar.', true); return; }
    this.cartoes = r.cartoes;
    this.hoje = r.hoje || U.hoje();
    this.desenhar();
  },

  // Situação do próximo contato: 'atrasado', 'hoje' ou ''
  prazo(c) {
    if (!c.proximo || c.etapa === 'ganho' || c.etapa === 'descartado') return '';
    if (c.proximo < this.hoje) return 'atrasado';
    if (c.proximo === this.hoje) return 'hoje';
    return '';
  },

  filtrados() {
    const busca = U.normal(document.getElementById('busca').value);
    const soHoje = document.getElementById('so-hoje').checked;
    return this.cartoes.filter(c => {
      if (busca && U.normal(c.nome + ' ' + c.razao + ' ' + c.cidade + ' ' + c.cnpj).indexOf(busca) < 0) return false;
      if (soHoje && c.etapa !== 'chamar' && !this.prazo(c)) return false;
      return true;
    });
  },

  ordenar(lista) {
    const peso = c => ({ atrasado: 0, hoje: 1 }[this.prazo(c)] ?? 2);
    return lista.sort((a, b) =>
      peso(a) - peso(b) ||
      (a.proximo || '9999').localeCompare(b.proximo || '9999') ||
      (b.atualizado || '').localeCompare(a.atualizado || ''));
  },

  desenhar() {
    const etapas = Auth.sessao().etapas;
    const lista = this.filtrados();
    const q = document.getElementById('quadro');
    q.innerHTML = etapas.map(e => {
      const daEtapa = this.ordenar(lista.filter(c => c.etapa === e.id));
      const final = e.id === 'ganho' || e.id === 'descartado';
      const mostrar = final ? daEtapa.slice(0, this.MAX_FINAL) : daEtapa;
      return `<section class="coluna" data-etapa="${e.id}" style="--cor:${this.CORES[e.id]}">
        <div class="col-topo"><span>${U.esc(e.nome)}</span><span class="qtd">${daEtapa.length}</span></div>
        <div class="col-cartoes">
          ${mostrar.map(c => this.htmlCartao(c)).join('')}
          ${daEtapa.length > mostrar.length ? `<div class="col-mais">mostrando ${mostrar.length} de ${daEtapa.length}</div>` : ''}
          ${!daEtapa.length && e.id === 'chamar' ? '<div class="col-mais">Vazio. Use “+ Puxar prospects”.</div>' : ''}
        </div></section>`;
    }).join('');
    this.resumo();
    this.ligarArrastar();
  },

  htmlCartao(c) {
    const pz = this.prazo(c);
    const max = Auth.sessao().maxTentativas || 3;
    const etqs = [];
    if (pz === 'atrasado') etqs.push(`<span class="etq vermelho">atrasado ${U.dataBR(c.proximo)}</span>`);
    else if (pz === 'hoje') etqs.push('<span class="etq amarelo">hoje</span>');
    else if (c.proximo) etqs.push(`<span class="etq cinza">${U.dataBR(c.proximo)}</span>`);
    if (c.etapa === 'orcamento' && c.valorOrcamento) etqs.push(`<span class="etq roxo">${U.brl(c.valorOrcamento)}</span>`);
    if (c.etapa === 'ganho' && c.valorPedido) etqs.push(`<span class="etq verde">${U.brl(c.valorPedido)}</span>`);
    if (c.tentativas) etqs.push(`<span class="etq ${c.tentativas >= max ? 'vermelho' : 'cinza'}">${c.tentativas}x</span>`);
    if (c.motivo && c.etapa === 'descartado') etqs.push(`<span class="etq cinza">${U.esc(c.motivo)}</span>`);
    if (Auth.ehAdmin()) etqs.push(`<span class="etq">${U.esc(c.responsavel || 'sem dono')}</span>`);
    const zap = c.whatsapp ? `<a class="mini zap" target="_blank" rel="noopener" href="${U.zapLink(c.whatsapp, c.etapa === 'chamar')}" data-parar>WhatsApp</a>` : '';
    const tel = !c.whatsapp && c.telefone ? `<a class="mini" href="${U.telLink(c.telefone)}" data-parar>Ligar</a>` : '';
    return `<article class="cartao ${pz}" draggable="true" data-cnpj="${U.esc(c.cnpj)}">
      <div class="nome">${U.esc(c.nome)}</div>
      <div class="sub">${U.esc(c.cidade)}${c.uf ? ' - ' + U.esc(c.uf) : ''}</div>
      ${c.segmento ? `<div class="sub">${U.esc(c.segmento)}</div>` : ''}
      <div class="rodape"><div class="linha">${etqs.join('')}</div><div class="acoes">${zap}${tel}</div></div>
    </article>`;
  },

  resumo() {
    const ativos = this.cartoes.filter(c => c.etapa !== 'ganho' && c.etapa !== 'descartado');
    const atr = ativos.filter(c => this.prazo(c) === 'atrasado').length;
    const hj = ativos.filter(c => this.prazo(c) === 'hoje').length;
    const fila = this.cartoes.filter(c => c.etapa === 'chamar').length;
    const orc = this.cartoes.filter(c => c.etapa === 'orcamento').reduce((s, c) => s + (c.valorOrcamento || 0), 0);
    document.getElementById('resumo').innerHTML =
      `<span>A chamar: <b>${fila}</b></span>` +
      `<span class="r-hoje">Retornar hoje: <b>${hj}</b></span>` +
      `<span class="r-atraso">Atrasados: <b>${atr}</b></span>` +
      `<span>Em andamento: <b>${ativos.length - fila}</b></span>` +
      `<span>Orçamentos abertos: <b>${U.brl(orc)}</b></span>`;
  },

  achar(cnpj) { return this.cartoes.find(c => c.cnpj === cnpj); },

  // Troca o cartão alterado sem recarregar tudo
  atualizarCartao(novo) {
    const i = this.cartoes.findIndex(c => c.cnpj === novo.cnpj);
    if (i >= 0) this.cartoes[i] = novo; else this.cartoes.push(novo);
    this.desenhar();
  },

  // Arrastar e soltar (computador). No celular, use os botões dentro do cartão.
  ligarArrastar() {
    document.querySelectorAll('.cartao').forEach(el => {
      el.addEventListener('dragstart', ev => { ev.dataTransfer.setData('text/plain', el.dataset.cnpj); });
    });
    document.querySelectorAll('.coluna').forEach(col => {
      col.addEventListener('dragover', ev => { ev.preventDefault(); col.classList.add('alvo'); });
      col.addEventListener('dragleave', () => col.classList.remove('alvo'));
      col.addEventListener('drop', ev => {
        ev.preventDefault(); col.classList.remove('alvo');
        const c = this.achar(ev.dataTransfer.getData('text/plain'));
        if (c && c.etapa !== col.dataset.etapa) Cartao.mover(c, col.dataset.etapa);
      });
    });
  }
};
