// Liga tudo: login, botões do topo, abertura dos cartões
const App = {
  iniciar() {
    document.getElementById('form-login').onsubmit = ev => { ev.preventDefault(); this.entrar(); };
    document.getElementById('bt-sair').onclick = () => { Auth.limpar(); this.mostrarLogin(); };
    document.getElementById('bt-puxar').onclick = () => Puxar.abrir();
    document.getElementById('bt-novo').onclick = () => Cartao.novo();
    document.getElementById('bt-painel').onclick = () => this.abrirRelatorio();
    document.getElementById('bt-atualizar').onclick = () => Quadro.carregar();
    document.getElementById('busca').oninput = () => Quadro.desenhar();
    document.getElementById('so-hoje').onchange = () => Quadro.desenhar();
    document.getElementById('ver-quem').onchange = () => Quadro.carregar();
    document.getElementById('bt-fechar').onclick = () => Janela.fechar();
    document.getElementById('fundo').onclick = ev => { if (ev.target.id === 'fundo') Janela.fechar(); };
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape') Janela.fechar(); });

    // Clique no cartão abre detalhes (botões WhatsApp/Ligar não abrem)
    document.getElementById('quadro').onclick = ev => {
      if (ev.target.closest('[data-parar]')) return;
      const el = ev.target.closest('.cartao');
      if (el) Cartao.abrir(el.dataset.cnpj);
    };

    // Atualiza sozinho a cada 5 minutos, se nenhuma janela estiver aberta
    setInterval(() => {
      if (Auth.sessao() && document.getElementById('fundo').hidden && !document.hidden) Quadro.carregar();
    }, 5 * 60 * 1000);

    // Presença: um sinal por minuto enquanto o app está aberto e visível na tela
    setInterval(() => {
      if (Auth.sessao() && !document.hidden && !document.getElementById('tela-app').hidden) Api.chamar('presenca');
    }, 60 * 1000);

    if (CONFIG.API_URL.indexOf('http') !== 0) {
      document.getElementById('lg-erro').textContent = 'Falta colocar a URL do Apps Script em js/config.js.';
    }
    if (Auth.sessao()) this.mostrarApp(); else this.mostrarLogin();
  },

  async entrar() {
    const erro = document.getElementById('lg-erro');
    erro.textContent = '';
    const r = await Api.chamar('login', {
      usuario: document.getElementById('lg-usuario').value,
      pin: document.getElementById('lg-pin').value
    }, false);
    if (!r.ok) { erro.textContent = r.erro; return; }
    Auth.salvar(r);
    document.getElementById('lg-pin').value = '';
    this.mostrarApp();
  },

  // Relatório "Desbrava Di Solle" (relatorio.html) numa janela
  abrirRelatorio() {
    Janela.abrir('<iframe src="relatorio.html?embed=1&v=20261207-2" class="quadro-rel" title="Desbrava Di Solle"></iframe>', true);
    document.querySelector('.janela').classList.add('rel');
  },

  mostrarLogin() {
    Janela.fechar();
    document.getElementById('tela-app').hidden = true;
    document.getElementById('tela-login').hidden = false;
  },

  mostrarApp() {
    const s = Auth.sessao();
    document.getElementById('tela-login').hidden = true;
    document.getElementById('tela-app').hidden = false;
    document.getElementById('quem').textContent = s.usuario;
    const sel = document.getElementById('ver-quem');
    sel.hidden = s.perfil !== 'admin';
    if (s.perfil === 'admin') {
      sel.innerHTML = '<option value="">Todos</option><option value="SEM DONO">Sem dono</option>' +
        (s.usuarios || []).map(n => `<option>${U.esc(n)}</option>`).join('');
    }
    Quadro.carregar();
  }
};

App.iniciar();
