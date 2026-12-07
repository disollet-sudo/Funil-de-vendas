// Relatório "Desbrava Di Solle": o que cada pessoa fez no período
// Abre sozinho (relatorio.html) ou dentro de outro app (relatorio.html?embed=1)
const App = {
  dados: null,

  iniciar() {
    if (/[?&]embed=1/.test(location.search)) document.body.classList.add('embed');
    document.getElementById('form-login').onsubmit = ev => { ev.preventDefault(); this.entrar(); };
    document.getElementById('bt-sair').onclick = () => { Auth.limpar(); this.mostrarLogin(); };
    document.getElementById('f-ok').onclick = () => { this.marcarAtalho(''); this.carregar(); };
    document.getElementById('f-quem').onchange = () => this.carregar();
    document.querySelectorAll('#atalhos [data-p]').forEach(b => b.onclick = () => this.periodo(b.dataset.p));
    if (Auth.sessao()) this.mostrarRel(); else this.mostrarLogin();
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
    this.mostrarRel();
  },

  mostrarLogin() {
    document.getElementById('tela-rel').hidden = true;
    document.getElementById('tela-login').hidden = false;
  },

  mostrarRel() {
    const s = Auth.sessao();
    document.getElementById('tela-login').hidden = true;
    document.getElementById('tela-rel').hidden = false;
    document.getElementById('quem').textContent = s.usuario;
    const sel = document.getElementById('f-quem');
    const gestao = s.perfil === 'admin' || s.perfil === 'gestor';
    sel.hidden = !gestao;
    sel.innerHTML = '<option value="">Todas as pessoas</option>' +
      (s.usuarios || []).map(n => `<option>${U.esc(n)}</option>`).join('');
    this.periodo('hoje');
  },

  marcarAtalho(p) {
    document.querySelectorAll('#atalhos [data-p]').forEach(b => b.classList.toggle('ativo', b.dataset.p === p));
  },

  periodo(p) {
    const d = new Date();
    const iso = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
    let de = new Date(d), ate = new Date(d);
    if (p === 'ontem') { de.setDate(d.getDate() - 1); ate = new Date(de); }
    if (p === '7') de.setDate(d.getDate() - 6);
    if (p === 'mes') de = new Date(d.getFullYear(), d.getMonth(), 1);
    if (p === 'mesant') { de = new Date(d.getFullYear(), d.getMonth() - 1, 1); ate = new Date(d.getFullYear(), d.getMonth(), 0); }
    document.getElementById('f-de').value = iso(de);
    document.getElementById('f-ate').value = iso(ate);
    this.marcarAtalho(p);
    this.carregar();
  },

  async carregar() {
    const r = await Api.chamar('relatorio', {
      de: document.getElementById('f-de').value,
      ate: document.getElementById('f-ate').value,
      usuario: document.getElementById('f-quem').value
    });
    if (!r.ok) { if (!r.sessaoExpirada) U.aviso(r.erro || 'Erro ao carregar.', true); return; }
    this.dados = r;
    this.desenhar();
  },

  desenhar() {
    const r = this.dados;
    document.getElementById('rel-periodo').textContent =
      r.de === r.ate ? U.dataBR(r.de) + '/' + r.de.slice(0, 4) : U.dataBR(r.de) + ' a ' + U.dataBR(r.ate) + '/' + r.ate.slice(0, 4);
    // só quem fez algo ou ficou com o app aberto
    const fez = x => x.acoes || x.minutos || x.puxados;
    const pessoas = Object.keys(r.porUsuario).filter(p => fez(r.porUsuario[p])).sort();
    const t = pessoas.reduce((a, p) => {
      Object.keys(r.porUsuario[p]).forEach(k => a[k] = (a[k] || 0) + r.porUsuario[p][k]);
      return a;
    }, {});
    const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '-';

    let h = `<div class="kpis">
      <div class="kpi"><b>${t.chamados || 0}</b><span>clientes chamados</span><em>${t.primeiros || 0} primeiro contato</em></div>
      <div class="kpi"><b>${t.respostas || 0}</b><span>responderam</span><em>${pct(t.respostas, t.primeiros)} dos novos contatos</em></div>
      <div class="kpi roxo"><b>${t.orcamentos || 0}</b><span>orçamentos</span><em>${U.brl(t.valorOrcamentos)}</em></div>
      <div class="kpi verde"><b>${t.pedidos || 0}</b><span>pedidos feitos</span><em>${U.brl(t.valorPedidos)}</em></div>
      <div class="kpi"><b>${U.tempo(t.minutos)}</b><span>tempo no app</span><em>${t.puxados || 0} prospects puxados</em></div>
      <div class="kpi"><b>${t.descartes || 0}</b><span>descartados</span><em>Orçamentos abertos: ${U.brl(r.abertoOrcamento)}</em></div>
    </div>`;

    // Por pessoa
    h += '<h3>Por pessoa</h3><div class="caixa">';
    h += pessoas.length ? `<table class="tab"><tr><th>Pessoa</th><th>Chamados</th><th>1º contato</th><th>Responderam</th>
      <th>Orçamentos</th><th>R$ orçado</th><th>Pedidos</th><th>R$ pedidos</th><th>Descartes</th><th>Tempo no app</th><th>Média/dia</th></tr>` +
      pessoas.map(p => {
        const s = r.porUsuario[p];
        return `<tr><td><b>${U.esc(p)}</b></td><td>${s.chamados}</td><td>${s.primeiros}</td><td>${s.respostas}</td>
          <td>${s.orcamentos}</td><td>${U.brl(s.valorOrcamentos)}</td><td>${s.pedidos}</td><td>${U.brl(s.valorPedidos)}</td>
          <td>${s.descartes}</td><td>${U.tempo(s.minutos)}</td><td>${s.dias ? Math.round(s.chamados / s.dias) + ' chamados' : '-'}</td></tr>`;
      }).join('') + '</table>' : '<div class="vazio">Nenhuma atividade no período.</div>';
    h += '</div>';

    // Dia a dia
    const dias = Object.keys(r.porDia).sort().reverse();
    if (dias.length) {
      const max = Math.max(1, ...dias.map(d => Object.values(r.porDia[d]).reduce((a, x) => Math.max(a, x.chamados), 0)));
      h += '<h3>Dia a dia</h3><div class="caixa"><table class="tab"><tr><th>Dia</th><th>Pessoa</th><th style="text-align:left">Chamados</th><th>Orçamentos</th><th>Pedidos</th><th>Tempo no app</th><th>Entrou / saiu</th></tr>';
      dias.forEach(d => {
        Object.keys(r.porDia[d]).filter(p => pessoas.indexOf(p) >= 0)
          .filter(p => r.porDia[d][p].chamados || r.porDia[d][p].minutos || r.porDia[d][p].orcamentos || r.porDia[d][p].pedidos)
          .sort().forEach((p, i) => {
          const x = r.porDia[d][p];
          h += `<tr><td>${i === 0 ? '<b>' + U.dataBR(d) + '</b>' : ''}</td><td>${U.esc(p)}</td>
            <td style="text-align:left"><span class="barra" style="width:${Math.round(80 * x.chamados / max)}px"></span>${x.chamados}</td>
            <td>${x.orcamentos || ''}</td><td>${x.pedidos || ''}</td><td>${x.minutos ? U.tempo(x.minutos) : ''}</td>
            <td>${x.primeiro ? x.primeiro + ' – ' + x.ultimo : ''}</td></tr>`;
        });
      });
      h += '</table></div>';
    }

    // Quadro agora
    const donos = Object.keys(r.quadro).sort();
    if (donos.length) {
      h += '<h3>Quadro agora</h3><div class="caixa"><table class="tab"><tr><th>Pessoa</th>' +
        r.etapas.map(e => `<th>${U.esc(e.nome)}</th>`).join('') + '</tr>' +
        donos.map(p => `<tr><td>${U.esc(p)}</td>` + r.etapas.map(e => `<td>${r.quadro[p][e.id] || ''}</td>`).join('') + '</tr>').join('') +
        '</table></div>';
    }

    // O que foi feito
    h += `<h3>O que foi feito (${r.atividades.length})</h3><div class="caixa">`;
    h += r.atividades.length ? '<ul class="ativ">' + r.atividades.map(a => `<li>
        <span class="h">${U.dataBR(a.data)}</span><span class="p">${U.esc(a.usuario)}</span>
        <span class="d">${this.descrever(a)}</span><span class="v">${a.valor ? U.brl(a.valor) : ''}</span></li>`).join('') + '</ul>'
      : '<div class="vazio">Nada registrado no período.</div>';
    h += '</div>';

    document.getElementById('rel-corpo').innerHTML = h;
  },

  descrever(a) {
    const cli = `<b>${U.esc(a.nome)}</b>`;
    const obs = a.obs ? ` <span class="o">· ${U.esc(a.obs)}</span>` : '';
    if (a.acao === 'mover') return `${cli}: ${U.esc(a.de)} → ${U.esc(a.para)}${obs}`;
    if (a.acao === 'tentativa') return `${cli}: chamou de novo, sem resposta${obs}`;
    if (a.acao === 'novo') return `${cli}: cadastrado à mão${obs}`;
    if (a.acao === 'editar') return `${cli}: ${U.esc(a.obs)}`;
    return `${cli}: ${U.esc(a.acao)}${obs}`;
  }
};

App.iniciar();
