// Estado central da aplicação (padrão pub-sub simples, sem framework).

import { getSetor } from './data/models.js';
import { estadoBFInicial } from './blackfriday/templates.js';
import { estadoVagasInicial } from './rh/vagasDados.js';

// O caminho não é mais único: setores de catálogo abrem a busca de artes
// prontas em vez do gerador de Canvas, e de lá ainda podem entrar no gerador
// para criar um aviso personalizado. Por isso a ordem dos passos é calculada a
// partir do estado, e não uma constante global.
//
// O gerador tem três passos: formato, texto e "Baixar" (que mostra o resumo da
// arte ao lado da prévia). Antes havia "Modelo", só para confirmar o único
// fundo do formato, e "Prévia", que repetia a prévia já visível no Texto.
const GERADOR = ['formato', 'edicao', 'download'];

const FLUXO_GERADOR = ['setor', ...GERADOR];
const FLUXO_CATALOGO = ['setor', 'catalogo'];
const FLUXO_CATALOGO_GERADOR = ['setor', 'catalogo', ...GERADOR];
// Esportes e Lazer: do catálogo para o editor da programação do mês (um passo só,
// com prévia e download dentro dele).
const FLUXO_LAZER = ['setor', 'catalogo', 'lazer'];
// A&B: do catálogo para a montagem da folha A4 com peças diferentes.
const FLUXO_FOLHA = ['setor', 'catalogo', 'folha'];
// A&B: do catálogo para o editor dos cardápios do Premium Class (js/premium/).
const FLUXO_PREMIUM = ['setor', 'catalogo', 'premium'];
// A&B: do catálogo para a placa de avaliação do Google e do Tripadvisor (js/ab/avaliacao.js).
const FLUXO_AVALIACAO = ['setor', 'catalogo', 'avaliacao'];
// Botton da Black Friday: o gerador normal, com a folha A4 de bottons de pessoas
// diferentes como passo final (alcançável só depois de pôr o primeiro nela).
const FLUXO_BOTTON = [...FLUXO_GERADOR, 'folhaBotton'];
// Placas Gerais: digitar o nome, ver a placa e baixar (um passo, com lote).
const FLUXO_PLACAS = ['setor', 'placas'];
// B2B: o card de Feliz Aniversário, com textos e fotos editáveis (um passo).
const FLUXO_B2B = ['setor', 'b2b'];

export const STEP_LABELS = {
  setor: 'Setor',
  catalogo: 'Catálogo',
  lazer: 'Editar programação',
  folha: 'Montar folha',
  premium: 'Premium Class',
  avaliacao: 'Placa de avaliação',
  folhaBotton: 'Folha A4',
  placas: 'Placas',
  b2b: 'Feliz Aniversário',
  formato: 'Formato',
  edicao: 'Texto',
  download: 'Baixar',
};

function initialState() {
  return {
    step: 'setor',
    maxStepIndex: 0,
    setorId: null,
    formatoId: null,
    // 'gerador' quando o usuário sai do catálogo para criar uma arte do zero
    // (carta da Hospitalidade, identificação de prato no A&B). É só esse flag
    // que estende a ordem de passos; não há um passo de "modo" na interface.
    modo: null,
    texto: '',
    textoEs: '',
    libraryEntryId: null,
    fits: true,
    // Palavra que impediu o texto de caber na largura (ver fitFontSize no
    // motor). Só existe quando `fits` é false; a interface a nomeia no alerta.
    palavraLonga: null,
    // Motivo em texto quando o encaixe falha por outra razão que não uma
    // palavra longa (ex.: nome que não cabe no card do RH). Nomeia o culpado.
    avisoEncaixe: null,
    // RH: colaboradores da peça atual (nome, setor, foto em memória e, no
    // Aniversariantes, a data do aniversário), a data
    // (Encontro Geral, Plantão, Café, Show), o horário e o local (Café, Show)
    // e o tipo de plantão. Nunca vai para IndexedDB/localStorage — recarregar
    // a página apaga tudo (LGPD).
    // `vagas`: a Divulgação de Vagas (lista, benefícios, e-mail, observação).
    rh: { colaboradores: [], data: '', hora: '', local: '', tipoPlantao: '', vagas: estadoVagasInicial() },
    // Black Friday: as pessoas de cada posição do card (vendedor, ajudante,
    // top1–3: id do vendedor, nome na arte, foto em memória) e a conquista.
    bf: estadoBFInicial(),
    // Folha A4 em montagem: { pt, es, formatoId, quantidade } por arte. Fica fora
    // de `texto`/`formatoId` para sobreviver à criação de outras artes no meio
    // do caminho; só "Nova arte" ou recarregar a página esvazia a folha.
    folha: [],
    // Folha A4 de bottons: { id, nome, vendedorId, foto, quantidade } por
    // botton. A foto é um retrato do enquadramento no momento em que entrou na
    // folha (a imagem em memória + zoom/cx/cy); editar o próximo botton não
    // mexe nos que já estão nela. Só memória, como as fotos do RH.
    folhaBottons: [],
    // B2B: textos, fotos e formato do card (js/b2b/aniversario.js). Só memória.
    b2b: null,
    exported: false,
  };
}

let state = initialState();
const listeners = new Set();

export function getState() {
  return state;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  for (const fn of listeners) fn(state);
}

export function setState(patch) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  notify();
}

/** Sequência de passos válida para o estado atual. */
export function getStepOrder(s = state) {
  const setor = getSetor(s.setorId);
  if (!setor) return FLUXO_GERADOR;

  if (setor.fluxo === 'placas') return FLUXO_PLACAS;
  if (setor.fluxo === 'b2b') return FLUXO_B2B;

  if (setor.fluxo === 'catalogo') {
    if (s.modo === 'lazer') return FLUXO_LAZER;
    if (s.modo === 'folha') return FLUXO_FOLHA;
    if (s.modo === 'premium') return FLUXO_PREMIUM;
    if (s.modo === 'avaliacao') return FLUXO_AVALIACAO;
    return s.modo === 'gerador' ? FLUXO_CATALOGO_GERADOR : FLUXO_CATALOGO;
  }

  if (setor.formatos.find((f) => f.id === s.formatoId)?.folhaBottons) return FLUXO_BOTTON;
  return FLUXO_GERADOR;
}

/** Primeiro passo depois da escolha do setor. */
export function primeiroPasso(setor) {
  if (setor.fluxo === 'placas') return 'placas';
  if (setor.fluxo === 'b2b') return 'b2b';
  return setor.fluxo === 'catalogo' ? 'catalogo' : 'formato';
}

export function hasUnsavedWork() {
  return Boolean(
    state.texto.trim() || state.textoEs.trim() || state.setorId || state.formatoId
  );
}

export function resetApp() {
  state = initialState();
  notify();
}

export function goToStep(stepId) {
  const ordem = getStepOrder();
  const idx = ordem.indexOf(stepId);
  if (idx === -1) return;
  setState({ step: stepId, maxStepIndex: Math.max(state.maxStepIndex, idx) });
}

export function goNext() {
  const ordem = getStepOrder();
  const idx = ordem.indexOf(state.step);
  if (idx < ordem.length - 1) goToStep(ordem[idx + 1]);
}

export function goBack() {
  const ordem = getStepOrder();
  const idx = ordem.indexOf(state.step);
  if (idx > 0) goToStep(ordem[idx - 1]);
}

export function canReachStep(stepId) {
  return getStepOrder().indexOf(stepId) <= state.maxStepIndex;
}

/** Sai do catálogo de Esportes e Lazer para o editor da programação do mês. */
export function entrarNoEditorLazer() {
  setState({ modo: 'lazer', step: 'lazer', maxStepIndex: Math.max(state.maxStepIndex, FLUXO_LAZER.indexOf('lazer')) });
}

export function entrarNoPremium() {
  setState({ modo: 'premium', step: 'premium', maxStepIndex: Math.max(state.maxStepIndex, FLUXO_PREMIUM.indexOf('premium')) });
}

export function entrarNaAvaliacao() {
  setState({ modo: 'avaliacao', step: 'avaliacao', maxStepIndex: Math.max(state.maxStepIndex, FLUXO_AVALIACAO.indexOf('avaliacao')) });
}

/** Identifica uma arte da folha: mesmo prato em outro tamanho é outra arte. */
export const chavePeca = ({ formatoId, pt, es }) => `${formatoId}|${pt}|${es}`;

/**
 * Grava a folha juntando as linhas da mesma arte, para que adicionar um prato
 * repetido ou trocar o tamanho para um já presente some em vez de duplicar.
 */
export function gravarFolha(pecas) {
  const porChave = new Map();
  for (const peca of pecas) {
    const chave = chavePeca(peca);
    const atual = porChave.get(chave);
    porChave.set(chave, atual ? { ...atual, quantidade: atual.quantidade + peca.quantidade } : peca);
  }
  setState({ folha: [...porChave.values()], exported: false });
}

/**
 * Abre a montagem da folha, opcionalmente levando uma placa pronta (Download).
 */
export function entrarNaFolha(peca = null) {
  if (peca) gravarFolha([...state.folha, peca]);
  setState({ modo: 'folha', step: 'folha', maxStepIndex: Math.max(state.maxStepIndex, FLUXO_FOLHA.indexOf('folha')) });
}

/** Grava a lista da folha de bottons (sem fundir: cada linha é um botton). */
export function gravarFolhaBottons(lista) {
  setState({ folhaBottons: lista, exported: false });
}

/** Abre a folha A4 de bottons (passo final do fluxo do botton). */
export function entrarNaFolhaBottons() {
  setState({ step: 'folhaBotton', maxStepIndex: Math.max(state.maxStepIndex, FLUXO_BOTTON.indexOf('folhaBotton')) });
}

/**
 * Sai do catálogo para o gerador de arte personalizada.
 *
 * Troca de fluxo e navega numa única atualização de estado: fazer as duas
 * coisas em `setState` separados dispararia um render intermediário em que o
 * passo de destino ainda não pertence à ordem vigente.
 *
 * @param {string|null} formatoId - quando o setor tem um formato só, ele já vem
 *   escolhido e pulamos direto para o texto; a tela de formato com um cartão
 *   único não acrescenta nada.
 */
export function entrarNoGerador(formatoId = null) {
  const destino = formatoId ? 'edicao' : 'formato';

  setState({
    modo: 'gerador',
    formatoId: formatoId || state.formatoId,
    step: destino,
    // Índice calculado na ordem que passará a valer depois de `modo: 'gerador'`,
    // não na ordem vigente agora (que ainda termina em 'catalogo').
    maxStepIndex: Math.max(state.maxStepIndex, FLUXO_CATALOGO_GERADOR.indexOf(destino)),
  });
}
