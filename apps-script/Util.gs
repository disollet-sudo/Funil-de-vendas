// ============================================================
// Util.gs — funções pequenas usadas em vários arquivos
// ============================================================

function planilha_() {
  return SpreadsheetApp.openById(PLANILHA_ID);
}

function aba_(nome) {
  const sh = planilha_().getSheetByName(nome);
  if (!sh) throw new Error('Aba "' + nome + '" não encontrada. Rode a função setup.');
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function soDigitos_(v) {
  return String(v == null ? '' : v).replace(/\D/g, '');
}

function cnpj_(v) {
  const d = soDigitos_(v);
  return d ? d.padStart(14, '0') : '';
}

// Tira acento e deixa maiúsculo, para comparar nomes de cidade
function normal_(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toUpperCase().trim();
}

function hoje_() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function somaDias_(n) {
  const d = hoje_();
  d.setDate(d.getDate() + n);
  return d;
}

function fmtData_(d) {
  if (!d) return '';
  if (!(d instanceof Date)) d = lerData_(d);
  if (!d || isNaN(d.getTime())) return '';
  return Utilities.formatDate(d, FUSO, 'yyyy-MM-dd');
}

function fmtDataHora_(d) {
  if (!(d instanceof Date)) return String(d || '');
  return Utilities.formatDate(d, FUSO, 'yyyy-MM-dd HH:mm');
}

// Aceita Date, "2026-12-07" ou "07/12/2026"
function lerData_(v) {
  if (!v) return null;
  if (v instanceof Date) return v;
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  return null;
}

// Mapa nome-da-coluna -> índice (0, 1, 2...)
function indices_(cabecalho) {
  const m = {};
  cabecalho.forEach(function (c, i) { m[String(c).trim()] = i; });
  return m;
}

function etapaValida_(id) {
  return ETAPAS.some(function (e) { return e.id === id; });
}

function nomeEtapa_(id) {
  const e = ETAPAS.filter(function (x) { return x.id === id; })[0];
  return e ? e.nome : id;
}

// Colunas do Funil que precisam ficar como texto (senão o zero da frente some)
const COLS_TEXTO_FUNIL = [1, 7, 8]; // CNPJ, TELEFONE, WHATSAPP

// Escreve linhas no fim da aba, deixando as colunas indicadas como texto
function anexar_(sh, linhas, colsTexto) {
  if (!linhas.length) return;
  const ini = sh.getLastRow() + 1;
  const fim = ini + linhas.length - 1;
  if (fim > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), fim - sh.getMaxRows() + 100);
  (colsTexto || []).forEach(function (c) {
    sh.getRange(ini, c, linhas.length, 1).setNumberFormat('@');
  });
  sh.getRange(ini, 1, linhas.length, linhas[0].length).setValues(linhas);
}
