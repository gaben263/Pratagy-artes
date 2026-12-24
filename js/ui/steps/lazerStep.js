// Editor da programação de Esportes e Lazer.
//
// A pessoa escolhe uma atração, altera as informações num formulário simples e
// vê a peça real se redesenhar ao lado, em qualquer formato. Cada atração é
// editada uma vez e vale para todos os formatos dela; a Programação Completa
// junta os Shows Teatrais com as outras atividades do mês.
//
// Assim como o catálogo, este passo monta o próprio DOM uma vez e o atualiza
// diretamente: um setState global a cada tecla recriaria os campos e o cursor
// pularia. O rascunho fica no localStorage (js/lazer/dados.js), um por mês; o
// seletor no topo troca o mês em edição.

import { getState, goToStep, goBack } from '../../state.js';
import { icon } from '../icons.js';
import { escapeHtml, debounce } from '../../utils.js';
import { showToast, confirmModal } from '../common.js';
import { comemorar } from '../confetti.js';
import { baixarRegistrando } from '../../nuvem/downloads.js';
import { criarSincronia } from '../../lazer/nuvem.js';
import { ATRACOES, PAGINAS_INFANTIL, SELOS, recursos, desenhar, noMes } from '../../lazer/pecas.js';
import { imagem } from '../../lazer/kit.js';
import { abrirLoteLazer } from '../lazerLote.js';
import { carregarFontes, nomeArquivo, baixarBlob, jpg, salvarPeca, infoLazer } from '../../lazer/exportar.js';
import {
  carregar, salvar, temRascunho, descartarRascunho, DIAS_SEMANA,
  mesesDisponiveis, mesAberto, abrirMes, chaveDaProgramacao, programacaoPublicada,
} from '../../lazer/dados.js';

// ------------------------------------------------------------------ esquema
// Tipos: texto, select, toggle, lista (itens com campos), dias (abas por dia),
// poster (envio + enquadramento), aviso (texto explicativo).
const T = (c, r, extra = {}) => ({ tipo: 'texto', c, r, ...extra });
const DIA = (c = 'dia') => ({ tipo: 'select', c, r: 'Dia da semana', opcoes: DIAS_SEMANA });
const HORA = (ph = '20h00') => T('hora', 'Horário', { ph, curto: true });

const ITEM_ATIVIDADE = [HORA('16h15'), T('atividade', 'Atividade', { ph: 'Hidro recreativa' })];

/**
 * Formulário das peças de evento (arte do Marketing + bloco de informações).
 * Chamada e observação são opcionais em todas; `atividades` troca o horário
 * único por uma lista (horário + atividade), como no Solstício.
 */
const EVENTO = (id, { chamada = '', quando = 'Dias 7 e 15/12', hora = '16h00', local = 'Praia', atividades = false } = {}) => [
  T(`${id}.chamada`, 'Chamada', { ph: chamada || 'Opcional. Ex.: Com a equipe Peixe-Boi', dica: 'Opcional. Fica acima das datas, em até duas linhas.' }),
  T(`${id}.quando`, 'Datas', { ph: quando }),
  ...(atividades
    ? [{
        tipo: 'lista', c: `${id}.atividades`, r: 'Programação', nomeItem: 'atividade', compacta: true,
        resumo: (i) => i.atividade, novo: () => ({ hora: '', atividade: '' }),
        campos: [HORA('15h'), T('atividade', 'Atividade', { ph: 'DJ Prestígio' })],
      }]
    : [T(`${id}.hora`, 'Horário', { ph: hora })]),
  T(`${id}.local`, 'Local', { ph: local }),
  T(`${id}.nota`, 'Observação', { ph: 'Opcional. Ex.: Logo após o dance com a equipe Peixe-Boi', dica: 'Opcional. Fica abaixo do local, em letra menor.' }),
];

/**
 * Natal e Réveillon: uma lista de dias, cada um com as suas atividades. A cor do
 * rótulo alterna sozinha (um dia de cada cor), na ordem da lista.
 */
const FESTIVA = (chave, { data = '21 dez', atividade = 'Sunset com música ao vivo' } = {}) => [
  {
    tipo: 'lista', c: `${chave}.dias`, r: 'Dias da programação', nomeItem: 'dia',
    dica: 'A ordem aqui é a ordem dos cartões na peça. As cores dos dias se alternam sozinhas.',
    resumo: (i) => `${i.dia}${i.data ? ` · ${i.data}` : ''}`,
    novo: () => ({ dia: 'Segunda-feira', data: '', itens: [{ hora: '', atividade: '', local: '' }] }),
    campos: [
      DIA(),
      T('data', 'Data', { ph: data, dica: 'Aparece no rótulo, ao lado do dia.' }),
      {
        tipo: 'lista', c: 'itens', r: 'Atividades', nomeItem: 'atividade', compacta: true, empilhada: true,
        dica: 'Para negrito, ponha o trecho entre asteriscos: *Missa*. Para quebrar a linha, use " / ".',
        resumo: (i) => i.atividade, novo: () => ({ hora: '', atividade: '', local: '' }),
        campos: [HORA('16h00'), T('local', 'Local', { ph: 'Praia' }), T('atividade', 'Atividade', { ph: atividade, inteiro: true })],
      },
    ],
  },
];

const FORMULARIOS = {
  natal: FESTIVA('natal'),
  reveillon: FESTIVA('reveillon', { data: '31 dez', atividade: 'Show da virada com Kleber Kanto e banda' }),
  teatral: [
    {
      tipo: 'lista', c: 'teatral.linhas', r: 'Atrações no teatro', nomeItem: 'atração',
      dica: 'A ordem aqui é a ordem das linhas na peça. A Programação Completa também usa esta lista.',
      resumo: (i) => `${i.atracao || 'Nova atração'} · ${i.dia}`,
      novo: () => ({ dia: 'Segunda-feira', datas: '', atracao: '', complemento: '', horario: '20h00', local: 'No teatro' }),
      campos: [
        T('atracao', 'Atração', { ph: 'Xou da Xôxa' }),
        T('complemento', 'Complemento', { ph: 'Opcional. Ex.: Uma aventura congelante' }),
        DIA(),
        T('datas', 'Datas', { ph: '3, 17 e 24', dica: 'Deixe vazio quando for toda semana.' }),
        T('horario', 'Horário', { ph: '20h00', curto: true }),
        T('local', 'Local', { ph: 'No teatro', curto: true }),
      ],
    },
    T('teatral.nota', 'Observação no rodapé', { ph: 'Às segundas-feiras não há espetáculo no teatro.' }),
  ],
  completa: [
    {
      tipo: 'aviso',
      texto: 'Os shows entram aqui sozinhos, a partir dos Shows Teatrais. Abaixo ficam as outras atividades do mês. Na peça, tudo aparece em ordem de dia da semana e horário.',
      botao: { r: 'Editar Shows Teatrais', ir: 'teatral' },
    },
    {
      tipo: 'lista', c: 'outras.linhas', r: 'Outras atividades', nomeItem: 'atividade',
      dica: 'Uma atividade com o mesmo nome de um show não aparece duas vezes.',
      resumo: (i) => `${i.atracao || 'Nova atividade'} · ${i.dia}`,
      novo: () => ({ dia: 'Segunda-feira', datas: '', atracao: '', complemento: '', horario: '', local: '' }),
      campos: [
        T('atracao', 'Atividade', { ph: 'Sunset Pratagy' }),
        T('complemento', 'Complemento', { ph: 'Opcional. Ex.: Voz e violão com Well Filho' }),
        DIA(),
        T('datas', 'Datas', { ph: '20', dica: 'Deixe vazio quando for toda semana.' }),
        T('horario', 'Horário', { ph: '16h30 às 17h45', curto: true }),
        T('local', 'Local', { ph: 'Na praia', curto: true }),
      ],
    },
  ],
  musica: [
    T('musica.horario', 'Horário geral', { ph: 'Todos os dias das 20h às 22h30' }),
    T('musica.local', 'Local', { ph: 'Bar da Piscina' }),
    {
      tipo: 'lista', c: 'musica.dias', r: 'Programação da semana', nomeItem: 'dia', compacta: true,
      resumo: (i) => i.dia,
      novo: () => ({ dia: '', estilo: '' }),
      campos: [T('dia', 'Dia', { curto: true, ph: 'Segunda' }), T('estilo', 'Estilo e artista', { ph: 'Forró com Manu Paes' })],
    },
  ],
  piscina: [
    {
      tipo: 'lista', c: 'piscina.todosOsDias', r: 'Todos os dias', nomeItem: 'atividade', compacta: true,
      resumo: (i) => i.atividade, novo: () => ({ hora: '', atividade: '' }), campos: ITEM_ATIVIDADE,
    },
    {
      tipo: 'lista', c: 'piscina.blocos', r: 'Atividades da tarde', nomeItem: 'bloco',
      resumo: (i) => i.quando || 'Novo bloco',
      novo: () => ({ quando: '', hora: '', atividade: '' }),
      campos: [T('quando', 'Quando', { ph: 'Segundas e quartas' }), ...ITEM_ATIVIDADE],
    },
  ],
  fitness: [
    {
      tipo: 'lista', c: 'fitness.blocos', r: 'Aulas da semana', nomeItem: 'dia de aula',
      resumo: (i) => `${i.dia}${i.datas ? ` · dias ${i.datas}` : ''}`,
      novo: () => ({ dia: 'Segunda-feira', datas: '', atividades: [{ hora: '', atividade: '' }], local: '' }),
      campos: [
        DIA(),
        T('datas', 'Datas', { ph: '9 e 23', dica: 'Deixe vazio quando for toda semana.' }),
        T('local', 'Local', { ph: 'Gramado', largo: true }),
        {
          tipo: 'lista', c: 'atividades', r: 'Aulas', nomeItem: 'aula', compacta: true,
          resumo: (i) => i.atividade, novo: () => ({ hora: '', atividade: '' }), campos: ITEM_ATIVIDADE,
        },
      ],
    },
  ],
  step: [
    T('step.titulo', 'Título', { ph: 'Aula de Step' }),
    T('step.quando', 'Quando', { ph: 'Quinta-feira, dias 19 e 26' }),
    T('step.hora', 'Horário', { ph: '16h15' }),
    T('step.local', 'Local', { ph: 'Gramado Multicultural' }),
    T('step.aviso', 'Aviso', { ph: 'Nestes dias não haverá atividade na piscina à tarde' }),
  ],
  bingo: [T('bingo.quando', 'Datas', { ph: 'Domingos 8, 15 e 22 de Novembro' }), T('bingo.hora', 'Horário', { ph: '17H' }), T('bingo.local', 'Local', { ph: 'Área da Piscina' })],
  cine: [
    { tipo: 'poster' },
    T('cine.dia', 'Dia', { ph: 'Domingo' }),
    T('cine.hora', 'Horário', { ph: '19H30' }),
    T('cine.local', 'Local', { ph: 'Teatro Pratagy' }),
  ],
  xuxa: [T('xuxa.quando', 'Datas', { ph: 'Sextas 6 e 20 de Novembro' }), T('xuxa.hora', 'Horário', { ph: '20H' }), T('xuxa.local', 'Local', { ph: 'Teatro' })],
  magica: [
    T('magica.quando', 'Datas', { ph: 'Segundas-feiras, dias 07 e 14/12', dica: 'O texto quebra em duas linhas na vírgula.' }),
    T('magica.hora', 'Horário', { ph: '20h00' }),
    T('magica.local', 'Local', { ph: 'No Teatro' }),
  ],
  papainoel: [
    T('papainoel.chamada', 'Chamada', { ph: 'Venha tirar fotos com o bom velhinho e levar essa lembrança para casa!', dica: 'Opcional. Quebra sozinha em duas linhas equilibradas.' }),
    T('papainoel.quando', 'Datas', { ph: 'Dias 10 e 17/12' }),
    T('papainoel.hora', 'Horário', { ph: 'Início às 17h' }),
    T('papainoel.local', 'Local', { ph: 'Tablado próx. ao Teatro' }),
  ],
  samba: [T('samba.quando', 'Data', { ph: 'Quarta-Feira, 25 de Novembro' }), T('samba.hora', 'Horário', { ph: 'às 21h00' }), T('samba.local', 'Local', { ph: 'Teatro' })],
  nordeste: [
    T('nordeste.quando', 'Quando', { ph: 'Toda quinta-feira', dica: 'Na TV, o texto quebra em duas linhas depois de "Toda" ou na vírgula.' }),
    T('nordeste.hora', 'Horário', { ph: 'às 21h00' }),
    T('nordeste.local', 'Local', { ph: 'Teatro' }),
  ],
  solsticio: EVENTO('solsticio', { quando: 'Segunda-feira, dia 21/12', atividades: true }),
  sunset: EVENTO('sunset', { chamada: 'Com voz e violão – Well Filho', quando: 'Dias 22 e 30/12', hora: '16h30 às 17h45' }),
  h3samba: EVENTO('h3samba', { quando: 'Sábados, dias 5 e 12/12', hora: '12h15', local: 'Bar da Piscina' }),
  cores: EVENTO('cores', { quando: 'Dias 26 e 29/12' }),
  espuma: EVENTO('espuma', { hora: '14h00', local: 'Área kids' }),
  cinepraia: EVENTO('cinepraia', { chamada: 'Sessão Cinema Família', quando: 'Quinta-feira, dia 17/12', hora: '18h00' }),
  circuito: EVENTO('circuito', { chamada: 'Tarde de brincadeiras com pula-pula e inflável', quando: 'Domingo, dia 13/12', hora: '14h às 16h', local: 'Gramado Multicultural' }),
  dance: EVENTO('dance', { chamada: 'Com a equipe Peixe-Boi', quando: 'Dias 8 e 15/12', local: 'Piscina' }),
  bobbie: EVENTO('bobbie', { quando: 'Dias 4, 11, 18 e 25/01', local: 'Gramado Multicultural' }),
  tardezinha: EVENTO('tardezinha', { chamada: 'Samba com Música Boa a 3', quando: 'Segundas, dias 11, 18 e 25/01', hora: '16h15', local: 'Praia' }),
  djsax: EVENTO('djsax', { chamada: 'Com DJ Alex Goldmann e Ruan Pablo', quando: 'Terças, dias 12 e 19/01', hora: '16h15', local: 'Piscina' }),
  tropical: EVENTO('tropical', { chamada: 'Com DJ Alex Goldmann', quando: 'Segunda, dia 4/01', hora: '20h00', local: 'Bar da Piscina' }),
  festakids: EVENTO('festakids', { quando: 'Quintas, dias 7 e 21/01', local: 'Bar da Piscina' }),
  bingoinfantil: [T('bingoinfantil.quando', 'Datas', { ph: 'Terças 5, 12, 19 e 26 de Janeiro' }), T('bingoinfantil.hora', 'Horário', { ph: '16H' }), T('bingoinfantil.local', 'Local', { ph: 'Varanda do Restaurante' })],
  infantil712: [{ tipo: 'dias', c: 'infantil712.dias' }],
  infantil46: [{ tipo: 'dias', c: 'infantil46.dias' }],
};

// ------------------------------------------------------------------- estado
let prog = null; // programação em edição (do mês escolhido)
const abertas = new Map(); // mês → última programação dele que esteve na tela
let atracaoId = 'teatral';
const formatoPorAtracao = {};
let pagina = 0;
let diaInfantil = 'Segunda-feira';
let raiz = null;
const canvas = document.createElement('canvas');
let ultimoRel = { reducoes: [], erros: [] };

const atual = () => ATRACOES.find((a) => a.id === atracaoId);
const formatoAtual = () => atual().formatos[formatoPorAtracao[atracaoId] || 0];

function ler(caminho) {
  return caminho.split('.').reduce((o, k) => (o == null ? o : o[k]), prog);
}
function escrever(caminho, valor) {
  const partes = caminho.split('.');
  const ultimo = partes.pop();
  partes.reduce((o, k) => o[k], prog)[ultimo] = valor;
}

// ------------------------------------------------------------------ campos
const CLASSE_INPUT =
  'w-full rounded-lg border-2 border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition-colors placeholder:text-slate-300 focus:border-brand-blue focus:ring-2 focus:ring-brand-light';

function campoHtml(f, caminho, { semRotulo = false } = {}) {
  const v = ler(caminho);
  const id = `f-${caminho.replace(/\./g, '-')}`;
  if (f.tipo === 'toggle') {
    return `
      <label class="flex cursor-pointer items-center gap-2.5 self-end rounded-lg py-2 text-sm text-slate-600">
        <input type="checkbox" data-path="${caminho}" ${v ? 'checked' : ''}
          class="h-4 w-4 rounded border-slate-300 text-brand-coral focus:ring-brand-coral" />
        ${f.r}
      </label>`;
  }
  const controle =
    f.tipo === 'select'
      ? `<select id="${id}" data-path="${caminho}" class="${CLASSE_INPUT}">
           ${f.opcoes.map((o) => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}
         </select>`
      : `<input id="${id}" type="text" data-path="${caminho}" value="${escapeHtml(v ?? '')}"
           placeholder="${escapeHtml(f.ph || '')}" autocomplete="off" class="${CLASSE_INPUT}" />`;
  return `
    <div class="${f.inteiro ? 'col-span-2' : f.largo ? 'sm:col-span-2' : ''} min-w-0">
      <label for="${id}" class="${semRotulo ? 'sr-only' : 'mb-1 block text-xs font-semibold text-slate-500'}">${f.r}</label>
      ${controle}
      ${f.dica ? `<p class="mt-1 text-xs leading-snug text-slate-400">${f.dica}</p>` : ''}
    </div>`;
}

function botaoMini(acao, caminho, i, nome, titulo, desabilitado = false) {
  return `
    <button type="button" data-acao="${acao}" data-lista="${caminho}" data-i="${i}" title="${titulo}" aria-label="${titulo}"
      ${desabilitado ? 'disabled' : ''}
      class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-brand-deep disabled:pointer-events-none disabled:opacity-30
        ${acao === 'remover' ? 'hover:!bg-red-50 hover:!text-red-600' : ''}">
      ${icon(nome, { size: 15 })}
    </button>`;
}

function listaHtml(f, caminho) {
  const itens = ler(caminho) || [];
  const corpo = itens
    .map((item, i) => {
      const base = `${caminho}.${i}`;
      const acoes = `
        <div class="flex shrink-0 items-center">
          ${botaoMini('subir', caminho, i, 'arrowUp', `Mover ${f.nomeItem} para cima`, i === 0)}
          ${botaoMini('descer', caminho, i, 'arrowDown', `Mover ${f.nomeItem} para baixo`, i === itens.length - 1)}
          ${botaoMini('remover', caminho, i, 'trash', `Remover ${f.nomeItem}`)}
        </div>`;
      // Empilhada: horário e local numa linha, a atividade (o texto longo) na
      // largura toda embaixo. Na coluna estreita do editor, três campos lado a
      // lado deixariam a atividade com poucos caracteres à vista. Cada atividade
      // ocupa duas linhas, então os rótulos aparecem em todas: o da primeira já
      // não funciona como cabeçalho das de baixo.
      if (f.empilhada) {
        return `
          <div class="flex items-start gap-2 ${i ? 'border-t-2 border-slate-100 pt-3' : ''}">
            <div class="grid min-w-0 flex-1 grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
              ${f.campos.map((c) => campoHtml(c, `${base}.${c.c}`)).join('')}
            </div>
            <div class="pt-5">${acoes}</div>
          </div>`;
      }
      if (f.compacta) {
        return `
          <div class="flex items-end gap-2">
            <div class="grid min-w-0 flex-1 gap-2 ${f.campos.length > 2 ? 'sm:grid-cols-[5.5rem_minmax(0,1.4fr)_minmax(0,1fr)]' : 'sm:grid-cols-[7rem_minmax(0,1fr)]'}">
              ${f.campos.map((c) => campoHtml(c, `${base}.${c.c}`, { semRotulo: i > 0 })).join('')}
            </div>
            <div class="pb-1">${acoes}</div>
          </div>`;
      }
      return `
        <div class="rounded-xl border-2 border-slate-100 bg-white p-3.5">
          <div class="mb-2.5 flex items-center justify-between gap-2">
            <p class="min-w-0 truncate font-fibra text-sm font-extrabold text-brand-deep">${escapeHtml(f.resumo(item))}</p>
            ${acoes}
          </div>
          <div class="grid gap-3 sm:grid-cols-2">
            ${f.campos.map((c) => (c.tipo === 'lista' ? `<div class="sm:col-span-2">${listaHtml(c, `${base}.${c.c}`)}</div>` : campoHtml(c, `${base}.${c.c}`))).join('')}
          </div>
        </div>`;
    })
    .join('');
  return `
    <section>
      <div class="mb-2">
        <h3 class="font-fibra text-sm font-extrabold text-slate-700">${f.r}</h3>
        ${f.dica ? `<p class="text-xs text-slate-400">${f.dica}</p>` : ''}
      </div>
      <div class="${f.compacta ? 'space-y-2' : 'space-y-3'}">
        ${corpo || `<p class="rounded-lg border-2 border-dashed border-slate-200 p-3 text-center text-xs text-slate-400">Nenhum item. Adicione abaixo.</p>`}
      </div>
      <button type="button" data-acao="adicionar" data-lista="${caminho}"
        class="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-brand-blue transition-colors hover:bg-brand-light/40">
        ${icon('plus', { size: 14 })} Adicionar ${f.nomeItem}
      </button>
    </section>`;
}

function diasHtml(f) {
  const dias = ler(f.c);
  const abas = DIAS_SEMANA.map((d) => {
    const sel = d === diaInfantil;
    return `<button type="button" data-dia="${d}" role="tab" aria-selected="${sel}"
      class="rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${sel ? 'bg-brand-deep text-white' : 'text-slate-500 hover:bg-slate-100'}">
      ${d.replace('-feira', '')} <span class="${sel ? 'text-white/60' : 'text-slate-300'}">${dias[d]?.length || 0}</span></button>`;
  }).join('');
  const lista = {
    tipo: 'lista', r: `Atividades de ${diaInfantil.toLowerCase()}`, nomeItem: 'atividade',
    dica: 'O local é opcional. As três páginas da peça se reorganizam sozinhas.',
    resumo: (i) => `${i.hora || '--:--'} · ${i.atividade || 'Nova atividade'}`,
    novo: () => ({ hora: '', atividade: '', local: '' }),
    compacta: true,
    campos: [T('hora', 'Horário', { ph: '10:00' }), T('atividade', 'Atividade', { ph: 'Resgate de brincadeiras' }), T('local', 'Local', { ph: 'Área kids' })],
  };
  return `
    <div role="tablist" class="mb-3 flex flex-wrap gap-1 rounded-xl bg-slate-50 p-1">${abas}</div>
    ${listaHtml(lista, `${f.c}.${diaInfantil}`)}`;
}

function posterHtml() {
  const enq = prog.cine.enquadramento || { zoom: 1, cx: 0.5, cy: 0.5 };
  const faixa = (c, r, min, max, step) => `
    <label class="block text-xs font-semibold text-slate-500">${r}
      <input type="range" data-path="cine.enquadramento.${c}" data-num min="${min}" max="${max}" step="${step}" value="${enq[c]}"
        class="mt-1 w-full accent-[#008BCE]" />
    </label>`;
  return `
    <section class="rounded-xl border-2 border-slate-100 bg-white p-3.5">
      <h3 class="font-fibra text-sm font-extrabold text-slate-700">Pôster do filme</h3>
      <p class="mb-3 text-xs text-slate-400">Use uma imagem vertical e de boa resolução (pelo menos 1200 px de altura) para a impressão sair nítida.</p>
      <div class="flex flex-wrap gap-2">
        <label class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand-light/50 px-3 py-2 text-xs font-bold text-brand-deep transition-colors hover:bg-brand-light">
          ${icon('upload', { size: 14 })} Enviar pôster
          <input type="file" accept="image/*" data-upload="poster" class="sr-only" />
        </label>
        ${prog.cine.poster ? `<button type="button" data-acao="poster-padrao" class="rounded-lg px-3 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100">Usar o pôster publicado</button>` : ''}
      </div>
      <div class="mt-3 grid gap-3 sm:grid-cols-3">
        ${faixa('zoom', 'Zoom', 1, 2.5, 0.01)}
        ${faixa('cx', 'Posição horizontal', 0, 1, 0.01)}
        ${faixa('cy', 'Posição vertical', 0, 1, 0.01)}
      </div>
    </section>`;
}

function formularioHtml() {
  const a = atual();
  const dentro = noMes(prog, a.id);
  const cabecalho = `<div class="mb-4"><h2 class="font-fibra text-xl font-extrabold text-brand-deep">${a.nome}</h2>
    <p class="text-sm text-slate-500">${a.resumo}. Vale para ${a.formatos.length === 1 ? 'o formato' : `os ${a.formatos.length} formatos`} ao lado.</p>
    <label class="mt-3 flex cursor-pointer items-start gap-2.5 rounded-xl border-2 px-3 py-2.5 text-sm transition-colors
      ${dentro ? 'border-slate-100 bg-white text-slate-600' : 'border-amber-200 bg-amber-50 text-amber-800'}">
      <input type="checkbox" data-no-mes ${dentro ? 'checked' : ''}
        class="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-brand-blue focus:ring-brand-blue" />
      <span><span class="font-bold">Faz parte da programação de ${escapeHtml(prog.mes.toLowerCase())}</span>
        <span class="block text-xs ${dentro ? 'text-slate-400' : 'text-amber-700'}">${dentro
          ? 'A peça aparece no catálogo do mês para todos baixarem.'
          : 'Fora do catálogo deste mês. Continua aqui para editar e baixar quando voltar.'}</span></span>
    </label></div>`;
  return cabecalho + FORMULARIOS[atracaoId]
    .map((f) => {
      if (f.tipo === 'lista') return listaHtml(f, f.c);
      if (f.tipo === 'dias') return diasHtml(f);
      if (f.tipo === 'poster') return posterHtml();
      if (f.tipo === 'aviso') {
        return `
          <div class="rounded-xl border-2 border-brand-vivid/30 bg-brand-light/25 p-4 text-sm text-brand-deep">
            <p class="flex items-start gap-2">${icon('info', { size: 16, className: 'mt-0.5' })}<span>${f.texto}</span></p>
            <button type="button" data-ir="${f.botao.ir}"
              class="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-brand-deep px-3 py-2 text-xs font-bold text-white hover:bg-brand-blue">
              ${icon('edit', { size: 14 })} ${f.botao.r}
            </button>
          </div>`;
      }
      return `<div class="grid gap-3 sm:grid-cols-2">${campoHtml({ ...f, largo: true }, f.c)}</div>`;
    })
    .join('<div class="h-5"></div>');
}

// ------------------------------------------------------------------ prévia
const desenharPrevia = debounce(async () => {
  const a = atual();
  const fmt = formatoAtual();
  const pag = fmt.paginas ? Math.min(pagina, fmt.paginas - 1) : 0;
  const alvo = raiz?.querySelector('[data-previa]');
  try {
    await carregarFontes();
    const p = prog;
    const R = await recursos(fmt, p, imagem);
    if (atual() !== a || formatoAtual() !== fmt || prog !== p) return; // trocou no meio
    ultimoRel = desenhar(canvas, fmt, prog, R, pag);
    if (fmt === formatoMiniatura(a) && pag === 0) porMiniatura(a.id, miniaturaDe(canvas, fmt));
    if (alvo && !alvo.contains(canvas)) {
      alvo.innerHTML = '';
      alvo.appendChild(canvas);
    }
    canvas.style.aspectRatio = `${fmt.w} / ${fmt.h}`;
  } catch (err) {
    console.error(err);
    ultimoRel = { reducoes: [], erros: ['Não foi possível desenhar a peça. Recarregue a página e tente de novo.'] };
  }
  atualizarAvisos();
}, 120);

// --------------------------------------------------------------- miniaturas
// As miniaturas do menu em assets/lazer/miniaturas mostram a programação
// publicada (abrem na hora). Logo depois, cada uma é redesenhada com a
// programação atual, para que um pôster trocado ou um texto alterado apareçam
// também no menu. A peça aberta se atualiza a cada redesenho da prévia.
const miniaturas = new Map(); // id da peça → dataURL
const canvasMini = document.createElement('canvas');
let geracaoMini = 0;

const formatoMiniatura = (a) => a.formatos.find((f) => f.h > f.w) || a.formatos[0];

/** Topo 3:4 da peça, 120×160 (o mesmo recorte de tools/miniaturas-lazer.py). */
function miniaturaDe(origem, fmt) {
  const s = document.createElement('canvas');
  s.width = 120;
  s.height = 160;
  const g = s.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(origem, 0, 0, fmt.w, Math.min(fmt.h, (fmt.w * 4) / 3), 0, 0, 120, 160);
  return s.toDataURL('image/jpeg', 0.85);
}

function porMiniatura(id, url) {
  miniaturas.set(id, url);
  const img = raiz?.querySelector(`[data-atracao="${id}"] img`);
  if (img) img.src = url;
}

/** Redesenha todas as miniaturas em segundo plano, uma por vez, sem travar a tela. */
async function atualizarMiniaturas() {
  const geracao = ++geracaoMini;
  await carregarFontes();
  for (const a of ATRACOES) {
    await new Promise((r) => setTimeout(r, 40));
    if (geracao !== geracaoMini || !raiz || !document.body.contains(raiz)) return;
    try {
      const fmt = formatoMiniatura(a);
      const R = await recursos(fmt, prog, imagem);
      if (geracao !== geracaoMini) return;
      desenhar(canvasMini, fmt, prog, R, 0);
      porMiniatura(a.id, miniaturaDe(canvasMini, fmt));
    } catch {
      // fica a miniatura publicada
    }
  }
}
const atualizarMiniaturasDepois = debounce(atualizarMiniaturas, 2500);

function atualizarAvisos() {
  const box = raiz?.querySelector('[data-avisos]');
  if (!box) return;
  const reduzidos = ultimoRel.reducoes.filter((r) => r.fator >= 0.7 && r.fator < 0.85 && !r.campo.startsWith('Quantidade'));
  const campos = [...new Set(reduzidos.map((r) => r.campo))];
  box.innerHTML = ultimoRel.erros.length
    ? `<div role="alert" class="flex items-start gap-2 rounded-xl border-2 border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-700">
         ${icon('alertTriangle', { size: 15, className: 'mt-0.5' })}
         <div>${ultimoRel.erros.map((e) => `<p>${escapeHtml(e)}</p>`).join('')}<p class="mt-1 font-bold">O download fica bloqueado até corrigir.</p></div>
       </div>`
    : campos.length
      ? `<div class="flex items-start gap-2 rounded-xl border-2 border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
           ${icon('info', { size: 15, className: 'mt-0.5' })}
           <p>Texto longo em <strong>${campos.join(', ')}</strong>: a letra foi reduzida para caber. Confira se continua fácil de ler.</p>
         </div>`
      : '';
  raiz.querySelectorAll('[data-baixar]').forEach((b) => (b.disabled = ultimoRel.erros.length > 0));
}

// ----------------------------------------------------------------- download
async function baixarAtual(tipo, btn) {
  const a = atual();
  const fmt = formatoAtual();
  if (ultimoRel.erros.length) return;
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `${icon('spinner', { size: 16, className: 'spinner' })} Gerando…`;
  try {
    const pag = fmt.paginas ? pagina : 0;
    await baixarRegistrando(infoLazer(a, fmt, tipo.toUpperCase(), prog.mes, { pag }), () => salvarPeca(canvas, nomeArquivo(a, fmt, pag, prog.mes), tipo));
    showToast(`${a.nome} — ${fmt.nome} baixado.`, { type: 'success' });
    comemorar();
  } catch (err) {
    console.error(err);
    showToast('Não foi possível gerar o arquivo. Tente de novo.', { type: 'error' });
  } finally {
    btn.disabled = false;
    btn.innerHTML = original;
  }
}

/** Todas as peças da atração (todos os formatos e páginas), em JPG. */
async function baixarTodas(btn) {
  const a = atual();
  const original = btn.innerHTML;
  btn.disabled = true;
  const off = document.createElement('canvas');
  try {
    await carregarFontes();
    const tarefas = a.formatos.flatMap((fmt) => Array.from({ length: fmt.paginas || 1 }, (_, p) => [fmt, p]));
    let n = 0;
    await baixarRegistrando(infoLazer(a, null, 'JPG', prog.mes, { quantidade: tarefas.length }), async () => {
      for (const [fmt, p] of tarefas) {
        btn.innerHTML = `${icon('spinner', { size: 16, className: 'spinner' })} ${++n} de ${tarefas.length}…`;
        const rel = desenhar(off, fmt, prog, await recursos(fmt, prog, imagem), p);
        if (rel.erros.length) throw new Error(rel.erros[0]);
        baixarBlob(await jpg(off), `${nomeArquivo(a, fmt, p, prog.mes)}.jpg`);
        await new Promise((r) => setTimeout(r, 350)); // o navegador recusa downloads em rajada
      }
    });
    showToast(`${tarefas.length} peças de ${a.nome} baixadas.`, { type: 'success' });
    comemorar();
  } catch (err) {
    showToast(err.message || 'Não foi possível baixar todas as peças.', { type: 'error' });
  } finally {
    btn.disabled = false;
    btn.innerHTML = original;
  }
}

// --------------------------------------------------------------- arquivos
// ------------------------------------------------- sincronização (planilha)
let sincronia = null;
const hora = (iso) => {
  const d = iso ? new Date(iso) : null;
  if (!d || isNaN(d)) return '';
  const hoje = new Date().toDateString() === d.toDateString();
  const h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return hoje ? `às ${h}` : `em ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${h}`;
};

/** Linha de status sob o título: onde está a programação que aparece na tela. */
function pintarStatus(e = sincronia?.estado() || { tipo: 'carregando' }) {
  const el = raiz?.querySelector('[data-status]');
  if (!el) return;
  const T = {
    carregando: ['text-slate-400', 'Conferindo a versão mais recente…'],
    salvando: ['text-slate-400', 'Salvando para todos os computadores…'],
    sincronizado: ['text-emerald-700', `Salvo para todos os computadores ${hora(e.em)}${e.por ? ` por ${e.por}` : ''}.`],
    publicada: ['text-slate-400', 'Sem alterações: esta é a programação publicada.'],
    offline: ['text-amber-700', 'Sem internet: as alterações estão só neste computador e vão para os outros quando a conexão voltar.'],
    indisponivel: ['text-amber-700', 'A planilha ainda não foi atualizada: as alterações estão só neste computador.'],
    erro: ['text-brand-coral', `Não foi possível salvar na planilha (${e.mensagem || 'erro desconhecido'}). As alterações estão neste computador.`],
    local: ['text-slate-400', 'Alterações salvas neste computador.'],
  }[e.tipo] || ['text-slate-400', ''];
  el.className = `mt-1 text-xs font-semibold ${T[0]}`;
  el.textContent = T[1];
}

const salvarRascunho = debounce((p) => {
  if (!salvar(p)) {
    showToast('O navegador não tem espaço para guardar as alterações neste computador (imagens grandes). Use "Salvar programação" para guardá-las na planilha.', { type: 'error', duration: 6000 });
  }
}, 400);

function iniciarSincronia() {
  sincronia?.parar();
  // A sincronia é de um mês só: se a pessoa trocar de mês com um envio em
  // andamento, ela continua lendo e gravando o mês dela, nunca o que está na tela.
  const chave = chaveDaProgramacao(prog);
  const naTela = () => chaveDaProgramacao(prog) === chave;
  const inicial = temRascunho(chave);
  sincronia = criarSincronia({
    chave,
    obter: () => abertas.get(chave),
    aplicar: (p, { por, em, recebida }) => {
      salvar(p);
      if (!naTela()) return;
      prog = p;
      montarTudo();
      if (recebida) showToast(`Programação atualizada: ${por || 'outro computador'} alterou ${hora(em)}.`, { type: 'info', duration: 5000 });
    },
    status: (e) => naTela() && pintarStatus(e),
    decidirConflito: async ({ por, em }) => {
      const usarDeles = await confirmModal({
        title: `Outra pessoa alterou a programação de ${programacaoPublicada(chave).mes.toLowerCase()}`,
        message: `${por ? escapeHtml(por) : 'Outro computador'} salvou uma versão ${hora(em)} enquanto você editava. Qual vale para todos? A que não ficar é guardada na planilha.`,
        confirmLabel: por ? `Usar a de ${escapeHtml(por.split(' ')[0])}` : 'Usar a outra versão',
        cancelLabel: 'Manter a minha',
      });
      return usarDeles ? 'deles' : 'minha';
    },
    temRascunhoLocal: () => inicial,
    ativo: () => Boolean(raiz && document.body.contains(raiz)),
  });
  pintarStatus({ tipo: 'carregando' });
  sincronia.iniciar();
}

function alterou({ refazerForm = false } = {}) {
  if (refazerForm) montarFormulario();
  salvarRascunho(prog);
  sincronia?.alterou();
  desenharPrevia();
  // outras peças podem usar o mesmo dado (mês, Shows Teatrais na Completa)
  atualizarMiniaturasDepois();
}

/**
 * Salva já na planilha, sem esperar os 2,5 s do salvamento automático.
 * Serve para quem quer ter certeza antes de fechar a tela ou avisar a equipe.
 */
async function salvarProgramacao(e) {
  const btn = e.currentTarget;
  salvar(prog);
  if (!sincronia) return;
  if (!sincronia.pendente() && sincronia.estado().tipo === 'sincronizado') {
    showToast('A programação já está salva para todos os computadores.', { type: 'success' });
    return;
  }
  if (!sincronia.pendente() && sincronia.estado().tipo === 'publicada') {
    showToast('Nada para salvar: esta é a programação publicada.', { type: 'info' });
    return;
  }
  btn.disabled = true;
  try {
    await sincronia.enviarAgora();
  } finally {
    btn.disabled = false;
  }
  const T = {
    sincronizado: ['Programação salva para todos os computadores.', 'success'],
    salvando: ['Salvando para todos os computadores…', 'info'],
    offline: ['Sem internet: a programação ficou salva neste computador e vai para os outros quando a conexão voltar.', 'error'],
    indisponivel: ['A planilha ainda não foi atualizada: a programação ficou salva só neste computador.', 'error'],
    local: ['Programação salva neste computador.', 'success'],
  }[sincronia.estado().tipo] || ['Não foi possível salvar na planilha. As alterações estão neste computador.', 'error'];
  showToast(T[0], { type: T[1], duration: T[1] === 'error' ? 6000 : 3000 });
}

async function voltarPublicada() {
  const ok = await confirmModal({
    title: 'Voltar à programação publicada?',
    message: 'A programação volta à publicada em todos os computadores, e as alterações deste mês são descartadas.',
    confirmLabel: 'Descartar alterações',
    tone: 'danger',
  });
  if (!ok) return;
  prog = descartarRascunho(chaveDaProgramacao(prog));
  montarTudo();
  sincronia?.alterou(); // a planilha também volta à publicada
  showToast('Programação publicada restaurada.', { type: 'success' });
}

/** Lê a imagem enviada e a reduz para caber no rascunho sem perder qualidade de impressão. */
async function lerImagem(file, { max, tipo }) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL(tipo, 0.9);
}

// ------------------------------------------------------------------ montagem
function montarFormulario() {
  const alvo = raiz.querySelector('[data-form]');
  const y = window.scrollY;
  alvo.innerHTML = formularioHtml();
  window.scrollTo({ top: y });
}

function montarPreviaControles() {
  const a = atual();
  const fmt = formatoAtual();
  const chips = a.formatos
    .map((f, i) => {
      const sel = f === fmt;
      return `<button type="button" data-formato="${i}" aria-pressed="${sel}"
        class="rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${sel ? 'bg-white text-brand-deep shadow-sm' : 'text-slate-500 hover:text-brand-deep'}">${f.nome}</button>`;
    })
    .join('');
  const paginas = fmt.paginas
    ? `<div class="mt-2 flex flex-wrap gap-1">${PAGINAS_INFANTIL.map(
        (p, i) => `<button type="button" data-pagina="${i}" aria-pressed="${i === pagina}"
          class="rounded-md px-2 py-1 text-xs font-bold ${i === pagina ? 'bg-brand-deep text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}">Página ${i + 1} · ${p.toLowerCase()}</button>`
      ).join('')}</div>`
    : '';
  const botoes =
    fmt.uso === 'impressao'
      ? `${botaoBaixar('pdf', 'printer', 'Baixar PDF', `Para imprimir em ${fmt.papel || 'A4'}`)}${botaoBaixar('jpg', 'image', 'Baixar JPG', `${fmt.w}×${fmt.h} px`)}`
      : botaoBaixar('jpg', 'image', 'Baixar JPG', `Pronto para a tela · ${fmt.w}×${fmt.h} px`);
  const total = a.formatos.reduce((s, f) => s + (f.paginas || 1), 0);
  raiz.querySelector('[data-controles]').innerHTML = `
    <div role="group" aria-label="Formato" class="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">${chips}</div>
    ${paginas}`;
  raiz.querySelector('[data-acoes-previa]').innerHTML = `
    <div class="grid gap-2 ${fmt.uso === 'impressao' ? 'sm:grid-cols-2' : ''}">${botoes}</div>
    <button type="button" data-baixar-todas
      class="mt-2 w-full rounded-lg px-3 py-2 text-xs font-bold text-brand-blue transition-colors hover:bg-brand-light/40">
      Baixar as ${total} peças de ${a.nome} (JPG)
    </button>`;
}

function botaoBaixar(tipo, ic, titulo, desc) {
  return `
    <button type="button" data-baixar="${tipo}"
      class="group flex items-center gap-3 rounded-xl border-2 border-slate-200 bg-white p-3 text-left transition-colors hover:border-brand-blue disabled:cursor-not-allowed disabled:opacity-50">
      <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand-deep group-hover:bg-brand-blue group-hover:text-white">${icon(ic, { size: 17 })}</span>
      <span class="min-w-0"><span class="block font-fibra text-sm font-extrabold text-brand-deep">${titulo}</span>
      <span class="block truncate text-xs text-slate-500">${desc}</span></span>
    </button>`;
}

// ------------------------------------------------------------ menu de peças
// Biblioteca de todas as peças que o Lazer pede. Nem todas entram todo mês, mas
// ficam sempre prontas. Dois grupos com regra fixa, para peça nova caber sem
// mexer no menu: programações (várias atividades numa peça, na ordem de uso) e
// atrações (uma peça por evento, em ordem alfabética).
const GRUPOS = [
  { id: 'programacao', nome: 'Programações', dica: 'Várias atividades do mês numa peça' },
  { id: 'atracao', nome: 'Atrações', dica: 'Uma peça por show, aula ou evento' },
];
const grupoDe = (a) => a.grupo || 'atracao';
const ordemNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');

/** "Impressão A4" + "Impressão A5" + "TV vertical" + "TV horizontal" -> "A4, A5 e TV". */
function formatosCurtos(a) {
  const curto = (n) => (/A4/.test(n) ? 'A4' : /A5/.test(n) ? 'A5' : /^TV/.test(n) ? 'TV' : /^Feed/.test(n) ? 'Feed' : n);
  const nomes = [...new Set(a.formatos.map((f) => curto(f.nome)))];
  const lista = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0];
  const paginas = a.formatos[0].paginas;
  return paginas > 1 ? `${lista}, ${paginas} páginas` : lista;
}

function montarAtracoes() {
  const nav = raiz.querySelector('[data-atracoes]');
  const rolagem = nav.scrollTop;
  nav.innerHTML = GRUPOS.map((g) => {
    let pecas = ATRACOES.filter((a) => grupoDe(a) === g.id);
    if (g.id === 'atracao') pecas = [...pecas].sort(ordemNome);
    if (!pecas.length) return '';
    return `
      <section aria-labelledby="grupo-${g.id}" class="lz-grupo">
        <h2 id="grupo-${g.id}" class="px-1">
          <span class="font-fibra text-sm font-extrabold text-brand-deep">${g.nome}</span>
        </h2>
        <p class="px-1 text-xs leading-snug text-slate-400">${g.dica}</p>
        <ul class="lz-pecas mt-2" role="list">
          ${pecas.map((a) => itemPeca(a)).join('')}
        </ul>
      </section>`;
  }).join('');
  // refazer o HTML zera a rolagem do menu (no desktop ele rola sozinho): mantém e
  // garante que a peça escolhida esteja à vista
  nav.scrollTop = rolagem;
  const el = nav.querySelector('[aria-current="page"]');
  if (el && nav.scrollHeight > nav.clientHeight) {
    const topo = el.getBoundingClientRect().top - nav.getBoundingClientRect().top + nav.scrollTop;
    if (topo < nav.scrollTop || topo + el.offsetHeight > nav.scrollTop + nav.clientHeight) {
      nav.scrollTop = topo - (nav.clientHeight - el.offsetHeight) / 2;
    }
  }
}

function itemPeca(a) {
  const sel = a.id === atracaoId;
  const fora = !noMes(prog, a.id);
  return `
    <li>
      <button type="button" data-atracao="${a.id}" aria-current="${sel ? 'page' : 'false'}" title="${escapeHtml(a.resumo)}"
        class="lz-peca group flex w-full items-center gap-3 rounded-xl p-1.5 pr-2 text-left transition-colors
          focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-blue
          ${sel ? 'bg-brand-light/50' : 'hover:bg-white'}">
        <img src="${miniaturas.get(a.id) || `assets/lazer/miniaturas/${a.id}.jpg`}" alt="" width="33" height="44" loading="lazy" decoding="async"
          class="h-11 w-[33px] shrink-0 rounded-md bg-slate-200 object-cover shadow-sm transition ${fora ? 'opacity-40 grayscale' : ''}
            ${sel ? 'ring-2 ring-brand-deep ring-offset-2 ring-offset-brand-light/50' : 'ring-1 ring-slate-900/10 group-hover:ring-brand-vivid'}" />
        <span class="min-w-0">
          <span class="line-clamp-2 font-fibra text-sm leading-tight ${sel ? 'font-extrabold text-brand-deep' : `font-bold ${fora ? 'text-slate-400' : 'text-slate-700'} group-hover:text-brand-deep`}">${escapeHtml(a.nome)}</span>
          <span class="mt-0.5 block truncate text-xs ${fora ? 'font-semibold text-amber-600' : sel ? 'text-brand-deep/70' : 'text-slate-400'}">${fora ? 'Fora deste mês' : formatosCurtos(a)}</span>
        </span>
      </button>
    </li>`;
}

/**
 * O nome do mês e o selo são sempre os do mês da programação. Rascunhos antigos,
 * com mês digitado, selo enviado ou selo de outro mês, voltam para os certos.
 */
function normalizarMes() {
  const oficial = programacaoPublicada(chaveDaProgramacao(prog));
  delete prog.selo; // selo enviado (versões anteriores do editor)
  prog.seloMes = oficial.seloMes;
  prog.mes = oficial.mes;
}

/** Meses que se pode editar, cada um com o seu selo. */
const mesesComSelo = () =>
  mesesDisponiveis().map((chave) => {
    const { mes, seloMes } = programacaoPublicada(chave);
    return { chave, mes, ano: chave.slice(0, 4), src: SELOS.find((s) => s.id === seloMes).src };
  });

/** Abre a programação de outro mês; a que estava aberta fica salva como está. */
function escolherMes(chave) {
  if (chave === chaveDaProgramacao(prog)) return;
  if (sincronia?.pendente()) salvar(prog); // o salvamento automático (0,4 s) pode não ter rodado
  sincronia?.parar(); // envia o que faltava deste mês
  abrirMes(chave);
  prog = carregar(chave);
  miniaturas.clear();
  montarTudo();
  iniciarSincronia();
  raiz.querySelector(`[data-mes="${chave}"]`)?.focus();
}

function montarSelo() {
  raiz.querySelector('[data-selo]').innerHTML = mesesComSelo().map((s) => {
    const sel = s.chave === chaveDaProgramacao(prog);
    return `
      <button type="button" role="radio" aria-checked="${sel}" tabindex="${sel ? 0 : -1}" data-mes="${s.chave}"
        aria-label="${s.mes} de ${s.ano}" title="${s.mes} de ${s.ano}"
        class="relative shrink-0 rounded-xl border-2 px-3 py-2 transition
          focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue
          ${sel ? 'border-brand-deep bg-brand-light/30' : 'border-transparent opacity-45 grayscale hover:border-slate-200 hover:opacity-100 hover:grayscale-0'}">
        <img src="${s.src}" alt="" class="h-11 w-auto sm:h-12" />
        ${sel ? `<span class="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-brand-deep text-white ring-2 ring-white">${icon('check', { size: 12, strokeWidth: 3 })}</span>` : ''}
      </button>`;
  }).join('');
}

function montarTudo() {
  normalizarMes();
  abertas.set(chaveDaProgramacao(prog), prog);
  montarSelo();
  montarAtracoes();
  montarFormulario();
  montarPreviaControles();
  pintarStatus();
  desenharPrevia();
  atualizarMiniaturas();
}

function trocarAtracao(id) {
  atracaoId = id;
  pagina = 0;
  montarAtracoes();
  montarFormulario();
  montarPreviaControles();
  desenharPrevia();
  // o menu é refeito: devolve o foco ao item escolhido (teclado)
  raiz.querySelector(`[data-atracao="${id}"]`)?.focus({ preventScroll: true });
  // no celular o formulário fica abaixo do menu: leva até ele
  const empilhado = !window.matchMedia('(min-width: 1024px)').matches;
  raiz.querySelector('[data-form]').scrollIntoView({ behavior: 'smooth', block: empilhado ? 'start' : 'nearest' });
}

// ------------------------------------------------------------------- passo
export function renderLazerStep(container) {
  const state = getState();
  if (state.setorId !== 'lazer') {
    goToStep('setor');
    return;
  }
  if (container.dataset.sig === 'lazer' && container.querySelector('[data-lazer-root]')) return;
  container.dataset.sig = 'lazer';
  prog = carregar(mesAberto());
  miniaturas.clear(); // podem ser do outro mês

  container.innerHTML = `
    <div data-lazer-root>
      <button type="button" data-back
        class="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-brand-blue">
        ${icon('arrowLeft', { size: 16 })} Voltar ao catálogo
      </button>

      <div class="flex flex-wrap items-end justify-between gap-4">
        <div class="min-w-0">
          <h1 class="font-fibra text-2xl font-extrabold text-brand-deep">Editar a programação de lazer</h1>
          <p class="mt-1 text-slate-500">Escolha a peça, altere as informações e baixe. A prévia mostra a peça real.</p>
          <p data-status class="mt-1 text-xs font-semibold text-slate-400"></p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" data-lote
            class="inline-flex items-center gap-1.5 rounded-lg bg-brand-blue px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-brand-deep">
            ${icon('download', { size: 14 })} Baixar várias peças
          </button>
          <button type="button" data-salvar
            class="inline-flex items-center gap-1.5 rounded-lg border-2 border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition-colors hover:border-brand-blue hover:text-brand-deep disabled:cursor-wait disabled:opacity-60">
            ${icon('save', { size: 14 })} Salvar programação
          </button>
          <button type="button" data-publicada
            class="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600">
            ${icon('undo', { size: 14 })} Voltar à programação publicada
          </button>
        </div>
      </div>

      <div class="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border-2 border-slate-200 bg-white px-4 py-3">
        <div class="min-w-0">
          <p id="rotulo-mes" class="font-fibra text-base font-extrabold text-brand-deep">Mês da programação</p>
          <p id="dica-mes" class="mt-0.5 max-w-sm text-xs leading-snug text-slate-500">Cada mês tem a sua programação. Escolha qual editar e baixar.</p>
        </div>
        <div data-selo role="radiogroup" aria-labelledby="rotulo-mes" aria-describedby="dica-mes"
          class="-m-2 flex max-w-full gap-2 overflow-x-auto p-2 sm:ml-auto"></div>
      </div>

      <div class="mt-5 grid items-start gap-6 lg:grid-cols-[224px_minmax(0,1fr)_400px] lg:gap-5">
        <nav aria-label="Peças do Lazer" data-atracoes
          class="lz-menu rounded-2xl bg-slate-100/80 p-2 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto"></nav>
        <form data-form class="min-w-0 scroll-mt-20" onsubmit="return false"></form>
        <aside class="lg:sticky lg:top-20">
          <div data-controles></div>
          <div data-previa class="mt-3 flex max-h-[62vh] justify-center overflow-hidden rounded-2xl border-2 border-slate-200 bg-slate-100 p-3
            [&>canvas]:max-h-[calc(62vh-1.5rem)] [&>canvas]:w-auto [&>canvas]:max-w-full [&>canvas]:rounded [&>canvas]:shadow-md">
            <p class="py-16 text-sm text-slate-400">Carregando a peça…</p>
          </div>
          <div data-avisos class="mt-3"></div>
          <div data-acoes-previa class="mt-3"></div>
        </aside>
      </div>
    </div>
  `;
  raiz = container.querySelector('[data-lazer-root]');

  raiz.querySelector('[data-back]').addEventListener('click', goBack);
  raiz.querySelector('[data-salvar]').addEventListener('click', salvarProgramacao);
  raiz.querySelector('[data-lote]').addEventListener('click', () =>
    abrirLoteLazer(prog, (id) => miniaturas.get(id) || `assets/lazer/miniaturas/${id}.jpg`)
  );
  raiz.querySelector('[data-publicada]').addEventListener('click', voltarPublicada);
  // Mês: clique ou setas (padrão de grupo de rádio)
  raiz.querySelector('[data-selo]').addEventListener('keydown', (e) => {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!passo) return;
    e.preventDefault();
    const meses = mesesDisponiveis();
    const i = meses.indexOf(chaveDaProgramacao(prog));
    escolherMes(meses[(i + passo + meses.length) % meses.length]);
  });

  // Edição de campos (delegada: o formulário é remontado ao trocar de atração)
  raiz.addEventListener('input', (e) => {
    const el = e.target;
    if ('noMes' in el.dataset) {
      const fora = new Set(prog.foraDoMes || []);
      if (el.checked) fora.delete(atracaoId);
      else fora.add(atracaoId);
      prog.foraDoMes = [...fora];
      montarAtracoes();
      alterou({ refazerForm: true });
      raiz.querySelector('[data-no-mes]')?.focus();
      return;
    }
    if (!el.dataset.path) return;
    const v = el.type === 'checkbox' ? el.checked : 'num' in el.dataset ? Number(el.value) : el.value;
    if (el.dataset.path.startsWith('cine.enquadramento') && !prog.cine.enquadramento) {
      prog.cine.enquadramento = { zoom: 1, cx: 0.5, cy: 0.5 };
    }
    escrever(el.dataset.path, v);
    alterou();
  });

  raiz.addEventListener('change', async (e) => {
    const tipo = e.target.dataset.upload;
    if (tipo !== 'poster' || !e.target.files[0]) return;
    try {
      prog.cine.poster = await lerImagem(e.target.files[0], { max: 1800, tipo: 'image/jpeg' });
      prog.cine.enquadramento = { zoom: 1, cx: 0.5, cy: 0.5 };
      alterou({ refazerForm: true });
    } catch {
      showToast('Não foi possível abrir esta imagem. Use um arquivo JPG ou PNG.', { type: 'error' });
    }
    e.target.value = '';
  });

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.mes) return escolherMes(b.dataset.mes);
    if (b.dataset.atracao) return trocarAtracao(b.dataset.atracao);
    if (b.dataset.ir) return trocarAtracao(b.dataset.ir);
    if (b.dataset.formato) {
      formatoPorAtracao[atracaoId] = Number(b.dataset.formato);
      montarPreviaControles();
      return desenharPrevia();
    }
    if (b.dataset.pagina) {
      pagina = Number(b.dataset.pagina);
      montarPreviaControles();
      return desenharPrevia();
    }
    if (b.dataset.dia) {
      diaInfantil = b.dataset.dia;
      return montarFormulario();
    }
    if (b.dataset.baixar) return baixarAtual(b.dataset.baixar, b);
    if ('baixarTodas' in b.dataset) return baixarTodas(b);
    const acao = b.dataset.acao;
    if (!acao) return;
    if (acao === 'poster-padrao') {
      prog.cine.poster = null;
      prog.cine.enquadramento = { zoom: 1, cx: 0.5, cy: 0.5 };
      return alterou({ refazerForm: true });
    }
    const lista = ler(b.dataset.lista);
    const i = Number(b.dataset.i);
    if (acao === 'adicionar') {
      const esquema = acharLista(b.dataset.lista);
      lista.push(esquema ? esquema.novo() : {});
    } else if (acao === 'remover') {
      lista.splice(i, 1);
    } else if (acao === 'subir' && i > 0) {
      [lista[i - 1], lista[i]] = [lista[i], lista[i - 1]];
    } else if (acao === 'descer' && i < lista.length - 1) {
      [lista[i + 1], lista[i]] = [lista[i], lista[i + 1]];
    }
    alterou({ refazerForm: true });
    if (acao === 'adicionar') {
      // leva o foco ao primeiro campo do item novo
      const campos = raiz.querySelectorAll(`[data-path^="${b.dataset.lista}.${lista.length - 1}."]`);
      campos[0]?.focus();
    }
  });

  montarTudo();
  iniciarSincronia();
}

/** Encontra o esquema da lista pelo caminho (ignora os índices numéricos). */
function acharLista(caminho) {
  const alvo = caminho.replace(/\.\d+\./g, '.').replace(/\.\d+$/, '');
  const procurar = (campos, prefixo) => {
    for (const f of campos) {
      if (f.tipo !== 'lista') continue;
      const c = prefixo ? `${prefixo}.${f.c}` : f.c;
      if (c === alvo) return f;
      const dentro = procurar(f.campos, c);
      if (dentro) return dentro;
    }
    return null;
  };
  if (/^infantil\d+\.dias\./.test(caminho)) {
    return { novo: () => ({ hora: '', atividade: '', local: '' }) };
  }
  return procurar(FORMULARIOS[atracaoId], '');
}
