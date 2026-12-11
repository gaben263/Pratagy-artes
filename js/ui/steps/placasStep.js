// Placas Gerais: placa de porta das salas (36,5 × 12,5 cm).
//
// Um passo só: o nome é digitado, a placa se redesenha na hora e sai em PDF no
// tamanho real. Para várias placas, cada nome entra no lote (Enter ou
// "Adicionar ao lote") e "Baixar todas" gera um PDF com uma placa por página ou
// um ZIP com um PDF por placa.
//
// Sem trava de digitação: qualquer nome é aceito. O texto respeita a área de
// escrita do modelo (js/placas/placa.js) quebrando em linhas ou diminuindo; se
// ficar pequeno demais, um aviso sugere abreviar, sem bloquear o download.
//
// Como no Premium, o passo monta o próprio DOM e o atualiza direto: um setState
// global a cada tecla recriaria o campo e o cursor pularia. O lote fica salvo
// neste navegador (nomes de salas não são dados pessoais).

import { getState, goToStep } from '../../state.js';
import { icon } from '../icons.js';
import { escapeHtml, slugify } from '../../utils.js';
import { showToast, confirmModal } from '../common.js';
import { comemorar } from '../confetti.js';
import { baixarRegistrando } from '../../nuvem/downloads.js';
import { carregarJSZip, baixarArquivos } from '../zip.js';
import { baixarBlob } from '../../lazer/exportar.js';
import {
  PLACA, AREA_MM, LIMITE_AVISO, desenharPlaca, prepararPlaca, pdfDasPlacas, textoNaPlaca,
} from '../../placas/placa.js';

const CHAVE_LOTE = 'pratagy-placas-lote';
const CHAVE_SAIDA = 'pratagy-placas-saida';

let raiz = null;
let lote = [];
let editando = null; // id do item do lote em edição
let maiusculas = true;
let saida = 'pdf'; // 'pdf' (um arquivo, uma placa por página) | 'zip'
let ultimo = { vazio: true, proporcao: 1, linhas: [] };
let pedidoDesenho = 0;
let ocupado = false;

// ------------------------------------------------------------- persistência
function lerLote() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_LOTE) || '[]');
    lote = Array.isArray(salvo) ? salvo.filter((p) => p && typeof p.texto === 'string') : [];
    if (localStorage.getItem(CHAVE_SAIDA) === 'zip') saida = 'zip';
  } catch {
    lote = [];
  }
}

function gravarLote() {
  try {
    localStorage.setItem(CHAVE_LOTE, JSON.stringify(lote));
  } catch {
    // sem armazenamento: o lote vale só até recarregar
  }
}

const novoId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const campo = () => raiz.querySelector('#pl-nome');
const textoAtual = () => campo().value;
const nomeArquivo = (p) => `placa-porta-${slugify(textoNaPlaca(p.texto, p.maiusculas)) || 'sala'}`;
const exibir = (p) => escapeHtml(textoNaPlaca(p.texto, p.maiusculas));

// ------------------------------------------------------------------ prévia
async function desenharPrevia() {
  const pedido = ++pedidoDesenho;
  const canvas = raiz.querySelector('[data-canvas]');
  const largura = raiz.querySelector('.pl-placa').clientWidth || 800;
  const escala = Math.min(1, (largura * Math.min(window.devicePixelRatio || 1, 2)) / PLACA.largura);
  // desenha num canvas fora da tela e só troca se ainda for o pedido mais novo
  const tmp = document.createElement('canvas');
  try {
    const r = await desenharPlaca(tmp, { texto: textoAtual(), maiusculas }, { escala, rascunho: 'Nome da sala' });
    if (pedido !== pedidoDesenho) return;
    canvas.width = tmp.width;
    canvas.height = tmp.height;
    canvas.getContext('2d').drawImage(tmp, 0, 0);
    canvas.setAttribute('aria-label', r.vazio ? 'Prévia da placa, ainda sem nome' : `Prévia da placa: ${r.linhas.join(' ')}`);
    ultimo = r;
    pintarStatus();
  } catch (err) {
    console.error(err);
    raiz.querySelector('[data-status]').innerHTML = `<span class="pl-status pl-status--erro">${icon('alertTriangle', { size: 15 })}${escapeHtml(err.message)}</span>`;
  }
}

function pintarStatus() {
  const el = raiz.querySelector('[data-status]');
  const pct = Math.round(ultimo.proporcao * 100);
  const n = ultimo.linhas.length;
  let html;
  if (ultimo.vazio) {
    html = `<span class="pl-status">${icon('info', { size: 15 })}A linha tracejada mostra o espaço do texto. Nome longo quebra em linhas ou diminui para caber.</span>`;
  } else if (ultimo.proporcao < LIMITE_AVISO) {
    html = `<span class="pl-status pl-status--aviso">${icon('alertTriangle', { size: 15 })}O nome ficou com ${pct}% do tamanho do modelo e pode ser difícil de ler de longe. Se der, abrevie.</span>`;
  } else {
    const linhas = n > 1 ? `Em ${n} linhas, ` : '';
    const tamanho = pct >= 99 ? (n > 1 ? 'no tamanho do modelo.' : 'No tamanho do modelo.') : `${linhas ? '' : 'Com '}${pct}% do tamanho do modelo.`;
    html = `<span class="pl-status pl-status--ok">${icon('checkCircle', { size: 15 })}${linhas}${tamanho}</span>`;
  }
  el.innerHTML = html;
  const tem = Boolean(textoAtual().trim());
  raiz.querySelector('[data-baixar-uma]').disabled = !tem || ocupado;
  pintarPendente();
}

// -------------------------------------------------------------------- lote
function adicionarAoLote() {
  const texto = textoAtual().replace(/\s+/g, ' ').trim();
  if (!texto) {
    showToast('Digite o nome da sala para adicionar ao lote.', { type: 'error' });
    campo().focus();
    return;
  }
  let id;
  if (editando && lote.some((p) => p.id === editando)) {
    id = editando;
    lote = lote.map((p) => (p.id === editando ? { ...p, texto, maiusculas } : p));
    showToast('Placa atualizada no lote.', { type: 'success' });
  } else {
    id = novoId();
    lote.push({ id, texto, maiusculas });
    showToast(`Adicionada ao lote. ${lote.length} ${lote.length === 1 ? 'placa' : 'placas'} no lote.`, { type: 'success' });
  }
  editando = null;
  gravarLote();
  campo().value = '';
  campo().focus();
  pintarEdicao();
  montarLote(id);
  desenharPrevia();
}

function editarItem(id) {
  const p = lote.find((x) => x.id === id);
  if (!p) return;
  editando = id;
  maiusculas = p.maiusculas !== false;
  raiz.querySelector('[data-maiusculas]').checked = maiusculas;
  raiz.toggleAttribute('data-maiusculas-on', maiusculas);
  campo().value = p.texto;
  pintarEdicao();
  montarLote();
  desenharPrevia();
  campo().focus();
  campo().select();
  raiz.querySelector('[data-previa]').scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
}

function cancelarEdicao() {
  editando = null;
  campo().value = '';
  pintarEdicao();
  montarLote();
  desenharPrevia();
  campo().focus();
}

function removerItem(id) {
  const i = lote.findIndex((p) => p.id === id);
  if (i === -1) return;
  const [removido] = lote.splice(i, 1);
  if (editando === id) {
    editando = null;
    pintarEdicao();
  }
  gravarLote();
  montarLote();
  showToast(`“${textoNaPlaca(removido.texto, removido.maiusculas)}” saiu do lote.`);
  // foco no próximo item (ou no campo), para quem navega pelo teclado
  const prox = raiz.querySelectorAll('[data-item]')[Math.min(i, lote.length - 1)];
  (prox?.querySelector('[data-acao="remover"]') || campo()).focus();
}

async function limparLote() {
  const ok = await confirmModal({
    title: 'Esvaziar o lote?',
    message: `As ${lote.length} placas saem do lote. Baixe antes, se ainda não baixou.`,
    confirmLabel: 'Esvaziar lote',
    tone: 'danger',
  });
  if (!ok) return;
  lote = [];
  editando = null;
  gravarLote();
  pintarEdicao();
  montarLote();
  campo().focus();
}

function pintarEdicao() {
  const btn = raiz.querySelector('[data-adicionar]');
  const aviso = raiz.querySelector('[data-editando]');
  if (editando) {
    btn.innerHTML = `${icon('check', { size: 17 })}<span>Salvar no lote</span>`;
    aviso.hidden = false;
  } else {
    btn.innerHTML = `${icon('plus', { size: 17 })}<span>Adicionar ao lote</span>`;
    aviso.hidden = true;
  }
}

/** Nome digitado que ainda não foi para o lote: avisa perto do "Baixar todas". */
function pintarPendente() {
  const el = raiz.querySelector('[data-pendente]');
  if (!el) return;
  const t = textoAtual().replace(/\s+/g, ' ').trim();
  if (!t || editando || !lote.length) {
    el.innerHTML = '';
    return;
  }
  el.innerHTML = `
    <p class="pl-pendente">
      “${escapeHtml(textoNaPlaca(t, maiusculas))}” ainda não está no lote.
      <button type="button" data-acao="adicionar-pendente">Adicionar</button>
    </p>`;
}

async function montarLote(destacar = null) {
  const sec = raiz.querySelector('[data-lote]');
  const n = lote.length;
  if (!n) {
    sec.innerHTML = `
      <div class="pl-lote-vazio">
        ${icon('layers', { size: 22 })}
        <div>
          <h2 class="font-fibra text-base font-extrabold text-brand-deep">Várias placas de uma vez</h2>
          <p class="mt-0.5 text-sm text-slate-500">Digite um nome e aperte <kbd>Enter</kbd> ou <strong class="font-semibold text-slate-600">Adicionar ao lote</strong>. Repita para cada sala e baixe todas juntas no fim.</p>
        </div>
      </div>`;
    return;
  }

  sec.innerHTML = `
    <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        <h2 class="font-fibra text-lg font-extrabold text-brand-deep">Lote <span class="pl-contador">${n}</span></h2>
        <p class="text-sm text-slate-500">${n === 1 ? 'Uma placa pronta para baixar.' : `${n} placas prontas para baixar.`}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Como baixar o lote" class="pl-segmento">
          <button type="button" role="radio" data-saida="pdf" aria-checked="${saida === 'pdf'}" title="Um arquivo PDF, uma placa por página">Um PDF</button>
          <button type="button" role="radio" data-saida="zip" aria-checked="${saida === 'zip'}" title="Um arquivo PDF por placa, num ZIP">Um PDF por placa</button>
        </div>
        <button type="button" data-acao="baixar-lote" class="pl-botao pl-botao--primario">
          ${icon('download', { size: 17 })}<span>Baixar ${n === 1 ? 'a placa' : `as ${n}`}</span>
        </button>
      </div>
    </div>
    <div data-pendente></div>
    <ul class="pl-lista" role="list">
      ${lote
        .map(
          (p, i) => `
        <li data-item="${p.id}" class="pl-item ${p.id === editando ? 'pl-item--editando' : ''} ${p.id === destacar ? 'pl-item--novo' : ''}">
          <span class="pl-item-num" aria-hidden="true">${i + 1}</span>
          <canvas data-mini="${p.id}" class="pl-mini" role="img" aria-label="Placa ${exibir(p)}"></canvas>
          <span class="pl-item-nome" title="${exibir(p)}">${exibir(p)}</span>
          <span class="pl-item-acoes">
            <button type="button" data-acao="editar" data-id="${p.id}" class="pl-icone" aria-label="Editar ${exibir(p)}" title="Editar">${icon('edit', { size: 16 })}</button>
            <button type="button" data-acao="remover" data-id="${p.id}" class="pl-icone pl-icone--perigo" aria-label="Remover ${exibir(p)} do lote" title="Remover do lote">${icon('trash', { size: 16 })}</button>
          </span>
        </li>`
        )
        .join('')}
    </ul>
    <button type="button" data-acao="limpar" class="mt-3 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600">
      ${icon('trash', { size: 14 })} Esvaziar lote
    </button>`;

  pintarPendente();
  const escala = (132 * Math.min(window.devicePixelRatio || 1, 2)) / PLACA.largura;
  for (const p of lote) {
    const c = sec.querySelector(`[data-mini="${p.id}"]`);
    if (c) await desenharPlaca(c, p, { escala }).catch(() => {});
  }
}

// ---------------------------------------------------------------- download
const infoDownload = (placas, tipo) => ({
  setorId: 'placas',
  setor: 'Placas Gerais',
  peca: PLACA.nome,
  formato: PLACA.formato,
  tipo,
  quantidade: placas.length,
  conteudo: placas.map((p) => textoNaPlaca(p.texto, p.maiusculas)).join('; '),
});

async function comEspera(btn, rotulo, tarefa) {
  if (ocupado) return;
  ocupado = true;
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `${icon('spinner', { size: 17, className: 'spinner' })}<span>${rotulo}</span>`;
  try {
    await tarefa();
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Não foi possível gerar o PDF. Tente de novo.', { type: 'error' });
  } finally {
    ocupado = false;
    if (btn.isConnected) {
      btn.innerHTML = original;
      btn.disabled = false;
      // o botão desabilitado perdeu o foco: devolve a quem usa o teclado
      if (document.activeElement === document.body) btn.focus({ preventScroll: true });
    }
    pintarStatus();
  }
}

function baixarUma(btn) {
  const placa = { texto: textoAtual(), maiusculas };
  if (!placa.texto.trim()) return;
  comEspera(btn, 'Gerando PDF…', async () => {
    await baixarRegistrando(infoDownload([placa], 'PDF'), async () => {
      const pdf = await pdfDasPlacas([placa]);
      pdf.save(`${nomeArquivo(placa)}.pdf`);
    });
    showToast('PDF da placa baixado.', { type: 'success' });
    comemorar();
  });
}

function baixarLote(btn) {
  const placas = [...lote];
  if (!placas.length) return;
  const n = placas.length;
  comEspera(btn, n > 1 ? `Gerando ${n} placas…` : 'Gerando PDF…', async () => {
    if (saida === 'zip' && n > 1) {
      await carregarJSZip(); // falha de internet aparece antes de gerar tudo
      await baixarRegistrando(infoDownload(placas, 'PDF (ZIP)'), async () => {
        const arquivos = [];
        for (const p of placas) arquivos.push({ nome: `${nomeArquivo(p)}.pdf`, blob: (await pdfDasPlacas([p])).output('blob') });
        await baixarArquivos(arquivos, `placas-de-porta-${n}`);
      });
    } else {
      await baixarRegistrando(infoDownload(placas, n > 1 ? 'PDF (várias páginas)' : 'PDF'), async () => {
        const pdf = await pdfDasPlacas(placas);
        baixarBlob(pdf.output('blob'), n > 1 ? `placas-de-porta-${n}.pdf` : `${nomeArquivo(placas[0])}.pdf`);
      });
    }
    showToast(n > 1 ? `${n} placas baixadas.` : 'PDF da placa baixado.', { type: 'success' });
    comemorar();
  });
}

// -------------------------------------------------------------------- passo
export function renderPlacasStep(container) {
  const state = getState();
  if (state.setorId !== 'placas') {
    goToStep('setor');
    return;
  }
  if (container.dataset.sig === 'placas' && container.querySelector('[data-placas-root]')) return;
  container.dataset.sig = 'placas';
  lerLote();
  editando = null;
  maiusculas = true;

  const area = {
    left: (AREA_MM.esquerda / PLACA.mmLargura) * 100,
    width: ((AREA_MM.direita - AREA_MM.esquerda) / PLACA.mmLargura) * 100,
    top: (AREA_MM.topo / PLACA.mmAltura) * 100,
    height: ((AREA_MM.base - AREA_MM.topo) / PLACA.mmAltura) * 100,
  };

  container.innerHTML = `
    <div data-placas-root data-maiusculas-on>
      <button type="button" data-back
        class="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-brand-blue">
        ${icon('arrowLeft', { size: 16 })} Voltar aos setores
      </button>

      <h1 class="font-fibra text-2xl font-extrabold text-brand-deep">Placas de porta</h1>
      <p class="mt-1 max-w-[62ch] text-slate-500">Digite o nome da sala e baixe a placa em PDF no tamanho real, 36,5 × 12,5 cm. Para várias placas, junte os nomes no lote e baixe todas de uma vez.</p>

      <div data-previa class="pl-palco mt-6">
        <figure class="pl-desenho">
          <div class="pl-placa">
            <canvas data-canvas role="img" aria-label="Prévia da placa"></canvas>
            <span class="pl-area" aria-hidden="true"
              style="left:${area.left}%;width:${area.width}%;top:${area.top}%;height:${area.height}%"></span>
          </div>
          <span class="pl-cota pl-cota--v" aria-hidden="true"><span>12,5 cm</span></span>
          <span class="pl-cota pl-cota--h" aria-hidden="true"><span>36,5 cm</span></span>
          <figcaption class="sr-only">Placa de 36,5 por 12,5 centímetros.</figcaption>
        </figure>
      </div>

      <form data-form class="pl-form mt-6" autocomplete="off" novalidate>
        <label for="pl-nome" class="block text-sm font-bold text-slate-600">Nome na placa</label>
        <div class="pl-linha mt-1.5">
          <input id="pl-nome" type="text" class="pl-campo" placeholder="Ex.: Diretoria" spellcheck="true"
            aria-describedby="pl-status" enterkeyhint="done" />
          <div class="pl-botoes">
            <button type="submit" data-adicionar class="pl-botao pl-botao--secundario"></button>
            <button type="button" data-baixar-uma class="pl-botao pl-botao--primario" disabled>
              ${icon('download', { size: 17 })}<span>Baixar PDF</span>
            </button>
          </div>
        </div>
        <div class="mt-2.5 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <div id="pl-status" data-status aria-live="polite" class="min-h-[1.5rem] flex-1"></div>
          <label class="pl-check">
            <input type="checkbox" data-maiusculas checked />
            <span>Tudo em maiúsculas, como no modelo</span>
          </label>
        </div>
        <p data-editando hidden class="pl-editando">
          ${icon('edit', { size: 14 })}
          <span>Editando uma placa do lote.</span>
          <button type="button" data-acao="cancelar-edicao">Cancelar edição</button>
        </p>
      </form>

      <section data-lote class="pl-lote mt-8" aria-label="Lote de placas"></section>
    </div>`;
  raiz = container.querySelector('[data-placas-root]');

  raiz.querySelector('[data-back]').addEventListener('click', () => goToStep('setor'));
  const form = raiz.querySelector('[data-form]');
  let quadro = 0;
  campo().addEventListener('input', () => {
    cancelAnimationFrame(quadro);
    quadro = requestAnimationFrame(desenharPrevia);
  });
  campo().addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && editando) cancelarEdicao();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    adicionarAoLote();
  });
  raiz.querySelector('[data-maiusculas]').addEventListener('change', (e) => {
    maiusculas = e.target.checked;
    raiz.toggleAttribute('data-maiusculas-on', maiusculas);
    desenharPrevia();
  });
  raiz.querySelector('[data-baixar-uma]').addEventListener('click', (e) => baixarUma(e.currentTarget));

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-acao], [data-saida]');
    if (!b || !raiz.contains(b)) return;
    if (b.dataset.saida) {
      saida = b.dataset.saida;
      try { localStorage.setItem(CHAVE_SAIDA, saida); } catch { /* sem armazenamento */ }
      raiz.querySelectorAll('[data-saida]').forEach((x) => x.setAttribute('aria-checked', String(x.dataset.saida === saida)));
      return;
    }
    const { acao, id } = b.dataset;
    if (acao === 'editar') editarItem(id);
    else if (acao === 'remover') removerItem(id);
    else if (acao === 'limpar') limparLote();
    else if (acao === 'baixar-lote') baixarLote(b);
    else if (acao === 'cancelar-edicao') cancelarEdicao();
    else if (acao === 'adicionar-pendente') adicionarAoLote();
  });
  // setas no seletor "Um PDF / Um PDF por placa"
  raiz.addEventListener('keydown', (e) => {
    const b = e.target.closest?.('[data-saida]');
    if (!b || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const outro = raiz.querySelector(`[data-saida="${b.dataset.saida === 'pdf' ? 'zip' : 'pdf'}"]`);
    outro.click();
    outro.focus();
  });

  let largura = 0;
  new ResizeObserver(([entrada]) => {
    const w = Math.round(entrada.contentRect.width);
    if (Math.abs(w - largura) < 24) return;
    largura = w;
    desenharPrevia();
  }).observe(raiz.querySelector('.pl-placa'));

  pintarEdicao();
  montarLote();
  prepararPlaca().then(desenharPrevia).catch(() => desenharPrevia());
}
