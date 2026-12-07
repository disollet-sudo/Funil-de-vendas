// ============================================================
// Prospects.gs — busca na aba Prospects (216 mil linhas)
// Para ficar rápido, lê só a faixa de linhas do estado escolhido.
// ============================================================

function cabProspects_(sh) {
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  return indices_(cab);
}

// Devolve as linhas da aba Prospects que são do estado (UF) pedido
function linhasDaUF_(uf) {
  const sh = aba_(ABA.PROSPECTS);
  const ix = cabProspects_(sh);
  const n = sh.getLastRow() - 1;
  if (n < 1) return { ix: ix, linhas: [] };
  const col = sh.getRange(2, ix.UF + 1, n, 1).getValues();
  let ini = -1, fim = -1;
  for (let i = 0; i < n; i++) {
    if (String(col[i][0]).trim().toUpperCase() === uf) {
      if (ini < 0) ini = i;
      fim = i;
    }
  }
  if (ini < 0) return { ix: ix, linhas: [] };
  const bloco = sh.getRange(2 + ini, 1, fim - ini + 1, sh.getLastColumn()).getValues();
  return {
    ix: ix,
    linhas: bloco.filter(function (r) { return String(r[ix.UF]).trim().toUpperCase() === uf; })
  };
}

function ufPermitida_(u, uf) {
  if (!uf) return false;
  if (ehGestao_(u) || !u.ufs || !u.ufs.length) return true;
  return u.ufs.indexOf(uf) >= 0;
}

// Cidades e segmentos de um estado (para os filtros do "Puxar")
function filtros_(u, p) {
  const uf = String(p.uf || (u.ufs && u.ufs[0]) || 'RS').toUpperCase();
  if (!ufPermitida_(u, uf)) return { ok: false, erro: 'Você não tem acesso a ' + uf + '.' };

  const cache = CacheService.getScriptCache();
  const chave = 'filt_' + uf;
  const guardado = cache.get(chave);
  if (guardado) return JSON.parse(guardado);

  const d = linhasDaUF_(uf);
  const cid = {}, seg = {};
  d.linhas.forEach(function (r) {
    const c = String(r[d.ix['Município']] || '').trim();
    const s = String(r[d.ix.CNAE_Desc] || '').trim();
    if (c) cid[c] = (cid[c] || 0) + 1;
    if (s) seg[s] = (seg[s] || 0) + 1;
  });
  const lista = function (o) {
    return Object.keys(o).map(function (k) { return { nome: k, qtd: o[k] }; })
      .sort(function (a, b) { return a.nome.localeCompare(b.nome); });
  };
  const res = { ok: true, uf: uf, total: d.linhas.length, cidades: lista(cid), segmentos: lista(seg) };
  try { cache.put(chave, JSON.stringify(res), 21600); } catch (e) { /* grande demais p/ cache, tudo bem */ }
  return res;
}

// Transforma o telefone em número de WhatsApp (55 + DDD + 9 dígitos) ou '' se for fixo
function celular_(tel) {
  let d = soDigitos_(tel).replace(/^0+/, '');
  if (d.length >= 12 && d.indexOf('55') === 0) d = d.slice(2);
  if (d.length === 10 && /[6-9]/.test(d.charAt(2))) d = d.slice(0, 2) + '9' + d.slice(2); // número antigo de 8 dígitos
  if (d.length === 11 && d.charAt(2) === '9') return '55' + d;
  return '';
}

function cnpjsDosClientes_() {
  const sh = aba_(ABA.CLIENTES);
  const ix = indices_(sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0]);
  const col = ix.Cnpj_cpf;
  const set = {};
  if (col === undefined || sh.getLastRow() < 2) return set;
  sh.getRange(2, col + 1, sh.getLastRow() - 1, 1).getValues().forEach(function (r) {
    const c = cnpj_(r[0]);
    if (c) set[c] = true;
  });
  return set;
}

// Puxa novos prospects para "A chamar". p = {uf, cidade?, segmento?, qtd?, soCelular?}
function puxar_(u, p) {
  const uf = String(p.uf || '').toUpperCase();
  if (!ufPermitida_(u, uf)) return { ok: false, erro: 'Escolha um estado permitido.' };
  const qtd = Math.max(1, Math.min(MAX_PUXAR, Number(p.qtd) || 20));
  const cidade = normal_(p.cidade);
  const segmento = String(p.segmento || '').trim();
  const soCelular = p.soCelular !== false;

  return comTrava_(function () {
    const d = linhasDaUF_(uf);
    const ix = d.ix;
    const clientes = cnpjsDosClientes_();
    const f = lerFunil_();
    const noFunil = {};
    f.linhas.forEach(function (r) { noFunil[cnpj_(r[f.ix.CNPJ]) || String(r[f.ix.CNPJ])] = true; });

    const agora = new Date();
    const novos = [];
    let disponiveis = 0;
    for (let i = 0; i < d.linhas.length; i++) {
      const r = d.linhas[i];
      const c = cnpj_(r[ix.CNPJ]);
      if (!c || clientes[c] || noFunil[c]) continue;
      if (cidade && normal_(r[ix['Município']]) !== cidade) continue;
      if (segmento && String(r[ix.CNAE_Desc]).trim() !== segmento) continue;
      const t1 = String(r[ix['Telefone 1']] || '').trim();
      const t2 = String(r[ix['Telefone 2']] || '').trim();
      const zap = celular_(t1) || celular_(t2);
      if (soCelular && !zap) continue;
      if (!soCelular && !t1 && !t2) continue;
      disponiveis++;
      if (novos.length >= qtd) continue;
      noFunil[c] = true;
      const obj = {
        CNPJ: c, NOME: r[ix.Nome] || r[ix['Razão Social']], RAZAO: r[ix['Razão Social']] || '',
        CIDADE: r[ix['Município']] || '', UF: uf, SEGMENTO: r[ix.CNAE_Desc] || '',
        TELEFONE: [t1, t2].filter(String).join(' / '), WHATSAPP: zap, EMAIL: r[ix['E-mail']] || '',
        ETAPA: 'chamar', RESPONSAVEL: u.usuario, PROXIMO_CONTATO: '', TENTATIVAS: 0,
        MOTIVO: '', OBS: '', CRIADO_EM: agora, ATUALIZADO_EM: agora, VALOR_ORCAMENTO: '', VALOR_PEDIDO: ''
      };
      novos.push(CAB_FUNIL.map(function (k) { return obj[k]; }));
    }
    anexar_(f.sh, novos, COLS_TEXTO_FUNIL);
    if (novos.length) {
      registrarHist_(u.usuario, '', '', 'puxar', '', 'A chamar',
        novos.length + ' prospects de ' + uf + (p.cidade ? ' / ' + p.cidade : '') + (segmento ? ' / ' + segmento : ''));
    }
    return { ok: true, qtd: novos.length, restam: disponiveis - novos.length };
  });
}
