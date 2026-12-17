// Programações de Natal e Réveillon (dezembro de 2026): a agenda de vários dias
// numa peça só, um cartão por dia.
//
// As medidas vêm dos PSDs "Programação de Natal / Ano Novo" do Marketing (camada
// "Group 3", os blocos dos dias; textos em Fibra One, tracking -40). Os fundos sem
// os blocos estão em assets/lazer/fundos/<tema>-<formato>.jpg e, no Natal A4/A5, as
// estrelas e os presentes que ficam NA FRENTE dos cartões vão num PNG à parte
// (assets/lazer/icones/natal-<formato>-frente.png, desenhado por último).
//
// Um layout só: os blocos são desenhados no sistema de coordenadas do A4 (origem
// no canto do "Group 3") e cada formato aplica a escala e a posição em que o
// Marketing colocou esse mesmo grupo. A5, TV vertical e TV horizontal são o bloco
// do A4 em escala uniforme (medido: 0,70 / 0,52 / 0,39 no Natal).
//
// Encaixe: com o conteúdo original o bloco ocupa a altura do grupo. Com menos
// atividades ele fica centralizado nessa faixa; com mais, tudo encolhe junto
// (corpos e espaços verticais, nunca as colunas) e a redução vai para o relatório.

import { texto, medir, cap, maiusculas as M } from './kit.js';

// Medidas em px do A4, relativas ao canto do grupo de blocos.
export const TEMAS = {
  natal: {
    largura: 1852,
    altura: 2453,
    // um dia vermelho, o seguinte verde (rótulo, e o texto do cartão na mesma família)
    cores: [
      { aba: '#C41C13', hora: '#A8221A', atividade: '#A8221A', local: '#A8221A', pesoAtividade: 'regular' },
      { aba: '#006130', hora: '#226136', atividade: '#226136', local: '#226136', pesoAtividade: 'regular' },
    ],
    aba: { altura: 97, raio: 60, padL: 49, padR: 49, base: 25, corpo: 52.6 },
    cartao: { x0: 0, x1: 1852, raios: [0, 95, 95, 70], fundo: '#F3F3F3', colunas: '#E6E6E6', colHora: 356, colLocal: 1447 },
    sobreposicao: 22, // o rótulo do dia seguinte cobre a base do cartão anterior
    padY: 50,
    passo: 80, // uma linha de atividade
    entrelinha: 48.5, // cada linha a mais da mesma atividade
    icone: { x: 56, w: 60 },
    xHora: 143,
    xAtividade: 404,
    xLocal: 1490,
    // a atividade mais longa da peça aprovada passa um pouco da coluna do local
    limiteAtividade: 1475,
    corpo: 47.8,
    corpoLocal: 64,
  },
  reveillon: {
    largura: 1965,
    altura: 2390,
    // dourado nos dias ímpares, petróleo nos pares; o dourado é claro sobre o cinza,
    // por isso a atividade dele vai em SemiBold (como na peça aprovada)
    cores: [
      { aba: '#C09A5A', hora: '#AF9358', atividade: '#AF9358', local: '#AF9358', pesoAtividade: 'semibold' },
      { aba: '#35676C', hora: '#527074', atividade: '#5E7C80', local: '#567478', pesoAtividade: 'regular' },
    ],
    aba: { altura: 105, raio: 68, padL: 80, padR: 40, base: 22, corpo: 55.8 },
    cartao: { x0: 1, x1: 1965, raios: [90, 90, 90, 90], fundo: '#F0F0F0' },
    sobreposicao: 20,
    padY: 50,
    passo: 105,
    entrelinha: 52,
    icone: { x: 60, w: 66 },
    xHora: 151,
    xAtividade: 430,
    xLocal: 1584,
    limiteAtividade: 1560,
    corpo: 50.7,
    corpoLocal: 68,
  },
};

const TRACK = -40;
const PS = { track: TRACK, ps: true };

// ------------------------------------------------------------------ textos
/**
 * "Abertura do Verão com *DJ Prestígio* / *Chegada do verão*" ->
 * [[{t, negrito:false}, {t:'DJ Prestígio', negrito:true}], [{t:'Chegada do verão', negrito:true}]]
 * Asterisco marca negrito (como no WhatsApp); " / " quebra a linha.
 */
export function partesAtividade(t) {
  return (t || '')
    .split(/\s+\/\s+/)
    .map((linha) =>
      linha
        .split('*')
        .map((parte, i) => ({ t: parte, negrito: i % 2 === 1 }))
        .filter((p) => p.t)
    )
    .filter((l) => l.length);
}

const pesoDe = (p, cor) => (p.negrito ? 'bold' : cor.pesoAtividade);

function larguraLinha(ctx, partes, cor, f) {
  return partes.reduce((s, p) => s + medir(ctx, p.t, pesoDe(p, cor), f, TRACK, true), 0);
}

function linhaPartes(ctx, x, base, partes, cor, f) {
  let cx = x;
  for (const p of partes) cx += texto(ctx, cx, base, p.t, pesoDe(p, cor), f, cor.atividade, PS);
}

/** "Varanda do restaurante" -> ["Varanda do", "restaurante"]: o corte que deixa as duas linhas mais parecidas. */
function emDuas(ctx, t, f) {
  const p = t.split(/\s+/);
  let melhor = null;
  for (let i = 1; i < p.length; i++) {
    const l = [p.slice(0, i).join(' '), p.slice(i).join(' ')];
    const w = Math.max(...l.map((x) => medir(ctx, x, 'heavy', f, TRACK, true)));
    if (!melhor || w < melhor.w) melhor = { l, w };
  }
  return melhor;
}

/**
 * Local: no corpo cheio quando cabe ("Praia"). Nome longo encolhe numa linha até
 * metade do corpo ("Gram. Multicultural" na peça aprovada); abaixo disso, se tiver
 * mais de uma palavra, quebra em duas linhas equilibradas ("Varanda do /
 * restaurante"), a 72% do corpo.
 */
function planoLocal(ctx, t, tema, q) {
  const f0 = tema.corpoLocal * q;
  const maxw = tema.cartao.x1 - tema.xLocal - 30;
  if (!t) return { linhas: [], f: f0 };
  const w = medir(ctx, t, 'heavy', f0, TRACK, true);
  const uma = w <= maxw ? f0 : (f0 * maxw) / w;
  if (uma >= f0 * 0.5 || !/\s/.test(t)) return { linhas: [t], f: uma, fator: uma / f0 };
  const f2 = f0 * 0.72;
  const d = emDuas(ctx, t, f2);
  const duas = d.w <= maxw ? f2 : (f2 * maxw) / d.w;
  return duas > uma ? { linhas: d.l, f: duas, fator: duas / f0 } : { linhas: [t], f: uma, fator: uma / f0 };
}

// ----------------------------------------------------------------- formas
/** Relógio do PSD: círculo com 4 marcações internas e os dois ponteiros. */
function relogio(ctx, cx, cy, d, cor) {
  const r = d / 2;
  const e = d * 0.1;
  ctx.save();
  ctx.strokeStyle = cor;
  ctx.lineWidth = e;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r - e / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.beginPath();
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    ctx.moveTo(cx + dx * (r - e), cy + dy * (r - e));
    ctx.lineTo(cx + dx * (r - e * 2.1), cy + dy * (r - e * 2.1));
  }
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.52);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + r * 0.36, cy + r * 0.22);
  ctx.stroke();
  ctx.restore();
}

function caminho(ctx, x0, y0, x1, y1, raios) {
  ctx.beginPath();
  ctx.roundRect(x0, y0, x1 - x0, y1 - y0, raios);
}

// ----------------------------------------------------------------- layout
function rotulo(dia) {
  const nome = M(dia.dia || '');
  const data = M((dia.data || '').trim());
  return { forte: data ? `${nome}  |  ` : nome, leve: data };
}

/** Mede tudo no aperto `q` (1 = medidas do PSD). */
function medirDias(ctx, tema, dias, q) {
  const f = tema.corpo * q;
  const maxAt = tema.limiteAtividade - tema.xAtividade;
  const reducoes = [];
  const blocos = dias.map((d) => {
    const cor = tema.cores[0]; // só para medir: os pesos das duas cores dão larguras próximas
    const linhas = (d.itens || []).filter((i) => (i.hora || '').trim() || (i.atividade || '').trim()).map((i) => {
      const partes = partesAtividade(i.atividade);
      const larg = Math.max(0, ...partes.map((l) => larguraLinha(ctx, l, cor, f)));
      const fa = larg > maxAt ? (f * maxAt) / larg : f;
      if (fa < f) reducoes.push({ campo: 'Atividade', texto: i.atividade, fator: fa / f });
      const loc = planoLocal(ctx, (i.local || '').trim(), tema, q);
      // o local encolhe de propósito quando é longo: só conta quando fica menor
      // que 70% da letra das atividades (aí o motor bloqueia o download)
      const relAtividade = loc.f / f;
      if (relAtividade < 0.7) reducoes.push({ campo: 'Local', texto: i.local, fator: relAtividade });
      const nLinhas = Math.max(1, partes.length, loc.linhas.length);
      return { i, partes, fa, loc, h: (tema.passo + (nLinhas - 1) * tema.entrelinha) * q };
    });
    const corpo = linhas.reduce((s, l) => s + l.h, 0);
    return { d, linhas, h: Math.max(corpo, tema.passo * q) + 2 * tema.padY * q };
  });
  const total =
    blocos.reduce((s, b) => s + tema.aba.altura * q + b.h, 0) - Math.max(0, blocos.length - 1) * tema.sobreposicao * q;
  return { blocos, total, reducoes };
}

/**
 * Desenha os dias na área do grupo (coordenadas do A4, já transformadas).
 * Devolve o aperto usado (1 = tamanho da peça aprovada).
 */
export function desenharDias(ctx, tema, dias, rel) {
  let q = 1;
  let m = medirDias(ctx, tema, dias, q);
  if (m.total > tema.altura) {
    // as medidas encolhem quase em proporção: dois passos acertam
    for (let k = 0; k < 3 && m.total > tema.altura; k++) {
      q *= tema.altura / m.total;
      m = medirDias(ctx, tema, dias, q);
    }
    rel.reducoes.push({ campo: 'Quantidade de atividades', texto: '', fator: q });
  }
  rel.reducoes.push(...m.reducoes);

  const { aba, cartao: c } = tema;
  let y = (tema.altura - m.total) / 2;
  m.blocos.forEach((b, n) => {
    const cor = tema.cores[n % tema.cores.length];
    const topoCartao = y + aba.altura * q;

    // rótulo do dia: aba arredondada em cima, que continua por baixo do cartão
    const { forte, leve } = rotulo(b.d);
    const fr = aba.corpo * q;
    const wr = medir(ctx, forte, 'heavy', fr, TRACK, true) + medir(ctx, leve, 'ultralight', fr, TRACK, true);
    ctx.save();
    ctx.fillStyle = cor.aba;
    caminho(ctx, c.x0, y, c.x0 + aba.padL + wr + aba.padR, topoCartao + 120 * q, [aba.raio * q, aba.raio * q, 0, 0]);
    ctx.fill();
    ctx.restore();
    const bl = topoCartao - aba.base * q;
    const xl = c.x0 + aba.padL;
    const w1 = texto(ctx, xl, bl, forte, 'heavy', fr, '#FFFFFF', PS);
    texto(ctx, xl + w1, bl, leve, 'ultralight', fr, '#FFFFFF', PS);

    // cartão (no Natal com as colunas de horário e local num cinza mais fechado)
    const base = topoCartao + b.h;
    const raios = c.raios.map((r) => r * q);
    ctx.save();
    caminho(ctx, c.x0, topoCartao, c.x1, base, raios);
    ctx.fillStyle = c.fundo;
    ctx.fill();
    if (c.colunas) {
      ctx.clip();
      ctx.fillStyle = c.colunas;
      ctx.fillRect(c.x0, topoCartao, c.colHora, b.h);
      ctx.fillRect(c.colLocal, topoCartao, c.x1 - c.colLocal, b.h);
    }
    ctx.restore();

    // atividades: horário, atividade e local centrados na altura da linha
    const f = tema.corpo * q;
    const capH = cap(ctx, 'heavy', f);
    const corpo = b.linhas.reduce((s, l) => s + l.h, 0);
    let yl = topoCartao + (b.h - corpo) / 2;
    for (const l of b.linhas) {
      const cy = yl + l.h / 2;
      if ((l.i.hora || '').trim()) {
        relogio(ctx, c.x0 + tema.icone.x + (tema.icone.w * q) / 2, cy, tema.icone.w * q, cor.hora);
        texto(ctx, c.x0 + tema.xHora, cy + capH / 2, l.i.hora.trim(), 'heavy', f, cor.hora, PS);
      }
      const ent = tema.entrelinha * q;
      const capA = cap(ctx, 'regular', l.fa);
      const b0 = cy - ((l.partes.length - 1) * ent) / 2 + capA / 2;
      l.partes.forEach((partes, k) => linhaPartes(ctx, c.x0 + tema.xAtividade, b0 + k * ent, partes, cor, l.fa));
      if (l.loc.linhas.length) {
        const entL = l.loc.f * 1.0;
        const capL = cap(ctx, 'heavy', l.loc.f);
        const bL = cy - ((l.loc.linhas.length - 1) * entL) / 2 + capL / 2;
        l.loc.linhas.forEach((t, k) => texto(ctx, c.x0 + tema.xLocal, bL + k * entL, t, 'heavy', l.loc.f, cor.local, PS));
      }
      yl += l.h;
    }
    y = base - tema.sobreposicao * q;
  });
  return q;
}

/**
 * Peça de um formato: `grupo` é o retângulo [x0, y0, x1] em que o Marketing
 * colocou os blocos neste formato (a altura sai da escala).
 */
export function festiva(temaId, chave, grupo) {
  const tema = TEMAS[temaId];
  return (ctx, d, R, rel) => {
    const [gx0, gy0, gx1] = grupo;
    const k = (gx1 - gx0) / tema.largura;
    ctx.save();
    ctx.translate(gx0, gy0);
    ctx.scale(k, k);
    const dias = (d[chave]?.dias || []).filter((x) => (x.itens || []).length);
    if (!dias.length) rel.erros.push('Adicione pelo menos um dia com uma atividade.');
    desenharDias(ctx, tema, dias, rel);
    ctx.restore();
  };
}
