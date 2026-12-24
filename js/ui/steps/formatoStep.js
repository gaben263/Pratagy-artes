import { getSetor } from '../../data/models.js';
import { getState, setState, goToStep, goBack } from '../../state.js';
import { icon } from '../icons.js';
import { confirmModal } from '../common.js';
import { preloadSetorImages } from '../previewPanel.js';

async function handleSelect(formatoId) {
  const state = getState();
  const trocando = state.formatoId && state.formatoId !== formatoId && state.texto.trim();

  if (trocando) {
    const ok = await confirmModal({
      title: 'Trocar de formato?',
      message:
        'Ao trocar o formato, o texto já digitado será descartado, pois a área útil da arte muda de tamanho. Deseja continuar?',
      confirmLabel: 'Trocar formato',
      tone: 'danger',
    });
    if (!ok) return;
    setState({ texto: '', textoEs: '', libraryEntryId: null });
  }

  setState({ formatoId });
  goToStep('edicao');
}

/** Peças digitais (Acqua Park) são medidas em pixels; as de impressão, em mm. */
function medidaDoFormato(formato) {
  return formato.digital
    ? `${formato.largura}×${formato.altura} px`
    : `${formato.mmLargura}×${formato.mmAltura} mm`;
}

function cardFormato(formato, selected) {
  const ratio = formato.largura / formato.altura;
  const orientacao = ratio > 1.05 ? 'Paisagem' : ratio < 0.95 ? 'Retrato' : 'Quadrado';

  return `
    <button type="button" data-formato="${formato.id}"
      class="group relative overflow-hidden rounded-2xl border-2 bg-white text-left shadow-sm transition-all duration-150
        hover:-translate-y-0.5 hover:border-brand-vivid hover:shadow-md
        focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue
        ${selected ? 'border-brand-blue shadow-md' : 'border-slate-200'}">
      ${
        selected
          ? `<span class="absolute right-2.5 top-2.5 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-brand-blue text-white shadow">
              ${icon('check', { size: 12, strokeWidth: 3 })}
            </span>`
          : ''
      }
      <div class="flex h-28 items-center justify-center border-b border-slate-100 p-3 transition-colors
        ${selected ? 'bg-brand-light/40' : 'bg-slate-50 group-hover:bg-brand-light/25'}">
        <img src="${formato.imagem}" alt="Modelo ${formato.nome}"
          class="max-h-full max-w-full rounded object-contain shadow-sm ring-1 ring-slate-200" loading="lazy" />
      </div>
      <div class="p-3.5">
        <h3 class="font-fibra font-extrabold text-brand-deep">${formato.nome}</h3>
        <p class="mt-0.5 text-xs text-slate-500">${formato.descricao}</p>
        <div class="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span class="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-500">
            ${icon('ruler', { size: 11 })} ${medidaDoFormato(formato)}
          </span>
          <span class="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-500">${orientacao}</span>
        </div>
      </div>
    </button>
  `;
}

/** Formatos em grupo (fim de ano) aparecem numa seção própria, abaixo dos tamanhos fixos.
 * Quatro cartões ficam 2 a 2 (um par por tamanho), sem sobrar um sozinho na linha. */
function gradeFormatos(formatos, selecionado) {
  return `
    <div class="grid gap-3 sm:grid-cols-2 ${formatos.length === 3 || formatos.length > 4 ? 'lg:grid-cols-3' : ''}">
      ${formatos.map((formato) => cardFormato(formato, selecionado === formato.id)).join('')}
    </div>
  `;
}

export function renderFormatoStep(container) {
  const state = getState();
  const setor = getSetor(state.setorId);

  if (!setor) {
    goToStep('setor');
    return;
  }

  preloadSetorImages(setor);

  // Um setor pode declarar o próprio texto (Black Friday: os formatos são
  // peças diferentes, não tamanhos).
  const titulo =
    setor.tituloFormato || (setor.tipoTexto === 'comunicado' ? 'Qual modelo de comunicado?' : 'Qual o formato da arte?');
  const subtitulo = setor.subtituloFormato
    ? setor.subtituloFormato
    : setor.tipoTexto === 'comunicado'
      ? 'Escolha o fundo do comunicado que será publicado.'
      : 'Escolha o tamanho que será impresso.';

  container.innerHTML = `
    <div>
      <button type="button" data-back
        class="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-brand-blue">
        ${icon('arrowLeft', { size: 16 })} Voltar
      </button>

      <div class="mb-1 flex items-center gap-2">
        <span class="rounded-full px-2 py-0.5 text-xs font-extrabold uppercase tracking-wider text-white"
          style="background:${setor.corDestaque}">${setor.sigla}</span>
        <span class="text-xs font-semibold text-slate-400">${setor.nome}</span>
      </div>
      <h1 class="font-fibra text-2xl font-extrabold text-brand-deep">${titulo}</h1>
      <p class="mt-1 mb-5 text-slate-500">${subtitulo}</p>

      ${gradeFormatos(setor.formatos.filter((f) => !f.grupo), state.formatoId)}
      ${Object.entries(setor.gruposFormato || {})
        .map(([id, grupo]) => {
          const formatos = setor.formatos.filter((f) => f.grupo === id);
          if (!formatos.length) return '';
          return `
            <section class="mt-8" aria-labelledby="grupo-${id}">
              <h2 id="grupo-${id}" class="font-fibra text-lg font-extrabold text-brand-deep">${grupo.titulo}</h2>
              <p class="mt-0.5 mb-3 text-sm text-slate-500">${grupo.descricao}</p>
              ${gradeFormatos(formatos, state.formatoId)}
            </section>
          `;
        })
        .join('')}
    </div>
  `;

  container.querySelector('[data-back]').addEventListener('click', goBack);
  container.querySelectorAll('[data-formato]').forEach((btn) => {
    btn.addEventListener('click', () => handleSelect(btn.dataset.formato));
  });
}
