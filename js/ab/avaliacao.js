// Cartão de avaliação do Google e do Tripadvisor (A&B, 5×9 cm).
//
// Arte original: "Placa de Avaliação Trip e Google" (dez/2026), um PDF de duas
// páginas com marcas de corte, cada uma com o cartão de 50×90 mm no meio de uma
// página de 73,3×113,3 mm. Os fundos (assets/ab/avaliacao) são essas páginas a
// 600 DPI sem os textos e sem o logo antigo do grupo; o QR code, a onda e o
// ícone de cada plataforma ficam como estavam. Os dois QR codes foram lidos de
// volta depois da conversão: bit.ly/4f2Nb1n (Google) e bit.ly/49x8iYz
// (Tripadvisor).
//
// Por cima vão o logo atual do Grupo Pratagy (com o Traíras Hotel) e os dois
// textos editáveis, em Fibra One como no original:
//   - título: UltraBold, sempre em caixa alta, 105,5 px com entrelinha de 106 px;
//   - mensagem: Regular 79,5 px, entrelinha de 100 px; *entre asteriscos* sai em
//     negrito, como o "QR code" do original.
// Medidas em pixels da página a 600 DPI, tiradas do PDF.
//
// Texto longo quebra a linha; se ainda não couber no espaço (entre a onda e o
// QR, entre o QR e o ícone), tudo encolhe junto até 60% e, abaixo disso, o
// download é bloqueado.

export const DPI = 600;
export const PAGINA_MM = { w: 73.283, h: 113.283 }; // igual ao PDF original
export const PAGINA = { w: 1732, h: 2676 };
export const CARTAO = { x: 275, y: 275, w: 1181, h: 2126 }; // 50×90 mm, dentro das marcas de corte

export const PLATAFORMAS = [
  {
    id: 'google',
    nome: 'Google',
    fundo: 'assets/ab/avaliacao/fundo-google.png',
  },
  {
    id: 'tripadvisor',
    nome: 'Tripadvisor',
    fundo: 'assets/ab/avaliacao/fundo-tripadvisor.png',
  },
];

export const PADRAO = {
  titulo: 'Obrigado\npela visita!',
  mensagem: 'Acesse o *QR code* e deixe sua avaliação.',
};

const AZUL = '#0A5CA6';
const FONTE = '"Fibra One"';
const MINIMO = 0.6;
const CX = CARTAO.x + CARTAO.w / 2;

const LOGO = {
  src: 'assets/ab/avaliacao/logo-grupo.png',
  largura: 800,
  centroY: 546,
};

// Zonas livres (y) e o centro que o texto ocupa no original.
const TITULO = {
  px: 105.5,
  linha: 106,
  peso: 750,
  topo: 905,
  base: 1212,
  centro: 1068,
  largura: 940,
  espaco: 0,
};
const MENSAGEM = {
  px: 79.5,
  linha: 100,
  topo: 1900,
  base: 2150,
  centro: 2021,
  largura: 900,
};
const ALTURA_CAIXA = 0.757; // altura das maiúsculas da Fibra One / corpo
const DESCENDENTE = 0.22;

const imagens = new Map();
function imagem(src) {
  if (!imagens.has(src)) {
    imagens.set(
      src,
      new Promise((ok, erro) => {
        const img = new Image();
        img.onload = () => ok(img);
        img.onerror = () => {
          imagens.delete(src);
          erro(new Error(`Não foi possível carregar ${src}.`));
        };
        img.src = src;
      })
    );
  }
  return imagens.get(src);
}

export function carregarFontesAvaliacao() {
  return Promise.all([
    document.fonts.load(`750 40px ${FONTE}`),
    document.fonts.load(`400 40px ${FONTE}`),
    document.fonts.load(`700 40px ${FONTE}`),
  ]);
}

// ------------------------------------------------------------------ texto
/**
 * "Acesse o *QR code* e" → parágrafos de palavras com o peso de cada pedaço.
 * O negrito pode atravessar uma quebra de linha.
 */
function paragrafos(texto) {
  let t = String(texto || '');
  // asterisco sem par não deixa o resto inteiro em negrito
  if ((t.match(/\*/g) || []).length % 2) t = t.replace(/\*(?=[^*]*$)/, '');
  let negrito = false;
  return t.split('\n').map((par) => {
    const out = [];
    for (const w of par.split(/\s+/).filter(Boolean)) {
      const partes = [];
      let buf = '';
      for (const ch of w) {
        if (ch !== '*') {
          buf += ch;
          continue;
        }
        if (buf) partes.push({ t: buf, negrito });
        buf = '';
        negrito = !negrito;
      }
      if (buf) partes.push({ t: buf, negrito });
      if (partes.length) out.push({ partes });
    }
    return out;
  });
}

const fonteMsg = (px, negrito) => `${negrito ? 700 : 400} ${px}px ${FONTE}`;

function larguraPalavra(ctx, w, px) {
  return w.partes.reduce((s, p) => {
    ctx.font = fonteMsg(px, p.negrito);
    return s + ctx.measureText(p.t).width;
  }, 0);
}

function quebrarMensagem(ctx, texto, px, maxw) {
  ctx.font = fonteMsg(px, false);
  const esp = ctx.measureText(' ').width;
  const linhas = [];
  for (const ws of paragrafos(texto)) {
    let linha = [];
    let w = 0;
    for (const p of ws) {
      const lw = larguraPalavra(ctx, p, px);
      if (linha.length && w + esp + lw > maxw) {
        linhas.push({ palavras: linha, w });
        linha = [];
        w = 0;
      }
      w += (linha.length ? esp : 0) + lw;
      linha.push(p);
    }
    if (linha.length) linhas.push({ palavras: linha, w });
  }
  return { linhas, esp };
}

/** Quebra o título nas linhas que a pessoa escreveu e, se precisar, entre palavras. */
function quebrarTitulo(ctx, texto, px, maxw = TITULO.largura) {
  ctx.font = `${TITULO.peso} ${px}px ${FONTE}`;
  ctx.letterSpacing = `${TITULO.espaco * px}px`;
  const medir = (t) => ctx.measureText(t).width;
  const linhas = [];
  for (const par of String(texto || '')
    .toLocaleUpperCase('pt-BR')
    .split('\n')) {
    const ws = par.split(/\s+/).filter(Boolean);
    let atual = '';
    for (const w of ws) {
      const tenta = atual ? `${atual} ${w}` : w;
      if (atual && medir(tenta) > maxw) {
        linhas.push(atual);
        atual = w;
      } else atual = tenta;
    }
    if (atual) linhas.push(atual);
  }
  const maior = Math.max(0, ...linhas.map(medir));
  ctx.letterSpacing = '0px';
  return { linhas, maior };
}

/**
 * Mesmo número de linhas, na menor largura possível: as linhas ficam parecidas
 * em vez de uma palavra sozinha embaixo ("Avalie a gente no / Google").
 */
function equilibrar(quebrar, maxw) {
  const base = quebrar(maxw);
  const n = base.linhas.length;
  if (n < 2) return base;
  let lo = 0;
  let hi = maxw;
  while (hi - lo > 2) {
    const meio = (lo + hi) / 2;
    if (quebrar(meio).linhas.length === n) hi = meio;
    else lo = meio;
  }
  return quebrar(hi);
}

/** Topo da primeira maiúscula: centraliza o bloco onde estava o original, sem sair da zona. */
function topoDoBloco(zona, altura) {
  let topo = zona.centro - altura / 2;
  topo = Math.max(zona.topo, Math.min(topo, zona.base - altura));
  return topo;
}

function desenharTitulo(ctx, texto, rel) {
  if (!String(texto || '').trim()) return;
  for (let f = 1; f >= MINIMO - 1e-9; f -= 0.02) {
    const px = TITULO.px * f;
    const lh = TITULO.linha * f;
    const { linhas, maior } = equilibrar((w) => quebrarTitulo(ctx, texto, px, w), TITULO.largura);
    const cap = px * ALTURA_CAIXA;
    const altura = cap + (linhas.length - 1) * lh;
    if (maior > TITULO.largura || altura > TITULO.base - TITULO.topo) continue;
    if (f < 0.999) rel.reducoes.push({ campo: 'título', fator: f });
    const topo = topoDoBloco(TITULO, altura);
    ctx.font = `${TITULO.peso} ${px}px ${FONTE}`;
    ctx.letterSpacing = `${TITULO.espaco * px}px`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = AZUL;
    // o espaçamento negativo também entra depois da última letra: compensa
    linhas.forEach((l, i) => ctx.fillText(l, CX - (TITULO.espaco * px) / 2, topo + cap + i * lh));
    ctx.letterSpacing = '0px';
    return;
  }
  rel.erros.push('O título não cabe no cartão. Escreva menos palavras.');
  rel.campos.push('titulo');
}

function desenharMensagem(ctx, texto, rel) {
  if (!String(texto || '').trim()) return;
  for (let f = 1; f >= MINIMO - 1e-9; f -= 0.02) {
    const px = MENSAGEM.px * f;
    const lh = MENSAGEM.linha * f;
    const { linhas, esp } = equilibrar((w) => quebrarMensagem(ctx, texto, px, w), MENSAGEM.largura);
    const cap = px * ALTURA_CAIXA;
    const altura = cap + (linhas.length - 1) * lh + px * DESCENDENTE;
    const maior = Math.max(0, ...linhas.map((l) => l.w));
    if (maior > MENSAGEM.largura || altura > MENSAGEM.base - MENSAGEM.topo) continue;
    if (f < 0.999) rel.reducoes.push({ campo: 'mensagem', fator: f });
    // centraliza pelas maiúsculas, como o original; a descendente só limita a base
    const topo = topoDoBloco({ ...MENSAGEM, base: MENSAGEM.base - px * DESCENDENTE }, cap + (linhas.length - 1) * lh);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = AZUL;
    linhas.forEach((l, i) => {
      let x = CX - l.w / 2;
      const y = topo + cap + i * lh;
      l.palavras.forEach((p, j) => {
        if (j) x += esp;
        for (const parte of p.partes) {
          ctx.font = fonteMsg(px, parte.negrito);
          ctx.fillText(parte.t, x, y);
          x += ctx.measureText(parte.t).width;
        }
      });
    });
    return;
  }
  rel.erros.push('A mensagem não cabe no cartão. Escreva menos palavras.');
  rel.campos.push('mensagem');
}

// --------------------------------------------------------------- desenho
/**
 * Desenha a página inteira (cartão + marcas de corte) de uma plataforma.
 * @returns {Promise<{reducoes: {campo: string, fator: number}[], erros: string[]}>}
 */
export async function desenharAvaliacao(canvas, plataformaId, dados) {
  const plat = PLATAFORMAS.find((p) => p.id === plataformaId) || PLATAFORMAS[0];
  const [fundo, logo] = await Promise.all([imagem(plat.fundo), imagem(LOGO.src), carregarFontesAvaliacao()]);
  canvas.width = PAGINA.w;
  canvas.height = PAGINA.h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(fundo, 0, 0, PAGINA.w, PAGINA.h);

  const lh = (LOGO.largura * logo.naturalHeight) / logo.naturalWidth;
  ctx.drawImage(logo, CX - LOGO.largura / 2, LOGO.centroY - lh / 2, LOGO.largura, lh);

  const rel = { reducoes: [], erros: [], campos: [] }; // campos: os que não couberam
  desenharTitulo(ctx, dados.titulo, rel);
  desenharMensagem(ctx, dados.mensagem, rel);
  return rel;
}

/** Só o cartão, sem as marcas de corte (para PNG e miniaturas). */
export function recortarCartao(pagina) {
  const c = document.createElement('canvas');
  c.width = CARTAO.w;
  c.height = CARTAO.h;
  c.getContext('2d').drawImage(pagina, CARTAO.x, CARTAO.y, CARTAO.w, CARTAO.h, 0, 0, CARTAO.w, CARTAO.h);
  return c;
}

// ------------------------------------------------------------ folha A4
// A4 deitado com 10 cartões (5 × 2) encostados, para cortar com régua ou
// guilhotina: 6 cortes verticais e 3 horizontais servem a todos. Em pé caberiam
// 12 (4 × 3), mas sobrariam só 5 mm de margem lateral, e as marcas dos cortes
// horizontais cairiam na faixa que a maioria das impressoras não imprime.
// Deitado, as margens são de 23,5 mm e 15 mm.
//
// Cada cartão entra como imagem a 600 DPI (a mesma imagem reaproveitada nas 10
// posições, então o arquivo não fica 10 vezes maior) e as marcas de corte são
// linhas vetoriais. Com os dois cartões marcados sai uma página de cada: dá
// para imprimir só a frente ou frente e verso (a grade é centralizada, então o
// verso cai no lugar).
export const FOLHA = { w: 297, h: 210, colunas: 5, linhas: 2, cartaoW: 50, cartaoH: 90 };
export const CARTOES_POR_FOLHA = FOLHA.colunas * FOLHA.linhas;

/**
 * Monta o PDF da folha A4: uma página por plataforma, com 10 cartões iguais.
 * @param {object} dados        título e mensagem
 * @param {string[]} plataformas ids, na ordem das páginas
 */
export async function pdfFolhaA4(dados, plataformas) {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const gw = FOLHA.colunas * FOLHA.cartaoW;
  const gh = FOLHA.linhas * FOLHA.cartaoH;
  const x0 = (FOLHA.w - gw) / 2;
  const y0 = (FOLHA.h - gh) / 2;
  const pagina = document.createElement('canvas');

  for (const [i, id] of plataformas.entries()) {
    const rel = await desenharAvaliacao(pagina, id, dados);
    if (rel.erros.length) throw new Error(rel.erros[0]);
    if (i) pdf.addPage('a4', 'landscape');
    const img = recortarCartao(pagina).toDataURL('image/jpeg', 0.95);
    for (let l = 0; l < FOLHA.linhas; l++) {
      for (let c = 0; c < FOLHA.colunas; c++) {
        pdf.addImage(img, 'JPEG', x0 + c * FOLHA.cartaoW, y0 + l * FOLHA.cartaoH, FOLHA.cartaoW, FOLHA.cartaoH, `cartao-${id}`, 'FAST');
      }
    }
    marcasDeCorte(pdf, x0, y0, gw, gh);
  }
  return pdf;
}

/** Marcas fora da grade, na direção de cada linha de corte, com 2 mm de folga. */
function marcasDeCorte(pdf, x0, y0, gw, gh) {
  const folga = 2;
  const comp = 6;
  pdf.setDrawColor(0);
  pdf.setLineWidth(0.15);
  for (let c = 0; c <= FOLHA.colunas; c++) {
    const x = x0 + c * FOLHA.cartaoW;
    pdf.line(x, y0 - folga - comp, x, y0 - folga);
    pdf.line(x, y0 + gh + folga, x, y0 + gh + folga + comp);
  }
  for (let l = 0; l <= FOLHA.linhas; l++) {
    const y = y0 + l * FOLHA.cartaoH;
    pdf.line(x0 - folga - comp, y, x0 - folga, y);
    pdf.line(x0 + gw + folga, y, x0 + gw + folga + comp, y);
  }
}

// ---------------------------------------------------------------- rascunho
const CHAVE = 'pratagy-ab-avaliacao';

export function carregarAvaliacao() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
    if (salvo && typeof salvo.titulo === 'string' && typeof salvo.mensagem === 'string') return salvo;
  } catch {
    // rascunho ilegível: volta ao padrão
  }
  return { ...PADRAO };
}

export function salvarAvaliacao(dados) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ titulo: dados.titulo, mensagem: dados.mensagem }));
    return true;
  } catch {
    return false;
  }
}
