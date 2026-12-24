// Card de Feliz Aniversário do B2B (parceiros e agentes de viagem).
//
// Arte original: "Pratagy - Feliz Aniversario" (PSDs do card 1080×1400 e do
// story 1080×1920). As camadas foram exportadas do Photoshop, com as sombras e
// os efeitos originais, em assets/images/b2b/, e são empilhadas aqui na ordem
// do PSD:
//
//   fundo (com a moldura do polaroid de trás) → foto 2 → sombra 2 →
//   quadro (moldura da frente + ondas) → foto 1 → sombra 1 →
//   degradê (multiplicar) → textos → frente (balões, "Parabéns", "Feliz
//   Aniversário!" e a logo atual do Grupo Pratagy, com o Traíras Hotel).
//
// Editáveis: os dois textos entre "Parabéns" e "Feliz Aniversário" e as duas
// fotos. Todo o resto é fixo. As medidas saíram dos vetores do PSD, em px.
//
// LGPD: textos e fotos enviadas ficam só na memória (state.b2b).

import { janelaDaFoto } from '../rh/cardRenderer.js';

const PASTA = 'assets/images/b2b';
const FONTE = "'Fibra One', sans-serif";
const MINIMO = 0.6; // menor redução da letra antes de bloquear
const ALTURA_CAIXA = 0.757; // altura das maiúsculas da Fibra One / corpo

/** Largura / altura da janela das fotos (a mesma nos dois polaroids e formatos). */
export const ASPECTO_FOTO = 1.0157;

export const FORMATOS = [
  {
    id: 'card',
    nome: 'Card',
    medida: '1080 × 1400 px',
    largura: 1080,
    altura: 1400,
    fotos: [
      { cx: 416.77, cy: 849.97, w: 430.8, h: 424.2, graus: -3.802 },
      { cx: 770.32, cy: 886.31, w: 314.31, h: 309.42, graus: 13.19 },
    ],
    texto: {
      topo: 299,
      base: 480.5,
      largura: 736,
      mensagem: { px: 33.97, linha: 40.15 },
      agradecimento: { px: 30.1, linha: 38.35, espaco: 38.2 },
    },
  },
  {
    id: 'story',
    nome: 'Story',
    medida: '1080 × 1920 px',
    largura: 1080,
    altura: 1920,
    fotos: [
      { cx: 406.54, cy: 1059.78, w: 459.95, h: 452.84, graus: -3.802 },
      { cx: 784.04, cy: 1098.57, w: 335.62, h: 330.3, graus: 13.188 },
    ],
    texto: {
      topo: 404,
      base: 632,
      largura: 862,
      mensagem: { px: 39.78, linha: 47.02 },
      agradecimento: { px: 35.26, linha: 44.89, espaco: 60 },
    },
  },
];

export const TEXTOS_PADRAO = {
  mensagem: 'Hoje é o seu dia e desejamos que ele seja\nAll Inclusive de alegrias, sorrisos e momentos\ninesquecíveis!',
  agradecimento: 'Obrigado por fazer parte da nossa história\ne por espalhar felicidade em cada venda.',
};

export const estadoInicial = () => ({ ...TEXTOS_PADRAO, fotos: [null, null], formatoId: 'card' });

export const getFormatoB2B = (id) => FORMATOS.find((f) => f.id === id) || FORMATOS[0];

// ---------------------------------------------------------------- imagens
const imagens = new Map();
function imagem(nome) {
  if (!imagens.has(nome)) {
    imagens.set(
      nome,
      new Promise((ok, erro) => {
        const img = new Image();
        img.onload = () => ok(img);
        img.onerror = () => {
          imagens.delete(nome);
          erro(new Error('Não foi possível carregar a arte. Confira a internet e recarregue a página.'));
        };
        img.src = `${PASTA}/${nome}`;
      })
    );
  }
  return imagens.get(nome);
}

/** As duas fotos originais da arte, no formato { img, zoom, cx, cy }. */
export async function fotosOriginais() {
  const imgs = await Promise.all([imagem('foto1.jpg'), imagem('foto2.jpg')]);
  return imgs.map((img) => ({ img, zoom: 1, cx: 0.5, cy: 0.5 }));
}

const LADO_MAXIMO = 2400;

/** Lê o arquivo da pessoa e reduz fotos enormes, para arrastar sem travar. */
export async function lerFoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const escala = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth, img.naturalHeight));
    const tela = document.createElement('canvas');
    tela.width = Math.max(1, Math.round(img.naturalWidth * escala));
    tela.height = Math.max(1, Math.round(img.naturalHeight * escala));
    const ctx = tela.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, tela.width, tela.height);
    return { img: tela, zoom: 1, cx: 0.5, cy: 0.5 };
  } catch {
    throw new Error('Não foi possível abrir esta foto. Envie um arquivo JPG ou PNG.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ------------------------------------------------------------------ texto
function quebrar(ctx, texto, maxw) {
  const linhas = [];
  for (const par of String(texto || '').split('\n')) {
    let atual = '';
    for (const palavra of par.split(/\s+/).filter(Boolean)) {
      const tenta = atual ? `${atual} ${palavra}` : palavra;
      if (atual && ctx.measureText(tenta).width > maxw) {
        linhas.push(atual);
        atual = palavra;
      } else atual = tenta;
    }
    if (atual) linhas.push(atual);
  }
  return linhas;
}

function preparar(ctx, texto, estilo, peso, tracking, fator, maxw) {
  const px = estilo.px * fator;
  const fonte = `${peso} ${px}px ${FONTE}`;
  const espacamento = `${tracking * px}px`;
  ctx.font = fonte;
  ctx.letterSpacing = espacamento;
  const linhas = quebrar(ctx, texto, maxw).map((t) => ({ t, w: ctx.measureText(t).width }));
  return { px, fonte, espacamento, linhas, lh: estilo.linha * fator, maior: Math.max(0, ...linhas.map((l) => l.w)) };
}

/**
 * Como na arte: linhas quase cheias são justificadas pela mais longa, e a
 * última (ou uma linha curta) fica centralizada.
 */
function desenharBloco(ctx, bloco, centro, y0) {
  ctx.font = bloco.fonte;
  ctx.letterSpacing = bloco.espacamento;
  bloco.linhas.forEach((l, i) => {
    const vaos = l.t.split(' ').length - 1;
    const justifica = i < bloco.linhas.length - 1 && vaos > 0 && l.w >= bloco.maior * 0.84;
    ctx.wordSpacing = justifica ? `${(bloco.maior - l.w) / vaos}px` : '0px';
    ctx.fillText(l.t, centro - (justifica ? bloco.maior : l.w) / 2, y0 + i * bloco.lh);
  });
  ctx.wordSpacing = '0px';
  ctx.letterSpacing = '0px';
}

/** @returns {{ fator: number, cabe: boolean }} */
function desenharTextos(ctx, formato, dados) {
  const z = formato.texto;
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  let ultimo = null;
  for (let passo = 0; passo <= 20; passo++) {
    const fator = 1 - passo * 0.02;
    if (fator < MINIMO - 1e-9) break;
    const a = preparar(ctx, dados.mensagem, z.mensagem, 700, -0.032, fator, z.largura);
    const b = preparar(ctx, dados.agradecimento, z.agradecimento, 400, -0.027, fator, z.largura);
    const na = a.linhas.length;
    const nb = b.linhas.length;
    if (!na && !nb) {
      ctx.letterSpacing = '0px';
      return { fator: 1, cabe: true };
    }
    const cap = (na ? a.px : b.px) * ALTURA_CAIXA;
    const altura =
      cap + Math.max(0, na - 1) * a.lh + (na && nb ? z.agradecimento.espaco * fator : 0) + Math.max(0, nb - 1) * b.lh;
    const area = z.base - z.topo;
    const cabe = altura <= area + 1 && Math.max(a.maior, b.maior) <= z.largura;
    // texto menor que o original fica no meio do espaço
    const y = z.topo + Math.max(0, (area - altura) / 2) + cap;
    ultimo = { a, b, y, fator, cabe, espaco: z.agradecimento.espaco * fator };
    if (cabe) break;
  }
  const { a, b, y, fator, cabe, espaco } = ultimo;
  desenharBloco(ctx, a, formato.largura / 2, y);
  desenharBloco(ctx, b, formato.largura / 2, a.linhas.length ? y + (a.linhas.length - 1) * a.lh + espaco : y);
  return { fator, cabe };
}

// ------------------------------------------------------------------ fotos
function desenharFoto(ctx, foto, lugar) {
  const j = janelaDaFoto(foto, ASPECTO_FOTO);
  // 0,6 px além da janela: cobre o serrilhado da borda do PSD
  const w = lugar.w + 1.2;
  const h = lugar.h + 1.2;
  ctx.save();
  ctx.translate(lugar.cx, lugar.cy);
  ctx.rotate((lugar.graus * Math.PI) / 180);
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 14.5);
  ctx.clip();
  ctx.drawImage(foto.img, j.x, j.y, j.w, j.h, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/** Qual foto (0 ou 1) está no ponto da arte, ou -1. A da frente ganha. */
export function fotoNoPonto(formato, x, y) {
  return formato.fotos.findIndex((l) => {
    const r = (-l.graus * Math.PI) / 180;
    const dx = x - l.cx;
    const dy = y - l.cy;
    return (
      Math.abs(dx * Math.cos(r) - dy * Math.sin(r)) <= l.w / 2 && Math.abs(dx * Math.sin(r) + dy * Math.cos(r)) <= l.h / 2
    );
  });
}

/**
 * Move o enquadramento. dx/dy em frações da janela da foto (1 = a largura ou a
 * altura inteira). A foto nunca descobre a borda.
 */
export function moverFoto(foto, dx, dy) {
  const largura = foto.img.naturalWidth || foto.img.width;
  const altura = foto.img.naturalHeight || foto.img.height;
  const j = janelaDaFoto(foto, ASPECTO_FOTO);
  foto.cx = (j.x + j.w / 2 - dx * j.w) / largura;
  foto.cy = (j.y + j.h / 2 - dy * j.h) / altura;
  const k = janelaDaFoto(foto, ASPECTO_FOTO);
  foto.cx = (k.x + k.w / 2) / largura;
  foto.cy = (k.y + k.h / 2) / altura;
}

// ---------------------------------------------------------------- desenho
/**
 * Desenha a arte inteira. `dados.fotos[i]` nulo usa a foto original.
 * As camadas são todas carregadas antes de tocar no canvas: dali em diante o
 * desenho é síncrono e duas chamadas seguidas nunca se misturam.
 */
export async function desenharAniversario(canvas, formatoId, dados) {
  const formato = getFormatoB2B(formatoId);
  const camada = (nome) => imagem(`${formato.id}-${nome}`);
  const [fundo, quadro, sombra1, sombra2, degrade, frente, originais] = await Promise.all([
    camada('fundo.jpg'),
    camada('quadro.webp'),
    camada('sombra1.webp'),
    camada('sombra2.webp'),
    camada('degrade.webp'),
    camada('frente.webp'),
    fotosOriginais(),
    document.fonts.load(`700 34px ${FONTE}`),
    document.fonts.load(`400 30px ${FONTE}`),
  ]);
  if (canvas.width !== formato.largura) canvas.width = formato.largura;
  if (canvas.height !== formato.altura) canvas.height = formato.altura;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.drawImage(fundo, 0, 0);
  desenharFoto(ctx, dados.fotos[1] || originais[1], formato.fotos[1]);
  ctx.drawImage(sombra2, 0, 0);
  ctx.drawImage(quadro, 0, 0);
  desenharFoto(ctx, dados.fotos[0] || originais[0], formato.fotos[0]);
  ctx.drawImage(sombra1, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(degrade, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  const rel = desenharTextos(ctx, formato, dados);
  ctx.drawImage(frente, 0, 0);
  return rel;
}
