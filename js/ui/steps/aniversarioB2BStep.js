// B2B: editor do card de Feliz Aniversário (js/b2b/aniversario.js).
//
// Um passo só, com a prévia grande ao lado. A pessoa muda os dois textos e as
// duas fotos; card e story usam o mesmo conteúdo. A foto é enquadrada no quadro
// do formulário (mouse, toque ou setas) ou arrastando na própria prévia (mouse),
// onde também dá para soltar um arquivo em cima do polaroid.
//
// Como nos editores do Lazer e da placa de avaliação, o passo monta o próprio
// DOM e o atualiza direto (um setState a cada tecla recriaria os campos).

import { getState, goToStep } from '../../state.js';
import { icon } from '../icons.js';
import { showToast, confirmModal } from '../common.js';
import { comemorar } from '../confetti.js';
import { canvasToBlob } from '../../canvas/export.js';
import { baixarRegistrando } from '../../nuvem/downloads.js';
import { janelaDaFoto } from '../../rh/cardRenderer.js';
import {
  FORMATOS,
  TEXTOS_PADRAO,
  ASPECTO_FOTO,
  estadoInicial,
  getFormatoB2B,
  fotosOriginais,
  lerFoto,
  fotoNoPonto,
  moverFoto,
  desenharAniversario,
} from '../../b2b/aniversario.js';

const ZOOM_MAX = 4;
const NOMES_FOTO = ['Foto da frente', 'Foto de trás'];
const VISOR = { w: 320, h: Math.round(320 / ASPECTO_FOTO) };

let dados = null; // é o próprio state.b2b: "Nova arte" descarta
let raiz = null;
let originais = null;
let quadro = 0;
let ocupado = false;
let resultados = {}; // por formato: { fator, cabe }

const $ = (sel) => raiz?.querySelector(sel);
const fotoAtual = (i) => dados.fotos[i] || originais?.[i];

/** A foto original só vira cópia editável quando alguém mexe nela. */
function fotoEditavel(i) {
  if (!dados.fotos[i]) {
    if (!originais) return null;
    dados.fotos[i] = { ...originais[i], original: true };
  }
  return dados.fotos[i];
}

// ------------------------------------------------------------------ prévia
const rascunho = document.createElement('canvas');

async function desenhar() {
  const minhaRaiz = raiz;
  try {
    const atual = await desenharAniversario($('[data-canvas]'), dados.formatoId, dados);
    const outro = FORMATOS.find((f) => f.id !== dados.formatoId);
    // o outro formato também é conferido: o texto pode caber em um e não no outro
    const outroRel = await desenharAniversario(rascunho, outro.id, dados);
    if (minhaRaiz !== raiz) return;
    resultados = { [dados.formatoId]: atual, [outro.id]: outroRel };
    $('[data-canvas]').classList.remove('b2b-carregando');
    pintarAviso();
  } catch (err) {
    console.error(err);
    if (minhaRaiz !== raiz) return;
    resultados = {};
    pintarAviso(err.message);
  }
}

function pedirDesenho() {
  cancelAnimationFrame(quadro);
  quadro = requestAnimationFrame(desenhar);
}

function pintarAviso(falha) {
  const box = $('[data-aviso]');
  if (!box) return;
  const naoCabe = FORMATOS.filter((f) => resultados[f.id] && !resultados[f.id].cabe);
  const menor = Math.min(1, ...Object.values(resultados).map((r) => r.fator));
  let html = '';
  if (falha) html = `<p class="b2b-aviso b2b-aviso--erro">${icon('alertTriangle', { size: 16 })}<span>${falha}</span></p>`;
  else if (naoCabe.length)
    html = `<p class="b2b-aviso b2b-aviso--erro">${icon('alertTriangle', { size: 16 })}<span>O texto não cabe no ${naoCabe
      .map((f) => f.nome.toLowerCase())
      .join(' nem no ')}. Escreva menos palavras para liberar o download.</span></p>`;
  else if (menor < 0.85)
    html = `<p class="b2b-aviso b2b-aviso--atencao">${icon('info', { size: 16 })}<span>Texto longo: a letra foi reduzida para ${Math.round(
      menor * 100
    )}% para caber. Confira se continua fácil de ler.</span></p>`;
  if (box.innerHTML !== html) box.innerHTML = html;

  for (const el of raiz.querySelectorAll('[data-campo]')) el.setAttribute('aria-invalid', String(naoCabe.length > 0));
  const pronto = (id) => Boolean(resultados[id]?.cabe);
  $('[data-baixar="um"]').disabled = ocupado || !pronto(dados.formatoId);
  $('[data-baixar="todos"]').disabled = ocupado || !FORMATOS.every((f) => pronto(f.id));
}

function pintarFormato() {
  const f = getFormatoB2B(dados.formatoId);
  raiz.querySelectorAll('[data-formato]').forEach((b) => {
    const ativo = b.dataset.formato === f.id;
    b.setAttribute('aria-checked', String(ativo));
    b.tabIndex = ativo ? 0 : -1;
  });
  const c = $('[data-canvas]');
  c.style.aspectRatio = `${f.largura} / ${f.altura}`;
  c.setAttribute('aria-label', `Prévia do ${f.nome.toLowerCase()} de Feliz Aniversário`);
  $('[data-baixar="um"] span').textContent = `Baixar ${f.nome.toLowerCase()}`;
}

// ------------------------------------------------------------------- fotos
function pintarVisor(i) {
  const foto = fotoAtual(i);
  const cartao = $(`[data-foto="${i}"]`);
  if (!foto || !cartao) return;
  const c = cartao.querySelector('[data-visor]');
  const ctx = c.getContext('2d');
  const j = janelaDaFoto(foto, ASPECTO_FOTO);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(foto.img, j.x, j.y, j.w, j.h, 0, 0, c.width, c.height);
  const zoom = cartao.querySelector('[data-zoom]');
  zoom.value = String(foto.zoom);
  zoom.setAttribute('aria-valuetext', `${Math.round(foto.zoom * 100)}%`);
  cartao.querySelector('[data-original]').hidden = !dados.fotos[i];
}

function mudouFoto(i) {
  pintarVisor(i);
  pedirDesenho();
}

async function receberArquivo(i, file) {
  if (!file) return;
  const meus = dados;
  try {
    const foto = await lerFoto(file);
    if (meus !== dados) return;
    dados.fotos[i] = foto;
    mudouFoto(i);
  } catch (err) {
    showToast(err.message, { type: 'error', duration: 5000 });
  }
}

function mudarZoom(i, valor) {
  const foto = fotoEditavel(i);
  if (!foto) return;
  foto.zoom = Math.min(ZOOM_MAX, Math.max(1, valor));
  moverFoto(foto, 0, 0); // reencosta na borda ao afastar
  mudouFoto(i);
}

function ligarFoto(cartao) {
  const i = Number(cartao.dataset.foto);
  const visor = cartao.querySelector('[data-visor]');
  const arquivo = cartao.querySelector('[data-arquivo]');

  cartao.querySelector('[data-escolher]').addEventListener('click', () => arquivo.click());
  arquivo.addEventListener('change', async () => {
    await receberArquivo(i, arquivo.files?.[0]);
    arquivo.value = ''; // permite escolher o mesmo arquivo de novo
  });
  cartao.querySelector('[data-original]').addEventListener('click', () => {
    dados.fotos[i] = null;
    mudouFoto(i);
    cartao.querySelector('[data-escolher]').focus({ preventScroll: true });
  });
  cartao.querySelector('[data-zoom]').addEventListener('input', (e) => mudarZoom(i, Number(e.target.value)));

  // Arrastar move; um clique ou toque parado leva aquele ponto para o centro
  // (alternativa para quem não consegue arrastar).
  let ultimo = null;
  let inicio = null;
  visor.addEventListener('pointerdown', (e) => {
    if (e.button || !fotoEditavel(i)) return;
    visor.setPointerCapture(e.pointerId);
    ultimo = { x: e.clientX, y: e.clientY };
    inicio = { ...ultimo, arrastou: false };
  });
  visor.addEventListener('pointermove', (e) => {
    if (!ultimo) return;
    if (!inicio.arrastou && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < 5) return;
    inicio.arrastou = true;
    const r = visor.getBoundingClientRect();
    moverFoto(fotoEditavel(i), (e.clientX - ultimo.x) / r.width, (e.clientY - ultimo.y) / r.height);
    ultimo = { x: e.clientX, y: e.clientY };
    mudouFoto(i);
  });
  visor.addEventListener('pointerup', (e) => {
    if (ultimo && !inicio.arrastou) {
      const r = visor.getBoundingClientRect();
      moverFoto(fotoEditavel(i), 0.5 - (e.clientX - r.left) / r.width, 0.5 - (e.clientY - r.top) / r.height);
      mudouFoto(i);
    }
    ultimo = null;
  });
  visor.addEventListener('pointercancel', () => (ultimo = null));
  visor.addEventListener('keydown', (e) => {
    const passo = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] }[e.key];
    if (passo) {
      if (!fotoEditavel(i)) return;
      moverFoto(dados.fotos[i], ...passo);
      mudouFoto(i);
    } else if (e.key === '+' || e.key === '=') mudarZoom(i, (fotoAtual(i)?.zoom || 1) + 0.1);
    else if (e.key === '-') mudarZoom(i, (fotoAtual(i)?.zoom || 1) - 0.1);
    else return;
    e.preventDefault();
  });
  ligarSoltar(cartao, () => i);
}

/** Aceita um arquivo solto em `el`; `qual(e)` diz em que foto ele cai (-1 = nenhuma). */
function ligarSoltar(el, qual) {
  const marcar = (i) =>
    raiz.querySelectorAll('[data-foto]').forEach((c) => c.classList.toggle('b2b-foto--alvo', Number(c.dataset.foto) === i));
  el.addEventListener('dragover', (e) => {
    if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
    e.preventDefault();
    const i = qual(e);
    e.dataTransfer.dropEffect = i < 0 ? 'none' : 'copy';
    marcar(i);
  });
  el.addEventListener('dragleave', () => marcar(-1));
  el.addEventListener('drop', (e) => {
    e.preventDefault();
    marcar(-1);
    const i = qual(e);
    if (i >= 0) receberArquivo(i, e.dataTransfer.files?.[0]);
  });
}

/** Na prévia, o mouse arrasta a foto dentro do polaroid. No toque, a página rola. */
function ligarPrevia() {
  const c = $('[data-canvas]');
  const ponto = (e) => {
    const r = c.getBoundingClientRect();
    const f = getFormatoB2B(dados.formatoId);
    return { x: ((e.clientX - r.left) / r.width) * f.largura, y: ((e.clientY - r.top) / r.height) * f.altura, f };
  };
  const qual = (e) => {
    const p = ponto(e);
    return fotoNoPonto(p.f, p.x, p.y);
  };
  let arraste = null;
  c.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button) return;
    const i = qual(e);
    if (i < 0 || !fotoEditavel(i)) return;
    c.setPointerCapture(e.pointerId);
    arraste = { i, ...ponto(e) };
    c.style.cursor = 'grabbing';
  });
  c.addEventListener('pointermove', (e) => {
    if (!arraste) {
      c.style.cursor = qual(e) < 0 ? '' : 'grab';
      return;
    }
    const p = ponto(e);
    const lugar = p.f.fotos[arraste.i];
    const r = (-lugar.graus * Math.PI) / 180; // desfaz a inclinação do polaroid
    const dx = p.x - arraste.x;
    const dy = p.y - arraste.y;
    moverFoto(
      dados.fotos[arraste.i],
      (dx * Math.cos(r) - dy * Math.sin(r)) / lugar.w,
      (dx * Math.sin(r) + dy * Math.cos(r)) / lugar.h
    );
    arraste.x = p.x;
    arraste.y = p.y;
    mudouFoto(arraste.i);
  });
  for (const ev of ['pointerup', 'pointercancel'])
    c.addEventListener(ev, () => {
      arraste = null;
      c.style.cursor = '';
    });
  ligarSoltar(c, qual);
}

// ---------------------------------------------------------------- download
function baixarBlob(blob, nome) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

async function baixar(btn) {
  if (ocupado) return;
  const formatos = btn.dataset.baixar === 'todos' ? FORMATOS : [getFormatoB2B(dados.formatoId)];
  const original = btn.innerHTML;
  ocupado = true;
  pintarAviso();
  btn.innerHTML = `${icon('spinner', { size: 17, className: 'spinner' })}<span>Preparando…</span>`;
  try {
    await baixarRegistrando(
      {
        setorId: 'b2b',
        setor: 'B2B',
        peca: 'Feliz Aniversário',
        formato: formatos.map((f) => f.nome).join(' e '),
        tipo: 'PNG',
        quantidade: formatos.length,
      },
      async () => {
        for (const f of formatos) {
          const tela = document.createElement('canvas');
          const rel = await desenharAniversario(tela, f.id, dados);
          if (!rel.cabe) throw new Error('O texto não cabe na arte. Escreva menos palavras.');
          baixarBlob(await canvasToBlob(tela), `pratagy-feliz-aniversario-${f.id}.png`);
        }
      }
    );
    showToast(formatos.length > 1 ? 'Card e story baixados.' : `${formatos[0].nome} baixado.`, { type: 'success' });
    comemorar();
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Não foi possível gerar a imagem. Tente de novo.', { type: 'error' });
  } finally {
    ocupado = false;
    if (btn.isConnected) {
      btn.innerHTML = original;
      pintarFormato();
      pintarAviso();
      if (document.activeElement === document.body) btn.focus({ preventScroll: true });
    }
  }
}

async function restaurar() {
  const ok = await confirmModal({
    title: 'Voltar à arte original?',
    message: 'Os dois textos e as duas fotos voltam a ser os da arte oficial. O que você escreveu e enviou será descartado.',
    confirmLabel: 'Voltar à original',
    tone: 'danger',
  });
  if (!ok || !raiz) return;
  Object.assign(dados, TEXTOS_PADRAO, { fotos: [null, null] });
  raiz.querySelectorAll('[data-campo]').forEach((el) => (el.value = dados[el.dataset.campo]));
  [0, 1].forEach(pintarVisor);
  pedirDesenho();
}

// ------------------------------------------------------------------- passo
const cartaoFoto = (i) => `
  <div data-foto="${i}" role="group" aria-label="${NOMES_FOTO[i]}" class="b2b-foto">
    <div class="b2b-polaroid">
      <canvas data-visor width="${VISOR.w}" height="${VISOR.h}" tabindex="0" role="img"
        aria-label="Enquadramento da ${NOMES_FOTO[i].toLowerCase()}. Use as setas para mover e + ou - para o zoom."></canvas>
      <p>${NOMES_FOTO[i]}</p>
    </div>
    <label class="b2b-zoom">Zoom
      <input type="range" data-zoom min="1" max="${ZOOM_MAX}" step="0.05" value="1" />
    </label>
    <input type="file" accept="image/*" data-arquivo class="hidden" tabindex="-1" aria-label="Arquivo da ${NOMES_FOTO[i].toLowerCase()}" />
    <button type="button" data-escolher class="b2b-botao b2b-botao--secundario">${icon('upload', { size: 16 })}<span>Trocar foto</span></button>
    <button type="button" data-original hidden class="b2b-link">${icon('undo', { size: 14 })} Usar a foto original</button>
  </div>`;

export function renderAniversarioB2BStep(container) {
  const state = getState();
  if (state.setorId !== 'b2b') {
    goToStep('setor');
    return;
  }
  if (container.dataset.sig === 'b2b' && container.querySelector('[data-b2b-root]')) return;
  container.dataset.sig = 'b2b';
  if (!state.b2b) state.b2b = estadoInicial();
  dados = state.b2b;
  resultados = {};

  container.innerHTML = `
    <div data-b2b-root>
      <button type="button" data-back
        class="mb-4 inline-flex min-h-[2.75rem] items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-brand-blue">
        ${icon('arrowLeft', { size: 16 })} Voltar aos setores
      </button>

      <h1 class="font-fibra text-2xl font-extrabold text-brand-deep sm:text-3xl">Card de Feliz Aniversário</h1>
      <p class="mt-1 max-w-[62ch] text-slate-500">Escreva a mensagem, troque as fotos e baixe o card e o story para enviar ao parceiro.</p>

      <div class="b2b-grade mt-6">
        <form data-form class="min-w-0" autocomplete="off" onsubmit="return false">
          <h2 class="b2b-titulo">Textos</h2>
          <p class="b2b-dica">Ficam entre “Parabéns” e “Feliz Aniversário”. Enter quebra a linha.</p>

          <label for="b2b-mensagem" class="b2b-rotulo">Mensagem em negrito</label>
          <textarea id="b2b-mensagem" data-campo="mensagem" rows="3" maxlength="260" spellcheck="true"
            aria-describedby="b2b-aviso" class="b2b-campo b2b-campo--forte" placeholder="Ex.: Hoje é o seu dia!"></textarea>

          <label for="b2b-agradecimento" class="b2b-rotulo">Agradecimento</label>
          <textarea id="b2b-agradecimento" data-campo="agradecimento" rows="2" maxlength="220" spellcheck="true"
            aria-describedby="b2b-aviso" class="b2b-campo" placeholder="Ex.: Obrigado por fazer parte da nossa história."></textarea>

          <div data-aviso id="b2b-aviso" aria-live="polite"></div>

          <h2 class="b2b-titulo mt-8">Fotos</h2>
          <p class="b2b-dica">Arraste para enquadrar, ou toque no ponto que deve ficar no centro. As fotos que você enviar ficam só neste navegador e somem ao fechar a página.</p>
          <div class="b2b-fotos">${cartaoFoto(0)}${cartaoFoto(1)}</div>

          <button type="button" data-restaurar class="b2b-link mt-5">${icon('undo', { size: 14 })} Voltar à arte original</button>
        </form>

        <aside data-previa class="b2b-lado" aria-label="Prévia e download">
          <div role="radiogroup" aria-label="Formato da prévia" class="b2b-formatos">
            ${FORMATOS.map(
              (f) => `<button type="button" role="radio" data-formato="${f.id}">${f.nome} <small>${f.medida}</small></button>`
            ).join('')}
          </div>
          <div class="b2b-palco"><canvas data-canvas role="img" class="b2b-carregando"></canvas></div>
          <div class="b2b-acoes">
            <button type="button" data-baixar="um" disabled class="b2b-botao b2b-botao--primario">${icon('download', { size: 17 })}<span>Baixar card</span></button>
            <button type="button" data-baixar="todos" disabled class="b2b-botao b2b-botao--secundario">${icon('layers', { size: 17 })}<span>Baixar os dois</span></button>
          </div>
        </aside>
      </div>
    </div>`;
  raiz = container.querySelector('[data-b2b-root]');

  raiz.querySelector('[data-back]').addEventListener('click', () => goToStep('setor'));
  raiz.querySelectorAll('[data-campo]').forEach((el) => {
    el.value = dados[el.dataset.campo];
    el.addEventListener('input', () => {
      dados[el.dataset.campo] = el.value;
      pedirDesenho();
    });
  });
  raiz.querySelectorAll('[data-foto]').forEach(ligarFoto);
  raiz.querySelector('[data-restaurar]').addEventListener('click', restaurar);
  raiz.querySelectorAll('[data-baixar]').forEach((b) => b.addEventListener('click', () => baixar(b)));

  const formatos = raiz.querySelector('.b2b-formatos');
  const escolher = (id) => {
    dados.formatoId = id;
    pintarFormato();
    pedirDesenho();
  };
  formatos.addEventListener('click', (e) => {
    const b = e.target.closest('[data-formato]');
    if (b) escolher(b.dataset.formato);
  });
  formatos.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    escolher(FORMATOS.find((f) => f.id !== dados.formatoId).id);
    formatos.querySelector('[aria-checked="true"]').focus();
  });

  ligarPrevia();
  pintarFormato();
  pedirDesenho();
  fotosOriginais()
    .then((fotos) => {
      originais = fotos;
      [0, 1].forEach(pintarVisor);
    })
    .catch(() => {}); // a falha já aparece no aviso da prévia
}
