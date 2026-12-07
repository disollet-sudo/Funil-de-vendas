// Funções pequenas usadas em vários arquivos
const U = {
  esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  hoje() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  },
  somaDias(n) {
    const d = new Date(); d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  },
  dataBR(iso) {
    if (!iso) return '';
    const p = iso.slice(0, 10).split('-');
    return p[2] + '/' + p[1] + (iso.length > 10 ? ' ' + iso.slice(11) : '');
  },
  normal(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  },
  // Número para ligar (tel:)
  telLink(tel) {
    const d = String(tel || '').split('/')[0].replace(/\D/g, '');
    return d ? 'tel:+' + (d.indexOf('55') === 0 && d.length >= 12 ? d : '55' + d.replace(/^0+/, '')) : '';
  },
  // Abertura curta e variada, conforme a hora do dia
  abertura() {
    const h = new Date().getHours();
    const s = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const op = [s + ', tudo bem?', s + '! Tudo bem?', 'Olá, ' + s.toLowerCase() + '! Tudo bem?', s + ', tudo certo?'];
    return op[Math.floor(Math.random() * op.length)];
  },
  zapLink(num, comAbertura) {
    const d = String(num || '').replace(/\D/g, '');
    if (!d) return '';
    return 'https://wa.me/' + d + (comAbertura ? '?text=' + encodeURIComponent(U.abertura()) : '');
  },
  brl(n) {
    return (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  },
  // Aceita "1.250,50", "1250.5", "R$ 1.250"
  lerValor(v) {
    let s = String(v || '').replace(/[^\d,.-]/g, '');
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    const n = Number(s);
    return isNaN(n) ? 0 : Math.round(n * 100) / 100;
  },
  // 135 -> "2h 15min"
  tempo(min) {
    min = Math.round(Number(min) || 0);
    if (min < 60) return min + 'min';
    return Math.floor(min / 60) + 'h' + (min % 60 ? ' ' + (min % 60) + 'min' : '');
  },
  aviso(msg, ruim) {
    const el = document.getElementById('aviso');
    el.textContent = msg;
    el.className = 'aviso' + (ruim ? ' ruim' : '');
    el.hidden = false;
    clearTimeout(U._t);
    U._t = setTimeout(() => { el.hidden = true; }, ruim ? 5000 : 2500);
  }
};

// Janela única: Janela.abrir(html, larga?) / Janela.fechar()
const Janela = {
  abrir(html, larga) {
    document.getElementById('janela-conteudo').innerHTML = html;
    document.querySelector('.janela').classList.toggle('larga', !!larga);
    document.querySelector('.janela').classList.remove('rel');
    document.getElementById('fundo').hidden = false;
  },
  fechar() { document.getElementById('fundo').hidden = true; },
  el(id) { return document.getElementById(id); }
};
