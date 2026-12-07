// ============================================================
// Api.gs — porta de entrada do app (Web App)
// Toda chamada chega aqui como POST com {acao, token, ...}
// ============================================================

function doGet() {
  return json_({ ok: true, msg: 'API Prospecção Di Solle no ar.' });
}

function doPost(e) {
  let p;
  try {
    p = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, erro: 'Pedido inválido.' });
  }

  try {
    if (p.acao === 'login') return json_(login_(p));

    const u = usuarioDoToken_(p.token);
    if (!u) return json_({ ok: false, sessaoExpirada: true, erro: 'Sessão expirada. Entre de novo.' });

    const acoes = {
      quadro: quadro_,
      filtros: filtros_,
      puxar: puxar_,
      mover: mover_,
      salvar: salvar_,
      tentativa: tentativa_,
      historico: historico_,
      relatorio: relatorio_,
      presenca: presenca_,
      novo: novo_
    };
    const f = acoes[p.acao];
    if (!f) return json_({ ok: false, erro: 'Ação desconhecida: ' + p.acao });
    return json_(f(u, p));
  } catch (err) {
    console.error(err);
    return json_({ ok: false, erro: String(err && err.message || err) });
  }
}
