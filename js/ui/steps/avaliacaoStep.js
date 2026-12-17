// Editor do cartão de avaliação do Google e do Tripadvisor (A&B, 5×9 cm).
//
// O formulário imita o cartão: o cinza dele, a faixa azul com a onda verde e o
// logo do grupo no topo, e os dois textos na letra da impressão. Os dois
// cartões levam o mesmo texto; a prévia mostra os dois lado a lado e cada um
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
  CARTOES_POR_FOLHA,
  pdfFolhaA4,
  desenharAvaliacao,
  recortarCartao,
  carregarAvaliacao,
  salvarAvaliacao,
} from '../../ab/avaliacao.js';

let dados = null;
let raiz = null;
let salvoEm = null;
const incluir = new Set(PLATAFORMAS.map((p) => p.id));
let relatorio = { reducoes: [], erros: [] };
let geracao = 0;

// ------------------------------------------------------------------ prévia
const desenharPrevia = debounce(async () => {
  const minha = ++geracao;
  try {
    const pagina = document.createElement('canvas');
    let rel = { reducoes: [], erros: [] };
    for (const p of PLATAFORMAS) {
      rel = await desenharAvaliacao(pagina, p.id, dados);
      if (minha !== geracao) return;
      const alvo = raiz?.querySelector(`[data-previa-cartao="${p.id}"]`);
      if (!alvo) return;
      const cartao = recortarCartao(pagina);
      cartao.setAttribute('role', 'img');
      cartao.setAttribute('aria-label', `Prévia do cartão do ${p.nome}`);
      cartao.className = 'block h-auto w-full rounded-[10px] shadow-md';
      alvo.replaceChildren(cartao);
    }
    relatorio = rel; // o texto é o mesmo nos dois: o último relatório vale para ambos
  } catch (err) {
    console.error(err);
    relatorio = { reducoes: [], erros: ['Não foi possível desenhar o cartão. Recarregue a página e tente de novo.'] };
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
        ? `<p class="flex items-start gap-2 text-xs leading-relaxed text-slate-500">${icon('info', { size: 14, className: 'mt-0.5' })}Marque pelo menos um cartão para baixar.</p>`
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
/** Põe (ou tira) asteriscos em volta do trecho selecionado da mensagem. */
function alternarNegrito() {
  const el = raiz.querySelector('[data-campo="mensagem"]');
  let { selectionStart: a, selectionEnd: b, value: v } = el;
  if (a === b) {
    // sem seleção: a palavra onde está o cursor
    while (a > 0 && !/\s/.test(v[a - 1])) a--;
    while (b < v.length && !/\s/.test(v[b])) b++;
  }
  if (a === b) {
    el.focus();
    return;
  }
  const trecho = v.slice(a, b);
  const marcado = trecho.startsWith('*') && trecho.endsWith('*') && trecho.length > 1;
  const novo = marcado ? trecho.slice(1, -1) : `*${trecho.replace(/\*/g, '')}*`;
  el.focus();
  el.setSelectionRange(a, b);
  // execCommand mantém o desfazer (Ctrl+Z) do navegador
  if (!document.execCommand('insertText', false, novo)) el.setRangeText(novo, a, b, 'end');
  el.setSelectionRange(a, a + novo.length);
  dados.mensagem = el.value;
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
  return `cartao-avaliacao-${ids.join('-e-')}`;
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
        peca: `Cartão de avaliação: ${escolhidas.map((p) => p.nome).join(' e ')}`,
        formato: '5x9 cm',
        tipo: tipo === 'folha' ? 'PDF (folha A4)' : tipo.toUpperCase(),
        quantidade: escolhidas.length * (tipo === 'folha' ? CARTOES_POR_FOLHA : 1),
        conteudo: `${dados.titulo.replace(/\n/g, ' ')} | ${dados.mensagem.replace(/\*/g, '')}`,
      },
      async () => {
        const pagina = document.createElement('canvas');
        if (tipo === 'folha') {
          const pdf = await pdfFolhaA4(dados, escolhidas.map((p) => p.id));
          pdf.save(`${nomeArquivo(escolhidas.map((p) => p.id))}-folha-a4.pdf`);
          return;
        }
        if (tipo === 'pdf') {
          const { jsPDF } = window.jspdf;
          const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [PAGINA_MM.w, PAGINA_MM.h] });
          for (const [i, p] of escolhidas.entries()) {
            const rel = await desenharAvaliacao(pagina, p.id, dados);
            if (rel.erros.length) throw new Error(rel.erros[0]);
            if (i) pdf.addPage([PAGINA_MM.w, PAGINA_MM.h], 'portrait');
            pdf.addImage(pagina.toDataURL('image/jpeg', 0.96), 'JPEG', 0, 0, PAGINA_MM.w, PAGINA_MM.h, undefined, 'FAST');
          }
          pdf.save(`${nomeArquivo(escolhidas.map((p) => p.id))}.pdf`);
          return;
        }
        for (const p of escolhidas) {
          const rel = await desenharAvaliacao(pagina, p.id, dados);
          if (rel.erros.length) throw new Error(rel.erros[0]);
          const cartao = recortarCartao(pagina);
          const blob = await new Promise((ok, erro) =>
            cartao.toBlob((b) => (b ? ok(b) : erro(new Error('Falha ao gerar a imagem.'))), 'image/png')
          );
          baixarBlob(blob, `${nomeArquivo([p.id])}.png`);
        }
      }
    );
    const quais = escolhidas.map((p) => p.nome).join(' e ');
    const aviso = {
      folha:
        escolhidas.length > 1
          ? `Folha A4 baixada: uma página do ${escolhidas[0].nome} e uma do ${escolhidas[1].nome}. Imprima só a frente ou frente e verso.`
          : `Folha A4 do ${quais} baixada.`,
      pdf: `PDF do ${quais} baixado.`,
      png: `PNG do ${quais} baixado${escolhidas.length > 1 ? 's' : ''}.`,
    }[tipo];
    showToast(aviso, { type: 'success', duration: tipo === 'folha' && escolhidas.length > 1 ? 6000 : 3200 });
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

function cartaoPrevia(p) {
  return `
    <figure class="min-w-0">
      <div data-previa-cartao="${p.id}" class="aspect-[50/90] rounded-[10px] bg-slate-200/70"></div>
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
          <h1 class="font-fibra text-2xl font-extrabold text-brand-deep sm:text-3xl">Cartão de avaliação</h1>
          <p class="mt-1 text-slate-500">Cartão de mesa de 5×9 cm com o QR code do Google e do Tripadvisor. O texto vale para os dois.</p>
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
              <label for="av-titulo" class="av-rotulo">Título</label>
              <textarea id="av-titulo" data-campo="titulo" rows="2" maxlength="80" spellcheck="true"
                class="av-campo av-titulo" placeholder="Obrigado pela visita!"></textarea>
              <p id="av-titulo-erro" data-erro-campo="titulo" hidden class="mt-1 text-xs font-bold text-red-700">Não cabe no cartão. Escreva menos palavras.</p>
              <p class="mt-1 text-xs text-[#47637f]">Sai sempre em letras maiúsculas. Enter quebra a linha.</p>
            </div>

            <div aria-hidden="true" class="mx-auto flex h-20 w-20 items-center justify-center rounded-xl bg-white text-center text-[0.7rem] font-bold leading-tight text-slate-500">
              QR code<br />fixo
            </div>

            <div>
              <div class="mb-0.5 flex items-end justify-between gap-2">
                <label for="av-mensagem" class="av-rotulo" style="margin-bottom:0">Mensagem</label>
                <button type="button" data-negrito aria-keyshortcuts="Control+B"
                  class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-bold text-[#0a5ca6] transition-colors hover:bg-white/70
                    focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0a5ca6]">
                  <span class="font-fibra text-sm font-extrabold">N</span> Negrito
                </button>
              </div>
              <textarea id="av-mensagem" data-campo="mensagem" rows="2" maxlength="160" spellcheck="true"
                aria-describedby="av-dica" class="av-campo av-mensagem" placeholder="Acesse o *QR code* e deixe sua avaliação."></textarea>
              <p id="av-mensagem-erro" data-erro-campo="mensagem" hidden class="mt-1 text-xs font-bold text-red-700">Não cabe no cartão. Escreva menos palavras.</p>
              <p id="av-dica" class="mt-1 text-xs text-[#47637f]">Entre *asteriscos* sai em negrito. Selecione um trecho e use o botão Negrito ou Ctrl+B.</p>
            </div>
          </div>
        </form>

        <aside class="lg:sticky lg:top-20">
          <div data-previa class="rounded-2xl border-2 border-slate-200 bg-slate-100 p-4">
            <p class="mb-3 text-xs font-semibold text-slate-500">Prévia. Marque os cartões que entram no download.</p>
            <div class="grid grid-cols-2 gap-4">${PLATAFORMAS.map(cartaoPrevia).join('')}</div>
          </div>
          <div data-avisos class="mt-3"></div>
          <div class="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
            ${botaoBaixar('folha', 'printer', 'Folha A4 para imprimir', `${CARTOES_POR_FOLHA} cartões por folha, com marcas de corte`, 'sm:col-span-2 lg:col-span-1')}
            ${botaoBaixar('pdf', 'filePdf', 'PDF para a gráfica', 'Um cartão por página, como o original')}
            ${botaoBaixar('png', 'image', 'Baixar PNG', 'Só o cartão, 50×90 mm')}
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
