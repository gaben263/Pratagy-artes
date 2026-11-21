import { getState, subscribe, hasUnsavedWork, resetApp } from './state.js';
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
import { renderModeloStep } from './ui/steps/modeloStep.js';
import { renderEdicaoStep } from './ui/steps/edicaoStep.js';
import { renderPreviaStep } from './ui/steps/previaStep.js';
import { renderDownloadStep } from './ui/steps/downloadStep.js';
import { renderLazerStep } from './ui/steps/lazerStep.js';
import { renderPremiumStep } from './ui/steps/premiumStep.js';
import { renderFolhaStep } from './ui/steps/folhaStep.js';
import { renderFolhaBottonStep } from './ui/steps/folhaBottonStep.js';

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
  modelo: renderModeloStep,
  edicao: renderEdicaoStep,
  previa: renderPreviaStep,
  download: renderDownloadStep,
  lazer: renderLazerStep,
  premium: renderPremiumStep,
  folha: renderFolhaStep,
  folhaBotton: renderFolhaBottonStep,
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

let lastStepForScroll = null;

function render() {
  const state = getState();
  renderStepper(stepperEl);
  STEP_RENDERERS[state.step]?.(stepEl);

  // O catálogo não tem Canvas para pré-visualizar, e o editor do Lazer e a folha
  // A4 têm a própria prévia: neles a coluna da direita sai e o conteúdo ocupa a
  // largura toda.
  const semPrevia = ['catalogo', 'lazer', 'premium', 'folha', 'folhaBotton'].includes(state.step);
  previewEl.classList.toggle('hidden', semPrevia);
  appGridEl.classList.toggle(CLASSE_COLUNA_PREVIA, !semPrevia);
  if (!semPrevia) updatePreview();

  // O atalho "Nova arte" só faz sentido depois que algo foi escolhido.
  novaPlacaBtn.classList.toggle('hidden', !state.setorId);
  novaPlacaBtn.classList.toggle('flex', Boolean(state.setorId));

  if (state.step !== lastStepForScroll) {
    lastStepForScroll = state.step;
    stepEl.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }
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
