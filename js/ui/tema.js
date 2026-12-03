// Tema claro/escuro. Script clássico (não-módulo) carregado no <head>: aplica a
// classe `dark` no <html> ANTES da primeira pintura, para a página nunca piscar
// em branco no modo escuro.
//
// Três escolhas: 'sistema' (padrão: segue o dispositivo), 'claro' e 'escuro'.
// A escolha fica guardada neste navegador; "Dispositivo" apaga a preferência.
(function () {
  var CHAVE = 'pratagy-tema';
  var midia = window.matchMedia('(prefers-color-scheme: dark)');

  function lerEscolha() {
    try {
      var v = localStorage.getItem(CHAVE);
      return v === 'claro' || v === 'escuro' ? v : 'sistema';
    } catch (e) {
      return 'sistema';
    }
  }

  function aplicar(escolha) {
    var escuro = escolha === 'escuro' || (escolha === 'sistema' && midia.matches);
    var raiz = document.documentElement;
    raiz.classList.toggle('dark', escuro);
    raiz.dataset.tema = escolha;
    var cor = document.querySelector('meta[name="theme-color"]');
    if (cor) cor.content = escuro ? '#0d2033' : '#ffffff';
    document.querySelectorAll('[data-tema-opcao]').forEach(function (b) {
      var ativo = b.dataset.temaOpcao === escolha;
      b.setAttribute('aria-checked', String(ativo));
      b.tabIndex = ativo ? 0 : -1;
    });
  }

  function escolher(escolha) {
    try {
      if (escolha === 'sistema') localStorage.removeItem(CHAVE);
      else localStorage.setItem(CHAVE, escolha);
    } catch (e) {
      /* navegador sem armazenamento: vale só nesta visita */
    }
    aplicar(escolha);
  }

  aplicar(lerEscolha());

  // O dispositivo trocou de tema (ex.: modo noturno automático do sistema).
  midia.addEventListener('change', function () {
    if (lerEscolha() === 'sistema') aplicar('sistema');
  });
  // Outra aba mudou a escolha.
  window.addEventListener('storage', function (e) {
    if (e.key === CHAVE) aplicar(lerEscolha());
  });

  document.addEventListener('DOMContentLoaded', function () {
    var grupo = document.querySelector('[data-tema-seletor]');
    if (!grupo) return;
    var opcoes = Array.prototype.slice.call(grupo.querySelectorAll('[data-tema-opcao]'));
    aplicar(lerEscolha());
    grupo.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tema-opcao]');
      if (b) escolher(b.dataset.temaOpcao);
    });
    // Setas do teclado, como em qualquer grupo de opções (radiogroup).
    grupo.addEventListener('keydown', function (e) {
      var passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!passo) return;
      e.preventDefault();
      var atual = opcoes.indexOf(document.activeElement);
      var prox = opcoes[(atual + passo + opcoes.length) % opcoes.length];
      escolher(prox.dataset.temaOpcao);
      prox.focus();
    });
  });
})();
