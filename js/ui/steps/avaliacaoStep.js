// Editor da placa de avaliação do Google e do Tripadvisor (A&B, folha A4).
//
// O formulário imita a placa: o cinza dela, a faixa azul com a onda verde e o
// logo do grupo no topo, e os dois textos na letra da impressão. As duas
// placas levam o mesmo texto; a prévia mostra as duas lado a lado e cada uma
// pode entrar ou não no download.
//
// Como nos editores do Lazer e do Premium, o passo monta o próprio DOM e o
// atualiza direto (um setState a cada tecla recriaria os campos). O texto fica
// salvo neste navegador.

import { getState, goToStep, goBack } from '../../state.js';
import { icon } from '../icons.js';
import { escapeHtml, debounce } from '../../utils.js';
import { showToast, confirmModal } from '../common.js';
import { comemorar } from '../confetti.js';
import { baixarRegistrando } from '../../nuvem/downloads.js';
import {
  PLATAFORMAS,
  PADRAO,
  PAGINA_MM,
  desenharAvaliacao,
  carregarAvaliacao,
  salvarAvaliacao,
} from '../../ab/avaliacao.js';

let dados = null;
let raiz = null;
let salvoEm = null;
const incluir = new Set(PLATAFORMAS.map((p) => p.id));
let relatorio = { reducoes: [], erros: [] };
let geracao = 0;
const trabalho = document.createElement('canvas');

// ------------------------------------------------------------------ prévia
const desenharPrevia = debounce(async () => {
  const minha = ++geracao;
  try {
    let rel = { reducoes: [], erros: [] };
    for (const p of PLATAFORMAS) {
      // A folha inteira (2480×3508) é desenhada numa tela de trabalho só; a
      // prévia recebe uma cópia de 640 px, nítida mesmo em telas de alta
      // densidade e sem guardar duas folhas A4 na memória.
      rel = await desenharAvaliacao(trabalho, p.id, dados);
      if (minha !== geracao) return;
      const alvo = raiz?.querySelector(`[data-previa-placa="${p.id}"]`);
      if (!alvo) return;
      const tela = document.createElement('canvas');
      tela.width = 640;
      tela.height = Math.round((640 * trabalho.height) / trabalho.width);
      const ctx = tela.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(trabalho, 0, 0, tela.width, tela.height);
      tela.setAttribute('role', 'img');
      tela.setAttribute('aria-label', `Prévia da placa do ${p.nome}`);
      tela.className = 'block h-auto w-full rounded-[3px] shadow-md';
      alvo.replaceChildren(tela);
    }
    relatorio = rel; // o texto é o mesmo nos dois: o último relatório vale para ambos
  } catch (err) {
    console.error(err);
    relatorio = { reducoes: [], erros: ['Não foi possível desenhar a placa. Recarregue a página e tente de novo.'] };
  }
  pintarAvisos();
}, 120);

function pintarAvisos() {
  const box = raiz?.querySelector('[data-avisos]');
  if (!box) return;
  const reduzido = relatorio.reducoes.filter((r) => r.fator < 0.9);
  const nenhum = incluir.size === 0;
  box.innerHTML = relatorio.erros.length
    ? `<div role="alert" class="flex items-start gap-2 rounded-xl border-2 border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-700">
         ${icon('alertTriangle', { size: 15, className: 'mt-0.5' })}
         <div>${relatorio.erros.map((e) => `<p>${escapeHtml(e)}</p>`).join('')}<p class="mt-1 font-bold">O download fica bloqueado até caber.</p></div>
       </div>`
    : reduzido.length
      ? `<div class="flex items-start gap-2 rounded-xl border-2 border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
           ${icon('info', { size: 15, className: 'mt-0.5' })}
           <p>Texto longo: a letra ${reduzido.map((r) => `do ${r.campo}`).join(' e ')} foi reduzida para ${Math.round(Math.min(...reduzido.map((r) => r.fator)) * 100)}% para caber. Confira se continua fácil de ler.</p>
         </div>`
      : nenhum
        ? `<p class="flex items-start gap-2 text-xs leading-relaxed text-slate-500">${icon('info', { size: 14, className: 'mt-0.5' })}Marque pelo menos uma placa para baixar.</p>`
        : '';
  raiz.querySelectorAll('[data-baixar]').forEach((b) => (b.disabled = relatorio.erros.length > 0 || nenhum));
  // o erro também aparece no próprio campo, que no celular fica longe da prévia
  for (const campo of ['titulo', 'mensagem']) {
    const erro = (relatorio.campos || []).includes(campo);
    const el = raiz.querySelector(`[data-campo="${campo}"]`);
    el.setAttribute('aria-invalid', String(erro));
    const msg = raiz.querySelector(`[data-erro-campo="${campo}"]`);
    msg.hidden = !erro;
    // texto escondido ainda seria lido se estivesse no aria-describedby
    const outros = (el.getAttribute('aria-describedby') || '').split(' ').filter((id) => id && id !== msg.id);
    el.setAttribute('aria-describedby', (erro ? [msg.id, ...outros] : outros).join(' '));
  }
}

function pintarSalvo() {
  const el = raiz?.querySelector('[data-salvo]');
  if (!el) return;
  const h = salvoEm ? salvoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
  el.textContent = salvoEm ? `Salvo neste computador às ${h}.` : 'O texto fica salvo neste computador.';
}

const salvar = debounce(() => {
  if (salvarAvaliacao(dados)) {
    salvoEm = new Date();
    pintarSalvo();
  }
}, 400);

function alterou() {
  salvar();
  desenharPrevia();
}

// ----------------------------------------------------------------- edição
/** Trecho em negrito (entre asteriscos) onde está o cursor, ou null. */
function trechoNegrito(v, pos) {
  const antes = (v.slice(0, pos).match(/\*/g) || []).length;
  if (antes % 2 === 0) return null;
  const ini = v.lastIndexOf('*', pos - 1);
  const fim = v.indexOf('*', pos);
  return fim < 0 ? null : { ini, fim };
}

/** Acende o botão Negrito quando o cursor está num trecho em negrito. */
function pintarNegrito() {
  const el = raiz?.querySelector('[data-campo="mensagem"]');
  const btn = raiz?.querySelector('[data-negrito]');
  if (!el || !btn) return;
  const ligado = Boolean(trechoNegrito(el.value, el.selectionStart));
  btn.setAttribute('aria-pressed', String(ligado));
  const dica = raiz.querySelector('[data-dica-negrito]');
  if (dica) dica.textContent = ligado ? 'Este trecho está em negrito. Clique para tirar' : 'Selecione um trecho e clique';
}

/**
 * Liga ou desliga o negrito. Com o cursor num trecho em negrito, tira os
 * asteriscos dele; senão, põe asteriscos em volta da seleção (ou da palavra).
 */
function alternarNegrito() {
  const el = raiz.querySelector('[data-campo="mensagem"]');
  let { selectionStart: a, selectionEnd: b, value: v } = el;
  const dentro = trechoNegrito(v, a);
  let novo;
  if (dentro) {
    a = dentro.ini;
    b = dentro.fim + 1;
    novo = v.slice(a + 1, b - 1);
  } else {
    if (a === b) {
      // sem seleção: a palavra onde está o cursor
      while (a > 0 && !/\s/.test(v[a - 1])) a--;
      while (b < v.length && !/\s/.test(v[b])) b++;
    }
    if (a === b) {
      el.focus();
      return;
    }
    novo = `*${v.slice(a, b).replace(/\*/g, '')}*`;
  }
  el.focus();
  el.setSelectionRange(a, b);
  // execCommand mantém o desfazer (Ctrl+Z) do navegador
  if (!document.execCommand('insertText', false, novo)) el.setRangeText(novo, a, b, 'end');
  // a seleção fica no texto, sem os asteriscos: clicar de novo desfaz
  if (dentro) el.setSelectionRange(a, a + novo.length);
  else el.setSelectionRange(a + 1, a + novo.length - 1);
  dados.mensagem = el.value;
  pintarNegrito();
  alterou();
}

async function restaurar() {
  const ok = await confirmModal({
    title: 'Voltar ao texto padrão?',
    message: 'O título e a mensagem voltam a ser os da arte oficial: “Obrigado pela visita!” e “Acesse o QR code e deixe sua avaliação.”',
    confirmLabel: 'Voltar ao padrão',
    tone: 'danger',
  });
  if (!ok) return;
  dados = { ...PADRAO };
  raiz.querySelector('[data-campo="titulo"]').value = dados.titulo;
  raiz.querySelector('[data-campo="mensagem"]').value = dados.mensagem;
  alterou();
}

// --------------------------------------------------------------- download
function nomeArquivo(ids) {
  return `placa-avaliacao-a4-${ids.join('-e-')}`;
}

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

async function baixar(tipo, btn) {
  if (relatorio.erros.length || !incluir.size) return;
  const escolhidas = PLATAFORMAS.filter((p) => incluir.has(p.id));
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="inline-flex h-10 w-10 items-center justify-center text-brand-blue">${icon('spinner', { size: 19, className: 'spinner' })}</span>
    <span class="font-fibra text-sm font-extrabold text-brand-deep">Preparando arquivo…</span>`;
  try {
    await baixarRegistrando(
      {
        setorId: 'ab',
        setor: 'Alimentos & Bebidas',
        peca: `Placa de avaliação: ${escolhidas.map((p) => p.nome).join(' e ')}`,
        formato: 'A4',
        tipo: tipo.toUpperCase(),
        quantidade: escolhidas.length,
        conteudo: `${dados.titulo.replace(/\n/g, ' ')} | ${dados.mensagem.replace(/\*/g, '')}`,
      },
      async () => {
        const pagina = document.createElement('canvas');
        if (tipo === 'pdf') {
          const { jsPDF } = window.jspdf;
          const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
          for (const [i, p] of escolhidas.entries()) {
            const rel = await desenharAvaliacao(pagina, p.id, dados);
            if (rel.erros.length) throw new Error(rel.erros[0]);
            if (i) pdf.addPage('a4', 'portrait');
            pdf.addImage(pagina.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, PAGINA_MM.w, PAGINA_MM.h, undefined, 'FAST');
          }
          pdf.save(`${nomeArquivo(escolhidas.map((p) => p.id))}.pdf`);
          return;
        }
        for (const p of escolhidas) {
          const rel = await desenharAvaliacao(pagina, p.id, dados);
          if (rel.erros.length) throw new Error(rel.erros[0]);
          const blob = await new Promise((ok, erro) =>
            pagina.toBlob((b) => (b ? ok(b) : erro(new Error('Falha ao gerar a imagem.'))), 'image/png')
          );
          baixarBlob(blob, `${nomeArquivo([p.id])}.png`);
        }
      }
    );
    const quais = escolhidas.map((p) => p.nome).join(' e ');
    showToast(tipo === 'pdf' ? `PDF do ${quais} baixado.` : `PNG do ${quais} baixado${escolhidas.length > 1 ? 's' : ''}.`, {
      type: 'success',
    });
    comemorar();
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Não foi possível gerar o arquivo. Tente de novo.', { type: 'error' });
  } finally {
    btn.innerHTML = original;
    pintarAvisos();
  }
}

// ------------------------------------------------------------------ passo
function botaoBaixar(tipo, ic, titulo, desc, extra = '') {
  return `
    <button type="button" data-baixar="${tipo}"
      class="${extra} group flex items-center gap-3 rounded-xl border-2 border-slate-200 bg-white p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-brand-blue hover:shadow-md disabled:pointer-events-none disabled:opacity-50
        focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue">
      <span class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand-deep transition-colors group-hover:bg-brand-blue group-hover:text-white">
        ${icon(ic, { size: 19 })}
      </span>
      <span class="min-w-0">
        <span class="block font-fibra text-sm font-extrabold text-brand-deep">${titulo}</span>
        <span class="block text-xs text-slate-500">${desc}</span>
      </span>
    </button>`;
}

function placaPrevia(p) {
  return `
    <figure class="min-w-0">
      <div data-previa-placa="${p.id}" class="aspect-[210/297] rounded-[3px] bg-slate-200/70"></div>
      <figcaption class="mt-2">
        <label class="flex cursor-pointer items-center justify-center gap-2 rounded-lg px-2 py-1.5 text-sm font-bold text-brand-deep hover:bg-slate-100">
          <input type="checkbox" data-incluir="${p.id}" ${incluir.has(p.id) ? 'checked' : ''}
            class="h-4 w-4 rounded border-slate-300 accent-brand-blue" />
          ${p.nome}
        </label>
      </figcaption>
    </figure>`;
}

export function renderAvaliacaoStep(container) {
  const state = getState();
  if (state.setorId !== 'ab') {
    goToStep('setor');
    return;
  }
  if (container.dataset.sig === 'avaliacao' && container.querySelector('[data-avaliacao-root]')) return;
  container.dataset.sig = 'avaliacao';
  dados = carregarAvaliacao();

  container.innerHTML = `
    <div data-avaliacao-root>
      <button type="button" data-back
        class="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-brand-blue">
        ${icon('arrowLeft', { size: 16 })} Voltar ao catálogo
      </button>

      <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div class="min-w-0">
          <h1 class="font-fibra text-2xl font-extrabold text-brand-deep sm:text-3xl">Placa de avaliação</h1>
          <p class="mt-1 text-slate-500">Placa A4 com o QR code do Google e do Tripadvisor. O texto vale para as duas.</p>
        </div>
        <p data-salvo class="text-xs font-semibold text-slate-400"></p>
      </div>

      <div class="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <form data-form class="av-papel mx-auto w-full max-w-md overflow-hidden rounded-[1.5rem] shadow-sm ring-1 ring-slate-900/5" onsubmit="return false">
          <div class="av-onda flex h-24 items-start justify-center pt-4">
            <img src="assets/ab/avaliacao/logo-grupo.png" alt="Grupo Pratagy" class="h-10 w-auto" />
          </div>
          <div class="space-y-5 px-5 pb-6 pt-4 sm:px-8">
            <div>
              <label for="av-titulo" class="av-rotulo">${icon('edit', { size: 13 })} Título</label>
              <textarea id="av-titulo" data-campo="titulo" rows="2" maxlength="80" spellcheck="true"
                class="av-campo av-caixa av-titulo" placeholder="Obrigado pela visita!"></textarea>
              <p id="av-titulo-erro" data-erro-campo="titulo" hidden class="mt-1 text-xs font-bold text-red-700">Não cabe na placa. Escreva menos palavras.</p>
              <p class="mt-1 text-xs text-[#47637f]">Sai sempre em letras maiúsculas. Enter quebra a linha.</p>
            </div>

            <div aria-hidden="true" class="mx-auto flex h-20 w-20 items-center justify-center rounded-xl bg-white text-center text-[0.7rem] font-bold leading-tight text-slate-500">
              QR code<br />fixo
            </div>

            <div>
              <label for="av-mensagem" class="av-rotulo">${icon('edit', { size: 13 })} Mensagem</label>
              <div class="av-editor">
                <div role="toolbar" aria-label="Formatação da mensagem" aria-controls="av-mensagem" class="av-barra">
                  <button type="button" data-negrito aria-pressed="false" aria-keyshortcuts="Control+B" title="Negrito (Ctrl+B)" class="av-negrito">
                    <span aria-hidden="true" class="av-negrito-n">N</span> Negrito
                  </button>
                  <span data-dica-negrito class="text-xs text-[#47637f]">Selecione um trecho e clique</span>
                </div>
                <textarea id="av-mensagem" data-campo="mensagem" rows="2" maxlength="160" spellcheck="true"
                  aria-describedby="av-dica" class="av-campo av-mensagem" placeholder="Acesse o *QR code* e deixe sua avaliação."></textarea>
              </div>
              <p id="av-mensagem-erro" data-erro-campo="mensagem" hidden class="mt-1 text-xs font-bold text-red-700">Não cabe na placa. Escreva menos palavras.</p>
              <p id="av-dica" class="mt-1 text-xs text-[#47637f]">O negrito aparece no campo entre *asteriscos*. Atalho: Ctrl+B.</p>
            </div>
          </div>
        </form>

        <aside class="lg:sticky lg:top-20">
          <div data-previa class="rounded-2xl border-2 border-slate-200 bg-slate-100 p-4">
            <p class="mb-3 text-xs font-semibold text-slate-500">Prévia. Marque as placas que entram no download.</p>
            <div class="grid grid-cols-2 gap-4">${PLATAFORMAS.map(placaPrevia).join('')}</div>
          </div>
          <div data-avisos class="mt-3"></div>
          <div class="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
            ${botaoBaixar('pdf', 'printer', 'Baixar PDF', 'Folha A4, uma página por placa')}
            ${botaoBaixar('png', 'image', 'Baixar PNG', 'Folha A4 em imagem, 300 DPI')}
          </div>
          <button type="button" data-restaurar
            class="mt-3 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600">
            ${icon('undo', { size: 14 })} Voltar ao texto padrão
          </button>
        </aside>
      </div>
    </div>`;
  raiz = container.querySelector('[data-avaliacao-root]');

  const titulo = raiz.querySelector('[data-campo="titulo"]');
  const mensagem = raiz.querySelector('[data-campo="mensagem"]');
  titulo.value = dados.titulo;
  mensagem.value = dados.mensagem;

  raiz.querySelector('[data-back]').addEventListener('click', goBack);
  raiz.querySelector('[data-restaurar]').addEventListener('click', restaurar);
  raiz.querySelector('[data-negrito]').addEventListener('click', alternarNegrito);
  const form = raiz.querySelector('[data-form]');
  form.addEventListener('input', (e) => {
    const campo = e.target.dataset.campo;
    if (!campo) return;
    dados[campo] = e.target.value;
    alterou();
  });
  for (const ev of ['select', 'click', 'keyup', 'focus']) mensagem.addEventListener(ev, pintarNegrito);
  mensagem.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      alternarNegrito();
    }
  });
  raiz.querySelector('[data-previa]').addEventListener('change', (e) => {
    const id = e.target.dataset.incluir;
    if (!id) return;
    if (e.target.checked) incluir.add(id);
    else incluir.delete(id);
    pintarAvisos();
  });
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-baixar]');
    if (b && !b.disabled) baixar(b.dataset.baixar, b);
  });

  pintarSalvo();
  pintarAvisos();
  desenharPrevia();
}
