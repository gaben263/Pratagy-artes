// Divulgação de Vagas (RH): o card de 1080×1350 com as vagas abertas, os
// benefícios, o e-mail para currículos e uma observação opcional.
//
// A arte veio pronta, só em JPG. O fundo limpo (assets/images/rh/vagas.png) e
// a camada da frente (vagas-frente.png, o snorkel do mascote) foram gerados por
// tools/rh-vagas-fundo.py; TODO o texto e a caixa azul são desenhados aqui, para
// a lista crescer e encolher sem refazer a arte.
//
// Layout (medido sobre a arte):
//   painel branco ............ x 97–983, até a onda verde em y ~1148
//   zona de cima (largura toda): título, subtítulo, "Vagas disponíveis" + caixa
//                              (a caixa termina antes de y 634: abaixo vêm os óculos)
//   coluna da direita ........ x 400–930, ao lado do mascote (que ocupa x < 380
//                              abaixo de y 615): benefícios, e-mail, observação
//   snorkel .................. passa por cima da caixa em x 178–220, y 575–656;
//                              por isso a camada da frente vai por último.
// Tudo em Fibra One (a fonte da marca), em pesos diferentes por hierarquia.

import { getState, setState } from '../state.js';
import { icon } from '../ui/icons.js';
import { debounce, escapeHtml } from '../utils.js';
import {
  BENEFICIOS_PADRAO,
  EMAIL_PADRAO,
  OBSERVACAO_SUGERIDA,
  LIMITES,
  estadoVagasInicial,
  itensPreenchidos,
  emailValido,
} from './vagasDados.js';

const FONTE = "'Fibra One', sans-serif";
const COR = {
  azul: '#004F9F', // brand.deep: títulos e corpo
  vivo: '#008BCE', // brand.blue: marcadores e e-mail
  caixa: '#0D4F9E', // a caixa de vagas do card original
  verde: '#8FB82A', // o verde da onda do rodapé: filete da observação
};

const TITULO = ['TEMOS NOVAS OPORTUNIDADES', 'ESPERANDO POR VOCÊ!'];
const SUBTITULO = ['Venha fazer parte de um time que transforma', 'experiências em memórias inesquecíveis!'];

// Zonas (px da arte)
const CENTRO_X = 540;
const TOPO = { y: 100, largura: 760 };
const FAIXA_VAGAS = { y0: 314, y1: 634 }; // título "Vagas" + caixa (de cima para baixo)
// Os dois títulos de seção (Vagas, Benefícios) com o mesmo corpo: mesma hierarquia.
const CORPO_SECAO = 32;
const CAIXA = { x: 160, largura: 760, raio: 26, padX: 48, padY: 26, gapColunas: 28 };
const COLUNA = { x: 400, largura: 530, y0: 664, y1: 1132 };

// ------------------------------------------------------------- utilidades

function fonte(ctx, peso, px) {
  ctx.font = `${peso} ${px}px ${FONTE}`;
}

const larguraDe = (ctx, texto) => ctx.measureText(texto).width;

/** Quebra por palavra; uma palavra maior que a largura fica sozinha na linha. */
function quebrar(ctx, texto, largura) {
  const linhas = [];
  let atual = '';
  for (const palavra of texto.split(/\s+/).filter(Boolean)) {
    const tentativa = atual ? `${atual} ${palavra}` : palavra;
    if (!atual || larguraDe(ctx, tentativa) <= largura) atual = tentativa;
    else {
      linhas.push(atual);
      atual = palavra;
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

/**
 * Duas linhas com larguras parecidas em vez de uma cheia e uma palavra
 * sozinha embaixo ("VAGAS AFIRMATIVAS PARA PESSOAS COM / DEFICIÊNCIA").
 * Só mexe quando a quebra natural deu exatamente duas linhas.
 */
function equilibrar(ctx, linhas, largura) {
  if (linhas.length !== 2) return linhas;
  const palavras = linhas.join(' ').split(' ');
  let melhor = linhas;
  let pior = Infinity;
  for (let i = 1; i < palavras.length; i++) {
    const a = palavras.slice(0, i).join(' ');
    const b = palavras.slice(i).join(' ');
    const maior = Math.max(larguraDe(ctx, a), larguraDe(ctx, b));
    if (maior <= largura && maior < pior) {
      pior = maior;
      melhor = [a, b];
    }
  }
  return melhor;
}

function retanguloArredondado(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bolinha(ctx, x, y, raio, cor) {
  ctx.beginPath();
  ctx.arc(x, y, raio, 0, Math.PI * 2);
  ctx.fillStyle = cor;
  ctx.fill();
}

// ------------------------------------------------------------- render

/** Título e subtítulo fixos. Devolve o y onde o subtítulo termina. */
function desenharTopo(ctx) {
  // O título ocupa a largura da zona de cima sem passar de 58 px.
  let corpo = 58;
  fonte(ctx, 800, corpo);
  const maior = Math.max(...TITULO.map((l) => larguraDe(ctx, l)));
  corpo = Math.min(58, Math.floor((58 * TOPO.largura) / maior));
  fonte(ctx, 800, corpo);
  ctx.fillStyle = COR.azul;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  let y = TOPO.y + corpo * 0.82;
  for (const linha of TITULO) {
    ctx.fillText(linha, CENTRO_X, y);
    y += corpo * 1.04;
  }

  fonte(ctx, 400, 28);
  y += 6;
  for (const linha of SUBTITULO) {
    ctx.fillText(linha, CENTRO_X, y);
    y += 36;
  }
  return y;
}

/**
 * "Vagas disponíveis" + caixa azul. Até 4 vagas numa coluna; de 5 a 8, duas
 * (a primeira com a metade de cima da lista). Uma vaga pode quebrar em até
 * duas linhas, com recuo sob o texto. O corpo desce de 40 até 22 px para
 * caber na largura e na faixa; se nem assim couber, a exportação é bloqueada
 * nomeando a vaga (ou a quantidade, quando o problema é a altura).
 */
function desenharVagas(ctx, vagas) {
  const itens = vagas.map((v) => v.toLocaleUpperCase('pt-BR'));
  const n = itens.length;
  const colunas = n > 4 ? 2 : 1;
  const porColuna = Math.ceil(n / colunas);
  const larguraColuna = (CAIXA.largura - 2 * CAIXA.padX - (colunas - 1) * CAIXA.gapColunas) / colunas;
  const recuo = 30; // marcador → texto
  const larguraTexto = larguraColuna - recuo;

  const tituloCorpo = CORPO_SECAO;
  const tituloAltura = tituloCorpo + 16;
  const alturaMax = FAIXA_VAGAS.y1 - FAIXA_VAGAS.y0 - tituloAltura;

  const medir = (corpo) => {
    fonte(ctx, 800, corpo);
    const linhaInterna = Math.round(corpo * 1.1);
    const entreItens = Math.round(corpo * 0.24);
    const quebrados = itens.map((t) => quebrar(ctx, t, larguraTexto));
    const larga = quebrados.findIndex((ls) => ls.length > 2 || ls.some((l) => larguraDe(ctx, l) > larguraTexto));
    const alturaColuna = (c) => {
      const da = quebrados.slice(c * porColuna, (c + 1) * porColuna);
      return da.reduce((soma, ls) => soma + ls.length * linhaInterna, 0) + Math.max(0, da.length - 1) * entreItens;
    };
    const alturaConteudo = Math.max(...Array.from({ length: colunas }, (_, c) => alturaColuna(c)));
    return { corpo, linhaInterna, entreItens, quebrados, larga, alturaCaixa: alturaConteudo + 2 * CAIXA.padY };
  };

  let m = null;
  for (let corpo = 40; corpo >= 22; corpo -= 1) {
    m = medir(corpo);
    if (m.larga === -1 && m.alturaCaixa <= alturaMax) break;
  }
  const cabe = m.larga === -1 && m.alturaCaixa <= alturaMax;

  // Ancorado em cima, logo abaixo do subtítulo: com poucas vagas, centralizar
  // deixava um vão grande entre o subtítulo e a caixa.
  const topoGrupo = FAIXA_VAGAS.y0;

  // Título da seção
  fonte(ctx, 800, tituloCorpo);
  ctx.fillStyle = COR.azul;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('VAGAS DISPONÍVEIS', CENTRO_X, topoGrupo + tituloCorpo * 0.82);

  // Placa branca atrás da caixa (o "adesivo" do card original) + a caixa
  const topoCaixa = topoGrupo + tituloAltura;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 40, 90, 0.18)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  retanguloArredondado(ctx, CAIXA.x - 4, topoCaixa - 5, CAIXA.largura + 8, m.alturaCaixa + 17, CAIXA.raio + 4);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();
  retanguloArredondado(ctx, CAIXA.x, topoCaixa, CAIXA.largura, m.alturaCaixa, CAIXA.raio);
  ctx.fillStyle = COR.caixa;
  ctx.fill();

  // Itens: coluna por coluna, de cima para baixo, centralizados na caixa
  fonte(ctx, 800, m.corpo);
  ctx.textAlign = 'left';
  for (let c = 0; c < colunas; c++) {
    const x = CAIXA.x + CAIXA.padX + c * (larguraColuna + CAIXA.gapColunas);
    let y = topoCaixa + CAIXA.padY;
    for (let i = c * porColuna; i < Math.min(n, (c + 1) * porColuna); i++) {
      const linhas = m.quebrados[i];
      const meioPrimeira = y + m.linhaInterna / 2;
      bolinha(ctx, x + 7, meioPrimeira, Math.max(4, m.corpo * 0.16), '#FFFFFF');
      ctx.fillStyle = '#FFFFFF';
      linhas.forEach((linha, k) => ctx.fillText(linha, x + recuo, meioPrimeira + k * m.linhaInterna + m.corpo * 0.35));
      y += linhas.length * m.linhaInterna + m.entreItens;
    }
  }

  if (cabe) return null;
  return m.larga !== -1
    ? `A vaga “${vagas[m.larga]}” não cabe na caixa, nem em duas linhas.`
    : `As ${n} vagas não cabem na caixa com esses nomes.`;
}

/**
 * Coluna da direita: benefícios, e-mail e observação. Tudo escala junto
 * (fator `s`, de 1 até 0,7) até caber entre a mão do mascote e a onda; o
 * bloco fica centralizado na vertical do espaço que sobra.
 */
function montarColuna(ctx, { beneficios, email, observacao }, s) {
  const blocos = [];
  const largura = COLUNA.largura;
  let altura = 0;
  const espaco = (px) => {
    if (blocos.length) altura += px * s;
  };

  if (beneficios.length) {
    const corpoTitulo = Math.round(CORPO_SECAO * s);
    blocos.push({ tipo: 'titulo', texto: 'BENEFÍCIOS', corpo: corpoTitulo, y: altura });
    altura += corpoTitulo + 14 * s;
    const corpo = Math.round(27 * s);
    const entrelinha = Math.round(corpo * 1.28);
    fonte(ctx, 700, corpo);
    for (const b of beneficios) {
      const linhas = quebrar(ctx, b, largura - 26 * s);
      blocos.push({ tipo: 'beneficio', linhas, corpo, entrelinha, y: altura });
      altura += linhas.length * entrelinha + 2 * s;
    }
  }

  if (email) {
    espaco(30);
    const corpoRotulo = Math.round(21 * s);
    blocos.push({ tipo: 'rotulo', texto: 'ENVIE SEU CURRÍCULO PARA:', corpo: corpoRotulo, y: altura });
    altura += corpoRotulo + 10 * s;
    // O e-mail nunca quebra: o corpo desce até caber numa linha.
    let corpo = Math.round(34 * s);
    fonte(ctx, 800, corpo);
    while (corpo > 18 && larguraDe(ctx, email) > largura) fonte(ctx, 800, --corpo);
    blocos.push({ tipo: 'email', texto: email, corpo, y: altura, cabe: larguraDe(ctx, email) <= largura });
    altura += corpo * 1.1;
  }

  if (observacao) {
    espaco(26);
    const corpo = Math.round(20 * s);
    const entrelinha = Math.round(corpo * 1.32);
    fonte(ctx, 700, corpo);
    const linhas = equilibrar(ctx, quebrar(ctx, observacao.toLocaleUpperCase('pt-BR'), largura - 18), largura - 18);
    blocos.push({ tipo: 'observacao', linhas, corpo, entrelinha, y: altura });
    altura += linhas.length * entrelinha;
  }
  return { blocos, altura };
}

function desenharColuna(ctx, dados) {
  const disponivel = COLUNA.y1 - COLUNA.y0;
  let s = 1;
  let coluna = montarColuna(ctx, dados, s);
  while (coluna.altura > disponivel && s > 0.7) {
    s = Math.round((s - 0.03) * 100) / 100;
    coluna = montarColuna(ctx, dados, s);
  }
  const topo = COLUNA.y0 + Math.max(0, (disponivel - coluna.altura) / 2);
  const x = COLUNA.x;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  for (const b of coluna.blocos) {
    const y = topo + b.y;
    if (b.tipo === 'titulo') {
      fonte(ctx, 800, b.corpo);
      ctx.fillStyle = COR.azul;
      ctx.fillText(b.texto, x, y + b.corpo * 0.82);
    } else if (b.tipo === 'beneficio') {
      fonte(ctx, 700, b.corpo);
      bolinha(ctx, x + 6 * s, y + b.entrelinha / 2, Math.max(3, b.corpo * 0.17), COR.vivo);
      ctx.fillStyle = COR.azul;
      b.linhas.forEach((linha, i) => ctx.fillText(linha, x + 26 * s, y + i * b.entrelinha + b.entrelinha / 2 + b.corpo * 0.35));
    } else if (b.tipo === 'rotulo') {
      fonte(ctx, 800, b.corpo);
      ctx.fillStyle = COR.azul;
      ctx.fillText(b.texto, x, y + b.corpo * 0.82);
    } else if (b.tipo === 'email') {
      fonte(ctx, 800, b.corpo);
      ctx.fillStyle = COR.vivo;
      ctx.fillText(b.texto, x, y + b.corpo * 0.85);
    } else if (b.tipo === 'observacao') {
      const altura = b.linhas.length * b.entrelinha;
      retanguloArredondado(ctx, x, y + 2, 5, altura - 4, 2.5);
      ctx.fillStyle = COR.verde;
      ctx.fill();
      fonte(ctx, 700, b.corpo);
      ctx.fillStyle = COR.azul;
      b.linhas.forEach((linha, i) => ctx.fillText(linha, x + 18, y + i * b.entrelinha + b.entrelinha / 2 + b.corpo * 0.35));
    }
  }

  const email = coluna.blocos.find((b) => b.tipo === 'email');
  if (email && !email.cabe) return `O e-mail “${email.texto}” é longo demais para a arte.`;
  if (coluna.altura > disponivel) {
    return 'Benefícios, e-mail e observação não cabem ao lado do mascote. Encurte ou tire algum benefício.';
  }
  return null;
}

/**
 * Desenha o card inteiro sobre o fundo já pintado. `frente` é a camada do
 * snorkel, desenhada por último.
 * @returns {{ fits: boolean, aviso: string|null }}
 */
export function renderVagas(ctx, formato, dadosEstado, frente) {
  const dados = dadosEstado || estadoVagasInicial();
  const vagas = itensPreenchidos(dados.lista);

  desenharTopo(ctx);
  const avisoVagas = vagas.length ? desenharVagas(ctx, vagas) : null;
  const avisoColuna = desenharColuna(ctx, {
    beneficios: itensPreenchidos(dados.beneficios),
    email: (dados.email || '').trim(),
    observacao: (dados.observacao || '').trim(),
  });
  if (frente) ctx.drawImage(frente, 0, 0, formato.largura, formato.altura);

  const aviso = avisoVagas || avisoColuna;
  return { fits: !aviso, aviso, palavraLonga: null };
}

// ------------------------------------------------------------- validação

/** O que falta para continuar: ao menos uma vaga e um e-mail válido. */
export function prontoVagas(state) {
  const dados = state.rh.vagas;
  if (!itensPreenchidos(dados?.lista).length) return { ok: false, hint: 'Escreva ao menos uma vaga para continuar.' };
  if (!(dados.email || '').trim()) return { ok: false, hint: 'Preencha o e-mail para envio de currículos.' };
  if (!emailValido(dados.email)) return { ok: false, hint: 'Confira o e-mail: ele precisa ter @ e domínio (ex: nome@pratagy.com.br).' };
  return { ok: true, hint: '' };
}

/** Linhas do resumo no passo Baixar: [rótulo, valor]. */
export function resumoVagas(dados) {
  const linhas = [];
  const vagas = itensPreenchidos(dados?.lista);
  const beneficios = itensPreenchidos(dados?.beneficios);
  linhas.push([vagas.length === 1 ? 'Vaga' : `Vagas (${vagas.length})`, vagas.join('\n')]);
  linhas.push([`Benefícios (${beneficios.length})`, beneficios.join('\n') || 'Nenhum']);
  linhas.push(['E-mail', (dados?.email || '').trim()]);
  if ((dados?.observacao || '').trim()) linhas.push(['Observação', dados.observacao.trim()]);
  return linhas;
}

// ------------------------------------------------------------- editor

const CAMPO =
  'w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-brand-deep outline-none transition-colors placeholder:font-normal placeholder:text-slate-400 focus:border-brand-blue focus:ring-2 focus:ring-brand-light';
const BOTAO_TEXTO =
  'inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-bold text-brand-blue transition-colors hover:bg-brand-light/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-blue disabled:cursor-not-allowed disabled:opacity-40';

const LISTAS = {
  lista: {
    titulo: 'Vagas disponíveis',
    ajuda: 'Uma vaga por campo. Saem em letras maiúsculas; a partir de 5 vagas a caixa azul vira duas colunas.',
    item: 'vaga',
    adicionar: 'Adicionar vaga',
    placeholder: 'Ex: Auxiliar de cozinha',
    max: LIMITES.vagas,
    caracteres: LIMITES.caracteresVaga,
  },
  beneficios: {
    titulo: 'Benefícios',
    ajuda: 'Já vêm os benefícios padrão do Grupo Pratagy. Edite, tire ou acrescente.',
    item: 'benefício',
    adicionar: 'Adicionar benefício',
    placeholder: 'Ex: Vale-transporte',
    max: LIMITES.beneficios,
    caracteres: LIMITES.caracteresBeneficio,
  },
};

// Cópia de trabalho do editor; cada mudança vai para o estado (a prévia repinta).
let dados = null;
const enviar = () => setState({ rh: { ...getState().rh, vagas: { ...dados, lista: [...dados.lista], beneficios: [...dados.beneficios] } } });
const enviarDepois = debounce(enviar, 120);

function linhaItem(chave, i, valor, total) {
  const cfg = LISTAS[chave];
  return `
    <li class="flex items-center gap-2">
      <label class="sr-only" for="vg-${chave}-${i}">${cfg.item[0].toUpperCase() + cfg.item.slice(1)} ${i + 1}</label>
      <input id="vg-${chave}-${i}" type="text" data-item="${chave}" data-i="${i}" value="${escapeHtml(valor)}"
        maxlength="${cfg.caracteres}" autocomplete="off" placeholder="${cfg.placeholder}" class="${CAMPO} min-w-0 flex-1" />
      <button type="button" data-remover="${chave}" data-i="${i}" ${chave === 'lista' && total === 1 ? 'disabled' : ''}
        aria-label="Remover ${cfg.item} ${i + 1}" title="Remover"
        class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-blue disabled:invisible">
        ${icon('trash', { size: 17 })}
      </button>
    </li>`;
}

function secaoLista(chave) {
  const cfg = LISTAS[chave];
  const extra =
    chave === 'beneficios'
      ? `<button type="button" data-padrao-beneficios class="${BOTAO_TEXTO} text-slate-500 hover:text-brand-blue">${icon('undo', { size: 15 })} Voltar aos benefícios padrão</button>`
      : '';
  return `
    <section data-secao="${chave}" aria-labelledby="vg-titulo-${chave}">
      <div class="flex items-baseline justify-between gap-3">
        <h2 id="vg-titulo-${chave}" class="font-fibra text-base font-extrabold text-brand-deep">${cfg.titulo}</h2>
        <span data-contagem="${chave}" class="text-xs font-semibold text-slate-400"></span>
      </div>
      <p class="mt-0.5 text-xs leading-snug text-slate-500">${cfg.ajuda}</p>
      <ol data-itens="${chave}" class="mt-3 space-y-2"></ol>
      <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <button type="button" data-adicionar="${chave}" class="${BOTAO_TEXTO}">${icon('plus', { size: 16 })} ${cfg.adicionar}</button>
        ${extra}
      </div>
    </section>`;
}

export function bodyVagas(state) {
  if (!state.rh.vagas) state.rh.vagas = estadoVagasInicial();
  return `
    <div data-vagas-root class="space-y-6">
      ${secaoLista('lista')}
      <div class="border-t border-slate-100"></div>
      ${secaoLista('beneficios')}
      <div class="border-t border-slate-100"></div>
      <section aria-labelledby="vg-titulo-email">
        <div class="flex items-baseline justify-between gap-3">
          <h2 id="vg-titulo-email" class="font-fibra text-base font-extrabold text-brand-deep">
            <label for="vg-email">E-mail para currículos</label>
          </h2>
          <button type="button" data-padrao-email class="${BOTAO_TEXTO} text-slate-500 hover:text-brand-blue">${icon('undo', { size: 15 })} Usar o padrão</button>
        </div>
        <input id="vg-email" type="email" inputmode="email" data-email maxlength="${LIMITES.caracteresEmail}" autocomplete="off"
          spellcheck="false" aria-describedby="vg-email-erro" class="${CAMPO} mt-2" />
        <p id="vg-email-erro" data-email-erro class="mt-1.5 hidden text-xs font-semibold text-red-600" role="alert"></p>
      </section>
      <div class="border-t border-slate-100"></div>
      <section aria-labelledby="vg-titulo-obs">
        <h2 id="vg-titulo-obs" class="font-fibra text-base font-extrabold text-brand-deep">
          <label for="vg-obs">Observação <span class="font-fibra text-sm font-semibold text-slate-400">(opcional)</span></label>
        </h2>
        <p class="mt-0.5 text-xs leading-snug text-slate-500">Sai em destaque no fim do card. Deixe em branco se não houver.</p>
        <input id="vg-obs" type="text" data-obs maxlength="${LIMITES.caracteresObservacao}" autocomplete="off"
          placeholder="Ex: ${OBSERVACAO_SUGERIDA}" class="${CAMPO} mt-2" />
        <button type="button" data-sugestao-obs class="${BOTAO_TEXTO} mt-2">
          ${icon('sparkles', { size: 15 })} Usar “${OBSERVACAO_SUGERIDA}”
        </button>
      </section>
    </div>`;
}

function pintarLista(raiz, chave, focarIndice = null) {
  const ol = raiz.querySelector(`[data-itens="${chave}"]`);
  const itens = dados[chave];
  ol.innerHTML = itens.map((v, i) => linhaItem(chave, i, v, itens.length)).join('');
  const cfg = LISTAS[chave];
  raiz.querySelector(`[data-contagem="${chave}"]`).textContent = `${itens.length} de ${cfg.max}`;
  raiz.querySelector(`[data-adicionar="${chave}"]`).disabled = itens.length >= cfg.max;
  if (focarIndice !== null) ol.querySelector(`[data-i="${focarIndice}"]`)?.focus();
}

function pintarPadroes(raiz) {
  const iguais = dados.beneficios.length === BENEFICIOS_PADRAO.length && dados.beneficios.every((b, i) => b === BENEFICIOS_PADRAO[i]);
  // Classe `hidden`, não o atributo: o `inline-flex` dos botões venceria o atributo.
  raiz.querySelector('[data-padrao-beneficios]').classList.toggle('hidden', iguais);
  raiz.querySelector('[data-padrao-email]').classList.toggle('hidden', dados.email.trim() === EMAIL_PADRAO);
  raiz.querySelector('[data-sugestao-obs]').classList.toggle('hidden', dados.observacao.trim().length > 0);
}

function adicionar(raiz, chave, depoisDe = null) {
  const lista = dados[chave];
  if (lista.length >= LISTAS[chave].max) return;
  const i = depoisDe === null ? lista.length : depoisDe + 1;
  lista.splice(i, 0, '');
  pintarLista(raiz, chave, i);
  pintarPadroes(raiz);
  enviar();
}

export function wireVagas(container) {
  const raiz = container.querySelector('[data-vagas-root]');
  const atual = getState().rh.vagas || estadoVagasInicial();
  dados = { ...atual, lista: [...atual.lista], beneficios: [...atual.beneficios] };

  pintarLista(raiz, 'lista');
  pintarLista(raiz, 'beneficios');
  const email = raiz.querySelector('[data-email]');
  const obs = raiz.querySelector('[data-obs]');
  const erroEmail = raiz.querySelector('[data-email-erro]');
  email.value = dados.email;
  obs.value = dados.observacao;
  pintarPadroes(raiz);

  raiz.addEventListener('input', (e) => {
    const alvo = e.target;
    if (alvo.dataset.item) dados[alvo.dataset.item][Number(alvo.dataset.i)] = alvo.value;
    else if (alvo === email) {
      dados.email = alvo.value;
      erroEmail.classList.add('hidden'); // o erro só volta ao sair do campo
    } else if (alvo === obs) dados.observacao = alvo.value;
    else return;
    pintarPadroes(raiz);
    enviarDepois();
  });

  // Enter num item abre o próximo logo abaixo: digitar uma lista sem tirar a mão do teclado.
  raiz.addEventListener('keydown', (e) => {
    const alvo = e.target;
    if (e.key !== 'Enter' || !alvo.dataset.item) return;
    e.preventDefault();
    adicionar(raiz, alvo.dataset.item, Number(alvo.dataset.i));
  });

  email.addEventListener('blur', () => {
    const v = email.value.trim();
    const erro = v && !emailValido(v) ? 'Confira o e-mail: falta o @ ou o domínio (ex: nome@pratagy.com.br).' : '';
    erroEmail.textContent = erro;
    erroEmail.classList.toggle('hidden', !erro);
    email.setAttribute('aria-invalid', String(Boolean(erro)));
  });

  raiz.addEventListener('click', (e) => {
    const botao = e.target.closest('button');
    if (!botao || botao.disabled) return;
    if (botao.dataset.adicionar) adicionar(raiz, botao.dataset.adicionar);
    else if (botao.dataset.remover) {
      const chave = botao.dataset.remover;
      const i = Number(botao.dataset.i);
      dados[chave].splice(i, 1);
      if (chave === 'lista' && !dados.lista.length) dados.lista.push('');
      // O foco vai para o item que tomou o lugar (ou o anterior), não se perde.
      pintarLista(raiz, chave, Math.min(i, dados[chave].length - 1));
      if (!dados[chave].length) raiz.querySelector(`[data-adicionar="${chave}"]`).focus();
      pintarPadroes(raiz);
      enviar();
    } else if ('padraoBeneficios' in botao.dataset) {
      dados.beneficios = [...BENEFICIOS_PADRAO];
      pintarLista(raiz, 'beneficios');
      pintarPadroes(raiz);
      raiz.querySelector('[data-adicionar="beneficios"]').focus();
      enviar();
    } else if ('padraoEmail' in botao.dataset) {
      dados.email = EMAIL_PADRAO;
      email.value = EMAIL_PADRAO;
      erroEmail.classList.add('hidden');
      email.removeAttribute('aria-invalid');
      pintarPadroes(raiz);
      email.focus();
      enviar();
    } else if ('sugestaoObs' in botao.dataset) {
      dados.observacao = OBSERVACAO_SUGERIDA;
      obs.value = OBSERVACAO_SUGERIDA;
      pintarPadroes(raiz);
      obs.focus();
      enviar();
    }
  });
}
