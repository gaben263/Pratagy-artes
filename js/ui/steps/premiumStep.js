// Editor dos cardápios do Premium Class (A&B).
//
// Três peças: menu degustação (A4 deitado, dois por folha), petisco (15×21 cm)
// e cartela de bebidas (1080×1920). O formulário imita o próprio cardápio —
// títulos em Amiri Bold entre fios, pratos em itálico com bolinha — e a peça
// real se redesenha ao lado a cada tecla.
//
// Como no editor do Lazer, o passo monta o próprio DOM e o atualiza direto: um
// setState global a cada tecla recriaria os campos e o cursor pularia. O
// rascunho fica neste navegador (js/premium/dados.js).
//
// Digitação rápida: Enter num prato cria o próximo; Backspace num prato vazio o
// apaga; colar várias linhas cria um prato por linha. Ao sair de um prato, o
// corretor de cozinha confere a grafia.

import { getState, goToStep, goBack } from '../../state.js';
import { icon } from '../icons.js';
import { escapeHtml, debounce, slugify } from '../../utils.js';
import { showToast, confirmModal } from '../common.js';
import { comemorar } from '../confetti.js';
import { baixarRegistrando } from '../../nuvem/downloads.js';
import { PECAS, desenharPremium, carregarFontesPremium } from '../../premium/pecas.js';
import {
  carregarPremium, salvarPremium, restaurarPeca, CARDAPIOS_ANTERIORES, cardapiosGuardados, guardarCardapio,
  nomeCardapio, copia,
} from '../../premium/dados.js';
import { loadLibrary, getBibliotecaOficial } from '../../data/docxLibrary.js';
import { criarCorretor, palavrasDe, aplicarDecisoes } from '../../revisao/corretor.js';

const CHAVE_PECA = 'pratagy-premium-peca';

let dados = null;
let pecaId = 'degustacao';
let raiz = null;
const canvas = document.createElement('canvas');
let ultimoRel = { reducoes: [], erros: [] };
let salvoEm = null;

const peca = () => PECAS.find((p) => p.id === pecaId) || PECAS[0];
const atual = () => dados[pecaId];

function lerPecaGuardada() {
  try {
    const id = localStorage.getItem(CHAVE_PECA);
    if (PECAS.some((p) => p.id === id)) pecaId = id;
  } catch {
    // sem armazenamento: começa no menu degustação
  }
}

// --------------------------------------------------------------- caminhos
// Campos têm data-campo ("titulo", "secoes.0.titulo") e pratos data-lista
// ("secoes.0.itens", "itens", "categorias.2.itens") + data-i.
function obter(caminho) {
  return caminho.split('.').reduce((o, k) => (o == null ? o : o[k]), atual());
}
function definir(caminho, valor) {
  const partes = caminho.split('.');
  const ultimo = partes.pop();
  partes.reduce((o, k) => o[k], atual())[ultimo] = valor;
}

// ---------------------------------------------------------------- revisão
let corretorP = null;
const sugestoes = new Map(); // "lista.i" → { texto, achados }
const ignoradas = new Set(); // palavras que a pessoa mandou manter

function corretor() {
  if (!corretorP) {
    corretorP = loadLibrary()
      .then(() => {
        const oficial = getBibliotecaOficial() || [];
        return criarCorretor(palavrasDe(oficial.map((e) => e.pt)));
      })
      .catch(() => criarCorretor([]));
  }
  return corretorP;
}

async function revisarItem(lista, i) {
  if (pecaId === 'bebidas') return; // marcas (Smirnoff, Tanqueray) não são palavras do dicionário
  const chave = `${lista}.${i}`;
  const texto = (obter(lista) || [])[i] || '';
  if (texto.trim().length < 3) {
    sugestoes.delete(chave);
    pintarSugestao(lista, i);
    return;
  }
  const c = await corretor();
  const { achados } = await c.revisar(texto, { soOrtografia: true });
  if ((obter(lista) || [])[i] !== texto) return; // mudou enquanto revisava
  const uteis = achados.filter((a) => a.sugestao && !ignoradas.has(a.original.toLocaleLowerCase('pt-BR')));
  if (uteis.length) sugestoes.set(chave, { texto, achados: uteis });
  else sugestoes.delete(chave);
  pintarSugestao(lista, i);
}

function pintarSugestao(lista, i) {
  const caixa = raiz?.querySelector(`[data-sug="${lista}.${i}"]`);
  if (!caixa) return;
  const s = sugestoes.get(`${lista}.${i}`);
  if (!s) {
    caixa.innerHTML = '';
    return;
  }
  const certo = aplicarDecisoes(s.texto, s.achados, s.achados.map((a) => a.sugestao));
  caixa.innerHTML = `
    <p class="pc-sugestao" role="status">
      ${icon('alertTriangle', { size: 13 })}
      <span>Grafia sugerida: <strong class="font-bold">${escapeHtml(certo)}</strong></span>
      <button type="button" data-acao="usar-sug" data-lista="${lista}" data-i="${i}"
        class="rounded-md bg-white px-2 py-0.5 font-bold text-[#5E755A] shadow-sm hover:bg-[#5E755A] hover:text-white">Usar</button>
      <button type="button" data-acao="manter-sug" data-lista="${lista}" data-i="${i}"
        class="rounded-md px-1.5 py-0.5 font-semibold text-slate-500 hover:bg-white/70">Manter como está</button>
    </p>`;
}

// ------------------------------------------------------------- formulário
const pratosHtml = (lista, itens, { marcador = 'redonda', ph = 'Nome do prato', nome = 'prato' } = {}) => `
  <div class="space-y-0.5" data-pratos="${lista}">
    ${itens
      .map(
        (v, i) => `
      <div class="pc-item" ${marcador === 'quadrada' ? 'data-quadrada' : ''} ${marcador ? '' : 'data-sem-bolinha'}>
        <textarea rows="1" data-lista="${lista}" data-i="${i}" placeholder="${ph}"
          aria-label="${nome} ${i + 1}" autocomplete="off" maxlength="110" spellcheck="false">${escapeHtml(v)}</textarea>
        <button type="button" class="pc-acao" data-acao="del-item" data-lista="${lista}" data-i="${i}" aria-label="Remover ${nome} ${i + 1}">
          ${icon('x', { size: 15 })}
        </button>
      </div>
      <div data-sug="${lista}.${i}"></div>`
      )
      .join('')}
  </div>
  <button type="button" class="pc-adicionar mt-1" data-acao="add-item" data-lista="${lista}">
    ${icon('plus', { size: 14 })} Adicionar ${nome}
  </button>`;

const botoesOrdem = (tipo, i, total, nome) => `
  <button type="button" class="pc-acao" data-acao="sobe-${tipo}" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Subir ${nome}">${icon('arrowUp', { size: 15 })}</button>
  <button type="button" class="pc-acao" data-acao="desce-${tipo}" data-i="${i}" ${i === total - 1 ? 'disabled' : ''} aria-label="Descer ${nome}">${icon('arrowDown', { size: 15 })}</button>
  <button type="button" class="pc-acao" data-acao="del-${tipo}" data-i="${i}" aria-label="Remover ${nome}">${icon('trash', { size: 15 })}</button>`;

// Título entre fios: o campo tem a largura do texto em caixa alta, medida na
// própria fonte (o `ch` erra com maiúsculas e o field-sizing ignora o uppercase).
const regua = document.createElement('canvas').getContext('2d');
function larguraTitulo(v, ph = 'TÍTULO DA SEÇÃO') {
  regua.font = '700 19.2px "Amiri Pratagy", Georgia, serif';
  const w = regua.measureText((v || ph).toLocaleUpperCase('pt-BR')).width;
  return `width:${Math.ceil(w + 22)}px`;
}

function formDegustacao(d) {
  const guardados = cardapiosGuardados();
  return `
    <div class="mb-6 flex flex-wrap items-center gap-2 border-b border-[#5E755A]/15 pb-4">
      <label class="sr-only" for="pc-modelo">Começar de um cardápio já servido</label>
      <select id="pc-modelo" data-modelo
        class="min-w-0 basis-full rounded-lg border-2 border-white bg-white/70 px-3 py-2 text-sm sm:basis-0 sm:flex-1 text-[#5E755A] outline-none transition-colors hover:bg-white focus:border-[#6C866D]">
        <option value="">Começar de um cardápio já servido…</option>
        ${guardados.length ? `<optgroup label="Guardados neste computador">${guardados.map((c, i) => `<option value="g${i}">${escapeHtml(nomeCardapio(c))}</option>`).join('')}</optgroup>` : ''}
        <optgroup label="Cardápios anteriores">${CARDAPIOS_ANTERIORES.map((c, i) => `<option value="a${i}">${escapeHtml(nomeCardapio(c))}</option>`).join('')}</optgroup>
      </select>
      <button type="button" data-acao="guardar"
        class="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-[#5E755A] transition-colors hover:bg-white/70">
        ${icon('save', { size: 14 })} Guardar este cardápio
      </button>
    </div>
    <div class="space-y-7">
      ${d.secoes
        .map(
          (s, i) => `
        <section aria-label="Seção ${escapeHtml(s.titulo || String(i + 1))}">
          <div class="flex items-center gap-1">
            <div class="pc-secao-titulo min-w-0 flex-1">
              <input type="text" data-campo="secoes.${i}.titulo" value="${escapeHtml(s.titulo)}" placeholder="Título da seção"
                aria-label="Título da seção ${i + 1}" maxlength="30" style="${larguraTitulo(s.titulo)}" />
            </div>
            ${botoesOrdem('sec', i, d.secoes.length, `a seção ${escapeHtml(s.titulo || i + 1)}`)}
          </div>
          <div class="mt-2">${pratosHtml(`secoes.${i}.itens`, s.itens)}</div>
        </section>`
        )
        .join('')}
    </div>
    <button type="button" class="pc-adicionar mt-6" data-acao="add-sec">${icon('plus', { size: 14 })} Adicionar seção</button>`;
}

function formPetisco(d) {
  return `
    <label class="mb-1 block text-xs font-semibold text-[#5E755A]/70" for="pc-titulo">Título (uma linha por linha da peça)</label>
    <textarea id="pc-titulo" data-campo="titulo" rows="2" maxlength="60" class="pc-titulo resize-none text-center">${escapeHtml(d.titulo)}</textarea>
    <p class="mt-5 mb-3 text-center font-fibra text-xs font-light tracking-[0.35em] text-[#5E755A]/70" aria-hidden="true">MENU</p>
    ${pratosHtml('itens', d.itens, { marcador: 'quadrada', ph: 'Nome do petisco', nome: 'petisco' })}`;
}

function formBebidas(d) {
  return `
    <div class="pc-secao-titulo">
      <input type="text" data-campo="titulo" value="${escapeHtml(d.titulo)}" placeholder="Título" aria-label="Título da cartela"
        maxlength="30" style="${larguraTitulo(d.titulo)}" />
    </div>
    <p class="mt-2 mb-5 text-center text-xs text-[#5E755A]/70">As categorias se dividem sozinhas em duas colunas. Texto entre parênteses sai pequeno: <em class="font-amiri">Stella Artois (sem glúten)</em>.</p>
    <div class="grid gap-x-8 gap-y-6 sm:grid-cols-2">
      ${d.categorias
        .map(
          (c, i) => `
        <section aria-label="Categoria ${escapeHtml(c.nome || String(i + 1))}">
          <div class="flex items-center gap-0.5">
            <input type="text" data-campo="categorias.${i}.nome" value="${escapeHtml(c.nome)}" placeholder="Categoria"
              aria-label="Nome da categoria ${i + 1}" maxlength="24" class="pc-titulo min-w-0 flex-1" />
            ${botoesOrdem('cat', i, d.categorias.length, `a categoria ${escapeHtml(c.nome || i + 1)}`)}
          </div>
          <div class="mt-1">${pratosHtml(`categorias.${i}.itens`, c.itens, { marcador: null, ph: 'Nome da bebida', nome: 'bebida' })}</div>
        </section>`
        )
        .join('')}
    </div>
    <button type="button" class="pc-adicionar mt-5" data-acao="add-cat">${icon('plus', { size: 14 })} Adicionar categoria</button>
    <label class="mt-6 mb-1 block text-xs font-semibold text-[#5E755A]/70" for="pc-nota">Nota de rodapé</label>
    <textarea id="pc-nota" data-campo="nota" rows="2" maxlength="120" class="pc-nota w-full resize-none text-sm">${escapeHtml(d.nota)}</textarea>`;
}

function montarFormulario({ foco = null } = {}) {
  const form = raiz.querySelector('[data-form]');
  const d = atual();
  form.innerHTML = { degustacao: formDegustacao, petisco: formPetisco, bebidas: formBebidas }[pecaId](d);
  if (foco) {
    const el = form.querySelector(foco);
    el?.focus();
    if (el?.setSelectionRange) el.setSelectionRange(el.value.length, el.value.length);
  }
  // A largura dos títulos depende da Amiri: mede de novo quando ela chegar.
  carregarFontesPremium().then(() =>
    form.querySelectorAll('.pc-secao-titulo input').forEach((el) => (el.style.cssText = larguraTitulo(el.value)))
  );
  for (const [chave] of sugestoes) {
    const [lista, i] = [chave.slice(0, chave.lastIndexOf('.')), chave.slice(chave.lastIndexOf('.') + 1)];
    pintarSugestao(lista, Number(i));
  }
}

// ------------------------------------------------------------- peças (topo)
function montarPecas() {
  const caixa = raiz.querySelector('[data-pecas]');
  caixa.innerHTML = PECAS.map((p) => {
    const sel = p.id === pecaId;
    return `
      <button type="button" role="radio" aria-checked="${sel}" tabindex="${sel ? 0 : -1}" data-peca="${p.id}"
        class="group flex min-w-0 items-center gap-3 rounded-xl border-2 p-2 pr-3 text-left transition
          focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5E755A]
          ${sel ? 'border-[#5E755A] bg-white shadow-sm dark:border-[#8fae8b]' : 'border-transparent bg-white/50 hover:border-[#5E755A]/25 hover:bg-white dark:hover:border-[#8fae8b]/40'}">
        <span class="flex h-14 w-20 shrink-0 items-center justify-center">
          <img src="assets/premium/miniaturas/${p.id}.jpg" alt="" class="max-h-full max-w-full rounded-[3px] shadow-sm ring-1 ring-slate-900/10 transition ${sel ? '' : 'opacity-75 group-hover:opacity-100'}" />
        </span>
        <span class="min-w-0">
          <span class="block font-amiri text-[1.05rem] font-bold leading-tight ${sel ? 'text-[#102418] dark:text-[#e3ebdf]' : 'text-[#5E755A] dark:text-[#a9c1a6]'}">${p.nome}</span>
          <span class="block truncate text-[11px] text-slate-500">${p.formato}</span>
        </span>
      </button>`;
  }).join('');
}

// ----------------------------------------------------------------- prévia
const desenharPrevia = debounce(async () => {
  const p = peca();
  try {
    ultimoRel = await desenharPremium(canvas, p, atual());
    if (peca() !== p) return;
    const alvo = raiz?.querySelector('[data-previa]');
    if (alvo && !alvo.contains(canvas)) {
      alvo.innerHTML = '';
      alvo.appendChild(canvas);
    }
    canvas.style.aspectRatio = `${p.w} / ${p.h}`;
  } catch (err) {
    console.error(err);
    ultimoRel = { reducoes: [], erros: ['Não foi possível desenhar o cardápio. Recarregue a página e tente de novo.'] };
  }
  pintarAvisos();
}, 120);

function pintarAvisos() {
  const box = raiz?.querySelector('[data-avisos]');
  if (!box) return;
  const reduzido = ultimoRel.reducoes.filter((r) => r.fator < 0.9);
  box.innerHTML = ultimoRel.erros.length
    ? `<div role="alert" class="flex items-start gap-2 rounded-xl border-2 border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-700">
         ${icon('alertTriangle', { size: 15, className: 'mt-0.5' })}
         <div>${ultimoRel.erros.map((e) => `<p>${escapeHtml(e)}</p>`).join('')}<p class="mt-1 font-bold">O download fica bloqueado até caber.</p></div>
       </div>`
    : reduzido.length
      ? `<div class="flex items-start gap-2 rounded-xl border-2 border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
           ${icon('info', { size: 15, className: 'mt-0.5' })}
           <p>Muitos itens: a letra foi reduzida para ${Math.round(Math.min(...reduzido.map((r) => r.fator)) * 100)}% para caber. Confira se continua fácil de ler.</p>
         </div>`
      : '';
  raiz.querySelectorAll('[data-baixar]').forEach((b) => (b.disabled = ultimoRel.erros.length > 0));
}

function montarAcoes() {
  const p = peca();
  const botao = (tipo, ic, titulo, desc) => `
    <button type="button" data-baixar="${tipo}"
      class="group flex items-center gap-3 rounded-xl border-2 border-slate-200 bg-white p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#5E755A] hover:shadow-md disabled:pointer-events-none disabled:opacity-50">
      <span class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#5E755A]/10 text-[#5E755A] transition-colors dark:bg-[#5E755A]/30 dark:text-[#a9c1a6] dark:group-hover:text-white group-hover:bg-[#5E755A] group-hover:text-white">
        ${icon(ic, { size: 19 })}
      </span>
      <span class="min-w-0">
        <span class="block font-fibra text-sm font-extrabold text-[#102418] dark:text-[#e3ebdf]">${titulo}</span>
        <span class="block truncate text-xs text-slate-500">${desc}</span>
      </span>
    </button>`;
  raiz.querySelector('[data-acoes]').innerHTML = `
    ${p.dica ? `<p class="mb-2 flex items-start gap-1.5 text-xs leading-relaxed text-slate-500">${icon('info', { size: 13, className: 'mt-0.5' })}<span>${p.dica}</span></p>` : ''}
    <div class="grid gap-2.5 ${p.pdf ? 'sm:grid-cols-2' : ''}">
      ${p.pdf ? botao('pdf', 'printer', 'Baixar PDF', `Para imprimir, ${p.pdf.w}×${p.pdf.h} mm`) : ''}
      ${botao('jpg', 'image', 'Baixar JPG', `${p.pdf ? '' : 'Pronto para a tela, '}${p.w}×${p.h} px`)}
    </div>`;
  pintarAvisos();
}

function pintarSalvo() {
  const el = raiz?.querySelector('[data-salvo]');
  if (!el) return;
  const h = salvoEm ? salvoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
  el.textContent = salvoEm ? `Salvo neste computador às ${h}.` : 'As alterações ficam salvas neste computador.';
}

// ---------------------------------------------------------------- edição
const salvar = debounce(() => {
  if (salvarPremium(dados)) {
    salvoEm = new Date();
    pintarSalvo();
  }
}, 400);

function alterou({ refazer = false, foco = null } = {}) {
  if (refazer) {
    sugestoes.clear();
    montarFormulario({ foco });
  }
  salvar();
  desenharPrevia();
}

function trocarPeca(id) {
  if (id === pecaId) return;
  pecaId = id;
  try {
    localStorage.setItem(CHAVE_PECA, id);
  } catch {
    // sem armazenamento
  }
  sugestoes.clear();
  montarPecas();
  raiz.querySelector(`[data-peca="${id}"]`)?.focus();
  montarFormulario();
  montarAcoes();
  desenharPrevia();
}

function mover(lista, i, passo) {
  const j = i + passo;
  if (j < 0 || j >= lista.length) return false;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  return true;
}

async function aoClicar(e) {
  const b = e.target.closest('[data-acao]');
  if (!b) return;
  const acao = b.dataset.acao;
  const i = Number(b.dataset.i);
  const d = atual();
  const lista = b.dataset.lista ? obter(b.dataset.lista) : null;

  if (acao === 'add-item') {
    lista.push('');
    return alterou({ refazer: true, foco: `textarea[data-lista="${b.dataset.lista}"][data-i="${lista.length - 1}"]` });
  }
  if (acao === 'del-item') {
    lista.splice(i, 1);
    return alterou({ refazer: true, foco: `textarea[data-lista="${b.dataset.lista}"][data-i="${Math.max(0, i - 1)}"]` });
  }
  if (acao === 'usar-sug' || acao === 'manter-sug') {
    const s = sugestoes.get(`${b.dataset.lista}.${i}`);
    if (!s) return;
    if (acao === 'usar-sug') {
      lista[i] = aplicarDecisoes(s.texto, s.achados, s.achados.map((a) => a.sugestao));
      const campo = raiz.querySelector(`textarea[data-lista="${b.dataset.lista}"][data-i="${i}"]`);
      if (campo) campo.value = lista[i];
      alterou();
    } else {
      s.achados.forEach((a) => ignoradas.add(a.original.toLocaleLowerCase('pt-BR')));
    }
    sugestoes.delete(`${b.dataset.lista}.${i}`);
    pintarSugestao(b.dataset.lista, i);
    return;
  }
  if (acao === 'add-sec') {
    d.secoes.push({ titulo: '', itens: [''] });
    return alterou({ refazer: true, foco: `[data-campo="secoes.${d.secoes.length - 1}.titulo"]` });
  }
  if (acao === 'add-cat') {
    d.categorias.push({ nome: '', itens: [''] });
    return alterou({ refazer: true, foco: `[data-campo="categorias.${d.categorias.length - 1}.nome"]` });
  }
  const [verbo, tipo] = acao.split('-');
  if (['sobe', 'desce', 'del'].includes(verbo) && ['sec', 'cat'].includes(tipo)) {
    const grupo = tipo === 'sec' ? d.secoes : d.categorias;
    if (verbo === 'del') {
      const alvo = grupo[i];
      const nome = (tipo === 'sec' ? alvo.titulo : alvo.nome) || 'sem título';
      if (alvo.itens.some((x) => x.trim())) {
        const ok = await confirmModal({
          title: `Remover "${escapeHtml(nome)}"?`,
          message: `${tipo === 'sec' ? 'A seção' : 'A categoria'} e os itens dela saem do cardápio.`,
          confirmLabel: 'Remover',
          tone: 'danger',
        });
        if (!ok) return;
      }
      grupo.splice(i, 1);
      return alterou({ refazer: true });
    }
    if (mover(grupo, i, verbo === 'sobe' ? -1 : 1)) {
      const j = i + (verbo === 'sobe' ? -1 : 1);
      return alterou({ refazer: true, foco: `[data-acao="${acao}"][data-i="${j}"]:not([disabled]), [data-acao="del-${tipo}"][data-i="${j}"]` });
    }
    return;
  }
  if (acao === 'guardar') {
    guardarCardapio(d);
    montarFormulario();
    showToast('Cardápio guardado neste computador. Ele aparece em "Começar de um cardápio já servido".', { type: 'success', duration: 4500 });
  }
}

async function aoEscolherModelo(sel) {
  const v = sel.value;
  if (!v) return;
  const origem = v[0] === 'g' ? cardapiosGuardados()[Number(v.slice(1))] : CARDAPIOS_ANTERIORES[Number(v.slice(1))];
  sel.value = '';
  if (!origem) return;
  const temAlgo = atual().secoes.some((s) => s.itens.some((x) => x.trim()));
  if (temAlgo) {
    const ok = await confirmModal({
      title: 'Trocar os pratos do cardápio?',
      message: `Os pratos de agora dão lugar a: ${escapeHtml(nomeCardapio(origem))}. Se quiser usar os de agora outra vez, guarde-os antes.`,
      confirmLabel: 'Trocar',
    });
    if (!ok) return;
  }
  dados.degustacao = { secoes: copia(origem.secoes) };
  alterou({ refazer: true });
  showToast('Cardápio trocado.', { type: 'success' });
}

function aoDigitar(e) {
  const el = e.target;
  if (el.dataset.campo) {
    definir(el.dataset.campo, el.value);
    if (el.closest('.pc-secao-titulo')) el.style.cssText = larguraTitulo(el.value);
    return alterou();
  }
  if (el.dataset.lista) {
    const lista = obter(el.dataset.lista);
    const i = Number(el.dataset.i);
    // Colou várias linhas (lista do Word, WhatsApp): um item por linha.
    if (/[\r\n]/.test(el.value)) {
      const linhas = el.value.split(/[\r\n]+/).map((x) => x.replace(/^[\s•·\-–*]+/, '').trim()).filter(Boolean);
      lista.splice(i, 1, ...(linhas.length ? linhas : ['']));
      return alterou({ refazer: true, foco: `textarea[data-lista="${el.dataset.lista}"][data-i="${i + Math.max(0, linhas.length - 1)}"]` });
    }
    lista[i] = el.value;
    const chave = `${el.dataset.lista}.${el.dataset.i}`;
    if (sugestoes.has(chave)) {
      sugestoes.delete(chave);
      pintarSugestao(el.dataset.lista, Number(el.dataset.i));
    }
    alterou();
  }
}

function aoTeclar(e) {
  const el = e.target;
  if (!el.dataset.lista) return;
  const lista = obter(el.dataset.lista);
  const i = Number(el.dataset.i);
  if (e.key === 'Enter') {
    e.preventDefault();
    revisarItem(el.dataset.lista, i);
    lista.splice(i + 1, 0, '');
    alterou({ refazer: true, foco: `textarea[data-lista="${el.dataset.lista}"][data-i="${i + 1}"]` });
  } else if (e.key === 'Backspace' && !el.value && lista.length > 1) {
    e.preventDefault();
    lista.splice(i, 1);
    alterou({ refazer: true, foco: `textarea[data-lista="${el.dataset.lista}"][data-i="${Math.max(0, i - 1)}"]` });
  }
}

// --------------------------------------------------------------- download
async function baixar(tipo, btn) {
  const p = peca();
  if (ultimoRel.erros.length) return;
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="inline-flex h-10 w-10 items-center justify-center text-[#5E755A] dark:text-[#a9c1a6]">${icon('spinner', { size: 19, className: 'spinner' })}</span>
    <span class="font-fibra text-sm font-extrabold text-[#102418] dark:text-[#e3ebdf]">Preparando arquivo…</span>`;
  const d = atual();
  const itens = pecaId === 'degustacao' ? d.secoes.flatMap((s) => s.itens) : pecaId === 'petisco' ? d.itens : d.categorias.flatMap((c) => c.itens);
  const hoje = new Date();
  const nome = slugify(`premium class ${p.nome} ${String(hoje.getDate()).padStart(2, '0')}-${String(hoje.getMonth() + 1).padStart(2, '0')}`);
  try {
    await baixarRegistrando(
      {
        setorId: 'ab',
        setor: 'Alimentos & Bebidas',
        peca: `Premium Class: ${p.nome}`,
        formato: p.formato,
        tipo: tipo.toUpperCase(),
        conteudo: itens.filter((x) => x.trim()).join('; '),
      },
      async () => {
        const c = document.createElement('canvas');
        const rel = await desenharPremium(c, p, d);
        if (rel.erros.length) throw new Error(rel.erros[0]);
        if (tipo === 'pdf') {
          const { jsPDF } = window.jspdf;
          const pdf = new jsPDF({ orientation: p.pdf.w > p.pdf.h ? 'landscape' : 'portrait', unit: 'mm', format: [p.pdf.w, p.pdf.h] });
          pdf.addImage(c.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, p.pdf.w, p.pdf.h, undefined, 'FAST');
          pdf.save(`${nome}.pdf`);
        } else {
          const blob = await new Promise((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('Falha ao gerar a imagem.'))), 'image/jpeg', 0.93));
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${nome}.jpg`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 3000);
        }
      }
    );
    showToast(`${p.nome}: ${tipo.toUpperCase()} baixado.`, { type: 'success' });
    comemorar();
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Não foi possível gerar o arquivo. Tente de novo.', { type: 'error' });
  } finally {
    btn.disabled = false;
    btn.innerHTML = original;
  }
}

async function restaurar() {
  const p = peca();
  const ok = await confirmModal({
    title: `Voltar ${p.nome.toLowerCase()} ao padrão?`,
    message: 'Os itens de agora são trocados pelos da arte oficial.',
    confirmLabel: 'Voltar ao padrão',
    tone: 'danger',
  });
  if (!ok) return;
  restaurarPeca(dados, pecaId);
  salvoEm = new Date();
  pintarSalvo();
  alterou({ refazer: true });
}

// ------------------------------------------------------------------ passo
export function renderPremiumStep(container) {
  const state = getState();
  if (state.setorId !== 'ab') {
    goToStep('setor');
    return;
  }
  if (container.dataset.sig === 'premium' && container.querySelector('[data-premium-root]')) return;
  container.dataset.sig = 'premium';
  dados = carregarPremium();
  lerPecaGuardada();

  container.innerHTML = `
    <div data-premium-root>
      <button type="button" data-back
        class="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-brand-blue">
        ${icon('arrowLeft', { size: 16 })} Voltar ao catálogo
      </button>

      <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div class="min-w-0">
          <h1 class="font-amiri text-[2rem] font-bold leading-none text-[#102418] dark:text-[#e3ebdf]">Premium Class</h1>
          <p class="mt-2 text-slate-500">Cardápios do restaurante à la carte. Escreva os pratos e baixe pronto para imprimir.</p>
        </div>
        <p data-salvo class="text-xs font-semibold text-slate-400"></p>
      </div>

      <div data-pecas role="radiogroup" aria-label="Cardápio" class="mt-5 grid gap-2 sm:grid-cols-3"></div>

      <div class="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <form data-form class="pc-papel min-w-0 rounded-2xl px-4 py-6 sm:px-8 sm:py-8" onsubmit="return false"></form>
        <aside class="lg:sticky lg:top-40">
          <div data-previa class="flex max-h-[60vh] justify-center overflow-hidden rounded-2xl border-2 border-slate-200 bg-slate-100 p-3
            [&>canvas]:max-h-[calc(60vh-1.5rem)] [&>canvas]:w-auto [&>canvas]:max-w-full [&>canvas]:rounded [&>canvas]:shadow-md">
            <p class="py-16 text-sm text-slate-400">Carregando o cardápio…</p>
          </div>
          <div data-avisos class="mt-3"></div>
          <div data-acoes class="mt-3"></div>
          <button type="button" data-restaurar
            class="mt-3 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600">
            ${icon('undo', { size: 14 })} Voltar este cardápio ao padrão
          </button>
        </aside>
      </div>
    </div>`;
  raiz = container.querySelector('[data-premium-root]');

  raiz.querySelector('[data-back]').addEventListener('click', goBack);
  raiz.querySelector('[data-restaurar]').addEventListener('click', restaurar);
  const pecas = raiz.querySelector('[data-pecas]');
  pecas.addEventListener('click', (e) => {
    const b = e.target.closest('[data-peca]');
    if (b) trocarPeca(b.dataset.peca);
  });
  pecas.addEventListener('keydown', (e) => {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!passo) return;
    e.preventDefault();
    const i = PECAS.findIndex((p) => p.id === pecaId);
    trocarPeca(PECAS[(i + passo + PECAS.length) % PECAS.length].id);
  });
  const form = raiz.querySelector('[data-form]');
  form.addEventListener('input', aoDigitar);
  form.addEventListener('keydown', aoTeclar);
  form.addEventListener('click', aoClicar);
  form.addEventListener('change', (e) => {
    if (e.target.matches('[data-modelo]')) aoEscolherModelo(e.target);
    else if (e.target.dataset.lista) revisarItem(e.target.dataset.lista, Number(e.target.dataset.i));
  });
  raiz.querySelector('[data-acoes]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-baixar]');
    if (b && !b.disabled) baixar(b.dataset.baixar, b);
  });

  montarPecas();
  montarFormulario();
  montarAcoes();
  pintarSalvo();
  desenharPrevia();
  corretor(); // carrega a biblioteca em segundo plano (sugestões e revisão)
}
