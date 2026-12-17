// Placa de avaliação do Google e do Tripadvisor (A&B, folha A4).
//
// Arte original: "Placa de Avaliação Trip e Google" (dez/2026), um cartão de
// 5×9 cm com marcas de corte. A pedido do A&B ela sai em A4, uma folha por
// plataforma, com o mesmo desenho:
//
//   A folha é o cartão ampliado 3,3 vezes (90 mm × 3,3 = 297 mm), então a
//   altura bate e todas as proporções verticais do original se mantêm. Os
//   45 mm a mais de largura viram margem: a faixa azul e a onda vão de ponta a
//   ponta e os textos podem ter linhas mais longas antes de encolher.
//
// O que vem do PDF original, renderizado já no tamanho do A4 (300 DPI):
// a caixa branca com o QR code de cada plataforma (lidos de volta depois da
// conversão: bit.ly/4f2Nb1n e bit.ly/49x8iYz) e o ícone do Google e do
// Tripadvisor (assets/ab/avaliacao). A faixa azul e a onda verde são
// redesenhadas em vetor com as mesmas curvas do PDF; o logo é o atual do Grupo
// Pratagy, com o Traíras Hotel.
//
// Textos editáveis, em Fibra One como no original:
//   - título: UltraBold, sempre em caixa alta;
//   - mensagem: Regular; *entre asteriscos* sai em negrito, como o "QR code".
// Texto longo quebra a linha; se ainda não couber no espaço (entre a onda e o
// QR, entre o QR e o ícone), tudo encolhe junto até 60% e, abaixo disso, o
// download é bloqueado.

export const DPI = 300;
export const PAGINA_MM = { w: 210, h: 297 };
export const PAGINA = { w: 2480, h: 3508 };

export const PLATAFORMAS = [
  { id: 'google', nome: 'Google', qr: 'assets/ab/avaliacao/qr-google.png', icone: 'assets/ab/avaliacao/icone-google.png' },
  {
    id: 'tripadvisor',
    nome: 'Tripadvisor',
    qr: 'assets/ab/avaliacao/qr-tripadvisor.png',
    icone: 'assets/ab/avaliacao/icone-tripadvisor.png',
  },
];

export const PADRAO = {
  titulo: 'Obrigado\npela visita!',
  mensagem: 'Acesse o *QR code* e deixe sua avaliação.',
};

const AZUL = '#0A5CA6';
const VERDE = '#8BC63F';
const CINZA = '#E9EAE9';
const FONTE = '"Fibra One"';
const MINIMO = 0.6;

const MM = DPI / 25.4; // px por mm
const CX = PAGINA.w / 2;
/** Posição no cartão original (pt do PDF, a partir do topo do cartão) → px do A4. */
const ESCALA = 3.3;
const doCartao = (pt) => pt * (25.4 / 72) * ESCALA * MM;

// Onda: no PDF, meio período de 18,645 pt; a borda de cima vai de 61,63 a
// 67,85 pt do topo do cartão e a de baixo de 65,48 a 71,7 pt.
const ONDA = {
  meio: doCartao(18.645),
  cimaCrista: doCartao(61.63),
  cimaVale: doCartao(67.85),
  baixoCrista: doCartao(65.48),
  baixoVale: doCartao(71.7),
};

const LOGO = { src: 'assets/ab/avaliacao/logo-grupo.png', largura: 128 * MM, centroY: 36.5 * MM };
const QR = { y: doCartao(116.27), lado: doCartao(74.67) };
const ICONE = { y: doCartao(226), lado: doCartao(24) };

// Zonas livres (y) e o centro que o texto ocupa no original.
const TITULO = {
  px: 174,
  linha: 175,
  peso: 750,
  topo: ONDA.baixoVale + 5.5 * MM,
  base: QR.y - 5 * MM,
  centro: 110.9 * MM,
  largura: 170 * MM,
  espaco: 0,
};
const MENSAGEM = {
  px: 131,
  linha: 165,
  topo: QR.y + QR.lado + 5 * MM,
  base: ICONE.y - 1 * MM,
  centro: 244 * MM,
  largura: 160 * MM,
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
  rel.erros.push('O título não cabe na folha. Escreva menos palavras.');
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
  rel.erros.push('A mensagem não cabe na folha. Escreva menos palavras.');
  rel.campos.push('mensagem');
}

// --------------------------------------------------------------- desenho
/** Faixa azul e onda verde de ponta a ponta, com uma crista no meio da folha. */
function desenharOnda(ctx) {
  const { meio } = ONDA;
  let x0 = CX;
  while (x0 > 0) x0 -= 2 * meio;
  // borda (crista → vale → crista…) de x0 até passar da folha
  const borda = (crista, vale, ida = true) => {
    const pts = [];
    for (let x = x0, emCrista = true; x < PAGINA.w + 2 * meio; x += meio, emCrista = !emCrista) pts.push([x, emCrista ? crista : vale]);
    if (!ida) pts.reverse();
    return pts;
  };
  const curva = (pts, inicio) => {
    if (inicio) ctx.lineTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) {
      const [xa, ya] = pts[i - 1];
      const [xb, yb] = pts[i];
      const mx = (xa + xb) / 2;
      ctx.bezierCurveTo(mx, ya, mx, yb, xb, yb);
    }
  };
  const cima = borda(ONDA.cimaCrista, ONDA.cimaVale);
  const fim = cima[cima.length - 1][0];

  ctx.fillStyle = AZUL;
  ctx.beginPath();
  ctx.moveTo(x0, 0);
  curva(cima, true);
  ctx.lineTo(fim, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = VERDE;
  ctx.beginPath();
  ctx.moveTo(...cima[0]);
  curva(cima, false);
  const baixo = borda(ONDA.baixoCrista, ONDA.baixoVale, false);
  curva(baixo, true);
  ctx.closePath();
  ctx.fill();
}

/**
 * Desenha a folha A4 de uma plataforma.
 * @returns {Promise<{reducoes: {campo: string, fator: number}[], erros: string[], campos: string[]}>}
 */
export async function desenharAvaliacao(canvas, plataformaId, dados) {
  const plat = PLATAFORMAS.find((p) => p.id === plataformaId) || PLATAFORMAS[0];
  const [logo, qr, icone] = await Promise.all([imagem(LOGO.src), imagem(plat.qr), imagem(plat.icone), carregarFontesAvaliacao()]);
  canvas.width = PAGINA.w;
  canvas.height = PAGINA.h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = CINZA;
  ctx.fillRect(0, 0, PAGINA.w, PAGINA.h);
  desenharOnda(ctx);

  const lh = (LOGO.largura * logo.naturalHeight) / logo.naturalWidth;
  ctx.drawImage(logo, CX - LOGO.largura / 2, LOGO.centroY - lh / 2, LOGO.largura, lh);
  ctx.drawImage(qr, CX - QR.lado / 2, QR.y, QR.lado, QR.lado);
  ctx.drawImage(icone, CX - ICONE.lado / 2, ICONE.y, ICONE.lado, (ICONE.lado * icone.naturalHeight) / icone.naturalWidth);

  const rel = { reducoes: [], erros: [], campos: [] }; // campos: os que não couberam
  desenharTitulo(ctx, dados.titulo, rel);
  desenharMensagem(ctx, dados.mensagem, rel);
  return rel;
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
