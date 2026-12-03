import { getSetor, getFormato } from '../../data/models.js';
import { setorComData } from '../../rh/cardRenderer.js';
import { camposDoEncontro } from '../../rh/templates.js';
import { ROTULOS_SLOT, nivelMeta } from '../../blackfriday/templates.js';
import { acharPessoa } from '../../blackfriday/editorBF.js';
import { escapeHtml, toTitleCase } from '../../utils.js';
import { resumoVagas } from '../../rh/vagas.js';
import { itensPreenchidos } from '../../rh/vagasDados.js';
import { getState, setState, goToStep, resetApp, entrarNaFolha } from '../../state.js';
import { icon } from '../icons.js';
import { exportPNG, exportPDF } from '../../canvas/export.js';
import { ensureFontsReady } from '../../canvas/engine.js';
import { updatePreview } from '../previewPanel.js';
import { showToast, confirmModal, motivoNaoCoube } from '../common.js';
import { comemorar } from '../confetti.js';
import { exportLotePDF, calcularGrade, unidadeDe } from '../../canvas/lote.js';
import { abrirLoteModal } from '../loteModal.js';
import { adicionarEAbrirFolha } from './folhaBottonStep.js';
import { baixarRegistrando } from '../../nuvem/downloads.js';

/**
 * O que vai para o registro de downloads. O texto da peça só entra nos setores
 * permitidos (ver js/nuvem/downloads.js): nunca nomes de colaboradores ou hóspedes.
 */
function infoDownload(state, setor, formato, nomePeca, tipo, quantidade = 1) {
  const ab = state.setorId === 'ab';
  const texto = ab
    ? [state.texto, state.textoEs].filter(Boolean).join(' / ')
    : state.texto.replace(/\s+/g, ' ').trim();
  return {
    setorId: state.setorId,
    setor: setor.nome,
    peca: ab ? 'Identificação de prato' : nomePeca,
    formato: ab || formato.digital || !formato.mmLargura ? formato.nome : `${mm(formato.mmLargura)}×${mm(formato.mmAltura)} mm`,
    tipo,
    quantidade,
    conteudo: texto,
  };
}

async function handleExport(kind, formato, nomeArquivo, btn, info) {
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner inline-flex text-brand-blue">${icon('spinner', {
    size: 18,
  })}</span> <span class="font-fibra font-extrabold text-brand-deep">Gerando…</span>`;
  try {
    // Garante a fonte ANTES de transformar o canvas em arquivo: `fonts.ready`
    // sozinho só espera as fontes já requisitadas, e uma exportação disparada
    // logo após o carregamento sairia com a fonte de sistema. Depois de esperar,
    // repintamos a prévia para que o pixel exportado seja o pixel com a
    // Fibra One aplicada.
    await ensureFontsReady();
    await updatePreview();

    const canvas = document.querySelector('#preview-canvas-wrap [data-canvas-main]');
    if (!canvas) throw new Error('Canvas da prévia não encontrado.');

    await baixarRegistrando(info(kind.toUpperCase()), async () => {
      if (kind === 'png') await exportPNG(canvas, nomeArquivo);
      else await exportPDF(canvas, formato, nomeArquivo);
    });
    setState({ exported: true });
    showToast(`Arquivo ${kind.toUpperCase()} exportado com sucesso.`, { type: 'success' });
    comemorar();
  } catch (err) {
    console.error(err);
    showToast('Não foi possível exportar o arquivo. Tente novamente.', { type: 'error' });
  } finally {
    btn.disabled = false;
    btn.innerHTML = original;
  }
}

/**
 * Folha A4 com várias placas (só setores com `permiteLote`). Mesma preparação
 * do export individual — fontes prontas e prévia repintada — e o mesmo canvas:
 * a placa da folha é pixel a pixel a placa do PNG.
 */
async function handleLote(formato, quantidade, info) {
  try {
    await ensureFontsReady();
    await updatePreview();
    const canvas = document.querySelector('#preview-canvas-wrap [data-canvas-main]');
    if (!canvas) throw new Error('Canvas da prévia não encontrado.');

    await baixarRegistrando(info('PDF (folha A4)', quantidade), () =>
      exportLotePDF(canvas, formato, quantidade, `pratagy-lote-${formato.id}-${quantidade}un`)
    );
    setState({ exported: true });
    const u = unidadeDe(formato);
    showToast(`Folha A4 com ${quantidade} ${quantidade === 1 ? u.um : u.varios} exportada.`, { type: 'success' });
    comemorar();
  } catch (err) {
    showToast('Não foi possível gerar a folha A4. Tente novamente.', { type: 'error' });
    throw err; // o modal restaura o botão e continua aberto
  }
}

async function handleNovaPlaca() {
  const ok = await confirmModal({
    title: 'Iniciar uma nova arte?',
    message:
      'Isso vai limpar o setor, formato e texto atuais. Se ainda não baixou o arquivo desta arte, faça isso antes de continuar.',
    confirmLabel: 'Iniciar nova arte',
    tone: 'danger',
  });
  if (ok) resetApp();
}

// ---------------------------------------------------------- resumo da arte
// O passo "Baixar" também é a conferência final (antes havia uma tela de
// Prévia só para isso): o resumo fica acima dos botões e a prévia, ao lado.

function linha(label, valor, { destaque = false } = {}) {
  return `
    <div class="flex justify-between gap-4 py-2.5">
      <dt class="shrink-0 text-sm text-slate-500">${label}</dt>
      <dd class="max-w-[60%] whitespace-pre-wrap text-right text-sm ${
        destaque ? 'font-bold text-brand-deep' : 'text-slate-600'
      }">${escapeHtml(valor)}</dd>
    </div>
  `;
}

// Os campos ao lado dos ícones (data do Encontro; data, horário e local do
// Café; data e horário do Show), pelo rótulo de cada um.
function linhasDosCampos(formato, state) {
  return camposDoEncontro(formato)
    .map((campo) => linha(campo.rotulo, state.rh[campo.id] || '', { destaque: true }))
    .join('');
}

// Black Friday: quem está em cada posição do card (e o nome como sai na arte,
// quando a peça mostra nome) e a conquista.
function linhasBF(formato, state) {
  const comNome = new Set(formato.textos.filter((t) => t.fonte === 'nome').map((t) => t.slot));
  const pessoas = formato.slots
    .map((slot) => {
      const p = state.bf.pessoas[slot];
      const nome = acharPessoa(formato, p?.vendedorId)?.nome || (p?.foto?.img ? 'Foto enviada do computador' : '');
      const naArte = comNome.has(slot) ? ` (na arte: ${p.nome.trim().toLocaleUpperCase('pt-BR')})` : '';
      return linha(ROTULOS_SLOT[slot].titulo, nome + naArte, { destaque: true });
    })
    .join('');
  const nivel = formato.comNivel ? linha('Meta', nivelMeta(state.bf.nivel).rotulo, { destaque: true }) : '';
  return nivel + pessoas + (formato.comConquista ? linha('Conquista', state.bf.conquista, { destaque: true }) : '');
}

/** Milímetros como se escreve em português: 49,1 e não 49.1. */
const mm = (v) => String(v).replace('.', ',');

function cardExport({ kind, iconName, titulo, descricao, habilitado, classe = '' }) {
  return `
    <button type="button" data-export="${kind}" ${habilitado ? '' : 'disabled'}
      class="group flex items-center gap-3.5 rounded-2xl border-2 border-slate-200 bg-white p-4 text-left shadow-sm transition-all duration-150 ${classe} ${
        habilitado
          ? 'hover:-translate-y-0.5 hover:border-brand-blue hover:shadow-md'
          : 'cursor-not-allowed opacity-40'
      }">
      <span class="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-light text-brand-deep transition-colors ${
        habilitado ? 'group-hover:bg-brand-blue group-hover:text-white' : ''
      }">
        ${icon(iconName, { size: 21 })}
      </span>
      <span>
        <span class="block font-fibra font-extrabold text-brand-deep">${titulo}</span>
        <span class="block text-xs text-slate-500">${descricao}</span>
      </span>
    </button>
  `;
}

export function renderDownloadStep(container) {
  const state = getState();
  const setor = getSetor(state.setorId);
  const formato = getFormato(state.setorId, state.formatoId);

  if (!setor || !formato) {
    goToStep(!setor ? 'setor' : 'formato');
    return;
  }

  // Só o começo da primeira linha entra no nome: a carta de boas-vindas e o
  // comunicado do Acqua Park guardam parágrafos inteiros em `texto`, e o nome
  // do arquivo viraria um trecho truncado no meio de uma frase.
  // O corte em 40 caracteres cai no meio de uma palavra; o replace descarta
  // esse pedaço solto para o nome terminar sempre numa palavra inteira.
  const resumoTexto = state.texto
    .split(/\r?\n/)[0]
    .trim()
    .slice(0, 40)
    .replace(/\s+\S*$/, '');
  // Peças com cards (RH) não têm texto: o arquivo leva o nome do primeiro
  // colaborador. No Encontro Geral o comunicado pode estar vazio, e aí quem
  // identifica a peça é a data.
  const primeiroNome = state.rh.colaboradores[0]?.nome.trim().split(/\s+/)[0] || '';
  // Black Friday: o nome de quem aparece primeiro no card e a conquista
  // ("arte-bf-2026-ja-vendi-italo-500k").
  const bf =
    formato.editor === 'blackfriday'
      ? [state.bf.pessoas[formato.slots[0]]?.nome, formato.comConquista ? state.bf.conquista : ''].filter(Boolean).join(' ')
      : '';
  // Divulgação de Vagas: o arquivo leva a primeira vaga ("arte-RH-Divulgação de Vagas-Steward").
  const vagas = formato.editor === 'vagas' ? itensPreenchidos(state.rh.vagas?.lista)[0] || '' : '';
  const identificador = bf || vagas || resumoTexto || primeiroNome || state.rh.data.trim();
  // Super/mega meta entram no nome da peça: "arte-bf-2026-super-meta-batida-italo".
  const prefixoNivel = formato.comNivel ? nivelMeta(state.bf.nivel).prefixo : '';
  const nomePeca = prefixoNivel ? `${prefixoNivel} ${formato.nome}` : formato.nome;
  const nomeArquivo = `arte-${setor.sigla}-${nomePeca}-${identificador}`;
  const info = (tipo, quantidade) => infoDownload(getState(), setor, formato, nomePeca, tipo, quantidade);

  // Resumo: o texto exatamente como sai na arte.
  const aplicar = (t) => (setor.titleCase ? toTitleCase(t) : t);
  const isComunicado =
    setor.tipoTexto === 'comunicado' || ['atencao', 'texto', 'encontro'].includes(formato.editor);
  const medida = formato.digital
    ? `${formato.largura}×${formato.altura} px`
    : `${formato.mmLargura}×${formato.mmAltura} mm`;

  container.innerHTML = `
    <div>
      <button type="button" data-back
        class="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-brand-blue">
        ${icon('arrowLeft', { size: 16 })} Voltar e editar texto
      </button>

      <h1 class="font-fibra text-2xl font-extrabold text-brand-deep">Confira e baixe</h1>
      <p class="mt-1 mb-5 text-slate-500">${
        formato.digital
          ? 'Revise o texto na prévia e escolha o arquivo para publicar.'
          : 'Revise o texto na prévia e escolha o arquivo de impressão.'
      }</p>

      <dl class="mb-5 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-5 py-1 shadow-sm">
        ${linha('Setor', setor.nome)}
        ${linha('Formato', `${formato.nome} · ${medida}`)}
        ${
          formato.editor === 'blackfriday'
            ? linhasBF(formato, state)
            : formato.editor === 'vagas'
            ? resumoVagas(state.rh.vagas).map(([rotulo, valor]) => linha(rotulo, valor, { destaque: true })).join('')
            : state.rh.colaboradores.length && !state.texto.trim()
            ? linha(
                state.rh.colaboradores.length === 1 ? 'Colaborador' : `Colaboradores (${state.rh.colaboradores.length})`,
                // `linha` já escapa; escapar aqui de novo mostrava "&amp;" em
                // "Alimentos & Bebidas" e um "<br>" literal entre as pessoas.
                // O <dd> é `whitespace-pre-wrap`: a quebra de linha vira linha.
                state.rh.colaboradores
                  .map((c) => `${c.nome} · ${formato.dataPorPessoa ? setorComData(c.setor, c.data) : c.setor}`)
                  .join('\n'),
                { destaque: true }
              )
            : formato.semTexto
            ? ''
            : linha(isComunicado ? 'Texto do comunicado' : 'Texto principal', aplicar(state.texto), { destaque: true })
        }
        ${formato.editor === 'encontro' ? linhasDosCampos(formato, state) : ''}
        ${formato.editor === 'plantao' ? linha('Data do plantão', state.rh.data, { destaque: true }) + linha('Tipo de plantão', state.rh.tipoPlantao, { destaque: true }) : ''}
        ${state.textoEs.trim() ? linha('Tradução (ES)', aplicar(state.textoEs)) : ''}
      </dl>


      ${
        !state.fits
          ? `<div class="mb-5 flex items-start gap-2.5 rounded-xl border border-brand-coral/30 bg-brand-coral/10 px-4 py-3 text-sm text-brand-coral">
              ${icon('alertTriangle', { size: 17, className: 'mt-0.5' })}
              <p><strong class="font-extrabold">Exportação bloqueada.</strong> ${motivoNaoCoube(state).titulo} ${
                state.palavraLonga ? motivoNaoCoube(state).acao : 'Volte e ajuste antes de baixar.'
              }</p>
            </div>`
          : ''
      }

      <div class="mb-6 grid gap-3 sm:grid-cols-2">
        ${cardExport({
          kind: 'png',
          iconName: 'image',
          titulo: 'Baixar PNG',
          descricao: formato.botton
            ? `Arquivo para a gráfica, ${formato.largura} px`
            : formato.retrato
            ? `Arquivo para a gráfica, ${formato.largura}×${formato.altura} px (A4, 300 DPI)`
            : formato.digital
            ? 'WhatsApp, murais e redes sociais'
            : 'Telas, TVs e redes sociais',
          habilitado: state.fits,
        })}
        ${cardExport({
          kind: 'pdf',
          iconName: 'printer',
          titulo: 'Baixar PDF',
          descricao: formato.digital
            ? 'Versão para imprimir e afixar'
            : `Impressão em ${mm(formato.mmLargura)}×${mm(formato.mmAltura)} mm`,
          habilitado: state.fits,
        })}
        ${
          setor.permiteLote || formato.permiteLote
            ? cardExport({
                kind: 'lote',
                iconName: 'layers',
                titulo: 'Impressão em lote',
                descricao: `Até ${calcularGrade(formato).max} ${unidadeDe(formato).varios} numa folha A4, em tamanho real`,
                habilitado: state.fits,
                classe: 'sm:col-span-2',
              })
            : ''
        }
        ${
          formato.folhaBottons
            ? cardExport({
                kind: 'folha-bottons',
                iconName: 'plus',
                titulo: 'Adicionar à folha A4 de bottons',
                descricao: (() => {
                  const n = state.folhaBottons.reduce((s, b) => s + b.quantidade, 0);
                  return n
                    ? `A folha já tem ${n} ${n === 1 ? 'botton' : 'bottons'}. Junte este e imprima todos de uma vez`
                    : 'Junte bottons de pessoas diferentes na mesma folha para imprimir';
                })(),
                habilitado: state.fits,
                classe: 'sm:col-span-2',
              })
            : ''
        }
        ${
          // A folha montada mistura pratos e tamanhos do A&B: só vale para o setor.
          setor.permiteLote
            ? cardExport({
                kind: 'folha',
                iconName: 'plus',
                titulo: 'Adicionar a uma folha A4',
                descricao: 'Junte esta placa com outros pratos e tamanhos na mesma folha',
                habilitado: state.fits,
                classe: 'sm:col-span-2',
              })
            : ''
        }
      </div>

      <button type="button" data-nova
        class="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-bold text-slate-500 transition-colors hover:border-brand-coral hover:text-brand-coral">
        ${icon('refresh', { size: 15 })} Iniciar uma nova arte
      </button>
    </div>
  `;

  container.querySelector('[data-back]').addEventListener('click', () => goToStep('edicao'));
  container.querySelector('[data-nova]').addEventListener('click', handleNovaPlaca);

  container.querySelectorAll('[data-export]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      if (btn.dataset.export === 'lote') {
        abrirLoteModal(formato, (quantidade) => handleLote(formato, quantidade, info));
        return;
      }
      if (btn.dataset.export === 'folha-bottons') {
        adicionarEAbrirFolha();
        return;
      }
      if (btn.dataset.export === 'folha') {
        entrarNaFolha({ pt: state.texto, es: state.textoEs, formatoId: formato.id, quantidade: 1 });
        return;
      }
      handleExport(btn.dataset.export, formato, nomeArquivo, btn, info);
    });
  });
}
