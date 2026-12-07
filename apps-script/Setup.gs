// ============================================================
// Setup.gs — rodar pelo editor do Apps Script
//   setup        -> cria/atualiza as abas Funil, Historico, Usuarios e Presenca
//                   (pode rodar de novo depois de atualizar o código: só acrescenta o que falta)
//   testeFiltros -> confere se a leitura da aba Prospects está ok
// ============================================================

function setup() {
  const ss = planilha_();
  garantirAba_(ss, ABA.FUNIL, CAB_FUNIL, COLS_TEXTO_FUNIL);
  garantirAba_(ss, ABA.HISTORICO, CAB_HIST, [3]);
  garantirAba_(ss, ABA.PRESENCA, CAB_PRESENCA, []);
  const novaUsuarios = !ss.getSheetByName(ABA.USUARIOS);
  const shU = garantirAba_(ss, ABA.USUARIOS, CAB_USUARIOS, [2]);
  if (novaUsuarios) {
    // Troque os nomes e PINs. PERFIL: admin, gestor ou usuario. UFS: ex. RS (vazio = todos os estados)
    shU.getRange(2, 1, 3, 5).setValues([
      ['ADMIN',   '1234', 'admin',   '',   'sim'],
      ['PESSOA1', '1111', 'usuario', 'RS', 'sim'],
      ['PESSOA2', '2222', 'usuario', 'RS', 'sim']
    ]);
  }
  segredo_();
  Logger.log('Pronto. Abas Funil, Historico, Usuarios e Presenca ok.');
}

// Cria a aba se não existir; se existir, acrescenta no fim as colunas que faltam
function garantirAba_(ss, nome, cab, colsTexto) {
  let sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    sh.setFrozenRows(1);
  }
  const atual = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String) : [];
  const faltam = cab.filter(function (c) { return atual.indexOf(c) < 0; });
  if (faltam.length) {
    const ini = atual.filter(String).length + 1;
    if (ini + faltam.length - 1 > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), faltam.length);
    sh.getRange(1, ini, 1, faltam.length).setValues([faltam]);
  }
  sh.getRange(1, 1, 1, Math.max(cab.length, sh.getLastColumn()))
    .setFontWeight('bold').setBackground('#1f3b57').setFontColor('#ffffff');
  (colsTexto || []).forEach(function (c) {
    sh.getRange(2, c, sh.getMaxRows() - 1, 1).setNumberFormat('@');
  });
  return sh;
}

function testeFiltros() {
  const r = filtros_({ usuario: 'TESTE', perfil: 'admin', ufs: [] }, { uf: 'RS' });
  Logger.log('RS: ' + r.total + ' prospects, ' + r.cidades.length + ' cidades, ' + r.segmentos.length + ' segmentos');
  Logger.log('Segmentos: ' + r.segmentos.map(function (s) { return s.nome + ' (' + s.qtd + ')'; }).join('; '));
}
