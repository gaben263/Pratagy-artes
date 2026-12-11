// Placa de porta das salas administrativas (Placas Gerais): 36,5 × 12,5 cm.
//
// MODELO
// Medido no PDF do Illustrator (Placas Portas Salas ADM / VISUALIZAÇÃO):
// página de 1034,65 × 354,33 pt = 365 × 125 mm, sem sangria e sem marcas de
// corte (MediaBox = TrimBox = BleedBox). O arquivo gerado segue o mesmo
// tamanho, sem margem extra.
//
// O fundo (assets/images/placas/porta-salas.png) é o próprio PDF renderizado em
// 300 DPI com o texto removido. O retângulo de fundo do .ai começa a 1,9 mm da
// borda esquerda; essa faixa foi preenchida com a mesma cor do fundo (#FAFBFD).
//
// TEXTO
// "DIRETORIA" no original: Fibra One UltraBold 101,8 pt, #0F69A3, sem tracking
// (só o kerning da fonte), centralizado em x = 221,6 mm, com o centro das
// maiúsculas em y = 57,6 mm. Esses dois eixos são mantidos para qualquer nome.
//
// ÁREA DO TEXTO (margem de escrita)
// Na horizontal, de 110 mm (10 mm de respiro depois dos círculos do logo, que
// terminam em 99,8 mm) até 333,2 mm: simétrica em torno do eixo de 221,6 mm,
// como o texto original. Na vertical, até 88 mm (as ondas começam em 95,2 mm:
// 7 mm de respiro) e, espelhado em torno do centro das maiúsculas, a partir de
// 27,3 mm. O texto nunca cresce além do corpo original; nome longo quebra em
// mais linhas ou diminui até caber. Não há trava: o aviso de texto pequeno não
// impede o download.

export const PLACA = {
  id: 'porta-salas',
  nome: 'Placa de porta',
  formato: '36,5 × 12,5 cm',
  imagem: 'assets/images/placas/porta-salas.png',
  largura: 4311,
  altura: 1476,
  mmLargura: 365,
  mmAltura: 125,
};

const PX_MM = 300 / 25.4;
const mm = (v) => v * PX_MM;

const COR = '#0F69A3';
const FONTE = "'Fibra One', sans-serif";
const PESO = 750; // Fibra One UltraBold (css/fonts.css)
const CORPO_MAX = (101.8 / 72) * 300; // 424 px a 300 DPI
const CAP = 0.73; // altura das maiúsculas da UltraBold (OS/2 sCapHeight = 730/1000)
const ENTRELINHA = 1.04; // de linha de base a linha de base, em corpos

export const AREA_MM = { esquerda: 110, direita: 333.2, topo: 27.3, base: 88 };
const EIXO_X = mm(221.62);
const EIXO_Y = mm(57.63); // centro das maiúsculas
const AREA = {
  x: mm(AREA_MM.esquerda),
  y: mm(AREA_MM.topo),
  w: mm(AREA_MM.direita - AREA_MM.esquerda),
  h: mm(AREA_MM.base - AREA_MM.topo),
};

/** Abaixo disso a placa ainda baixa, mas avisamos que o nome ficou pequeno. */
export const LIMITE_AVISO = 0.5;
const MAX_LINHAS = 4;

let fundoP = null;
let fonteP = null;

function carregarFundo() {
  if (!fundoP) {
    fundoP = new Promise((ok, erro) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => {
        fundoP = null;
        erro(new Error('Não foi possível carregar o modelo da placa. Verifique a internet e tente de novo.'));
      };
      img.src = PLACA.imagem;
    });
  }
  return fundoP;
}

export function prepararPlaca() {
  if (!fonteP) fonteP = document.fonts.load(`${PESO} 100px ${FONTE}`).catch(() => null);
  return Promise.all([carregarFundo(), fonteP]);
}

/** Texto como sai na placa. */
export const textoNaPlaca = (texto, maiusculas) => {
  const limpo = String(texto || '').replace(/\s+/g, ' ').trim();
  return maiusculas ? limpo.toLocaleUpperCase('pt-BR') : limpo;
};

/** Junta as partes com espaço, menos depois de uma barra ("Padaria/" + "Confeitaria"). */
const juntar = (partes) => partes.reduce((acc, t) => (acc && !acc.endsWith('/') ? `${acc} ${t}` : acc + t), '');

/**
 * Melhor divisão das palavras em `k` linhas: a que deixa a linha mais larga o
 * mais estreita possível (as palavras nunca são partidas). Poucas palavras por
 * placa, então a busca exaustiva por programação dinâmica é instantânea.
 */
function dividir(palavras, k, largura) {
  const n = palavras.length;
  const larg = (i, j) => largura(juntar(palavras.slice(i, j)));
  // melhor[j][l] = { max, corte } para as j primeiras palavras em l linhas
  const melhor = Array.from({ length: n + 1 }, () => Array(k + 1).fill(null));
  melhor[0][0] = { max: 0, corte: -1 };
  for (let l = 1; l <= k; l++) {
    for (let j = l; j <= n; j++) {
      for (let i = l - 1; i < j; i++) {
        const ant = melhor[i][l - 1];
        if (!ant) continue;
        const max = Math.max(ant.max, larg(i, j));
        if (!melhor[j][l] || max < melhor[j][l].max) melhor[j][l] = { max, corte: i };
      }
    }
  }
  const linhas = [];
  for (let j = n, l = k; l > 0; l--) {
    const { corte } = melhor[j][l];
    linhas.unshift(juntar(palavras.slice(corte, j)));
    j = corte;
  }
  return { linhas, max: melhor[n][k].max };
}

/**
 * Encaixa o texto na área: escolhe o número de linhas que permite o maior corpo
 * (empate: menos linhas) e devolve as linhas, o corpo e a proporção do corpo
 * original (1 = mesmo tamanho do "DIRETORIA" do modelo).
 */
function encaixar(ctx, texto) {
  // A barra é um ponto de quebra permitido: "Presidência/Jurídico" pode virar duas linhas.
  const palavras = texto.split(' ').filter(Boolean).flatMap((p) => p.split(/(?<=\/)(?=.)/));
  const fonte = (c) => `${PESO} ${c}px ${FONTE}`;
  ctx.font = fonte(CORPO_MAX);
  const largura = (t) => ctx.measureText(t).width;

  let escolha = null;
  for (let k = 1; k <= Math.min(MAX_LINHAS, palavras.length); k++) {
    const { linhas, max } = dividir(palavras, k, largura);
    const pelaLargura = CORPO_MAX * (AREA.w / max);
    // altura das maiúsculas de cima a de baixo, mais folga para acento e cedilha
    const pelaAltura = AREA.h / (CAP + (k - 1) * ENTRELINHA + 0.3);
    const corpo = Math.min(CORPO_MAX, pelaLargura, pelaAltura);
    if (!escolha || corpo > escolha.corpo * 1.02) escolha = { linhas, corpo };
  }

  // Confere com a medida real dos glifos (acentos em cima, cedilha embaixo) e
  // reduz o que faltar.
  for (let i = 0; i < 40; i++) {
    const r = posicionar(ctx, escolha.linhas, escolha.corpo);
    const cabe = r.topo >= AREA.y - 0.5 && r.base <= AREA.y + AREA.h + 0.5 && r.larguraMax <= AREA.w + 0.5;
    if (cabe) return { ...escolha, ...r };
    escolha.corpo *= 0.97;
  }
  return { ...escolha, ...posicionar(ctx, escolha.linhas, escolha.corpo) };
}

/** Linhas de base centradas no eixo das maiúsculas e o retângulo real ocupado. */
function posicionar(ctx, linhas, corpo) {
  ctx.font = `${PESO} ${corpo}px ${FONTE}`;
  const passo = corpo * ENTRELINHA;
  const bloco = corpo * CAP + passo * (linhas.length - 1);
  const primeira = EIXO_Y - bloco / 2 + corpo * CAP;
  const bases = linhas.map((_, i) => primeira + i * passo);
  let topo = Infinity;
  let base = -Infinity;
  let larguraMax = 0;
  linhas.forEach((l, i) => {
    const m = ctx.measureText(l);
    topo = Math.min(topo, bases[i] - m.actualBoundingBoxAscent);
    base = Math.max(base, bases[i] + m.actualBoundingBoxDescent);
    larguraMax = Math.max(larguraMax, m.width);
  });
  return { bases, topo, base, larguraMax };
}

/**
 * Desenha a placa no canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {{ texto: string, maiusculas?: boolean }} placa
 * @param {{ escala?: number, rascunho?: string }} [opcoes]  escala 1 = 300 DPI;
 *   `rascunho` é desenhado esmaecido quando não há texto (só na prévia).
 * @returns {Promise<{ vazio: boolean, proporcao: number, linhas: string[] }>}
 */
export async function desenharPlaca(canvas, { texto, maiusculas = true }, { escala = 1, rascunho = '' } = {}) {
  const [fundo] = await prepararPlaca();
  const w = Math.round(PLACA.largura * escala);
  const h = Math.round(PLACA.altura * escala);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#FAFBFD';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(fundo, 0, 0, w, h);
  ctx.setTransform(escala, 0, 0, escala, 0, 0);

  const final = textoNaPlaca(texto, maiusculas);
  const desenhar = final || textoNaPlaca(rascunho, true);
  if (!desenhar) return { vazio: true, proporcao: 1, linhas: [] };

  ctx.fontKerning = 'normal';
  const r = encaixar(ctx, desenhar);
  ctx.font = `${PESO} ${r.corpo}px ${FONTE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COR;
  ctx.globalAlpha = final ? 1 : 0.22;
  r.linhas.forEach((l, i) => ctx.fillText(l, EIXO_X, r.bases[i]));
  ctx.globalAlpha = 1;

  return { vazio: !final, proporcao: r.corpo / CORPO_MAX, linhas: r.linhas };
}

/** Canvas da placa em tamanho real (300 DPI), para exportar. */
export async function placaEmTamanhoReal(placa) {
  const c = document.createElement('canvas');
  await desenharPlaca(c, placa);
  return c;
}

/**
 * PDF com uma placa por página, cada página com 365 × 125 mm (o tamanho do
 * arquivo do Illustrator, sem margem nem sangria).
 */
export async function pdfDasPlacas(placas) {
  const { jsPDF } = window.jspdf;
  const { mmLargura: W, mmAltura: H } = PLACA;
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [W, H], compress: true });
  for (let i = 0; i < placas.length; i++) {
    if (i > 0) pdf.addPage([W, H], 'landscape');
    const c = await placaEmTamanhoReal(placas[i]);
    pdf.addImage(c.toDataURL('image/png'), 'PNG', 0, 0, W, H, undefined, 'FAST');
    c.width = c.height = 0; // libera a memória antes da próxima
  }
  return pdf;
}
