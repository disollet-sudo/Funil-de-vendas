// ============================================================
// Painel.gs — números para acompanhar o trabalho
// ============================================================

function painel_(u, p) {
  const f = lerFunil_();
  const porEtapa = {};          // etapa -> qtd
  const porPessoa = {};         // pessoa -> {etapa -> qtd}
  let atrasados = 0, hoje = 0, saiuDaFila = 0, responderam = 0;
  const hj = fmtData_(hoje_());

  f.linhas.forEach(function (r) {
    if (!r[f.ix.CNPJ] && !r[f.ix.NOME]) return;
    const c = cartao_(r, f.ix);
    if (u.perfil !== 'admin' && c.responsavel && c.responsavel !== u.usuario) return;
    const quem = c.responsavel || 'SEM DONO';
    porEtapa[c.etapa] = (porEtapa[c.etapa] || 0) + 1;
    porPessoa[quem] = porPessoa[quem] || {};
    porPessoa[quem][c.etapa] = (porPessoa[quem][c.etapa] || 0) + 1;
    if (c.proximo && c.etapa !== 'ganho' && c.etapa !== 'descartado') {
      if (c.proximo < hj) atrasados++;
      else if (c.proximo === hj) hoje++;
    }
    if (c.etapa !== 'chamar') saiuDaFila++;
    if (c.etapa === 'conversando' || c.etapa === 'interessado' || c.etapa === 'ganho') responderam++;
  });

  // Ações dos últimos 7 dias, por pessoa e dia
  const hv = aba_(ABA.HISTORICO).getDataRange().getValues();
  const hx = indices_(hv[0]);
  const desde = somaDias_(-6);
  const dias = [];
  for (let i = 6; i >= 0; i--) dias.push(fmtData_(somaDias_(-i)));
  const acoes = {}; // pessoa -> {dia -> qtd}
  for (let i = 1; i < hv.length; i++) {
    const d = hv[i][hx.DATA];
    if (!(d instanceof Date) || d < desde) continue;
    const a = String(hv[i][hx.ACAO]);
    if (a !== 'mover' && a !== 'tentativa') continue;
    const quem = String(hv[i][hx.USUARIO]);
    if (u.perfil !== 'admin' && quem !== u.usuario) continue;
    const dia = fmtData_(d);
    acoes[quem] = acoes[quem] || {};
    acoes[quem][dia] = (acoes[quem][dia] || 0) + 1;
  }

  return {
    ok: true, porEtapa: porEtapa, porPessoa: porPessoa, atrasados: atrasados, hoje: hoje,
    taxaResposta: saiuDaFila ? Math.round(100 * responderam / saiuDaFila) : 0,
    dias: dias, acoes: acoes
  };
}
