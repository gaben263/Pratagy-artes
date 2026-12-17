import { getSetor, getFormato } from '../../data/models.js';
import { getState, setState, goToStep, goBack } from '../../state.js';
import { icon } from '../icons.js';
import { debounce, escapeHtml, toTitleCase } from '../../utils.js';
import { loadLibrary, searchLibrary, getLoadedLibrary } from '../../data/docxLibrary.js';
import { modoDeEdicao, EDITORES_COM_CARDS } from '../../rh/templates.js';
import { bodyRH, wireRH, prontoRH, prontoPlantao, camposEncontro, wireCampoData, prontoEncontro } from '../../rh/editorRH.js';
import { bodyBF, wireBF, prontoBF } from '../../blackfriday/editorBF.js';
import { bodyVagas, wireVagas, prontoVagas } from '../../rh/vagas.js';
import { adicionarEAbrirFolha } from './folhaBottonStep.js';
import { abrirCadastroPrato } from '../../ab/cadastroPrato.js';
import { atualizarProvisoriosSeAntigos } from '../../ab/provisorios.js';
import { abrirSugestaoCorrecao } from '../../ab/sugerirCorrecao.js';

// Listener único (registrado uma vez) que fecha o dropdown de busca ao
// clicar fora dele, evitando acumular listeners a cada remontagem do passo.
document.addEventListener('click', (e) => {
  const wrap = document.querySelector('[data-search-wrap]');
  const results = document.querySelector('[data-search-results]');
  if (wrap && results && !wrap.contains(e.target)) {
    results.classList.add('hidden');
  }
});

function updateContinueState(container) {
  const state = getState();
  const setor = getSetor(state.setorId);
  const formato = getFormato(state.setorId, state.formatoId);
  const btn = container.querySelector('[data-continue]');
  if (!btn) return;

  // Cada peça libera o Continuar por um critério diferente: as de card (RH)
  // exigem nome e setor de todo mundo; o Encontro Geral exige a data (o
  // comunicado pode ficar em branco); as demais, o texto.
  const modo = modoDeEdicao(setor, formato);
  const comCards = EDITORES_COM_CARDS.has(modo) || modo === 'blackfriday';
  const pronto = modo === 'blackfriday'
    ? prontoBF(state, formato)
    : modo === 'vagas'
    ? prontoVagas(state)
    : comCards
    ? modo === 'plantao'
      ? prontoPlantao(state)
      : prontoRH(state)
    : modo === 'encontro'
    ? prontoEncontro(state, formato)
    : { ok: state.texto.trim().length > 0, hint: '' };
  const hasText = pronto.ok;
  const enabled = hasText && state.fits;

  for (const b of [btn, container.querySelector('[data-add-folha]')]) {
    if (!b) continue;
    b.disabled = !enabled;
    b.classList.toggle('opacity-40', !enabled);
    b.classList.toggle('cursor-not-allowed', !enabled);
  }

  const hint = container.querySelector('[data-continue-hint]');
  if (hint) {
    hint.textContent = !hasText
      ? comCards || modo === 'encontro' || modo === 'vagas'
        ? pronto.hint
        : modo === 'busca'
        ? // Os campos do A&B são travados: só a busca os preenche.
          'Busque um prato na biblioteca para continuar.'
        : setor?.tipoTexto === 'comunicado'
        ? 'Escreva o texto do comunicado para continuar.'
        : 'Digite o texto da arte para continuar.'
      : !state.fits
      ? state.avisoEncaixe
        ? state.avisoEncaixe
        : state.palavraLonga
        ? `A palavra “${state.palavraLonga}” é muito longa para este formato. Reduza o texto ou escolha outro modelo.`
        : 'Reduza o texto: ele não cabe na área segura (veja o alerta na prévia).'
      : '';
  }
}

/** Peças digitais (Acqua Park) são medidas em pixels; as de impressão, em mm. */
function medidaDoFormato(formato) {
  return formato.digital
    ? `${formato.largura}×${formato.altura} px`
    : `${formato.mmLargura}×${formato.mmAltura} mm`;
}

/**
 * Como o texto se encaixa no fundo oficial. Ficava na tela "Modelo", que saiu
 * do fluxo: o aviso continua valendo, então mora aqui, junto do texto.
 */
function dicaDoModelo(setor, formato) {
  if (formato.dicaModelo || setor.dicaModelo) return formato.dicaModelo || setor.dicaModelo;
  if (setor.id === 'acquapark') {
    return 'O texto é posicionado automaticamente dentro do cartão branco, sem encostar no título impresso nem na fita e na logo do parque.';
  }
  if (formato.grupo === 'fim-de-ano') {
    return 'O texto é posicionado automaticamente dentro do cartão cinza, abaixo do selo do tema e acima da logo.';
  }
  return formato.digital
    ? 'O texto é posicionado automaticamente na área livre do cartão, sem encostar no que já vem impresso na arte.'
    : 'O texto é posicionado automaticamente dentro da área segura, sem sobrepor as ondas, o sol ou as palmeiras do fundo.';
}

function shell({ setor, formato, bodyHtml, comCards = false }) {
  const isComunicado = setor.tipoTexto === 'comunicado' || COMUNICADOS.has(formato.editor);
  const titulo =
    formato.editor === 'vagas'
      ? 'Monte a divulgação das vagas'
      : formato.botton
      ? 'Monte o botton'
      : formato.retrato
      ? 'Monte o retrato'
      : formato.editor === 'blackfriday'
      ? formato.slots.length > 1
        ? 'Escolha os vendedores'
        : 'Escolha o vendedor'
      : comCards
      ? 'Preencha os colaboradores'
      : isComunicado
      ? 'Escreva o comunicado'
      : 'Preencha o texto da arte';
  return `
    <div data-edicao-root>
      <button type="button" data-back
        class="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-brand-blue">
        ${icon('arrowLeft', { size: 16 })} Voltar
      </button>

      <div class="mb-1 flex items-center gap-2">
        <span class="rounded-full px-2 py-0.5 text-xs font-extrabold uppercase tracking-wider text-white"
          style="background:${setor.corDestaque}">${setor.sigla}</span>
        <span class="text-xs font-semibold text-slate-400">${formato.nome} &middot; ${medidaDoFormato(formato)}</span>
      </div>
      <h1 class="font-fibra text-2xl font-extrabold text-brand-deep">${titulo}</h1>
      <p class="mt-1 text-slate-500">A prévia é atualizada automaticamente conforme você ${comCards ? 'preenche' : 'digita'}.</p>
      <p class="mt-2 mb-5 flex items-start gap-2 text-sm leading-snug text-slate-500">
        <span class="mt-0.5 shrink-0 text-brand-blue">${icon('sparkles', { size: 15 })}</span>
        <span>${dicaDoModelo(setor, formato)}</span>
      </p>

      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        ${bodyHtml}
      </div>

      <div class="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <button type="button" data-continue disabled
          class="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-brand-blue px-6 py-3 font-fibra font-extrabold text-white opacity-40 shadow-sm transition-colors hover:bg-brand-deep">
          Conferir e baixar ${icon('arrowRight', { size: 18 })}
        </button>
        ${
          // Botton: atalho para montar a folha A4 com várias pessoas sem passar
          // pelo passo Baixar a cada uma.
          formato.folhaBottons
            ? `<button type="button" data-add-folha disabled
                class="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl border-2 border-[#d9a930] bg-white px-5 py-2.5 font-fibra font-extrabold text-brand-deep opacity-40 transition-colors hover:bg-[#fdf3d7] dark:hover:bg-[#3a2f12]">
                ${icon('layers', { size: 17 })} Adicionar à folha A4${folhaBottonsResumo()}
              </button>`
            : ''
        }
        <p data-continue-hint class="max-w-[220px] text-xs text-slate-400"></p>
      </div>
    </div>
  `;
}

function folhaBottonsResumo() {
  const n = getState().folhaBottons.reduce((soma, b) => soma + b.quantidade, 0);
  return n ? ` <span class="text-xs font-bold text-slate-500">(${n} na folha)</span>` : '';
}

function wireCommon(container) {
  container.querySelector('[data-back]').addEventListener('click', goBack);
  const continueBtn = container.querySelector('[data-continue]');
  continueBtn.addEventListener('click', () => {
    if (continueBtn.disabled) return;
    goToStep('download');
  });
  const addFolha = container.querySelector('[data-add-folha]');
  addFolha?.addEventListener('click', () => {
    if (!addFolha.disabled) adicionarEAbrirFolha();
  });
}

// ---------- Setor A&B: busca com autocomplete ----------

const SELO_PROVISORIO =
  '<span class="ml-1.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 align-middle text-xs font-bold text-amber-800">provisório</span>';

/**
 * Lista de resultados da busca de pratos. O último item é sempre o atalho
 * para cadastrar um prato novo (js/ab/cadastroPrato.js): com o nome digitado
 * quando nada foi encontrado, ou genérico quando há resultados mas talvez não
 * o prato certo. Quem monta a lista liga o clique em [data-cadastrar].
 */
export function renderAutocompleteResults(entries, termo = '') {
  const cadastrar = entries.length
    ? `<button type="button" data-cadastrar
        class="flex w-full items-center gap-2 px-4 py-2.5 text-left text-xs font-bold text-brand-blue transition-colors hover:bg-brand-light/40">
        ${icon('plus', { size: 14 })} Não achou? Cadastrar prato novo
      </button>`
    : `<div class="px-4 py-3">
        <p class="text-sm text-slate-500">Prato não encontrado na biblioteca.</p>
        <button type="button" data-cadastrar
          class="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand-blue px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-brand-deep">
          ${icon('plus', { size: 14 })} Cadastrar ${termo.trim() ? `“${escapeHtml(termo.trim())}”` : 'prato novo'}
        </button>
      </div>`;
  return (
    entries
      .map(
        (e) => `
      <button type="button" data-entry="${e.id}"
        class="flex w-full items-start justify-between gap-3 border-b border-slate-100 px-4 py-2.5 text-left transition-colors hover:bg-brand-light/40">
        <span>
          <span class="block text-sm font-bold text-brand-deep">${escapeHtml(e.pt)}${e.provisorio ? SELO_PROVISORIO : ''}</span>
          <span class="block text-xs text-slate-500">${escapeHtml(e.es)}</span>
        </span>
        <span class="shrink-0 text-xs text-slate-400">${escapeHtml(e.categoria)}</span>
      </button>
    `
      )
      .join('') + cadastrar
  );
}

/**
 * Habilita o campo de busca e esconde o indicador de carregamento.
 * Precisa rodar tanto ao terminar o carregamento quanto ao remontar a tela com
 * a biblioteca já em cache — era exatamente esse segundo caso que deixava o
 * campo travado em "Carregando biblioteca...".
 */
function marcarBuscaPronta(container, total) {
  const searchInput = container.querySelector('[data-search-input]');
  const loadingEl = container.querySelector('[data-search-loading]');
  if (searchInput) {
    searchInput.disabled = false;
    searchInput.placeholder = `Buscar entre ${total} itens…`;
  }
  loadingEl?.classList.add('hidden');
}

function marcarBuscaComErro(container) {
  const searchInput = container.querySelector('[data-search-input]');
  const loadingEl = container.querySelector('[data-search-loading]');
  if (searchInput) {
    searchInput.disabled = true;
    searchInput.placeholder = 'Biblioteca indisponível';
  }
  if (loadingEl) {
    loadingEl.classList.remove('hidden');
    // Sem biblioteca não há como preencher a arte: os campos de nome e tradução
    // são somente leitura justamente para impedir grafia não validada.
    loadingEl.innerHTML = `
      <p class="flex items-start gap-2 text-sm text-brand-coral">
        ${icon('alertTriangle', { size: 15, className: 'mt-0.5' })}
        <span>Não foi possível carregar a biblioteca de pratos. Recarregue a página;
        se o erro persistir, avise a equipe responsável pelo sistema.</span>
      </p>
    `;
  }
}

function wireBuscaAB(container, initialState) {
  const searchInput = container.querySelector('[data-search-input]');
  const results = container.querySelector('[data-search-results]');
  const ptInput = container.querySelector('[data-pt-input]');
  const esInput = container.querySelector('[data-es-input]');

  const avisoProvisorio = container.querySelector('[data-aviso-provisorio]');
  atualizarProvisoriosSeAntigos();
  ptInput.value = initialState.texto;
  esInput.value = initialState.textoEs;
  avisoProvisorio.classList.toggle('hidden', !String(initialState.libraryEntryId || '').startsWith('prov-'));

  // Sugerir correção: só com um prato escolhido. A placa segue com o texto oficial.
  const sugerir = container.querySelector('[data-sugerir-correcao]');
  const mostrarSugerir = (temPrato) => {
    sugerir.classList.toggle('hidden', !temPrato);
    sugerir.classList.toggle('inline-flex', temPrato);
  };
  mostrarSugerir(Boolean(initialState.texto));
  sugerir.addEventListener('click', () => {
    const { texto, textoEs, libraryEntryId } = getState();
    abrirSugestaoCorrecao({ pt: texto, es: textoEs, provisorio: String(libraryEntryId || '').startsWith('prov-') });
  });

  // Os campos de nome e tradução são somente leitura de propósito: o texto da
  // arte de A&B só pode vir da biblioteca oficial, para não entrar no buffet
  // uma grafia divergente da validada. Quem preenche é selectEntry().
  function selectEntry(entry) {
    ptInput.value = entry.pt;
    esInput.value = entry.es;
    setState({ texto: entry.pt, textoEs: entry.es, libraryEntryId: entry.id });
    avisoProvisorio.classList.toggle('hidden', !entry.provisorio);
    mostrarSugerir(true);
    results.classList.add('hidden');
    searchInput.value = '';
  }

  // Prato de última hora: cadastro com revisão e tradução, que já preenche a
  // placa. É a única porta para um nome fora da biblioteca oficial.
  const abrirCadastro = () => {
    const nome = searchInput.value;
    results.classList.add('hidden');
    abrirCadastroPrato({ nome, tela: 'edicao', aoEscolher: selectEntry });
  };
  container.querySelector('[data-abrir-cadastro]').addEventListener('click', abrirCadastro);

  const runSearch = debounce((query) => {
    const library = getLoadedLibrary();
    if (!library || !query.trim()) {
      results.classList.add('hidden');
      results.innerHTML = '';
      return;
    }
    results.innerHTML = renderAutocompleteResults(searchLibrary(library, query), query);
    results.classList.remove('hidden');
  }, 120);

  searchInput.addEventListener('input', (e) => runSearch(e.target.value));
  searchInput.addEventListener('focus', (e) => {
    if (e.target.value.trim()) runSearch(e.target.value);
  });
  results.addEventListener('click', (e) => {
    if (e.target.closest('[data-cadastrar]')) return abrirCadastro();
    const btn = e.target.closest('[data-entry]');
    const library = getLoadedLibrary();
    if (!btn || !library) return;
    const entry = library.find((it) => it.id === btn.dataset.entry);
    if (entry) selectEntry(entry);
  });

  // A biblioteca já pode estar em memória (pré-carregada na inicialização ou
  // por uma visita anterior a esta tela). Nesse caso, habilita na hora.
  const cached = getLoadedLibrary();
  if (cached) {
    marcarBuscaPronta(container, cached.length);
    return;
  }

  loadLibrary()
    .then((entries) => marcarBuscaPronta(container, entries.length))
    .catch((err) => {
      console.error(err);
      marcarBuscaComErro(container);
    });
}

function bodyAB() {
  const cached = getLoadedLibrary();
  const pronto = Boolean(cached);

  return `
    <div class="space-y-4">
      <div data-search-wrap class="relative">
        <label class="mb-1.5 block text-sm font-bold text-slate-600">Buscar na biblioteca de pratos</label>
        <div class="relative">
          <span class="pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2 text-slate-300">
            ${icon('search', { size: 17 })}
          </span>
          <input type="text" data-search-input ${pronto ? '' : 'disabled'}
            placeholder="${pronto ? `Buscar entre ${cached.length} itens…` : 'Carregando biblioteca…'}"
            class="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none transition-colors focus:border-brand-blue focus:ring-2 focus:ring-brand-light disabled:bg-slate-50 disabled:text-slate-400" />
        </div>
        <div data-search-loading class="mt-2 flex items-center gap-2 text-sm text-slate-400 ${pronto ? 'hidden' : ''}">
          <span class="spinner inline-flex text-brand-blue">${icon('spinner', { size: 14 })}</span>
          Carregando biblioteca de pratos…
        </div>
        <div data-search-results
          class="absolute z-20 mt-1 hidden max-h-72 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg"></div>
        <button type="button" data-abrir-cadastro
          class="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-brand-blue transition-colors hover:text-brand-deep">
          ${icon('plus', { size: 13 })} Prato de última hora? Cadastrar prato novo
        </button>
      </div>

      <div class="border-t border-slate-100 pt-4">
        <label class="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-slate-600">
          Nome do prato (português)
          <span class="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-500">
            ${icon('lock', { size: 10 })} preenchido pela busca
          </span>
        </label>
        <input type="text" data-pt-input readonly tabindex="-1" placeholder="Selecione um item na busca acima"
          class="w-full cursor-default select-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-600 outline-none" />
        <p data-aviso-provisorio class="mt-1.5 hidden text-xs font-semibold text-amber-700">
          Prato provisório: cadastrado pela equipe e aguardando revisão do Marketing.
        </p>
      </div>

      <div>
        <label class="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-slate-600">
          ${icon('globe', { size: 14, className: 'text-slate-400' })} Tradução em espanhol
          <span class="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-500">
            ${icon('lock', { size: 10 })} preenchido pela busca
          </span>
        </label>
        <input type="text" data-es-input readonly tabindex="-1" placeholder="Selecione um item na busca acima"
          class="w-full cursor-default select-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-600 outline-none" />
        <button type="button" data-sugerir-correcao
          class="mt-2 hidden items-center gap-1.5 rounded-lg px-1 py-0.5 text-xs font-bold text-brand-blue transition-colors hover:text-brand-deep hover:underline">
          ${icon('edit', { size: 13 })} Encontrou um erro no nome ou na tradução? Sugerir correção
        </button>
      </div>

      <p class="flex items-start gap-1.5 text-xs text-slate-400">
        ${icon('info', { size: 13, className: 'mt-0.5' })}
        A arte aplica automaticamente as maiúsculas do padrão editorial (ex: "polvo grelhado" vira "Polvo Grelhado").
      </p>
    </div>
  `;
}

// ---------- Texto livre: aviso, carta de boas-vindas e comunicado ----------
//
// Os três coletam um bloco de texto só, no mesmo campo `texto` do estado — o
// que muda é o rótulo, o tamanho do campo e o limite de caracteres.

// Editores do RH que coletam um comunicado de texto puro. Serve para o rótulo
// da tela e para escolher o campo; o renderizador é o mesmo para todos.
const COMUNICADOS = new Set(['atencao', 'texto', 'encontro']);

const CAMPO_TEXTO = {
  carta: {
    icone: 'edit',
    label: 'Texto da carta de boas-vindas',
    rows: 10,
    max: 1200,
    placeholder: 'Escreva a mensagem de boas-vindas…',
    dica: 'O tamanho da fonte se ajusta automaticamente ao texto.',
  },
  comunicado: {
    icone: 'alignLeft',
    label: 'Corpo do texto',
    rows: 8,
    max: 600,
    placeholder: 'Ex: A piscina de ondas fica fechada nesta quarta, das 8h às 16h, para manutenção preventiva. As demais atrações seguem funcionando normalmente.',
    dica: 'O texto entra logo abaixo da palavra "COMUNICADO", que já vem impressa na arte. A fonte se ajusta sozinha ao tamanho do texto.',
  },
  atencao: {
    icone: 'megaphone',
    label: 'Texto do comunicado',
    rows: 8,
    max: 600,
    placeholder: 'Ex: A partir de segunda-feira, o ponto eletrônico passa a ser registrado no novo aplicativo. Procure o RH em caso de dúvida.',
    dica: 'O texto entra abaixo da barra "ATENÇÃO", que já vem impressa na arte. A fonte se ajusta sozinha ao tamanho do texto.',
  },
  encontro: {
    icone: 'megaphone',
    label: 'Texto do comunicado',
    rows: 6,
    // 400 e não 600 como no Atenção: a área útil desta peça tem 313 px de
    // altura (contra 778), e a medição mostrou que ela comporta ~425 caracteres
    // no pior caso (4 parágrafos: cada quebra custa uma linha inteira). O limite do
    // campo evita digitar 600 e só descobrir no bloqueio; o Poka-Yoke continua
    // sendo a rede de segurança de verdade.
    max: 400,
    placeholder: 'Ex: O Encontro Geral deste mês vai apresentar os resultados do trimestre e o reconhecimento dos destaques. A presença de todos os setores é obrigatória.',
    dica: 'O texto entra entre a ilustração e a linha de horário e local. A fonte se ajusta sozinha ao tamanho do texto.',
  },
  texto: {
    icone: 'megaphone',
    label: 'Texto do comunicado',
    rows: 8,
    // Valor de partida; cada peça sobrescreve com o seu `maxCaracteres`, porque
    // a área útil varia de 502 px de altura (Comunicado Importante) a 871
    // (Comunicado). Ver o cabeçalho de COMUNICADOS_PUROS em js/rh/templates.js.
    max: 600,
    placeholder: 'Ex: A partir de segunda-feira, o refeitório funcionará em novo horário. Procure o RH em caso de dúvida.',
    dica: 'O texto entra na área central da arte. A fonte se ajusta sozinha ao tamanho do texto.',
  },
  livre: {
    icone: 'edit',
    label: 'Texto da arte',
    rows: 5,
    max: 240,
    placeholder: 'Ex: Piscina em manutenção. Retornamos às 14h.',
    dica: 'Use frases curtas e diretas para melhor leitura.',
  },
};

/**
 * @param {string} modo - qual campo montar.
 * @param {object} [formato] - quando o template declara `maxCaracteres`, ele
 *   manda no limite do campo: a área útil muda de peça para peça, e um número
 *   único deixaria as menores bloqueando cedo e as maiores subaproveitadas.
 *   Nenhum formato antigo declara a propriedade, então nada muda para eles.
 */
function bodyTextoLivre(modo, formato) {
  const campo = CAMPO_TEXTO[modo] || CAMPO_TEXTO.livre;
  const max = formato?.maxCaracteres || campo.max;
  // A dica do Encontro fala na ilustração dele; o Café traz a sua.
  const dica = formato?.dicaTexto || campo.dica;
  return `
    <div>
      <label class="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-slate-600">
        ${icon(campo.icone, { size: 14, className: 'text-slate-400' })} ${campo.label}
      </label>
      <textarea data-textarea rows="${campo.rows}" maxlength="${max}"
        placeholder="${escapeHtml(campo.placeholder)}"
        class="w-full resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition-colors focus:border-brand-blue focus:ring-2 focus:ring-brand-light"></textarea>
      <div class="mt-1.5 flex items-start justify-between gap-3">
        <p class="text-xs text-slate-400">${dica}</p>
        <p data-char-count class="shrink-0 text-xs tabular-nums text-slate-400"></p>
      </div>
    </div>
  `;
}

function wireTextoLivre(container, initialState) {
  const textarea = container.querySelector('[data-textarea]');
  const charCount = container.querySelector('[data-char-count]');
  textarea.value = initialState.texto;

  const updateCount = () => {
    charCount.textContent = `${textarea.value.length} / ${textarea.maxLength}`;
  };
  updateCount();

  const commit = debounce(() => setState({ texto: textarea.value }), 150);

  textarea.addEventListener('input', () => {
    updateCount();
    commit();
  });
}

export function renderEdicaoStep(container) {
  const state = getState();
  const setor = getSetor(state.setorId);
  const formato = getFormato(state.setorId, state.formatoId);

  if (!setor || !formato) {
    goToStep(!setor ? 'setor' : 'formato');
    return;
  }

  // Só reaproveita o formulário já montado se a assinatura bater E a raiz deste
  // passo ainda estiver no DOM (outra etapa pode ter substituído o innerHTML do
  // container nesse meio-tempo, ex: ida e volta até a Prévia).
  const signature = `${state.setorId}-${state.formatoId}`;
  const alreadyMounted =
    container.dataset.sig === signature && container.querySelector('[data-edicao-root]');
  if (alreadyMounted) {
    updateContinueState(container);
    return; // evita recriar inputs e perder o foco do usuário
  }
  container.dataset.sig = signature;

  // O modo vem do formato quando ele declara um `editor` (RH) e do setor nos
  // demais casos — um setor pode misturar texto e cards.
  const modo = modoDeEdicao(setor, formato);
  const comCards = EDITORES_COM_CARDS.has(modo);
  // O Encontro Geral é o comunicado de texto livre + um campo de data logo
  // abaixo; o resto da tela é exatamente o do Atenção. O Café com Gestor e o
  // Show de Talentos são o mesmo editor com a sua lista de campos — e o Show,
  // que já traz o corpo impresso na arte, não mostra o textarea.
  const comData = modo === 'encontro';
  const bodyHtml =
    modo === 'blackfriday'
      ? bodyBF(formato)
      : modo === 'busca'
      ? bodyAB()
      : modo === 'vagas'
      ? bodyVagas(state)
      : comCards
      ? bodyRH(formato, state)
      : (formato?.semTexto ? '' : bodyTextoLivre(modo, formato)) + (comData ? camposEncontro(formato) : '');

  container.innerHTML = shell({ setor, formato, bodyHtml, comCards: comCards || modo === 'blackfriday' });
  wireCommon(container);

  if (modo === 'blackfriday') wireBF(container, formato);
  else if (modo === 'busca') wireBuscaAB(container, state);
  else if (modo === 'vagas') wireVagas(container);
  else if (comCards) wireRH(container, formato);
  else if (!formato?.semTexto) wireTextoLivre(container, state);
  if (comData) wireCampoData(container);

  updateContinueState(container);
}
