import { getState, subscribe, hasUnsavedWork, resetApp, goToStep, getStepOrder } from './state.js';
import { renderStepper } from './ui/stepper.js';
import { mountPreviewPanel, updatePreview } from './ui/previewPanel.js';
import { ensureFontsReady } from './canvas/engine.js';
import { loadLibrary } from './data/docxLibrary.js';
import { carregarProvisorios } from './ab/provisorios.js';
import { enviarDownloadsPendentes } from './nuvem/downloads.js';
import { enviarCorrecoesPendentes } from './nuvem/correcoes.js';
import { icon } from './ui/icons.js';
import { confirmModal } from './ui/common.js';
import { renderSetorStep } from './ui/steps/setorStep.js';
import { renderCatalogoStep } from './ui/steps/catalogoStep.js';
import { renderFormatoStep } from './ui/steps/formatoStep.js';
import { renderEdicaoStep } from './ui/steps/edicaoStep.js';
import { renderDownloadStep } from './ui/steps/downloadStep.js';
import { renderLazerStep } from './ui/steps/lazerStep.js';
import { renderPremiumStep } from './ui/steps/premiumStep.js';
import { renderAvaliacaoStep } from './ui/steps/avaliacaoStep.js';
import { renderFolhaStep } from './ui/steps/folhaStep.js';
import { renderFolhaBottonStep } from './ui/steps/folhaBottonStep.js';
import { renderPlacasStep } from './ui/steps/placasStep.js';
import { renderAniversarioB2BStep } from './ui/steps/aniversarioB2BStep.js';
import { configurarAtalhoPrevia } from './ui/atalhoPrevia.js';

// Aquece a fonte e a biblioteca de pratos já na abertura da página, para que
// nenhuma etapa do fluxo precise esperar por elas depois. A leitura do .docx
// acontece uma única vez por sessão (depois vem do IndexedDB / memória).
ensureFontsReady();
loadLibrary().catch((err) => console.warn('Biblioteca A&B indisponível no momento:', err));
// Pratos provisórios da planilha: entram na busca assim que chegarem.
carregarProvisorios();

// Registros que ficaram na fila (sem internet, ou planilha ainda não atualizada):
// enviados ao abrir o sistema e quando a conexão volta.
const enviarFilas = () => {
  enviarDownloadsPendentes();
  enviarCorrecoesPendentes();
};
enviarFilas();
window.addEventListener('online', enviarFilas);

const STEP_RENDERERS = {
  setor: renderSetorStep,
  catalogo: renderCatalogoStep,
  formato: renderFormatoStep,
  edicao: renderEdicaoStep,
  download: renderDownloadStep,
  lazer: renderLazerStep,
  premium: renderPremiumStep,
  avaliacao: renderAvaliacaoStep,
  folha: renderFolhaStep,
  folhaBotton: renderFolhaBottonStep,
  placas: renderPlacasStep,
  b2b: renderAniversarioB2BStep,
};

const stepperEl = document.getElementById('stepper-container');
const stepEl = document.getElementById('step-container');
const previewEl = document.getElementById('preview-container');
const appGridEl = document.getElementById('app-grid');
const novaPlacaBtn = document.getElementById('btn-nova-placa');

// Classe que cria a coluna da prévia. Fica aqui como constante porque o
// catálogo precisa removê-la para ocupar a largura inteira.
const CLASSE_COLUNA_PREVIA = 'lg:grid-cols-[minmax(0,1fr)_400px]';

novaPlacaBtn.innerHTML = `${icon('refresh', { size: 14 })} Nova arte`;
novaPlacaBtn.addEventListener('click', async () => {
  const ok = await confirmModal({
    title: 'Iniciar uma nova arte?',
    message: 'O setor, formato e texto atuais serão limpos. Baixe o arquivo antes, se ainda não baixou.',
    confirmLabel: 'Iniciar nova arte',
    tone: 'danger',
  });
  if (ok) resetApp();
});

// Onde fica a prévia de cada passo, para o atalho "Ver prévia" do celular.
// Passos sem prévia (setor, formato, catálogo) ficam de fora.
const PREVIA_DO_PASSO = {
  edicao: '#preview-container',
  download: '#preview-container',
  lazer: '[data-lazer-root] [data-previa]',
  premium: '[data-premium-root] [data-previa]',
  avaliacao: '[data-avaliacao-root] [data-previa]',
  folha: '#step-container .folha-base',
  folhaBotton: '#step-container .folha-base-bf',
  placas: '[data-placas-root] [data-previa]',
  b2b: '[data-b2b-root] [data-previa]',
};

// Sem prévia ao lado: o catálogo não tem Canvas, o editor do Lazer, o Premium
// e as folhas A4 têm a própria prévia, e no Setor e no Formato ainda não há
// arte para mostrar (o painel vazio só tomava um terço da tela).
const PASSOS_SEM_PREVIA = ['setor', 'formato', 'catalogo', 'lazer', 'premium', 'avaliacao', 'folha', 'folhaBotton', 'placas', 'b2b'];

// ------------------------------------------------------------- histórico
// Cada passo vira uma entrada no histórico do navegador: o "voltar" do
// navegador e o gesto de voltar do celular andam um passo para trás, em vez de
// sair do sistema (e perder a arte). `pilha` espelha os passos das entradas
// desta visita, para o "Voltar" da própria tela reaproveitar a entrada anterior
// em vez de empilhar uma nova.
const pilha = [getState().step];
let posicao = 0;
let vindoDoHistorico = false;
let ignorarProximoPop = false;
history.replaceState({ passo: pilha[0], posicao }, '');

function registrarNoHistorico() {
  const passo = getState().step;
  if (vindoDoHistorico) {
    vindoDoHistorico = false;
    pilha[posicao] = passo;
    return;
  }
  if (pilha[posicao] === passo) return;
  if (posicao > 0 && pilha[posicao - 1] === passo) {
    posicao -= 1;
    ignorarProximoPop = true;
    history.back();
    return;
  }
  pilha.length = posicao + 1;
  pilha.push(passo);
  posicao += 1;
  history.pushState({ passo, posicao }, '');
}

window.addEventListener('popstate', (e) => {
  if (ignorarProximoPop) {
    ignorarProximoPop = false;
    return;
  }
  const dados = e.state;
  if (!dados?.passo) return;
  posicao = dados.posicao ?? 0;
  pilha[posicao] = dados.passo;
  if (dados.passo === getState().step) return;
  vindoDoHistorico = true;
  // Um passo de outro caminho (depois de "Nova arte") volta para o começo.
  goToStep(getStepOrder().includes(dados.passo) ? dados.passo : 'setor');
  vindoDoHistorico = false;
});

// ------------------------------------------------------------- render
let lastStepForScroll = null;

function render() {
  const state = getState();
  renderStepper(stepperEl);
  STEP_RENDERERS[state.step]?.(stepEl);

  const semPrevia = PASSOS_SEM_PREVIA.includes(state.step);
  previewEl.classList.toggle('hidden', semPrevia);
  appGridEl.classList.toggle(CLASSE_COLUNA_PREVIA, !semPrevia);
  if (!semPrevia) updatePreview();

  // O atalho "Nova arte" só faz sentido depois que algo foi escolhido.
  novaPlacaBtn.classList.toggle('hidden', !state.setorId);
  novaPlacaBtn.classList.toggle('flex', Boolean(state.setorId));

  // O renderer pode ter redirecionado para outro passo: vale o estado de agora.
  const passo = getState().step;
  configurarAtalhoPrevia(PREVIA_DO_PASSO[passo] || null);

  if (passo !== lastStepForScroll) {
    const primeiro = lastStepForScroll === null;
    lastStepForScroll = passo;
    registrarNoHistorico();
    if (!primeiro) {
      stepEl.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      focarTituloDoPasso();
    }
  }
}

/**
 * Leva o foco ao título do passo novo. O botão clicado sumiu com o render e o
 * foco cairia no <body>: quem navega pelo teclado ou por leitor de tela
 * recomeçaria do topo da página. Se o próprio passo já pôs o foco num campo
 * (a busca da folha A4, por exemplo), ele fica onde está.
 */
function focarTituloDoPasso() {
  const ativo = document.activeElement;
  if (ativo && ativo !== document.body && document.contains(ativo)) return;
  const titulo = stepEl.querySelector('h1');
  if (!titulo) return;
  titulo.setAttribute('tabindex', '-1');
  titulo.focus({ preventScroll: true });
}

mountPreviewPanel(previewEl);
subscribe(render);
render();

window.addEventListener('beforeunload', (e) => {
  if (hasUnsavedWork() && !getState().exported) {
    e.preventDefault();
    e.returnValue = '';
  }
});
