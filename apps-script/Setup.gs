// ============================================================
// Setup.gs — rodar UMA vez, pelo editor do Apps Script
//   1) setup              -> cria as abas Funil, Historico e Usuarios
//   2) migrarWhatsAppRS   -> traz para o quadro o que já foi feito na aba WhatsApp RS
//   3) testeFiltros       -> confere se a leitura da aba Prospects está ok
// ============================================================

function setup() {
  const ss = planilha_();
  criarAba_(ss, ABA.FUNIL, CAB_FUNIL, COLS_TEXTO_FUNIL);
  criarAba_(ss, ABA.HISTORICO, CAB_HIST, [3]);
  const novaUsuarios = !ss.getSheetByName(ABA.USUARIOS);
  const shU = criarAba_(ss, ABA.USUARIOS, CAB_USUARIOS, [2]);
  if (novaUsuarios) {
    // Troque os nomes e PINs. PERFIL: admin ou usuario. UFS: ex. RS (vazio = todos os estados)
    shU.getRange(2, 1, 3, 5).setValues([
      ['ADMIN',   '1234', 'admin',   '',   'sim'],
      ['PESSOA1', '1111', 'usuario', 'RS', 'sim'],
      ['PESSOA2', '2222', 'usuario', 'RS', 'sim']
    ]);
  }
  Logger.log('Pronto. Abas Funil, Historico e Usuarios ok. Edite a aba Usuarios com os nomes e PINs.');
}

function criarAba_(ss, nome, cab, colsTexto) {
  let sh = ss.getSheetByName(nome);
  if (sh) return sh;
  sh = ss.insertSheet(nome);
  sh.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold').setBackground('#1f3b57').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  (colsTexto || []).forEach(function (c) {
    sh.getRange(2, c, sh.getMaxRows() - 1, 1).setNumberFormat('@');
  });
  return sh;
}

// Traz a prospecção já feita na aba WhatsApp RS para o Funil.
// Pode rodar de novo sem duplicar (pula CNPJ que já está no Funil).
function migrarWhatsAppRS() {
  const ss = planilha_();
  const shW = ss.getSheetByName(ABA.WHATSAPP_RS);
  if (!shW) throw new Error('Aba WhatsApp RS não encontrada.');
  const v = shW.getDataRange().getValues();
  const ix = indices_(v[0]);
  const f = lerFunil_();
  const noFunil = {};
  f.linhas.forEach(function (r) { noFunil[cnpj_(r[f.ix.CNPJ])] = true; });

  // Status da aba WhatsApp RS -> etapa do quadro
  const mapa = {
    'enviado': 'contato',
    'respondeu': 'conversando',
    'interessado': 'interessado',
    'visita representante': 'ganho',
    'sem interesse': 'descartado',
    'sem whatsapp': 'chamar'
  };

  const agora = new Date();
  const novos = [];
  const cont = {};
  for (let i = 1; i < v.length; i++) {
    const r = v[i];
    const c = cnpj_(r[ix.CNPJ]);
    if (!c || noFunil[c]) continue;
    const status = String(r[ix.Status] || '').trim().toLowerCase();
    const obsW = String(r[ix['Observação']] || '').trim();
    const resp = String(r[ix.Resposta] || '').trim();
    let etapa = mapa[status];
    let motivo = '';
    if (!etapa) {
      // sem status mas com observação ("Pulado: ...", "Não enviado: ...") = foi avaliado e deixado de lado
      if (obsW) { etapa = 'descartado'; motivo = 'Pulado na prospecção'; }
      else continue; // nunca foi chamado: fica na base e pode ser puxado depois
    }
    if (status === 'sem interesse') motivo = 'Sem interesse';
    if (status === 'visita representante') motivo = 'Passado ao representante';

    const envio = lerData_(r[ix['Data envio']]);
    let proximo = '';
    if (DIAS_RETORNO[etapa]) {
      const base = envio ? new Date(envio.getTime()) : hoje_();
      base.setDate(base.getDate() + DIAS_RETORNO[etapa]);
      proximo = base;
    }
    const obs = [
      resp ? 'Resposta: ' + resp : '',
      obsW,
      status === 'sem whatsapp' ? 'Sem WhatsApp: ligar' : ''
    ].filter(String).join(' | ');
    const zap = soDigitos_(r[ix.WhatsApp]);
    const obj = {
      CNPJ: c, NOME: r[ix.Nome] || '', RAZAO: '', CIDADE: r[ix['Município']] || '', UF: 'RS',
      SEGMENTO: r[ix.Segmento] || '', TELEFONE: zap, WHATSAPP: status === 'sem whatsapp' ? '' : zap,
      EMAIL: '', ETAPA: etapa, RESPONSAVEL: '', PROXIMO_CONTATO: proximo,
      TENTATIVAS: etapa === 'contato' ? 1 : 0, MOTIVO: motivo,
      OBS: obs ? (envio ? Utilities.formatDate(envio, FUSO, 'dd/MM') : '') + ' WhatsApp RS: ' + obs : '',
      CRIADO_EM: agora, ATUALIZADO_EM: agora
    };
    noFunil[c] = true;
    novos.push(CAB_FUNIL.map(function (k) { return obj[k]; }));
    cont[etapa] = (cont[etapa] || 0) + 1;
  }
  anexar_(f.sh, novos, COLS_TEXTO_FUNIL);
  if (novos.length) registrarHist_('SISTEMA', '', '', 'migrar', 'WhatsApp RS', 'Funil', novos.length + ' cartões');
  Logger.log('Migrados: ' + novos.length + ' ' + JSON.stringify(cont));
}

function testeFiltros() {
  const r = filtros_({ usuario: 'TESTE', perfil: 'admin', ufs: [] }, { uf: 'RS' });
  Logger.log('RS: ' + r.total + ' prospects, ' + r.cidades.length + ' cidades, ' + r.segmentos.length + ' segmentos');
  Logger.log('Segmentos: ' + r.segmentos.map(function (s) { return s.nome + ' (' + s.qtd + ')'; }).join('; '));
}
