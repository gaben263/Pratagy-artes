// Catálogo de artes prontas.
//
// Cada setor mostra uma única categoria — Manutenção mostra as de manutenção,
// Hospitalidade as de hospitalidade, A&B as de alimentos e bebidas —, então não
// há filtro de categoria na tela: o próprio setor já é o filtro.
//
// Uma arte com vários formatos (Lazer: Impressão A4, TV vertical, TV horizontal…)
// aparece uma vez só na grade; os formatos são escolhidos no modal.
//
// Diferente das demais telas, aqui não há Canvas: o usuário busca uma arte já
// aprovada, confere as instruções de impressão e baixa o arquivo. Setores que
// declaram `acaoGerador` (Hospitalidade com a carta, A&B com a identificação de
// prato) ganham um cartão de "criar" no topo, antes do separador e da grade.
//
// O termo de busca fica em variável de módulo, não no estado global: qualquer
// setState dispara um render completo da aplicação, o que recriaria o campo de
// busca e faria o usuário perder o foco a cada letra digitada. A grade é
// atualizada por manipulação direta do DOM.

import { CATEGORIAS, MES_CATALOGO_LAZER, buscarCatalogo, agruparCatalogo, tamanhoMm } from '../../data/catalogData.js';
import { MES_VIVO, programacaoDoMes, itensVivos, buscarVivos, desenharViva, miniaturaViva } from '../../lazer/catalogoVivo.js';
import { salvarPeca, nomeArquivo, infoLazer } from '../../lazer/exportar.js';
import { seloDoMes } from '../../lazer/pecas.js';
import { getSetor } from '../../data/models.js';
import { getState, goToStep, goBack, entrarNoGerador, entrarNoEditorLazer, entrarNaFolha, entrarNoPremium } from '../../state.js';
import { icon } from '../icons.js';
import { debounce, escapeHtml } from '../../utils.js';
import { openModal, showToast, emptyState } from '../common.js';
import { exportCatalogPNG, exportCatalogPDF } from '../../canvas/export.js';
import { comemorar } from '../confetti.js';
import { baixarRegistrando } from '../../nuvem/downloads.js';

let termo = '';

// ------------------------------------------------------- Lazer: mês do catálogo
// O Lazer tem dois tipos de mês: o das artes fixas (arquivos aprovados, até o fim
// do mês) e o do editor (desenhado na hora com a programação da planilha). Na
// virada aparecem os dois, para o mês seguinte já poder ser impresso.
const NOMES_MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const chaveDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const ultimoDia = (chave) => new Date(Number(chave.slice(0, 4)), Number(chave.slice(5)), 0).getDate();

function mesesLazer() {
  const hoje = chaveDe(new Date());
  const meses = [];
  if (MES_CATALOGO_LAZER >= hoje && MES_CATALOGO_LAZER !== MES_VIVO) meses.push({ id: MES_CATALOGO_LAZER, fonte: 'arquivos' });
  meses.push({ id: MES_VIVO, fonte: 'vivo' });
  return meses
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((m) => {
      const n = Number(m.id.slice(5));
      const nome = NOMES_MES[n - 1];
      const dd = String(n).padStart(2, '0');
      return {
        ...m,
        nome,
        ano: m.id.slice(0, 4),
        selo: seloDoMes(nome)?.src || '',
        quando: m.id < hoje ? '' : m.id === hoje ? `Em vigor até ${ultimoDia(m.id)}/${dd}` : `A partir de 1º/${dd}`,
      };
    });
}

let mesLazer = null; // id do mês escolhido
let vivo = null; // Promise<{ prog, origem, em, itens }>, do mês do editor

const mesEscolhido = () => mesesLazer().find((m) => m.id === mesLazer) || mesesLazer()[0];
const ehVivo = (categoria) => categoria === 'lazer' && mesEscolhido().fonte === 'vivo';

function carregarVivo() {
  if (!vivo) vivo = programacaoDoMes().then((r) => ({ ...r, itens: itensVivos(r.prog) }));
  return vivo;
}

// --------------------------------------------------------------- Miniaturas
const VAZIO = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';

/**
 * Imagem da arte. As do mês do editor ainda não existem: entram vazias, com um
 * fundo pulsando, e são preenchidas por `preencherMiniaturas`.
 */
function imgArte(item, classe, { alt = '', estilo = '' } = {}) {
  if (!item.vivo) return `<img src="${item.thumb}" alt="${alt}" loading="lazy" class="${classe}" ${estilo ? `style="${estilo}"` : ''} />`;
  return `<img src="${VAZIO}" alt="${alt}" data-vivo="${item.id}"
    class="${classe} animate-pulse bg-slate-200" style="aspect-ratio:${item.largura}/${item.altura};${estilo}" />`;
}

async function preencherMiniaturas(raiz) {
  const imgs = [...raiz.querySelectorAll('img[data-vivo]')];
  if (!imgs.length) return;
  const { prog, itens } = await carregarVivo();
  for (const img of imgs) {
    const item = itens.find((i) => i.id === img.dataset.vivo);
    if (!item) continue;
    miniaturaViva(item, prog)
      .then((url) => {
        img.src = url;
        img.classList.remove('animate-pulse', 'bg-slate-200');
      })
      .catch(() => img.classList.remove('animate-pulse'));
  }
}

// Exemplos que existem de fato em cada categoria: um placeholder que não
// encontra nada ensina o vocabulário errado.
const PLACEHOLDER_BUSCA = {
  ab: 'Ex: tapioca, vegano, sem glúten, sorvete…',
  hospitalidade: 'Ex: cartão VIP, check-out, aniversariante…',
  manutencao: 'Ex: proibido fumar, poço, academia, luvas…',
  lazer: 'Ex: bingo, fitness, cinema, TV vertical…',
};

// ------------------------------------------------------------------ Cartões

/** A descrição mostra a folha em andamento, para quem saiu e quer voltar a ela. */
function cardFolha(setor) {
  const placas = getState().folha.reduce((soma, p) => soma + p.quantidade, 0);
  return `
    <button type="button" data-folha
      class="group ${setor.acaoPremium ? 'mb-3' : 'mb-6'} flex w-full items-center gap-3.5 rounded-2xl border-2 bg-white p-4 text-left shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
      style="border-color:${setor.corDestaque}33">
      <span class="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
        style="background:${setor.corDestaque}">
        ${icon('layers', { size: 22 })}
      </span>
      <span class="min-w-0 flex-1">
        <span class="block font-fibra font-extrabold text-brand-deep">Montar folha A4</span>
        <span class="block text-xs text-slate-500">${
          placas
            ? `Sua folha tem ${placas} ${placas === 1 ? 'placa' : 'placas'}. Continue de onde parou`
            : 'Junte pratos e tamanhos diferentes na mesma folha para imprimir'
        }</span>
      </span>
      <span class="shrink-0 text-slate-300 transition-colors group-hover:text-brand-blue">
        ${icon('arrowRight', { size: 20 })}
      </span>
    </button>
  `;
}

/**
 * Entrada do Premium Class: o único cartão com a identidade do restaurante (verde
 * da faixa, textura e selo dos cardápios), para quem procura reconhecer na hora.
 */
function cardPremium(acao) {
  return `
    <button type="button" data-premium
      class="pc-entrada group mb-6 flex w-full items-center gap-4 rounded-2xl p-4 text-left shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md
        focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue sm:gap-5 sm:px-5">
      <img src="assets/premium/selo.png" alt="" class="h-12 w-auto shrink-0 sm:h-14" />
      <span class="min-w-0 flex-1">
        <span class="block font-amiri text-lg font-bold leading-tight text-[#ECEBEA]">${acao.titulo}</span>
        <span class="block text-xs text-[#AFC0AC]">${acao.descricao}</span>
      </span>
      <span class="shrink-0 text-[#6C866D] transition-colors group-hover:text-[#ECEBEA]">
        ${icon('arrowRight', { size: 20 })}
      </span>
    </button>
  `;
}

// O selo de categoria não entra no card: cada aba mostra uma categoria só, então
// repeti-lo em todos os cards era ruído. Ele fica só no modal, onde identifica a
// arte fora do contexto da grade.
/** Retângulo na proporção real do formato: mostra de relance se é em pé ou deitado. */
function silhueta(item) {
  const h = 14;
  const w = Math.max(6, Math.round((h * item.largura) / item.altura));
  return `<span aria-hidden="true" class="inline-block shrink-0 rounded-[3px] border-[1.5px] border-current" style="width:${w}px;height:${h}px"></span>`;
}

function selosItem(item) {
  return `
    <span class="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
      ${icon('ruler', { size: 11 })} ${escapeHtml(item.size)}
    </span>
    ${
      item.uso === 'tela'
        ? `<span class="inline-flex items-center gap-1 rounded-md bg-brand-light/60 px-1.5 py-0.5 text-[10px] font-semibold text-brand-deep">
             ${icon('monitor', { size: 11 })} ${escapeHtml(item.formato)}
           </span>`
        : `<span class="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
             ${icon('sticker', { size: 11 })} ${escapeHtml(item.printMaterial)}
           </span>`
    }`;
}

/** "Impressão A4, TV vertical e TV horizontal" */
function listaFormatos(itens) {
  const n = itens.map((i) => i.formato);
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} e ${n.at(-1)}` : n[0];
}

function cardGrupo(grupo) {
  const capa = grupo.itens.find((i) => i.altura >= i.largura) || grupo.itens[0];
  const varios = grupo.itens.length > 1;
  return `
    <button type="button" data-grupo="${escapeHtml(grupo.id)}"
      class="group flex flex-col overflow-hidden rounded-2xl border-2 border-slate-200 bg-white text-left shadow-sm transition-all duration-150
        hover:-translate-y-0.5 hover:border-brand-vivid hover:shadow-md
        focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue">
      <div class="flex h-36 items-center justify-center border-b border-slate-100 bg-slate-50 p-2.5 transition-colors group-hover:bg-brand-light/25">
        ${imgArte(capa, 'max-h-full max-w-full rounded object-contain shadow-sm ring-1 ring-slate-200', {
          alt: `Miniatura da arte ${escapeHtml(grupo.titulo)}`,
          estilo: capa.vivo ? (capa.altura >= capa.largura ? 'height:100%' : 'width:100%') : '',
        })}
      </div>
      <div class="flex flex-1 flex-col p-3">
        <h3 class="font-fibra text-sm font-extrabold leading-snug text-brand-deep">${escapeHtml(grupo.titulo)}</h3>
        ${
          varios
            ? `<div class="mt-auto flex items-center gap-2 pt-2.5" title="${escapeHtml(listaFormatos(grupo.itens))}">
                 <span class="flex items-end gap-1 text-brand-vivid">${grupo.itens.map(silhueta).join('')}</span>
                 <span class="text-[11px] font-semibold text-slate-500">${grupo.itens.length} formatos</span>
               </div>`
            : `<div class="mt-auto flex flex-wrap items-center gap-1.5 pt-2.5">${selosItem(grupo.itens[0])}</div>`
        }
      </div>
    </button>
  `;
}

/** Grupos da busca atual. A busca filtra formatos ("tv vertical"), mas o modal mostra todos. */
function gruposDaBusca(categoria, vivos = null) {
  const todos = vivos || buscarCatalogo('', categoria);
  const achados = new Set(vivos ? buscarVivos(vivos, termo) : buscarCatalogo(termo, categoria));
  return agruparCatalogo(todos)
    .map((g) => ({ ...g, achados: g.itens.filter((i) => achados.has(i)) }))
    .filter((g) => g.achados.length);
}

function gradeHtml(grupos) {
  if (!grupos.length) {
    return emptyState({
      iconName: 'search',
      title: 'Nenhuma arte encontrada',
      description: `Nada corresponde a "${escapeHtml(termo)}". Tente outra palavra — a busca também procura por assunto, e não só pelo nome da arte.`,
    });
  }

  return `
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      ${grupos.map(cardGrupo).join('')}
    </div>
  `;
}

// -------------------------------------------------------------------- Modal

function linhaInfo(label, valor, { destaque = false } = {}) {
  return `
    <div class="flex items-baseline justify-between gap-4">
      <dt class="shrink-0 text-sm text-slate-500">${label}</dt>
      <dd class="text-right text-sm ${destaque ? 'font-extrabold text-brand-deep' : 'text-slate-600'}">${valor}</dd>
    </div>
  `;
}

function botaoDownload(kind, iconName, titulo, descricao) {
  return `
    <button type="button" data-baixar="${kind}"
      class="group flex items-center gap-3 rounded-xl border-2 border-slate-200 bg-white p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-brand-blue hover:shadow-md">
      <span class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand-deep transition-colors group-hover:bg-brand-blue group-hover:text-white">
        ${icon(iconName, { size: 19 })}
      </span>
      <span class="min-w-0">
        <span class="block font-fibra text-sm font-extrabold text-brand-deep">${titulo}</span>
        <span class="block truncate text-xs text-slate-500">${descricao}</span>
      </span>
    </button>
  `;
}

/** Milímetros no padrão pt-BR: 124,5 e não 124.5. */
const mm = (valor) => String(valor).replace('.', ',');

/**
 * Peças de tela (TV, stories, feed, banner do app) não vão para a gráfica: em vez
 * das instruções de impressão, o modal diz onde a peça é exibida e o tamanho em
 * pixels, e o download é só a imagem — um PDF "físico" de uma tela não faz sentido.
 */
function blocoTela(item) {
  const ext = item.extensao.toUpperCase();
  return `
    <div class="rounded-xl border border-brand-vivid/30 bg-brand-light/25 p-4">
      <p class="mb-3 flex items-center gap-1.5 font-fibra text-[11px] font-extrabold uppercase tracking-wider text-brand-deep">
        ${icon('monitor', { size: 14 })} Exibição em tela
      </p>
      <dl class="space-y-2">
        ${linhaInfo('Formato', escapeHtml(item.formato), { destaque: true })}
        ${linhaInfo('Tamanho', `${item.largura}×${item.altura} px`, { destaque: true })}
        ${linhaInfo('Arquivo', ext)}
      </dl>
      <p class="mt-3 flex items-start gap-1.5 border-t border-brand-vivid/25 pt-3 text-xs leading-relaxed text-slate-500">
        ${icon('info', { size: 13, className: 'mt-0.5' })}
        <span>Envie o arquivo como está, sem redimensionar: ele já tem o tamanho exato da tela.</span>
      </p>
    </div>
  `;
}

/**
 * Seletor de formatos: cada opção é a própria arte, na proporção real e na mesma
 * altura. A diferença entre A4, TV em pé e TV deitada se vê antes de ler.
 */
function seletorFormatos(grupo, selecionado) {
  return `
    <div data-seletor class="border-b border-slate-100 bg-slate-50/70 px-5 pb-4 pt-3">
      <p id="rotulo-formatos" class="mb-2.5 text-xs font-semibold text-slate-500">Escolha o formato</p>
      <div role="radiogroup" aria-labelledby="rotulo-formatos" data-formatos
        class="-mx-1 flex gap-2 overflow-x-auto px-1 py-1">
        ${grupo.itens
          .map((item) => {
            const sel = item === selecionado;
            return `
          <button type="button" role="radio" aria-checked="${sel}" tabindex="${sel ? 0 : -1}" data-formato="${item.id}"
            class="group flex shrink-0 flex-col items-center gap-2 rounded-xl p-2 transition-colors
              focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-blue
              ${sel ? 'bg-white shadow-sm ring-2 ring-brand-deep' : 'hover:bg-white'}">
            ${imgArte(item, `h-24 w-auto rounded-[4px] object-cover ring-1 transition
                ${sel ? 'ring-brand-deep/20' : 'opacity-70 ring-slate-900/10 group-hover:opacity-100'}`, {
              estilo: item.vivo ? '' : `aspect-ratio:${item.largura}/${item.altura}`,
            })}
            <span class="text-center leading-tight">
              <span class="block font-fibra text-xs ${sel ? 'font-extrabold text-brand-deep' : 'font-bold text-slate-600'}">${escapeHtml(item.formato)}</span>
              <span class="block text-[10px] text-slate-400">${escapeHtml(item.size)}</span>
            </span>
          </button>`;
          })
          .join('')}
      </div>
    </div>`;
}

function modalHtml(grupo, item) {
  const cat = CATEGORIAS[item.categoria];
  const varios = grupo.itens.length > 1;
  return `
    <div class="max-h-[88vh] overflow-y-auto">
      <header class="flex items-start justify-between gap-4 border-b border-slate-100 p-5">
        <div class="min-w-0">
          <span class="rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white"
            style="background:${cat.cor}">${cat.nome}</span>
          <h3 class="mt-2 font-fibra text-xl font-extrabold leading-tight text-brand-deep">${escapeHtml(grupo.titulo)}</h3>
          ${varios ? `<p class="mt-0.5 text-sm text-slate-500">Disponível em ${escapeHtml(listaFormatos(grupo.itens))}.</p>` : ''}
        </div>
        <button type="button" data-close aria-label="Fechar"
          class="shrink-0 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600">
          ${icon('x', { size: 18 })}
        </button>
      </header>
      ${varios ? seletorFormatos(grupo, item) : ''}
      <div data-detalhe>${detalheHtml(item)}</div>
    </div>
  `;
}

function detalheHtml(item) {
  const { mmLargura, mmAltura } = tamanhoMm(item);
  const medida = `${mm(mmLargura)}×${mm(mmAltura)} mm`;
  const ext = item.extensao.toUpperCase();
  const tela = item.uso === 'tela';

  return `
      <div class="grid gap-5 p-5 sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
        <div class="flex items-start justify-center rounded-xl border border-slate-200 bg-slate-50 p-3">
          ${imgArte(item, 'max-h-[300px] w-auto max-w-full rounded object-contain shadow-sm ring-1 ring-slate-200', {
            alt: `Prévia da arte ${escapeHtml(item.titulo)}`,
            estilo: item.vivo ? (item.altura >= item.largura ? 'height:300px' : 'width:100%') : '',
          })}
        </div>

        <div class="space-y-4">
          ${tela ? blocoTela(item) : `
          <div class="rounded-xl border border-brand-vivid/30 bg-brand-light/25 p-4">
            <p class="mb-3 flex items-center gap-1.5 font-fibra text-[11px] font-extrabold uppercase tracking-wider text-brand-deep">
              ${icon('printer', { size: 14 })} Instruções de impressão
            </p>
            <dl class="space-y-2">
              ${linhaInfo(`<span class="inline-flex items-center gap-1.5">${icon('sticker', { size: 13 })} Material</span>`, escapeHtml(item.printMaterial), { destaque: true })}
              ${linhaInfo(`<span class="inline-flex items-center gap-1.5">${icon('filePdf', { size: 13 })} Melhor formato</span>`, escapeHtml(item.bestFormat), { destaque: true })}
              ${linhaInfo(`<span class="inline-flex items-center gap-1.5">${icon('ruler', { size: 13 })} Tamanho</span>`, escapeHtml(item.size))}
              ${linhaInfo('Dimensões reais', `${medida} · ${item.largura}×${item.altura} px`)}
            </dl>
            ${
              item.materialConfirmado
                ? ''
                : `<p class="mt-3 flex items-start gap-1.5 border-t border-brand-vivid/25 pt-3 text-xs leading-relaxed text-slate-500">
                     ${icon('info', { size: 13, className: 'mt-0.5' })}
                     <span>Material sugerido como padrão do sistema. Confirme com o time de Marketing antes de mandar imprimir em quantidade.</span>
                   </p>`
            }
          </div>`}

          <div>
            <p class="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              ${icon('tag', { size: 12 })} Também aparece na busca por
            </p>
            <div class="flex flex-wrap gap-1.5">
              ${item.tags
                .map(
                  (t) =>
                    `<span class="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">${escapeHtml(t)}</span>`
                )
                .join('')}
            </div>
          </div>

          ${
            tela
              ? `<div class="grid gap-2.5">
                   ${botaoDownload('png', 'image', `Baixar ${ext}`, `Pronto para a tela · ${item.largura}×${item.altura} px`)}
                 </div>`
              : `<div class="grid gap-2.5 sm:grid-cols-2">
                   ${botaoDownload('pdf', 'printer', 'Baixar PDF', `Impressão · ${medida}`)}
                   ${botaoDownload('png', 'image', `Baixar ${ext}`, `Arquivo original · ${item.largura}×${item.altura} px`)}
                 </div>`
          }
        </div>
      </div>
  `;
}

async function baixar(kind, item, btn) {
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.classList.add('cursor-wait', 'opacity-60');
  btn.innerHTML = `
    <span class="spinner inline-flex h-10 w-10 shrink-0 items-center justify-center text-brand-blue">${icon('spinner', { size: 19 })}</span>
    <span class="font-fibra text-sm font-extrabold text-brand-deep">Preparando arquivo…</span>
  `;

  try {
    const { mmLargura, mmAltura } = tamanhoMm(item);
    const rotulo = kind === 'pdf' ? 'PDF' : item.extensao.toUpperCase();
    if (item.vivo) {
      await baixarViva(kind, item, rotulo);
      return;
    }
    await baixarRegistrando(
      {
        setorId: item.categoria,
        setor: CATEGORIAS[item.categoria]?.nome || item.categoria,
        peca: `${item.titulo} (arte pronta)`,
        formato: item.formato || `${item.largura}×${item.altura} px`,
        tipo: rotulo,
      },
      () =>
        kind === 'png'
          ? exportCatalogPNG(item, item.titulo)
          : exportCatalogPDF({ arquivo: item.arquivo, mmLargura, mmAltura }, item.titulo)
    );
    showToast(`${item.titulo} — ${rotulo} baixado.`, { type: 'success' });
    comemorar();
  } catch (err) {
    console.error(err);
    if (err.paraUsuario) {
      showToast(err.message, { type: 'error', duration: 7000 });
      return;
    }
    showToast(
      kind === 'pdf'
        ? 'Não foi possível gerar o PDF desta arte. Baixe o PNG e envie para a gráfica.'
        : 'Não foi possível baixar o arquivo. Verifique a conexão e tente novamente.',
      { type: 'error' }
    );
  } finally {
    btn.disabled = false;
    btn.classList.remove('cursor-wait', 'opacity-60');
    btn.innerHTML = original;
  }
}

/** Peça do mês do editor: desenha no tamanho real e salva, como no editor. */
async function baixarViva(kind, item, rotulo) {
  const { prog } = await carregarVivo();
  const { a, fmt, pag } = item.vivo;
  const { canvas, erros } = await desenharViva(item, prog);
  if (erros.length) {
    throw Object.assign(new Error(`${erros[0]} A equipe do Lazer precisa ajustar no editor da programação.`), { paraUsuario: true });
  }
  await baixarRegistrando(
    infoLazer(a, fmt, rotulo, prog.mes, { pag: fmt.paginas ? pag : null, origem: 'catálogo' }),
    () => salvarPeca(canvas, nomeArquivo(a, fmt, pag, prog.mes), kind === 'pdf' ? 'pdf' : 'jpg')
  );
  showToast(`${item.titulo} — ${rotulo} baixado.`, { type: 'success' });
  comemorar();
}

function abrirGrupo(grupo, inicial = grupo.itens[0]) {
  openModal(modalHtml(grupo, inicial), {
    onMount: (dialog) => {
      const ligarDownloads = (item) => {
        dialog.querySelectorAll('[data-baixar]').forEach((btn) => {
          btn.addEventListener('click', () => baixar(btn.dataset.baixar, item, btn));
        });
      };

      // Troca de formato: refaz só o seletor e o detalhe; o modal fica no lugar.
      const escolher = (id) => {
        const item = grupo.itens.find((i) => i.id === id);
        if (!item) return;
        const seletor = dialog.querySelector('[data-seletor]');
        const rolagem = seletor.querySelector('[data-formatos]').scrollLeft;
        seletor.outerHTML = seletorFormatos(grupo, item);
        dialog.querySelector('[data-formatos]').scrollLeft = rolagem;
        dialog.querySelector('[data-detalhe]').innerHTML = detalheHtml(item);
        ligarDownloads(item);
        ligarSeletor();
        preencherMiniaturas(dialog);
        dialog.querySelector(`[data-formato="${id}"]`)?.focus();
      };

      // Grupo de rádio: clique ou setas
      function ligarSeletor() {
        const lista = dialog.querySelector('[data-formatos]');
        if (!lista) return;
        lista.querySelectorAll('[data-formato]').forEach((b) => b.addEventListener('click', () => escolher(b.dataset.formato)));
        lista.addEventListener('keydown', (e) => {
          const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
          if (!passo) return;
          e.preventDefault();
          const i = grupo.itens.findIndex((it) => it.id === document.activeElement?.dataset.formato);
          escolher(grupo.itens[(i + passo + grupo.itens.length) % grupo.itens.length].id);
        });
      }

      ligarDownloads(inicial);
      ligarSeletor();
      preencherMiniaturas(dialog);
    },
  });
}

// --------------------------------------------------------------------- Passo

let pedidoGrade = 0;

async function atualizarGrade(container, categoria) {
  const grade = container.querySelector('[data-grade]');
  const contador = container.querySelector('[data-contador]');
  if (!grade) return;
  const pedido = ++pedidoGrade;

  let vivos = null;
  if (ehVivo(categoria)) {
    if (!grade.querySelector('[data-vivo]')) {
      contador.textContent = 'Carregando a programação…';
      grade.innerHTML = esqueletoGrade();
    }
    const r = await carregarVivo();
    if (pedido !== pedidoGrade) return; // trocou de mês ou digitou de novo
    vivos = r.itens;
  }

  const grupos = gruposDaBusca(categoria, vivos);
  const total = grupos.length;
  grade.innerHTML = gradeHtml(grupos);
  contador.textContent = total === 1 ? '1 arte encontrada' : `${total} artes encontradas`;

  grade.querySelectorAll('[data-grupo]').forEach((btn) => {
    const g = grupos.find((x) => x.id === btn.dataset.grupo);
    // quem buscou "tv vertical" abre já nesse formato
    btn.addEventListener('click', () => abrirGrupo(g, termo.trim() ? g.achados[0] : g.itens[0]));
  });
  preencherMiniaturas(grade);
}

function esqueletoGrade() {
  const card = `
    <div class="overflow-hidden rounded-2xl border-2 border-slate-200 bg-white">
      <div class="h-36 animate-pulse border-b border-slate-100 bg-slate-100"></div>
      <div class="space-y-2 p-3"><div class="h-3.5 w-2/3 rounded bg-slate-200"></div><div class="h-3 w-1/3 rounded bg-slate-100"></div></div>
    </div>`;
  return `<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-hidden="true">${card.repeat(8)}</div>`;
}

/** Seletor de mês do Lazer: o selo do mês, como no editor. */
function seletorMes() {
  const meses = mesesLazer();
  if (meses.length < 2) return '';
  const atual = mesEscolhido();
  return `
    <div role="radiogroup" aria-label="Mês da programação" data-meses class="mb-4 flex flex-wrap gap-2">
      ${meses
        .map((m) => {
          const sel = m.id === atual.id;
          return `
        <button type="button" role="radio" aria-checked="${sel}" tabindex="${sel ? 0 : -1}" data-mes="${m.id}"
          class="group flex items-center gap-3 rounded-xl border-2 py-2 pl-2.5 pr-4 text-left transition
            focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue
            ${sel ? 'border-brand-deep bg-white shadow-sm' : 'border-transparent bg-slate-100/80 hover:border-slate-200 hover:bg-white'}">
          ${m.selo ? `<img src="${m.selo}" alt="" class="h-9 w-auto transition ${sel ? '' : 'opacity-50 grayscale group-hover:opacity-100 group-hover:grayscale-0'}" />` : ''}
          <span class="leading-tight">
            <span class="block font-fibra text-sm ${sel ? 'font-extrabold text-brand-deep' : 'font-bold text-slate-600'}">${m.nome}</span>
            <span class="block text-[11px] ${sel ? 'text-slate-500' : 'text-slate-400'}">${m.quando}</span>
          </span>
        </button>`;
        })
        .join('')}
    </div>`;
}

/** Linha sob a busca: de onde vêm as artes do mês escolhido. */
async function pintarOrigem(container) {
  const el = container.querySelector('[data-origem]');
  if (!el) return;
  if (mesEscolhido().fonte !== 'vivo') {
    el.textContent = `Artes aprovadas de ${mesEscolhido().nome.toLowerCase()}.`;
    return;
  }
  el.textContent = '';
  const r = await carregarVivo();
  if (mesEscolhido().fonte !== 'vivo') return;
  const d = r.em ? new Date(r.em) : null;
  const quando = d && !isNaN(d)
    ? ` em ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
    : '';
  el.textContent = r.semConexao
    ? 'Sem conexão com a planilha: as peças mostram a programação guardada neste computador.'
    : {
        planilha: `Peças geradas com a programação salva pela equipe do Lazer${quando}.`,
        local: 'Peças geradas com a programação deste computador (alterações ainda não enviadas à planilha).',
        publicada: 'Peças geradas com a programação publicada do mês.',
      }[r.origem];
}

function tituloLazer() {
  const m = mesEscolhido();
  return `Programação de lazer — ${m.nome.toLowerCase()} de ${m.ano}`;
}

export function renderCatalogoStep(container) {
  const state = getState();
  const setor = getSetor(state.setorId);

  if (!setor) {
    goToStep('setor');
    return;
  }

  // Remonta só quando muda de setor. Sem esse guarda, cada tecla digitada na
  // busca recriaria o input e o cursor saltaria para o começo.
  const signature = `catalogo-${state.setorId}`;
  if (container.dataset.sig === signature && container.querySelector('[data-catalogo-root]')) {
    return;
  }
  // A busca não deve vazar de um setor para o outro.
  if (container.dataset.sig !== signature) termo = '';
  container.dataset.sig = signature;

  const categoria = setor.categoriaCatalogo || 'todos';
  const lazer = categoria === 'lazer';
  if (lazer) {
    vivo = null; // a programação pode ter sido salva desde a última vez
    const hoje = chaveDe(new Date());
    mesLazer = mesesLazer().find((m) => m.id === hoje)?.id || MES_VIVO;
  }
  const gerador = setor.acaoGerador && setor.formatos.length ? setor.acaoGerador : setor.acaoEditor || null;

  container.innerHTML = `
    <div data-catalogo-root>
      <button type="button" data-back
        class="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-brand-blue">
        ${icon('arrowLeft', { size: 16 })} Voltar
      </button>

      <div class="mb-1 flex items-center gap-2">
        <span class="rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white"
          style="background:${setor.corDestaque}">${setor.sigla}</span>
        <span class="text-xs font-semibold text-slate-400">${setor.nome}</span>
      </div>
      <h1 data-titulo class="font-fibra text-2xl font-extrabold text-brand-deep">${
        lazer ? tituloLazer() : setor.tituloCatalogo || 'Catálogo de artes prontas'
      }</h1>
      <p class="mt-1 mb-5 text-slate-500">
        ${
          setor.subtituloCatalogo ||
          'Artes já aprovadas pelo Marketing, prontas para baixar e imprimir. Busque pelo nome ou pelo assunto.'
        }
      </p>

      ${
        gerador
          ? `
        <button type="button" data-gerador
          class="group ${setor.permiteLote ? 'mb-3' : 'mb-6'} flex w-full items-center gap-3.5 rounded-2xl border-2 bg-white p-4 text-left shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
          style="border-color:${setor.corDestaque}33">
          <span class="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
            style="background:${setor.corDestaque}">
            ${icon('edit', { size: 22 })}
          </span>
          <span class="min-w-0 flex-1">
            <span class="block font-fibra font-extrabold text-brand-deep">${gerador.titulo}</span>
            <span class="block text-xs text-slate-500">${gerador.descricao}</span>
          </span>
          <span class="shrink-0 text-slate-300 transition-colors group-hover:text-brand-blue">
            ${icon('arrowRight', { size: 20 })}
          </span>
        </button>

        ${setor.permiteLote ? cardFolha(setor) : ''}
        ${setor.acaoPremium ? cardPremium(setor.acaoPremium) : ''}

        <div class="mb-4 flex items-center gap-3">
          <span class="h-px flex-1 bg-slate-200"></span>
          <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">ou baixe uma arte pronta</span>
          <span class="h-px flex-1 bg-slate-200"></span>
        </div>
      `
          : ''
      }

      ${lazer ? `<div data-seletor-mes>${seletorMes()}</div>` : ''}

      <div class="mb-4 space-y-3">
        <div class="relative">
          <span class="pointer-events-none absolute left-3.5 top-1/2 flex -translate-y-1/2 text-slate-300">
            ${icon('search', { size: 19 })}
          </span>
          <input type="search" data-busca value="${escapeHtml(termo)}"
            placeholder="${PLACEHOLDER_BUSCA[categoria] || PLACEHOLDER_BUSCA.manutencao}"
            class="w-full rounded-xl border-2 border-slate-200 py-3 pl-11 pr-3 text-sm outline-none transition-colors focus:border-brand-blue focus:ring-2 focus:ring-brand-light" />
        </div>
        <p class="flex flex-wrap gap-x-3 gap-y-1 text-xs">
          <span data-contador class="font-semibold text-slate-400"></span>
          ${lazer ? '<span data-origem class="text-slate-400"></span>' : ''}
        </p>
      </div>

      <div data-grade></div>
    </div>
  `;

  container.querySelector('[data-back]').addEventListener('click', goBack);

  container.querySelector('[data-gerador]')?.addEventListener('click', () => {
    if (setor.acaoEditor) {
      entrarNoEditorLazer();
      return;
    }
    // Com um único formato disponível, a tela de escolha de formato seria um
    // beco com um cartão só: vamos direto para a confirmação do modelo.
    const unico = setor.formatos.length === 1 ? setor.formatos[0].id : null;
    entrarNoGerador(unico);
  });

  container.querySelector('[data-folha]')?.addEventListener('click', () => entrarNaFolha());
  container.querySelector('[data-premium]')?.addEventListener('click', () => entrarNoPremium());

  const busca = container.querySelector('[data-busca]');
  const aplicarBusca = debounce(() => {
    termo = busca.value;
    atualizarGrade(container, categoria);
  }, 140);
  busca.addEventListener('input', aplicarBusca);

  // Mês do Lazer: clique ou setas (grupo de rádio)
  const caixaMes = container.querySelector('[data-seletor-mes]');
  const escolherMes = (id) => {
    if (id === mesLazer) return;
    mesLazer = id;
    caixaMes.innerHTML = seletorMes();
    caixaMes.querySelector(`[data-mes="${id}"]`)?.focus();
    container.querySelector('[data-titulo]').textContent = tituloLazer();
    atualizarGrade(container, categoria);
    pintarOrigem(container);
  };
  caixaMes?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mes]');
    if (b) escolherMes(b.dataset.mes);
  });
  caixaMes?.addEventListener('keydown', (e) => {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!passo) return;
    e.preventDefault();
    const meses = mesesLazer();
    const i = meses.findIndex((m) => m.id === mesLazer);
    escolherMes(meses[(i + passo + meses.length) % meses.length].id);
  });

  atualizarGrade(container, categoria);
  if (lazer) pintarOrigem(container);
}
