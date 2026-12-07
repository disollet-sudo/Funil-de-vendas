// ============================================================
// Auth.gs — login com usuário + PIN
// Na aba Usuarios: escreva o PIN na coluna PIN. No primeiro login
// ele é trocado por um código (PIN_HASH) e a coluna PIN fica vazia.
// ============================================================

const SESSAO_SEG = 21600; // 6 horas (máximo do CacheService)

function hash_(pin) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
    'disolle-prospec|' + String(pin).trim(), Utilities.Charset.UTF_8);
  return Utilities.base64Encode(bytes);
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
    lista.push({
      linha: i + 1,
      usuario: nome,
      pin: String(r[ix.PIN] || '').trim(),
      hash: String(r[ix.PIN_HASH] || '').trim(),
      perfil: String(r[ix.PERFIL] || 'usuario').trim().toLowerCase() === 'admin' ? 'admin' : 'usuario',
      ufs: String(r[ix.UFS] || '').toUpperCase().split(/[,; ]+/).filter(String),
      ativo: String(r[ix.ATIVO] || 'sim').trim().toLowerCase() !== 'nao' &&
             String(r[ix.ATIVO] || 'sim').trim().toLowerCase() !== 'não'
    });
  }
  return { sh: sh, ix: ix, lista: lista };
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

  const sessao = { usuario: u.usuario, perfil: u.perfil, ufs: u.ufs };
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put('tk_' + token, JSON.stringify(sessao), SESSAO_SEG);

  return {
    ok: true, token: token, usuario: u.usuario, perfil: u.perfil, ufs: u.ufs,
    etapas: ETAPAS, maxTentativas: MAX_TENTATIVAS,
    usuarios: us.lista.filter(function (x) { return x.ativo; }).map(function (x) { return x.usuario; })
  };
}

function usuarioDoToken_(token) {
  if (!token) return null;
  const c = CacheService.getScriptCache();
  const s = c.get('tk_' + token);
  if (!s) return null;
  c.put('tk_' + token, s, SESSAO_SEG); // renova enquanto estiver usando
  return JSON.parse(s);
}
