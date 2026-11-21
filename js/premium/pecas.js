// Cardápios do Premium Class (restaurante à la carte), desenhados em Canvas sobre
// os fundos oficiais (assets/premium/fundos).
//
// Medidas tiradas dos PSDs da pasta "Premium Class - Cardapio Sistema de Artes":
//   - Menu degustação: A4 deitado com dois cardápios iguais (corta ao meio).
//     Títulos Amiri Bold 70,8 px em caixa alta entre fios; pratos Amiri Italic
//     62,5 px com bolinha. Nos PSDs cada seção tinha um lugar fixo; aqui as
//     seções descem conforme o número de pratos e o espaço entre elas se
//     distribui, para caber de 1 a muitos pratos sem ajuste manual.
//   - Petisco: 15×21 cm. Título em duas linhas entre fios, "MENU" fixo no fundo,
//     pratos Amiri Italic 90 px num bloco centralizado.
//   - Cartela de bebidas: 1080×1920 (TV vertical, stories). Categorias em duas
//     colunas equilibradas; nota de rodapé no pé da coluna da direita.
//
// Texto entre parênteses ("Stella Artois (sem glúten)") sai menor, reto e em
// caixa alta, como no PSD da cartela. Texto longo quebra a linha; se ainda não
// couber, tudo encolhe junto até 75% e, abaixo disso, o download é bloqueado.

const FONTE = '"Amiri Pratagy"';
const VERDE = '#5E755A'; // texto (PSD: 94,117,90)
const SALVIA = '#6C866D'; // fios e bolinhas
const VERDE_BEBIDAS = '#687658';
const MINIMO = 0.75;

const fonte = (px, { bold = false, italic = false } = {}) => `${italic ? 'italic ' : ''}${bold ? 700 : 400} ${px}px ${FONTE}`;
const caixaAlta = (t) => (t || '').toLocaleUpperCase('pt-BR');

export function carregarFontesPremium() {
  return Promise.all([
    document.fonts.load(fonte(40)),
    document.fonts.load(fonte(40, { bold: true })),
    document.fonts.load(fonte(40, { italic: true })),
  ]);
}

// ------------------------------------------------------------------ texto
/** Palavras com estilo: o trecho entre parênteses vira uma peça só, pequena. */
function tokens(texto) {
  const out = [];
  for (const parte of String(texto || '').split(/(\([^)]*\))/)) {
    if (!parte.trim()) continue;
    if (parte.startsWith('(')) out.push({ t: caixaAlta(parte), pequeno: true });
    else for (const w of parte.split(/\s+/).filter(Boolean)) out.push({ t: w, pequeno: false });
  }
  return out;
}

const fonteItem = (px) => fonte(px, { italic: true });
const fontePequena = (px) => fonte(px * 0.5);

function largura(ctx, tk, px) {
  ctx.font = tk.pequeno ? fontePequena(px) : fonteItem(px);
  return ctx.measureText(tk.t).width;
}

/** Quebra em linhas que cabem em `maxw`. Uma palavra sozinha maior que a linha fica (o encaixe encolhe). */
function quebrar(ctx, texto, px, maxw) {
  ctx.font = fonteItem(px);
  const esp = ctx.measureText(' ').width;
  const linhas = [];
  let atual = [];
  let w = 0;
  for (const tk of tokens(texto)) {
    const lw = largura(ctx, tk, px);
    const nova = atual.length ? w + esp + lw : lw;
    if (atual.length && nova > maxw) {
      linhas.push({ tokens: atual, w });
      atual = [tk];
      w = lw;
    } else {
      atual.push(tk);
      w = nova;
    }
  }
  if (atual.length) linhas.push({ tokens: atual, w });
  return linhas;
}

function desenharLinha(ctx, linha, x, y, px, cor) {
  ctx.font = fonteItem(px);
  const esp = ctx.measureText(' ').width;
  ctx.fillStyle = cor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  let cx = x;
  for (const tk of linha.tokens) {
    ctx.font = tk.pequeno ? fontePequena(px) : fonteItem(px);
    ctx.fillText(tk.t, cx, y);
    cx += ctx.measureText(tk.t).width + esp;
  }
}

/** Título em caixa alta, Amiri Bold, encolhido para caber em `maxw`. */
function titulo(ctx, texto, px, maxw) {
  ctx.font = fonte(px, { bold: true });
  const w = ctx.measureText(caixaAlta(texto)).width;
  const k = w > maxw ? maxw / w : 1;
  return { texto: caixaAlta(texto), px: px * k, w: w * k, k };
}

function fio(ctx, x0, x1, y, espessura) {
  if (x1 - x0 < espessura * 2) return;
  ctx.strokeStyle = SALVIA;
  ctx.lineWidth = espessura;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0 + espessura / 2, y);
  ctx.lineTo(x1 - espessura / 2, y);
  ctx.stroke();
}

function bolinha(ctx, cx, cy, r, { quadrada = false } = {}) {
  ctx.fillStyle = SALVIA;
  ctx.beginPath();
  if (quadrada) ctx.roundRect(cx - r, cy - r, r * 2, r * 2, r * 0.35); // Petisco: quadradinho arredondado
  else ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Título centralizado com um fio de cada lado (pontas de fora fixas). */
function tituloComFios(ctx, t, cx, y, { x0, x1, folga, espessura, altFio, cor = VERDE }) {
  ctx.font = fonte(t.px, { bold: true });
  ctx.fillStyle = cor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(t.texto, cx, y);
  fio(ctx, x0, cx - t.w / 2 - folga, altFio, espessura);
  fio(ctx, cx + t.w / 2 + folga, x1, altFio, espessura);
}

const limpos = (lista) => (lista || []).map((s) => String(s || '').trim()).filter(Boolean);

/** Tenta encaixar de 100% para baixo; devolve o primeiro layout que cabe. */
function encaixar(montar, rel, campo) {
  for (let k = 1; k >= MINIMO - 1e-9; k -= 0.02) {
    const l = montar(k);
    if (l.cabe) {
      if (k < 0.999) rel.reducoes.push({ campo, fator: k });
      return l;
    }
  }
  rel.erros.push(`${campo}: o texto não cabe na peça. Tire alguns itens ou encurte os nomes.`);
  return montar(MINIMO);
}

// ---------------------------------------------------------- menu degustação
const META = 1754; // cada cardápio ocupa metade do A4 deitado
const DG = { cx: 877, x0: 265, x1: 1510, topo: 204, fundo: 1935, bolaX: 256, textoX: 328, titulo: 70.8, item: 62.5,
  passo: 80, linha: 76, ateItem: 128, vaoMin: 190, vaoMax: 420 };

function layoutDegustacao(ctx, d, k) {
  const secoes = (d.secoes || [])
    .map((s) => ({ titulo: s.titulo || '', itens: limpos(s.itens) }))
    .filter((s) => s.titulo.trim() || s.itens.length);
  const px = DG.item * k;
  const maxw = DG.x1 - DG.textoX;
  let total = 0;
  const blocos = secoes.map((s) => {
    const itens = s.itens.map((it) => quebrar(ctx, it, px, maxw));
    const linhasExtras = itens.reduce((n, l) => n + l.length - 1, 0);
    const altura = (s.itens.length ? DG.ateItem * k : 0) + Math.max(0, s.itens.length - 1) * DG.passo * k + linhasExtras * DG.linha * k;
    total += altura;
    return { ...s, itens, altura };
  });
  const livre = DG.fundo - DG.topo - total;
  const n = blocos.length;
  const vao = n > 1 ? Math.min(DG.vaoMax, livre / (n - 1)) : 0;
  const larga = blocos.some((b) => b.itens.some((l) => l.some((x) => x.w > maxw + 0.5)));
  return { blocos, vao, px, k, cabe: livre >= 0 && (n < 2 || vao >= DG.vaoMin * k) && !larga };
}

function desenharDegustacao(ctx, d, rel) {
  const l = encaixar((k) => layoutDegustacao(ctx, d, k), rel, 'Cardápio');
  for (const ox of [0, META]) {
    let y = DG.topo;
    for (const b of l.blocos) {
      if (b.titulo.trim()) {
        const t = titulo(ctx, b.titulo, DG.titulo * Math.max(l.k, 0.9), 1000);
        tituloComFios(ctx, t, ox + DG.cx, y, { x0: ox + DG.x0, x1: ox + DG.x1, folga: 100, espessura: 10, altFio: y - 21 });
      }
      let yi = y + DG.ateItem * l.k;
      b.itens.forEach((linhas, i) => {
        if (i) yi += DG.passo * l.k;
        bolinha(ctx, ox + DG.bolaX, yi - 11 * l.k, 9.5 * l.k);
        linhas.forEach((linha, j) => {
          if (j) yi += DG.linha * l.k;
          desenharLinha(ctx, linha, ox + DG.textoX, yi, l.px, VERDE);
        });
      });
      y += b.altura + l.vao;
    }
  }
}

// ------------------------------------------------------------------ petisco
const PT = { cx: 886, x0: 238, x1: 1544, titulo: 74.5, entreTitulo: 68, item: 90.4, passo: 124, linha: 106,
  recuo: 112, bola: 14.5, inicio: 884, inicioMin: 760, fundo: 1870, maxw: 880 };

function layoutPetisco(ctx, d, k) {
  const itens = limpos(d.itens);
  const px = PT.item * k;
  const quebrados = itens.map((it) => quebrar(ctx, it, px, PT.maxw * Math.max(k, 0.9)));
  const extras = quebrados.reduce((n, l) => n + l.length - 1, 0);
  const altura = Math.max(0, itens.length - 1) * PT.passo * k + extras * PT.linha * k;
  const inicio = Math.max(PT.inicioMin, Math.min(PT.inicio, PT.fundo - altura));
  const maior = Math.max(0, ...quebrados.flat().map((l) => l.w));
  return { itens: quebrados, px, k, inicio, maior, cabe: inicio + altura <= PT.fundo };
}

function desenharPetisco(ctx, d, rel) {
  // Título: até 3 linhas, centralizado em y=212 (meio do bloco do PSD)
  const linhasT = String(d.titulo || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 3);
  if (linhasT.length) {
    const ts = linhasT.map((t) => titulo(ctx, t, PT.titulo, 940));
    const px = Math.min(...ts.map((t) => t.px));
    if (px < PT.titulo * 0.999) rel.reducoes.push({ campo: 'Título', fator: px / PT.titulo });
    const cap = px * 0.68;
    const alto = cap + (ts.length - 1) * PT.entreTitulo;
    let y = 212 - alto / 2 + cap;
    ctx.font = fonte(px, { bold: true });
    const larg = Math.max(...ts.map((t) => ctx.measureText(t.texto).width));
    ts.forEach((t, i) => {
      ctx.font = fonte(px, { bold: true });
      ctx.fillStyle = VERDE;
      ctx.textAlign = 'center';
      ctx.fillText(t.texto, PT.cx, y + i * PT.entreTitulo);
    });
    fio(ctx, PT.x0, PT.cx - larg / 2 - 60, 216.5, 11);
    fio(ctx, PT.cx + larg / 2 + 60, PT.x1, 216.5, 11);
  }

  const l = encaixar((k) => layoutPetisco(ctx, d, k), rel, 'Pratos');
  const bloco = PT.recuo * l.k + l.maior;
  const esquerda = Math.max(240, PT.cx - bloco / 2);
  let y = l.inicio;
  l.itens.forEach((linhas, i) => {
    if (i) y += PT.passo * l.k;
    bolinha(ctx, esquerda + PT.bola * l.k, y - PT.bola * l.k, PT.bola * l.k, { quadrada: true });
    linhas.forEach((linha, j) => {
      if (j) y += PT.linha * l.k;
      desenharLinha(ctx, linha, esquerda + PT.recuo * l.k, y, l.px, VERDE);
    });
  });
}

// ------------------------------------------------------------------ bebidas
const BB = { cx: 540, x0: 155, x1: 925, tituloY: 578, titulo: 37.8, colunas: [160, 609], largCol: [425, 345], // o cartão branco vai até x=994
  topo: 694, cat: 50, item: 41.7, ateItem: 66, linha: 50, entreCat: 128, fundo: 1562, nota: 25, notaY: 1543, notaLinha: 28 };

function alturaColuna(cats, k) {
  return cats.reduce((h, c, i) => h + (i ? BB.entreCat * k : 0) + (c.linhas.length ? BB.ateItem * k + (c.linhas.length - 1) * BB.linha * k : 0), 0);
}

function layoutBebidas(ctx, d, k, notaTopo) {
  const cats = (d.categorias || [])
    .map((c) => ({ nome: c.nome || '', itens: limpos(c.itens) }))
    .filter((c) => c.nome.trim() || c.itens.length);
  const px = BB.item * k;
  const montar = (lista, col) =>
    lista.map((c) => ({ ...c, linhas: c.itens.flatMap((it) => quebrar(ctx, it, px, BB.largCol[col])) }));
  // Divide na ordem, escolhendo o corte que deixa as colunas mais parecidas.
  let melhor = null;
  const cortes = cats.length > 1 ? Array.from({ length: cats.length - 1 }, (_, i) => i + 1) : [cats.length];
  for (const corte of cortes) {
    const esq = montar(cats.slice(0, corte), 0);
    const dir = montar(cats.slice(corte), 1);
    const he = alturaColuna(esq, k);
    const hd = alturaColuna(dir, k);
    const limDir = notaTopo - 45 - BB.topo;
    const cabe = he <= BB.fundo - BB.topo && hd <= limDir;
    const pior = Math.max(he / (BB.fundo - BB.topo), hd / Math.max(1, limDir));
    if (!melhor || (cabe && !melhor.cabe) || (cabe === melhor.cabe && pior < melhor.pior)) {
      melhor = { colunas: [esq, dir], cabe, pior };
    }
  }
  const larga = melhor.colunas.some((col, i) => col.some((c) => c.linhas.some((l) => l.w > BB.largCol[i] + 0.5)));
  return { ...melhor, px, k, cabe: melhor.cabe && !larga };
}

function desenharBebidas(ctx, d, rel) {
  if (String(d.titulo || '').trim()) {
    const t = titulo(ctx, d.titulo, BB.titulo, 560);
    if (t.k < 0.999) rel.reducoes.push({ campo: 'Título', fator: t.k });
    tituloComFios(ctx, t, BB.cx, BB.tituloY, { x0: BB.x0, x1: BB.x1, folga: 30, espessura: 7, altFio: BB.tituloY - 12.5, cor: VERDE_BEBIDAS });
  }

  // Nota de rodapé: ancorada pela última linha, no pé da coluna da direita
  const nota = String(d.nota || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const notaTopo = nota.length ? BB.notaY - (nota.length - 1) * BB.notaLinha - BB.nota * 0.7 : BB.fundo + 45;
  ctx.font = fonte(BB.nota, { italic: true });
  ctx.fillStyle = VERDE_BEBIDAS;
  ctx.textAlign = 'left';
  nota.forEach((s, i) => ctx.fillText(s, BB.colunas[1] + 2, BB.notaY - (nota.length - 1 - i) * BB.notaLinha));

  const l = encaixar((k) => layoutBebidas(ctx, d, k, notaTopo), rel, 'Bebidas');
  l.colunas.forEach((col, ci) => {
    const x = BB.colunas[ci];
    let y = BB.topo;
    col.forEach((c, i) => {
      if (i) y += BB.entreCat * l.k;
      ctx.font = fonte(BB.cat * l.k, { bold: true });
      ctx.fillStyle = VERDE_BEBIDAS;
      ctx.textAlign = 'left';
      ctx.fillText(caixaAlta(c.nome), x, y);
      if (!c.linhas.length) return;
      y += BB.ateItem * l.k;
      c.linhas.forEach((linha, j) => {
        if (j) y += BB.linha * l.k;
        desenharLinha(ctx, linha, x, y, l.px, VERDE_BEBIDAS);
      });
    });
  });
}

// ------------------------------------------------------------------ peças
export const PECAS = [
  {
    id: 'degustacao',
    nome: 'Menu degustação',
    resumo: 'Entradas, pratos principais e sobremesas',
    formato: 'A4 deitado, 2 cardápios por folha',
    w: 3508, h: 2480,
    pdf: { w: 297, h: 210 },
    dica: 'A folha sai com dois cardápios iguais: imprima e corte ao meio.',
    desenhar: desenharDegustacao,
  },
  {
    id: 'petisco',
    nome: 'Petisco',
    resumo: 'Petiscos do Premium Class',
    formato: '15×21 cm',
    w: 1772, h: 2480,
    pdf: { w: 150, h: 210 },
    desenhar: desenharPetisco,
  },
  {
    id: 'bebidas',
    nome: 'Cartela de bebidas',
    resumo: 'Destilados, cervejas e outras bebidas',
    formato: 'TV vertical e stories, 1080×1920',
    w: 1080, h: 1920,
    pdf: null,
    desenhar: desenharBebidas,
  },
];

const fundos = new Map();
function fundo(id) {
  if (!fundos.has(id)) {
    fundos.set(
      id,
      new Promise((ok, erro) => {
        const img = new Image();
        img.onload = () => ok(img);
        img.onerror = () => {
          fundos.delete(id);
          erro(new Error('Não foi possível carregar o fundo do cardápio.'));
        };
        img.src = `assets/premium/fundos/${id}.jpg`;
      })
    );
  }
  return fundos.get(id);
}

/** Desenha a peça no canvas (tamanho real). Devolve { reducoes, erros }. */
export async function desenharPremium(canvas, peca, dados) {
  const [img] = await Promise.all([fundo(peca.id), carregarFontesPremium()]);
  canvas.width = peca.w;
  canvas.height = peca.h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, peca.w, peca.h);
  const rel = { reducoes: [], erros: [] };
  peca.desenhar(ctx, dados, rel);
  return rel;
}
