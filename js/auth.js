// Guarda a sessão no navegador
const Auth = {
  CHAVE: 'prospec_sessao',
  sessao() {
    try { return JSON.parse(localStorage.getItem(this.CHAVE)) || null; } catch (e) { return null; }
  },
  token() { const s = this.sessao(); return s ? s.token : ''; },
  salvar(s) { try { localStorage.setItem(this.CHAVE, JSON.stringify(s)); } catch (e) {} },
  limpar() { try { localStorage.removeItem(this.CHAVE); } catch (e) {} },
  ehAdmin() { const s = this.sessao(); return !!s && s.perfil === 'admin'; }
};
