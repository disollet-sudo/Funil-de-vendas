// ============================================================
// Relatorio.gs — "Desbrava Di Solle": o que cada pessoa fez
// (chamados, respostas, orçamentos, pedidos, tempo no app)
// e registro de presença (minutos com o app aberto).
// ============================================================

// ---------- presença ----------
// O app manda um "sinal" por minuto enquanto está aberto na tela.
// Cada sinal (com pelo menos 50 s do anterior) soma 1 minuto no dia.
function presenca_(u) {
  marcarPresenca_(u.usuario, false);
  return { ok: true };
}

function marcarPresenca_(usuario, ehLogin) {
  const cache = CacheService.getScriptCache();
  const chave = 'pz_' + usuario;
  const agora = new Date();
  const ultimo = Number(cache.get(chave) || 0);
  if (!ehLogin && agora.getTime() - ultimo < 50000) return; // duas abas abertas não contam em dobro
  cache.put(chave, String(agora.getTime()), 21600);

  comTrava_(function () {
    const sh = aba_(ABA.PRESENCA);
    const hoje = fmtData_(agora);
    const n = sh.getLastRow() - 1;
    // procura de baixo para cima (os dias recentes ficam no fim)
    if (n > 0) {
      const ini = Math.max(2, sh.getLastRow() - 200);
      const v = sh.getRange(ini, 1, sh.getLastRow() - ini + 1, CAB_PRESENCA.length).getValues();
      for (let i = v.length - 1; i >= 0; i--) {
        if (fmtData_(v[i][0]) === hoje && String(v[i][1]) === usuario) {
          const linha = ini + i;
          sh.getRange(linha, 3, 1, 3).setValues([[(Number(v[i][2]) || 0) + (ehLogin ? 0 : 1), v[i][3] || agora, agora]]);
          return;
        }
      }
    }
    anexar_(sh, [[hoje_(), usuario, ehLogin ? 0 : 1, agora, agora]], []);
  });
}

// ---------- relatório ----------
// p = {de: 'yyyy-MM-dd', ate: 'yyyy-MM-dd', usuario?: 'NOME'}
function relatorio_(u, p) {
  const de = lerData_(p.de) || hoje_();
  let ate = lerData_(p.ate) || hoje_();
  if (ate < de) ate = de;
  const fim = new Date(ate.getFullYear(), ate.getMonth(), ate.getDate() + 1); // exclusivo
  const deStr = fmtData_(de), ateStr = fmtData_(ate);
  // usuário comum só vê os próprios números
  const so = ehGestao_(u) ? String(p.usuario || '').toUpperCase() : u.usuario;

  const vazio = function () {
    return { chamados: 0, primeiros: 0, respostas: 0, orcamentos: 0, valorOrcamentos: 0,
             pedidos: 0, valorPedidos: 0, descartes: 0, acoes: 0, puxados: 0,
             minutos: 0, dias: 0 };
  };
  const porUsuario = {};
  const porDia = {};     // dia -> usuario -> {chamados, minutos, orcamentos, pedidos}
  const chamadoNoDia = {}; // evita contar o mesmo cliente 2x no mesmo dia
  const atividades = [];

  function stat(quem) { return porUsuario[quem] = porUsuario[quem] || vazio(); }
  function diaStat(dia, quem) {
    porDia[dia] = porDia[dia] || {};
    return porDia[dia][quem] = porDia[dia][quem] ||
      { chamados: 0, minutos: 0, orcamentos: 0, pedidos: 0, primeiro: '', ultimo: '' };
  }

  // Histórico
  const hv = aba_(ABA.HISTORICO).getDataRange().getValues();
  const hx = indices_(hv[0]);
  for (let i = 1; i < hv.length; i++) {
    const r = hv[i];
    const d = r[hx.DATA];
    if (!(d instanceof Date) || d < de || d >= fim) continue;
    const quem = String(r[hx.USUARIO] || '');
    if (!quem || quem === 'SISTEMA' || (so && quem !== so)) continue;
    const dia = fmtData_(d);
    const acao = String(r[hx.ACAO] || '');
    const deE = String(r[hx.DE] || ''), para = String(r[hx.PARA] || '');
    const valor = Number(r[hx.VALOR]) || 0;
    const cnpj = String(r[hx.CNPJ] || '');
    const s = stat(quem), ds = diaStat(dia, quem);

    if (acao === 'puxar') {
      const n = parseInt(String(r[hx.OBS] || ''), 10);
      if (n) s.puxados += n;
    } else {
      s.acoes++;
    }
    // "chamado" = cliente que recebeu contato: tentativa, ou saiu da fila "A chamar"
    const contato = acao === 'tentativa' || (acao === 'mover' && deE === 'A chamar' && para !== 'Descartado');
    if (contato && !chamadoNoDia[quem + dia + cnpj]) {
      chamadoNoDia[quem + dia + cnpj] = true;
      s.chamados++; ds.chamados++;
      if (deE === 'A chamar') s.primeiros++;
    }
    if (acao === 'mover') {
      if (para === 'Conversando') s.respostas++;
      if (para === 'Orçamento') { s.orcamentos++; s.valorOrcamentos += valor; ds.orcamentos++; }
      if (para === 'Pedido feito') { s.pedidos++; s.valorPedidos += valor; ds.pedidos++; }
      if (para === 'Descartado') s.descartes++;
    }
    if (atividades.length < 2000 && acao !== 'puxar') {
      atividades.push({
        data: fmtDataHora_(d), usuario: quem, nome: String(r[hx.NOME] || ''), acao: acao,
        de: deE, para: para, valor: valor, obs: String(r[hx.OBS] || ''), _t: d.getTime() + i / 1e6
      });
    }
  }

  // Presença
  const shP = planilha_().getSheetByName(ABA.PRESENCA);
  if (shP && shP.getLastRow() > 1) {
    const pv = shP.getRange(2, 1, shP.getLastRow() - 1, CAB_PRESENCA.length).getValues();
    pv.forEach(function (r) {
      const dia = fmtData_(r[0]);
      if (!dia || dia < deStr || dia > ateStr) return;
      const quem = String(r[1] || '');
      if (!quem || (so && quem !== so)) return;
      const s = stat(quem), ds = diaStat(dia, quem);
      const min = Number(r[2]) || 0;
      s.minutos += min; s.dias++;
      ds.minutos += min;
      ds.primeiro = r[3] instanceof Date ? Utilities.formatDate(r[3], FUSO, 'HH:mm') : '';
      ds.ultimo = r[4] instanceof Date ? Utilities.formatDate(r[4], FUSO, 'HH:mm') : '';
    });
  }

  // Situação atual do quadro
  const f = lerFunil_();
  const quadro = {};
  let abertoOrcamento = 0;
  f.linhas.forEach(function (r) {
    if (!r[f.ix.CNPJ] && !r[f.ix.NOME]) return;
    const quem = String(r[f.ix.RESPONSAVEL] || '') || 'SEM DONO';
    if (so && quem !== so) return;
    const et = String(r[f.ix.ETAPA] || 'chamar');
    quadro[quem] = quadro[quem] || {};
    quadro[quem][et] = (quadro[quem][et] || 0) + 1;
    if (et === 'orcamento' && f.ix.VALOR_ORCAMENTO !== undefined) abertoOrcamento += Number(r[f.ix.VALOR_ORCAMENTO]) || 0;
  });

  atividades.sort(function (a, b) { return b._t - a._t; }); // mais recentes primeiro
  return {
    ok: true, de: deStr, ate: ateStr, porUsuario: porUsuario, porDia: porDia,
    atividades: atividades.slice(0, 500), quadro: quadro, abertoOrcamento: abertoOrcamento,
    etapas: ETAPAS, usuarios: ehGestao_(u) ? lerUsuarios_().lista.map(function (x) { return x.usuario; }) : [u.usuario]
  };
}
