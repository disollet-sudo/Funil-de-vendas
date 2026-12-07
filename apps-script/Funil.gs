// ============================================================
// Funil.gs — cartões do kanban (aba Funil) e histórico
// ============================================================

function lerFunil_() {
  const sh = aba_(ABA.FUNIL);
  const v = sh.getDataRange().getValues();
  return { sh: sh, ix: indices_(v[0]), linhas: v.slice(1) };
}

function cartao_(r, ix) {
  return {
    cnpj: cnpj_(r[ix.CNPJ]) || String(r[ix.CNPJ]),
    nome: String(r[ix.NOME] || ''),
    razao: String(r[ix.RAZAO] || ''),
    cidade: String(r[ix.CIDADE] || ''),
    uf: String(r[ix.UF] || ''),
    segmento: String(r[ix.SEGMENTO] || ''),
    telefone: String(r[ix.TELEFONE] || ''),
    whatsapp: String(r[ix.WHATSAPP] || ''),
    email: String(r[ix.EMAIL] || ''),
    etapa: String(r[ix.ETAPA] || 'chamar'),
    responsavel: String(r[ix.RESPONSAVEL] || ''),
    proximo: fmtData_(r[ix.PROXIMO_CONTATO]),
    tentativas: Number(r[ix.TENTATIVAS]) || 0,
    motivo: String(r[ix.MOTIVO] || ''),
    obs: String(r[ix.OBS] || ''),
    atualizado: fmtDataHora_(r[ix.ATUALIZADO_EM]),
    valorOrcamento: ix.VALOR_ORCAMENTO !== undefined ? Number(r[ix.VALOR_ORCAMENTO]) || 0 : 0,
    valorPedido: ix.VALOR_PEDIDO !== undefined ? Number(r[ix.VALOR_PEDIDO]) || 0 : 0
  };
}

// Quem pode ver/mexer no cartão
function podeVer_(u, c) {
  if (ehGestao_(u)) return true;
  if (c.responsavel && c.responsavel !== u.usuario) return false;
  if (u.ufs && u.ufs.length && c.uf && u.ufs.indexOf(c.uf.toUpperCase()) < 0) return false;
  return true;
}

function quadro_(u, p) {
  const f = lerFunil_();
  const limite = somaDias_(-DIAS_FINALIZADOS);
  const ver = String(p.ver || '').toUpperCase(); // só admin/gestor: filtrar por pessoa
  const cartoes = [];
  f.linhas.forEach(function (r) {
    if (!r[f.ix.CNPJ] && !r[f.ix.NOME]) return;
    const c = cartao_(r, f.ix);
    if (!podeVer_(u, c)) return;
    if (ehGestao_(u) && ver) {
      if (ver === 'SEM DONO' ? c.responsavel : c.responsavel !== ver) return;
    }
    if (c.etapa === 'ganho' || c.etapa === 'descartado') {
      const at = r[f.ix.ATUALIZADO_EM];
      if (at instanceof Date && at < limite) return;
    }
    cartoes.push(c);
  });
  return { ok: true, cartoes: cartoes, hoje: fmtData_(hoje_()) };
}

// Acha a linha (na planilha) do cartão pelo CNPJ
function acharLinha_(f, cnpj) {
  const alvo = cnpj_(cnpj) || String(cnpj);
  for (let i = 0; i < f.linhas.length; i++) {
    const c = f.linhas[i][f.ix.CNPJ];
    if ((cnpj_(c) || String(c)) === alvo) return i;
  }
  return -1;
}

function gravarLinha_(f, i, r) {
  f.sh.getRange(i + 2, 1, 1, r.length).setValues([r]);
}

function registrarHist_(usuario, cnpj, nome, acao, de, para, obs, valor) {
  anexar_(aba_(ABA.HISTORICO), [[new Date(), usuario, cnpj, nome, acao, de || '', para || '', obs || '', valor || '']], [3]);
}

// Lê um valor em reais: aceita 1500, "1.500,50", "R$ 1500.5"
function lerValor_(v) {
  if (typeof v === 'number') return v;
  let s = String(v || '').replace(/[^\d,.-]/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return isNaN(n) ? 0 : Math.round(n * 100) / 100;
}

function comTrava_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

// Move o cartão de etapa. p = {cnpj, etapa, motivo?, obs?, proximo?}
function mover_(u, p) {
  if (!etapaValida_(p.etapa)) return { ok: false, erro: 'Etapa inválida.' };
  return comTrava_(function () {
    const f = lerFunil_();
    const i = acharLinha_(f, p.cnpj);
    if (i < 0) return { ok: false, erro: 'Cartão não encontrado.' };
    const r = f.linhas[i];
    const c = cartao_(r, f.ix);
    if (!podeVer_(u, c)) return { ok: false, erro: 'Este cliente é de outra pessoa.' };
    if (p.etapa === 'descartado' && !p.motivo) return { ok: false, erro: 'Informe o motivo do descarte.' };
    const colValor = ETAPAS_COM_VALOR[p.etapa];
    const valor = colValor ? lerValor_(p.valor) : 0;
    if (colValor && !(valor > 0)) return { ok: false, erro: 'Informe o valor (R$) do ' + nomeEtapa_(p.etapa).toLowerCase() + '.' };
    if (colValor && f.ix[colValor] === undefined) return { ok: false, erro: 'Falta a coluna ' + colValor + ' na aba Funil. Rode a função setup.' };

    const de = c.etapa;
    r[f.ix.ETAPA] = p.etapa;
    if (!c.responsavel) r[f.ix.RESPONSAVEL] = u.usuario; // quem mexe primeiro vira dono
    if (p.motivo !== undefined) r[f.ix.MOTIVO] = p.motivo;
    if (colValor) r[f.ix[colValor]] = valor;
    if (p.obs) r[f.ix.OBS] = juntarObs_(r[f.ix.OBS], p.obs, u.usuario);

    if (p.proximo) {
      r[f.ix.PROXIMO_CONTATO] = lerData_(p.proximo);
    } else if (DIAS_RETORNO[p.etapa]) {
      r[f.ix.PROXIMO_CONTATO] = somaDias_(DIAS_RETORNO[p.etapa]);
    } else if (p.etapa === 'ganho' || p.etapa === 'descartado' || p.etapa === 'chamar') {
      r[f.ix.PROXIMO_CONTATO] = '';
    }
    if (p.etapa === 'contato' && de === 'chamar') {
      r[f.ix.TENTATIVAS] = (Number(r[f.ix.TENTATIVAS]) || 0) + 1;
    }
    if (p.etapa === 'conversando' || p.etapa === 'interessado') r[f.ix.TENTATIVAS] = 0;
    r[f.ix.ATUALIZADO_EM] = new Date();
    gravarLinha_(f, i, r);
    registrarHist_(u.usuario, c.cnpj, c.nome, 'mover', nomeEtapa_(de), nomeEtapa_(p.etapa),
      [p.motivo, p.obs].filter(Boolean).join(' — '), colValor ? valor : '');
    return { ok: true, cartao: cartao_(r, f.ix) };
  });
}

// Chamou de novo e não respondeu: soma tentativa e agenda próximo contato
function tentativa_(u, p) {
  return comTrava_(function () {
    const f = lerFunil_();
    const i = acharLinha_(f, p.cnpj);
    if (i < 0) return { ok: false, erro: 'Cartão não encontrado.' };
    const r = f.linhas[i];
    const c = cartao_(r, f.ix);
    if (!podeVer_(u, c)) return { ok: false, erro: 'Este cliente é de outra pessoa.' };
    r[f.ix.TENTATIVAS] = (Number(r[f.ix.TENTATIVAS]) || 0) + 1;
    r[f.ix.PROXIMO_CONTATO] = somaDias_(DIAS_RETORNO.contato);
    if (!c.responsavel) r[f.ix.RESPONSAVEL] = u.usuario;
    if (c.etapa === 'chamar') r[f.ix.ETAPA] = 'contato';
    if (p.obs) r[f.ix.OBS] = juntarObs_(r[f.ix.OBS], p.obs, u.usuario);
    r[f.ix.ATUALIZADO_EM] = new Date();
    gravarLinha_(f, i, r);
    registrarHist_(u.usuario, c.cnpj, c.nome, 'tentativa', nomeEtapa_(c.etapa),
      nomeEtapa_(r[f.ix.ETAPA]), 'Tentativa ' + r[f.ix.TENTATIVAS] + (p.obs ? ' — ' + p.obs : ''));
    return { ok: true, cartao: cartao_(r, f.ix) };
  });
}

// Edita dados do cartão. p = {cnpj, obs?, proximo?, whatsapp?, telefone?, responsavel?}
function salvar_(u, p) {
  return comTrava_(function () {
    const f = lerFunil_();
    const i = acharLinha_(f, p.cnpj);
    if (i < 0) return { ok: false, erro: 'Cartão não encontrado.' };
    const r = f.linhas[i];
    const c = cartao_(r, f.ix);
    if (!podeVer_(u, c)) return { ok: false, erro: 'Este cliente é de outra pessoa.' };
    const mudou = [];
    if (p.obs) { r[f.ix.OBS] = juntarObs_(r[f.ix.OBS], p.obs, u.usuario); mudou.push('obs: ' + p.obs); }
    if (p.proximo !== undefined) {
      r[f.ix.PROXIMO_CONTATO] = p.proximo ? lerData_(p.proximo) : '';
      mudou.push('próximo contato: ' + (p.proximo || 'sem data'));
    }
    if (p.whatsapp !== undefined) { r[f.ix.WHATSAPP] = soDigitos_(p.whatsapp); mudou.push('whatsapp'); }
    if (p.telefone !== undefined) { r[f.ix.TELEFONE] = String(p.telefone); mudou.push('telefone'); }
    if (p.responsavel !== undefined && ehGestao_(u)) {
      r[f.ix.RESPONSAVEL] = String(p.responsavel).toUpperCase();
      mudou.push('responsável: ' + (p.responsavel || 'sem dono'));
    }
    if (!c.responsavel && p.responsavel === undefined) r[f.ix.RESPONSAVEL] = u.usuario;
    r[f.ix.ATUALIZADO_EM] = new Date();
    gravarLinha_(f, i, r);
    registrarHist_(u.usuario, c.cnpj, c.nome, 'editar', '', '', mudou.join(' | '));
    return { ok: true, cartao: cartao_(r, f.ix) };
  });
}

// Cria um cartão na mão (cliente que não está na base)
function novo_(u, p) {
  const nome = String(p.nome || '').trim();
  if (!nome) return { ok: false, erro: 'Informe o nome.' };
  return comTrava_(function () {
    const f = lerFunil_();
    const id = cnpj_(p.cnpj) || ('M' + new Date().getTime());
    if (acharLinha_(f, id) >= 0) return { ok: false, erro: 'Esse CNPJ já está no quadro.' };
    const obj = {
      CNPJ: id, NOME: nome, RAZAO: '', CIDADE: p.cidade || '', UF: String(p.uf || '').toUpperCase(),
      SEGMENTO: p.segmento || '', TELEFONE: String(p.telefone || ''), WHATSAPP: soDigitos_(p.whatsapp || p.telefone),
      EMAIL: p.email || '', ETAPA: 'chamar', RESPONSAVEL: u.usuario, PROXIMO_CONTATO: '',
      TENTATIVAS: 0, MOTIVO: '', OBS: p.obs ? juntarObs_('', p.obs, u.usuario) : '',
      CRIADO_EM: new Date(), ATUALIZADO_EM: new Date(), VALOR_ORCAMENTO: '', VALOR_PEDIDO: ''
    };
    anexar_(f.sh, [CAB_FUNIL.map(function (k) { return obj[k]; })], COLS_TEXTO_FUNIL);
    registrarHist_(u.usuario, id, nome, 'novo', '', 'A chamar', 'Cadastrado à mão');
    return { ok: true };
  });
}

function historico_(u, p) {
  const alvo = cnpj_(p.cnpj) || String(p.cnpj);
  const v = aba_(ABA.HISTORICO).getDataRange().getValues();
  const ix = indices_(v[0]);
  const lista = [];
  for (let i = v.length - 1; i >= 1; i--) {
    const c = v[i][ix.CNPJ];
    if ((cnpj_(c) || String(c)) !== alvo) continue;
    lista.push({
      data: fmtDataHora_(v[i][ix.DATA]), usuario: v[i][ix.USUARIO], acao: v[i][ix.ACAO],
      de: v[i][ix.DE], para: v[i][ix.PARA], obs: v[i][ix.OBS]
    });
    if (lista.length >= 50) break;
  }
  return { ok: true, historico: lista };
}

// Observações ficam empilhadas, a mais nova em cima: "07/12 ANA: texto"
function juntarObs_(antiga, nova, usuario) {
  const carimbo = Utilities.formatDate(new Date(), FUSO, 'dd/MM') + ' ' + usuario + ': ';
  const a = String(antiga || '').trim();
  return carimbo + String(nova).trim() + (a ? '\n' + a : '');
}
