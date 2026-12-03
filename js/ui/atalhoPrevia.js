// Atalho "Ver prévia" do celular e do tablet.
//
// Abaixo de 1024 px a prévia não fica ao lado do formulário: ela desce para o
// fim da página (no editor de Esportes e Lazer, mais de 4.000 px abaixo do
// primeiro campo). Este botão fixo no pé da tela leva até a prévia e, de lá,
// devolve ao ponto exato em que a pessoa estava editando.
//
// Cada passo diz onde está a sua prévia (seletor CSS); sem prévia, sem botão.
// Some enquanto um campo está com foco (o teclado do celular está aberto e o
// botão cobriria o que se digita) e quando a prévia já está na tela.

import { icon } from './icons.js';

const LARGURA_COM_PREVIA_AO_LADO = '(min-width: 1024px)';
const movimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)');
const telaLarga = window.matchMedia(LARGURA_COM_PREVIA_AO_LADO);

let alvo = null;
let alvoVisivel = false;
let voltarPara = null; // scrollY de onde a pessoa saiu para ver a prévia
let chegou = false; // a prévia já apareceu na tela depois do salto
let digitando = false;
let observador = null;

const botao = document.createElement('button');
botao.type = 'button';
botao.className = 'atalho-previa';
botao.hidden = true;
document.body.appendChild(botao);

function rolar(opcoes) {
  window.scrollTo({ ...opcoes, behavior: movimentoReduzido.matches ? 'auto' : 'smooth' });
}

function atualizar() {
  const voltando = alvoVisivel && voltarPara !== null;
  const mostrar = Boolean(alvo) && !telaLarga.matches && !digitando && (!alvoVisivel || voltando);
  botao.hidden = !mostrar;
  document.body.classList.toggle('com-atalho-previa', Boolean(alvo) && !telaLarga.matches);
  if (!mostrar) return;
  const modo = voltando ? 'voltar' : 'ver';
  if (botao.dataset.modo === modo) return;
  botao.dataset.modo = modo;
  botao.innerHTML = voltando
    ? `${icon('arrowUp', { size: 18 })}<span>Voltar à edição</span>`
    : `${icon('eye', { size: 18 })}<span>Ver prévia</span>`;
}

botao.addEventListener('click', () => {
  if (!alvo) return;
  if (botao.dataset.modo === 'voltar') {
    const destino = voltarPara;
    voltarPara = null;
    chegou = false;
    rolar({ top: destino });
  } else {
    voltarPara = window.scrollY;
    chegou = false;
    const r = alvo.getBoundingClientRect();
    // Centraliza a prévia; se ela for mais alta que a tela, alinha o topo.
    const folga = Math.max(16, (window.innerHeight - r.height) / 2);
    rolar({ top: window.scrollY + r.top - folga });
  }
  atualizar();
});

const ehCampo = (el) => el?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, select, [contenteditable="true"]');
document.addEventListener('focusin', (e) => {
  digitando = ehCampo(e.target);
  atualizar();
});
document.addEventListener('focusout', () => {
  // Espera o próximo foco: pular de um campo para outro não pisca o botão.
  setTimeout(() => {
    digitando = ehCampo(document.activeElement);
    atualizar();
  }, 0);
});
telaLarga.addEventListener('change', atualizar);

/**
 * Aponta o atalho para a prévia do passo atual. Chamado a cada render.
 * @param {string|null} seletor - onde está a prévia; null quando o passo não tem.
 */
export function configurarAtalhoPrevia(seletor) {
  const novo = seletor ? document.querySelector(seletor) : null;
  if (novo === alvo) {
    atualizar();
    return;
  }
  observador?.disconnect();
  alvo = novo;
  alvoVisivel = false;
  voltarPara = null;
  chegou = false;
  if (alvo) {
    observador = new IntersectionObserver(
      ([entrada]) => {
        // "Visível" = boa parte da prévia na tela, não só uma borda.
        alvoVisivel = entrada.intersectionRatio >= 0.35 || entrada.intersectionRect.height >= window.innerHeight * 0.5;
        // O "voltar" vale até a pessoa sair da prévia por conta própria. Durante
        // o salto até ela a prévia ainda não apareceu, então nada é descartado.
        if (voltarPara !== null) {
          if (alvoVisivel) chegou = true;
          else if (chegou) {
            voltarPara = null;
            chegou = false;
          }
        }
        atualizar();
      },
      { threshold: [0, 0.35, 0.6, 1] }
    );
    observador.observe(alvo);
  }
  atualizar();
}
