// ============================================================
// Auth.gs — login com usuário + PIN
// Na aba Usuarios: escreva o PIN na coluna PIN. No primeiro login
// ele é trocado por um código (PIN_HASH) e a coluna PIN fica vazia.
// PERFIL: admin (tudo), gestor (vê tudo e o relatório) ou usuario.
// O login vale SESSAO_DIAS dias; desativar o usuário (ATIVO = não) corta na hora.
// ============================================================

function hash_(pin) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
    'disolle-prospec|' + String(pin).trim(), Utilities.Charset.UTF_8);
  return Utilities.base64Encode(bytes);
}

function ehGestao_(u) {
  return !!u && (u.perfil === 'admin' || u.perfil === 'gestor');
}

function lerUsuarios_() {
  const sh = aba_(ABA.USUARIOS);
  const v = sh.getDataRange().getValues();
  const ix = indices_(v[0]);
  const lista = [];
  for (let i = 1; i < v.length; i++) {
    const r = v[i];
    const nome = String(r[ix.USUARIO] || '').trim().toUpperCase();
    if (!nome) continue;
    const perfil = String(r[ix.PERFIL] || 'usuario').trim().toLowerCase();
    const ativo = String(r[ix.ATIVO] || 'sim').trim().toLowerCase();
    lista.push({
      linha: i + 1,
      usuario: nome,
      pin: String(r[ix.PIN] || '').trim(),
      hash: String(r[ix.PIN_HASH] || '').trim(),
      perfil: perfil === 'admin' || perfil === 'gestor' ? perfil : 'usuario',
      ufs: String(r[ix.UFS] || '').toUpperCase().split(/[,; ]+/).filter(String),
      ativo: ativo !== 'nao' && ativo !== 'não'
    });
  }
  return { sh: sh, ix: ix, lista: lista };
}

// Segredo para assinar os logins (criado sozinho na primeira vez)
function segredo_() {
  const pr = PropertiesService.getScriptProperties();
  let s = pr.getProperty('SEGREDO');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); pr.setProperty('SEGREDO', s); }
  return s;
}

function assinar_(texto) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(texto, segredo_()));
}

function criarToken_(usuario) {
  const corpo = Utilities.base64EncodeWebSafe(JSON.stringify({
    u: usuario, exp: new Date().getTime() + SESSAO_DIAS * 86400000
  }), Utilities.Charset.UTF_8);
  return corpo + '.' + assinar_(corpo);
}

function login_(p) {
  const nome = String(p.usuario || '').trim().toUpperCase();
  const pin = String(p.pin || '').trim();
  if (!nome || !pin) return { ok: false, erro: 'Informe usuário e PIN.' };

  const us = lerUsuarios_();
  const u = us.lista.filter(function (x) { return x.usuario === nome; })[0];
  if (!u || !u.ativo) return { ok: false, erro: 'Usuário ou PIN incorreto.' };

  const h = hash_(pin);
  if (u.hash) {
    if (u.hash !== h) return { ok: false, erro: 'Usuário ou PIN incorreto.' };
  } else {
    if (!u.pin || u.pin !== pin) return { ok: false, erro: 'Usuário ou PIN incorreto.' };
    // primeiro login: guarda o código e apaga o PIN visível
    us.sh.getRange(u.linha, us.ix.PIN_HASH + 1).setValue(h);
    us.sh.getRange(u.linha, us.ix.PIN + 1).setValue('');
  }

  try { marcarPresenca_(u.usuario, true); } catch (e) { console.error(e); }

  return {
    ok: true, token: criarToken_(u.usuario), usuario: u.usuario, perfil: u.perfil, ufs: u.ufs,
    etapas: ETAPAS, maxTentativas: MAX_TENTATIVAS, comValor: Object.keys(ETAPAS_COM_VALOR),
    usuarios: us.lista.filter(function (x) { return x.ativo; }).map(function (x) { return x.usuario; })
  };
}

// Confere a assinatura e a validade, e busca o perfil atual na aba Usuarios
function usuarioDoToken_(token) {
  if (!token || String(token).indexOf('.') < 0) return null;
  const partes = String(token).split('.');
  if (assinar_(partes[0]) !== partes[1]) return null;
  let dados;
  try {
    dados = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(partes[0])).getDataAsString('UTF-8'));
  } catch (e) { return null; }
  if (!dados.exp || dados.exp < new Date().getTime()) return null;

  const cache = CacheService.getScriptCache();
  const chave = 'us_' + dados.u;
  let s = cache.get(chave);
  if (!s) {
    const u = lerUsuarios_().lista.filter(function (x) { return x.usuario === dados.u; })[0];
    s = JSON.stringify(u && u.ativo ? { usuario: u.usuario, perfil: u.perfil, ufs: u.ufs } : null);
    cache.put(chave, s, 300); // 5 min
  }
  return JSON.parse(s);
}
