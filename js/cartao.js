// Janela de detalhes do cartão e ações (mover, tentativa, observação)
const Cartao = {
  MOTIVOS_DESCARTE: ['Sem interesse', 'Não tem loja', 'Fora do perfil', 'Número errado', 'Não atende / não responde', 'Já compra de outro fornecedor', 'Outro'],

  async abrir(cnpj) {
    const c = Quadro.achar(cnpj);
    if (!c) return;
    const etapas = Auth.sessao().etapas;
    const max = Auth.sessao().maxTentativas || 3;
    const final = c.etapa === 'ganho' || c.etapa === 'descartado';
    const ehAdmin = Auth.ehAdmin();
    const usuarios = Auth.sessao().usuarios || [];

    Janela.abrir(`
      <h2>${U.esc(c.nome)}</h2>
      <div class="sub" style="color:var(--cinza)">${U.esc(c.cidade)} - ${U.esc(c.uf)} · ${U.esc(c.segmento)}</div>

      <div class="linha" style="margin-top:14px">
        ${c.whatsapp ? `<a class="btn zap" target="_blank" rel="noopener" href="${U.zapLink(c.whatsapp, c.etapa === 'chamar')}">Abrir WhatsApp</a>` : ''}
        ${c.telefone ? `<a class="btn" href="${U.telLink(c.telefone)}">Ligar</a>` : ''}
        ${!final ? `<button class="btn" id="ct-tentativa">Chamei, sem resposta</button>` : ''}
      </div>
      ${c.tentativas >= max && !final ? `<div class="dica">Já foram ${c.tentativas} tentativas sem resposta. Pode valer descartar.</div>` : ''}

      <dl class="dados">
        <dt>CNPJ</dt><dd>${U.esc(c.cnpj)}</dd>
        ${c.razao ? `<dt>Razão social</dt><dd>${U.esc(c.razao)}</dd>` : ''}
        <dt>Telefone</dt><dd>${U.esc(c.telefone || '-')}</dd>
        <dt>WhatsApp</dt><dd>${U.esc(c.whatsapp || '-')}</dd>
        ${c.email ? `<dt>E-mail</dt><dd>${U.esc(c.email)}</dd>` : ''}
        <dt>Tentativas</dt><dd>${c.tentativas}</dd>
        <dt>Responsável</dt><dd>${U.esc(c.responsavel || 'sem dono')}</dd>
        ${c.valorOrcamento ? `<dt>Orçamento</dt><dd>${U.brl(c.valorOrcamento)}</dd>` : ''}
        ${c.valorPedido ? `<dt>Pedido</dt><dd>${U.brl(c.valorPedido)}</dd>` : ''}
        ${c.motivo ? `<dt>Motivo</dt><dd>${U.esc(c.motivo)}</dd>` : ''}
      </dl>

      <h3>Mover para</h3>
      <div class="etapas">
        ${etapas.map(e => `<button class="btn ${e.id === c.etapa ? 'atual' : ''}" data-mover="${e.id}" ${e.id === c.etapa ? 'disabled' : ''}>${U.esc(e.nome)}</button>`).join('')}
      </div>

      <h3>Próximo contato</h3>
      <div class="linha">
        <input type="date" id="ct-proximo" value="${c.proximo}" class="btn">
        <button class="btn" data-dias="1">Amanhã</button>
        <button class="btn" data-dias="3">+3 dias</button>
        <button class="btn" data-dias="7">+1 semana</button>
        <button class="btn primario" id="ct-salvar-data">Salvar data</button>
      </div>

      <h3>Observação</h3>
      <div class="campo"><textarea id="ct-obs" placeholder="Ex.: falei com a dona, pediu catálogo..."></textarea></div>
      <button class="btn primario" id="ct-salvar-obs">Adicionar observação</button>
      ${c.obs ? `<div class="obs" style="margin-top:10px">${U.esc(c.obs)}</div>` : ''}

      ${ehAdmin ? `<h3>Responsável</h3>
        <div class="linha"><select id="ct-resp" class="btn">
          <option value="">sem dono</option>
          ${usuarios.map(n => `<option ${n === c.responsavel ? 'selected' : ''}>${U.esc(n)}</option>`).join('')}
        </select><button class="btn" id="ct-salvar-resp">Trocar</button></div>` : ''}

      <h3>Histórico</h3>
      <ul class="hist" id="ct-hist"><li>Carregando...</li></ul>
    `);

    const el = Janela.el;
    document.querySelectorAll('[data-mover]').forEach(b =>
      b.onclick = () => this.mover(c, b.dataset.mover));
    document.querySelectorAll('[data-dias]').forEach(b =>
      b.onclick = () => { el('ct-proximo').value = U.somaDias(+b.dataset.dias); });
    if (el('ct-tentativa')) el('ct-tentativa').onclick = () => this.tentativa(c);
    el('ct-salvar-data').onclick = () => this.salvar(c, { proximo: el('ct-proximo').value }, 'Data salva.');
    el('ct-salvar-obs').onclick = () => {
      const t = el('ct-obs').value.trim();
      if (!t) return U.aviso('Escreva a observação.', true);
      this.salvar(c, { obs: t }, 'Observação salva.');
    };
    if (el('ct-salvar-resp')) el('ct-salvar-resp').onclick = () =>
      this.salvar(c, { responsavel: el('ct-resp').value }, 'Responsável trocado.');

    const h = await Api.chamar('historico', { cnpj: c.cnpj });
    const ul = el('ct-hist');
    if (!ul) return;
    ul.innerHTML = h.ok && h.historico.length
      ? h.historico.map(x => `<li><b>${U.dataBR(x.data)}</b> ${U.esc(x.usuario)} — ${U.esc(x.acao)}${x.para ? ': ' + U.esc(x.de || '') + ' → ' + U.esc(x.para) : ''}${x.obs ? ' · ' + U.esc(x.obs) : ''}</li>`).join('')
      : '<li>Nada ainda.</li>';
  },

  // Mover: descarte pede o motivo; orçamento e pedido pedem o valor
  mover(c, etapa) {
    if (etapa === 'descartado') return this.perguntar(c, etapa, 'Por que descartar?', this.MOTIVOS_DESCARTE);
    if ((Auth.sessao().comValor || []).indexOf(etapa) >= 0) return this.perguntarValor(c, etapa);
    this.enviarMover(c, { etapa: etapa });
  },

  perguntarValor(c, etapa) {
    const nome = Auth.sessao().etapas.find(e => e.id === etapa).nome;
    const sugestao = etapa === 'ganho' && c.valorOrcamento ? c.valorOrcamento.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '';
    Janela.abrir(`
      <h2>${U.esc(nome)}</h2>
      <div class="sub" style="color:var(--cinza);margin-bottom:12px">${U.esc(c.nome)}</div>
      <div class="campo">Valor ${etapa === 'ganho' ? 'do pedido' : 'do orçamento'} (R$) *
        <input id="pv-valor" inputmode="decimal" placeholder="Ex.: 1.250,00" value="${sugestao}"></div>
      <div class="campo">Observação (opcional)<textarea id="pv-obs" placeholder="${etapa === 'ganho' ? 'Ex.: pedido 1234, pagamento 30/60' : 'Ex.: linha hotel, 20 faqueiros'}"></textarea></div>
      <div class="linha"><button class="btn primario" id="pv-ok">Confirmar</button><button class="btn link" id="pv-voltar">Voltar</button></div>
    `);
    const campo = Janela.el('pv-valor');
    campo.focus();
    Janela.el('pv-voltar').onclick = () => this.abrir(c.cnpj);
    Janela.el('pv-ok').onclick = () => {
      const v = U.lerValor(campo.value);
      if (!(v > 0)) { U.aviso('Informe o valor em reais.', true); campo.focus(); return; }
      this.enviarMover(c, { etapa: etapa, valor: v, obs: Janela.el('pv-obs').value.trim() });
    };
    campo.onkeydown = ev => { if (ev.key === 'Enter') Janela.el('pv-ok').click(); };
  },

  perguntar(c, etapa, titulo, opcoes) {
    Janela.abrir(`
      <h2>${U.esc(titulo)}</h2>
      <div class="sub" style="color:var(--cinza);margin-bottom:12px">${U.esc(c.nome)}</div>
      <div class="etapas" style="margin-bottom:12px">
        ${opcoes.map(o => `<button class="btn" data-op="${U.esc(o)}">${U.esc(o)}</button>`).join('')}
      </div>
      <div class="campo">Observação (opcional)<textarea id="pg-obs"></textarea></div>
      <button class="btn link" id="pg-voltar">Voltar</button>
    `);
    document.querySelectorAll('[data-op]').forEach(b => b.onclick = () =>
      this.enviarMover(c, { etapa: etapa, motivo: b.dataset.op, obs: Janela.el('pg-obs').value.trim() }));
    Janela.el('pg-voltar').onclick = () => this.abrir(c.cnpj);
  },

  async enviarMover(c, dados) {
    const r = await Api.chamar('mover', Object.assign({ cnpj: c.cnpj }, dados));
    if (!r.ok) return U.aviso(r.erro, true);
    Janela.fechar();
    Quadro.atualizarCartao(r.cartao);
    const nome = Auth.sessao().etapas.find(e => e.id === r.cartao.etapa).nome;
    U.aviso('Movido para ' + nome + (r.cartao.proximo ? ' · retornar ' + U.dataBR(r.cartao.proximo) : ''));
  },

  async tentativa(c) {
    const r = await Api.chamar('tentativa', { cnpj: c.cnpj, obs: (Janela.el('ct-obs') || {}).value || '' });
    if (!r.ok) return U.aviso(r.erro, true);
    Quadro.atualizarCartao(r.cartao);
    U.aviso('Tentativa ' + r.cartao.tentativas + ' registrada · retornar ' + U.dataBR(r.cartao.proximo));
    this.abrir(c.cnpj);
  },

  async salvar(c, dados, msg) {
    const r = await Api.chamar('salvar', Object.assign({ cnpj: c.cnpj }, dados));
    if (!r.ok) return U.aviso(r.erro, true);
    Quadro.atualizarCartao(r.cartao);
    U.aviso(msg);
    this.abrir(c.cnpj);
  },

  // Cadastrar cliente que não está na base
  novo() {
    const s = Auth.sessao();
    Janela.abrir(`
      <h2>Cadastrar contato</h2>
      <p style="color:var(--cinza);margin-top:0">Para quem não está na base de prospects.</p>
      <div class="campo">Nome da loja *<input id="nv-nome"></div>
      <div class="linha">
        <div class="campo" style="flex:2">Cidade<input id="nv-cidade"></div>
        <div class="campo" style="flex:1">UF<input id="nv-uf" maxlength="2" value="${U.esc((s.ufs || [])[0] || '')}"></div>
      </div>
      <div class="linha">
        <div class="campo" style="flex:1">Telefone / WhatsApp<input id="nv-tel" inputmode="tel" placeholder="54 99999-9999"></div>
        <div class="campo" style="flex:1">CNPJ (opcional)<input id="nv-cnpj" inputmode="numeric"></div>
      </div>
      <div class="campo">Segmento<input id="nv-seg"></div>
      <div class="campo">Observação<textarea id="nv-obs"></textarea></div>
      <button class="btn primario" id="nv-ok">Cadastrar</button>
    `);
    Janela.el('nv-ok').onclick = async () => {
      const v = id => Janela.el(id).value.trim();
      let tel = v('nv-tel').replace(/\D/g, '');
      const zap = tel.length === 11 ? '55' + tel : (tel.length === 13 ? tel : '');
      const r = await Api.chamar('novo', {
        nome: v('nv-nome'), cidade: v('nv-cidade'), uf: v('nv-uf'), telefone: v('nv-tel'),
        whatsapp: zap, cnpj: v('nv-cnpj'), segmento: v('nv-seg'), obs: v('nv-obs')
      });
      if (!r.ok) return U.aviso(r.erro, true);
      Janela.fechar(); U.aviso('Cadastrado em A chamar.'); Quadro.carregar();
    };
  }
};
