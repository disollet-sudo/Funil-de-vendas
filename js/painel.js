// Painel com os números do trabalho
const Painel = {
  async abrir() {
    const r = await Api.chamar('painel');
    if (!r.ok) return U.aviso(r.erro, true);
    const etapas = Auth.sessao().etapas;
    const pessoas = Object.keys(r.porPessoa).sort();
    const quemAcoes = Object.keys(r.acoes).sort();
    const totalSemana = quemAcoes.reduce((s, p) => s + Object.values(r.acoes[p]).reduce((a, b) => a + b, 0), 0);
    const hoje = r.dias[r.dias.length - 1];
    const totalHoje = quemAcoes.reduce((s, p) => s + (r.acoes[p][hoje] || 0), 0);

    Janela.abrir(`
      <h2>Painel</h2>
      <div class="cards-num" style="margin-top:14px">
        <div class="num"><b>${totalHoje}</b><span>contatos hoje</span></div>
        <div class="num"><b>${totalSemana}</b><span>contatos em 7 dias</span></div>
        <div class="num"><b>${r.taxaResposta}%</b><span>responderam</span></div>
        <div class="num"><b>${r.porEtapa.ganho || 0}</b><span>pedido / repre</span></div>
        <div class="num"><b style="color:var(--amarelo)">${r.hoje}</b><span>retornar hoje</span></div>
        <div class="num"><b style="color:var(--vermelho)">${r.atrasados}</b><span>atrasados</span></div>
      </div>

      <h3>Cartões por etapa</h3>
      <table class="tab">
        <tr><th>Pessoa</th>${etapas.map(e => `<th>${U.esc(e.nome)}</th>`).join('')}</tr>
        ${pessoas.map(p => `<tr><td>${U.esc(p)}</td>${etapas.map(e => `<td>${r.porPessoa[p][e.id] || ''}</td>`).join('')}</tr>`).join('')}
        <tr><td><b>Total</b></td>${etapas.map(e => `<td><b>${r.porEtapa[e.id] || 0}</b></td>`).join('')}</tr>
      </table>

      <h3>Contatos por dia (mover e tentativas)</h3>
      <table class="tab">
        <tr><th>Pessoa</th>${r.dias.map(d => `<th>${U.dataBR(d)}</th>`).join('')}<th>Total</th></tr>
        ${quemAcoes.length ? quemAcoes.map(p => {
          const tot = r.dias.reduce((s, d) => s + (r.acoes[p][d] || 0), 0);
          return `<tr><td>${U.esc(p)}</td>${r.dias.map(d => `<td>${r.acoes[p][d] || ''}</td>`).join('')}<td><b>${tot}</b></td></tr>`;
        }).join('') : `<tr><td colspan="${r.dias.length + 2}">Nenhum contato nos últimos 7 dias.</td></tr>`}
      </table>
    `, true);
  }
};
