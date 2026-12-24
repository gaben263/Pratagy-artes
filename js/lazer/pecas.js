// Modelos das peças de Esportes e Lazer, desenhados em Canvas sobre os fundos
// oficiais sem texto (assets/lazer/fundos/). As medidas vêm das camadas dos PSDs
// do Marketing e do gerador que produziu as peças de novembro; cada atração tem
// uma função de desenho só, parametrizada pelas medidas de cada formato.
//
// Contrato de cada formato:
//   { id, nome, w, h, uso: 'impressao' | 'tela', paginas?, icones: [...],
//     desenhar(ctx, d, R, rel, pagina) }
// `d` é a programação inteira (dados.js), `R` traz as imagens já carregadas
// (R.fundo, R.ic[nome], R.selo, R.poster) e `rel` acumula os textos que precisaram
// encolher para caber.

import { MEDIDAS } from './medidas.js';
import { festiva } from './festivas.js';
import {
  COR, texto, medir, cap, caber, linhaMista, caixa, icone, cobrir,
  rotuloDatas, todaTodo, maiusculas as M,
} from './kit.js';

const SAMBA = '#3F2E35';
const NORDESTE = '#712E10';
const ROSA = '#D60B52';
const FAIXA_MUSICA = '#01509F';
const INFANTIL = '#004F9F';

// --------------------------------------------------------------------- selos
// Selos "<Mês> no Pratagy", das peças que o levam (Programação Completa e Infantil):
// cada mês da programação usa o seu. `ondas` é o canto de cima
// à esquerda das passagens no tratamento da Programação Completa, em fração da
// largura e da altura do selo: fica sobre as ondas, que mudam de lugar entre meses.
// Para um mês novo: PNG recortado rente ao desenho em assets/lazer/icones/ + uma linha aqui.
// `mes` é o nome do mês nas peças. `poster`: filme do mês no Cine Pratagy, usado
// enquanto ninguém envia outro pelo editor.
export const SELOS = [
  { id: 'novembro', mes: 'Novembro', nome: 'Novembro no Pratagy', src: 'assets/lazer/icones/selo-novembro.png', ondas: [61 / 652, 182 / 307], poster: 'assets/lazer/icones/poster-dezembro.jpg' },
  { id: 'dezembro', mes: 'Dezembro', nome: 'Dezembro no Pratagy', src: 'assets/lazer/icones/selo-dezembro.png', ondas: [0.0551, 0.6182], poster: 'assets/lazer/icones/poster-dezembro.jpg' },
  { id: 'janeiro', mes: 'Janeiro', nome: 'Janeiro no Pratagy', src: 'assets/lazer/icones/selo-janeiro.png', ondas: [0.1091, 0.519], poster: 'assets/lazer/icones/poster-janeiro.jpg' },
];
export const SELO_PADRAO = 'novembro';

/** Selo cadastrado para o mês digitado ("dezembro", "DEZEMBRO " ...), ou null. */
export function seloDoMes(mes) {
  const n = semAcento(mes);
  return SELOS.find((s) => semAcento(s.mes) === n) || null;
}

/** Selo do mês escolhido. */
export function seloDe(d) {
  return SELOS.find((s) => s.id === (d.seloMes || SELO_PADRAO)) || SELOS[0];
}

// --------------------------------------------------------------------- comum
/** Selo do mês + passagens sobre as ondas (tratamento do Banner MyGuest de novembro). */
function selo(ctx, R, cx, top, w) {
  const s = R.selo;
  const h = (w * s.naturalHeight) / s.naturalWidth;
  ctx.drawImage(s, cx - w / 2, top, w, h);
  const p = R.ic.passagens;
  const iw = (w * 124) / 652;
  const [fx, fy] = R.seloInfo.ondas;
  ctx.drawImage(p, cx - w / 2 + w * fx, top + h * fy, iw, (iw * p.naturalHeight) / p.naturalWidth);
}

/**
 * Selo no tratamento da Programação Infantil de dezembro: passagens atrás, à
 * direita; logo Pratagy na frente, embaixo à esquerda; as duas com a sombra do
 * PSD (preto 25%, 10 px para baixo, tamanho 8). Caixas [x0, y0, x1, y1] das
 * camadas do PSD; o selo ocupa a largura da sua caixa, centrado na altura.
 */
function seloInfantil(ctx, R, { selo: [sx0, sy0, sx1, sy1], passagens, logo }) {
  const comSombra = (img, [x0, y0, x1, y1]) => {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
    ctx.shadowOffsetY = 10;
    ctx.shadowBlur = 8;
    ctx.drawImage(img, x0, y0, x1 - x0, y1 - y0);
    ctx.restore();
  };
  comSombra(R.ic.infPassagens, passagens);
  const s = R.selo;
  const w = sx1 - sx0;
  const h = (w * s.naturalHeight) / s.naturalWidth;
  ctx.drawImage(s, sx0, (sy0 + sy1) / 2 - h / 2, w, h);
  comSombra(R.ic.infLogo, logo);
}

/** Linha de ícones + textos centrada em cx; ícones centrados na altura das maiúsculas. */
function linhaIcones(ctx, cx, capMid, itens, size, cor, gi, gg, { key = 'bold', track = -40, rel, campo, ps = false } = {}) {
  let larg = itens.map(([ic, t]) => ic.naturalWidth + gi + medir(ctx, t, key, size, track, ps));
  let total = larg.reduce((a, b) => a + b, 0) + gg * (itens.length - 1);
  const maxw = ctx.canvas.width * 0.9;
  if (total > maxw) {
    const k = maxw / total;
    rel?.reducoes.push({ campo, texto: itens.map((i) => i[1]).join(' · '), fator: k });
    size *= k;
    larg = itens.map(([ic, t]) => ic.naturalWidth + gi + medir(ctx, t, key, size, track, ps));
    total = larg.reduce((a, b) => a + b, 0) + gg * (itens.length - 1);
  }
  let x = cx - total / 2;
  const base = capMid + cap(ctx, key, size) / 2;
  itens.forEach(([ic, t], i) => {
    ctx.drawImage(ic, x, capMid - ic.naturalHeight / 2);
    texto(ctx, x + ic.naturalWidth + gi, base, t, key, size, cor, { track, ps });
    x += larg[i] + gg;
  });
}

const centroY = (bb) => (bb[1] + bb[3]) / 2;

// ------------------------------------------------------------ Shows Teatrais
/** "TRIBUTO A MICHAEL JACKSON" -> ["TRIBUTO", "A MICHAEL JACKSON"]: 1ª linha curta, de impacto. */
function partirTitulo(t) {
  const p = t.split(/\s+/);
  if (p.length < 2) return [t, ''];
  const corte = p.length <= 3 ? 1 : Math.max(1, Math.floor(p.length / 3));
  return [p.slice(0, corte).join(' '), p.slice(corte).join(' ')];
}

function teatral(c) {
  return (ctx, d, R, rel) => {
    const linhas = d.teatral.linhas;
    const s = (c.x1 - c.x0) / 1861;
    const n = Math.max(linhas.length, 1);
    const gap = 23 * s;
    const h = (c.y1 - c.y0 - gap * (n - 1)) / n;
    const hs = h / (218 * s);
    const k = hs < 1 ? s * hs : s;
    linhas.forEach((l, i) => {
      const top = c.y0 + i * (h + gap);
      caixa(ctx, c.x0, top, c.x1, top + h, 21 * s, COR.blue);
      const [d1, d2] = l.datas.trim() ? [M(l.dia), rotuloDatas(l.datas)] : [M(todaTodo(l.dia)), M(l.dia)];
      const xl = c.x0 + 138 * s;
      const L1 = 46 * k, L2 = 54 * k, L3 = 44 * k, lh = 57 * k;
      const b1 = top + (h - (2 * lh + cap(ctx, 'heavy', L2))) / 2 + cap(ctx, 'heavy', L2);
      texto(ctx, xl, b1, d1, 'regular', L1, COR.branco, { track: -10 });
      texto(ctx, xl, b1 + lh, d2, 'heavy', caber(ctx, rel, d2, 'heavy', L2, 500 * s, -10, 'Datas'), COR.branco, { track: -10 });
      texto(ctx, xl, b1 + 2 * lh, M(l.local), 'regular', caber(ctx, rel, M(l.local), 'regular', L3, 500 * s, 0, 'Local'), COR.branco, { track: -10 });

      const xm = c.x0 + 676 * s;
      const T = 68 * k, S = 44 * k, maxw = 700 * s;
      let t1 = M(l.atracao), t2 = M(l.complemento);
      // Nome longo sem complemento quebra em duas linhas, a segunda menor
      // (como "TRIBUTO / A MICHAEL JACKSON" na peça aprovada), em vez de encolher.
      if (!t2 && medir(ctx, t1, 'heavy', T, -25) > maxw) [t1, t2] = partirTitulo(t1);
      if (t2) {
        const ct = cap(ctx, 'heavy', T), cs = cap(ctx, 'heavy', S), g = 22 * k;
        const bt = top + (h - (ct + g + cs)) / 2 + ct;
        texto(ctx, xm, bt, t1, 'heavy', caber(ctx, rel, t1, 'heavy', T, maxw, -25, 'Atração'), COR.branco, { track: -25 });
        texto(ctx, xm, bt + g + cs, t2, 'heavy', caber(ctx, rel, t2, 'heavy', S, maxw, -25, 'Complemento'), COR.branco, { track: -25 });
      } else {
        texto(ctx, xm, top + (h + cap(ctx, 'heavy', T)) / 2, t1, 'heavy', caber(ctx, rel, t1, 'heavy', T, maxw, -25, 'Atração'), COR.branco, { track: -25 });
      }
      const xr = c.x0 + 1421 * s;
      const Aa = 32 * k, Bb = 56 * k, g = 24 * k;
      const ba = top + (h - (cap(ctx, 'heavy', Aa) + g + cap(ctx, 'bold', Bb))) / 2 + cap(ctx, 'heavy', Aa);
      texto(ctx, xr, ba, 'HORÁRIO:', 'heavy', Aa, COR.branco, { track: -25 });
      const hora = `às ${l.horario}`;
      texto(ctx, xr, ba + g + cap(ctx, 'bold', Bb), hora, 'bold', caber(ctx, rel, hora, 'bold', Bb, 400 * s, -25, 'Horário'), COR.branco, { track: -25 });
    });
    const [mx, mb, ms] = c.mes;
    texto(ctx, mx, mb, M(d.mes), 'semibold', caber(ctx, rel, M(d.mes), 'semibold', ms, ms * 7, 40, 'Mês'), COR.deep, { track: 40, align: 'c' });
    const [nx, nb, ns] = c.nota;
    texto(ctx, nx, nb, d.teatral.nota, 'bold', caber(ctx, rel, d.teatral.nota, 'bold', ns, ns * 30, 0, 'Observação'), COR.deep, { align: 'c' });
  };
}

// ------------------------------------------------------- Programação Completa
const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];
const semAcento = (t) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const ordemDia = (dia) => {
  const i = DIAS.indexOf(semAcento(dia).slice(0, 3));
  return i < 0 ? 99 : i;
};
const minutos = (h) => {
  const m = /(\d{1,2})\s*[h:]\s*(\d{2})?/i.exec(h || '');
  return m ? Number(m[1]) * 60 + Number(m[2] || 0) : 0;
};

/**
 * Shows Teatrais + outras atividades, em ordem de dia da semana e horário.
 * Uma "outra atividade" com o mesmo nome de um show não se repete.
 */
export function linhasCompleta(d) {
  const shows = d.teatral.linhas;
  const nomes = new Set(shows.map((l) => semAcento(l.atracao)));
  const outras = (d.outras?.linhas || []).filter((l) => l.atracao.trim() && !nomes.has(semAcento(l.atracao)));
  return [...shows, ...outras]
    .map((l, i) => ({ l, i }))
    .sort((a, b) => ordemDia(a.l.dia) - ordemDia(b.l.dia) || minutos(a.l.horario) - minutos(b.l.horario) || a.i - b.i)
    .map(({ l }) => l);
}

/** "16h30 às 17h45" -> "das 16h30 às 17h45"; "20h00" -> "às 20h00". */
const rotuloHora = (h) => (/\s(às|as|a)\s/i.test(h) ? `das ${h}` : `às ${h}`);

function cardsCompleta(d) {
  return linhasCompleta(d).map((l) => ({
    t1: M(l.atracao),
    t2: M(l.complemento),
    q: l.datas.trim() ? [M(l.dia) + ' ', rotuloDatas(l.datas)] : [M(todaTodo(l.dia)) + ' ', M(l.dia)],
    hora: M(rotuloHora(l.horario)),
    local: M(l.local) + ',',
  }));
}

function cardCompleta(ctx, x0, top, w, h, s, c, rel) {
  const T = 50 * s, S = 31 * s;
  let base = top - 24 * s;
  if (c.t2) {
    texto(ctx, x0 + w / 2, base, c.t2, 'heavy', caber(ctx, rel, c.t2, 'heavy', S, w, 0, 'Complemento'), COR.deep, { align: 'c' });
    base -= cap(ctx, 'heavy', S) + 16 * s;
  }
  texto(ctx, x0 + w / 2, base, c.t1, 'heavy', caber(ctx, rel, c.t1, 'heavy', T, w, 0, 'Atração'), COR.deep, { align: 'c' });
  caixa(ctx, x0, top, x0 + w, top + h, 22 * s, COR.card);
  const L = 38.8 * s, lh = 55.4 * s;
  const b1 = top + (h - (2 * lh + cap(ctx, 'heavy', L))) / 2 + cap(ctx, 'heavy', L);
  const cx = x0 + w / 2;
  texto(ctx, cx, b1, c.local, 'heavy', caber(ctx, rel, c.local, 'heavy', L, w - 50 * s, 0, 'Local'), COR.branco, { align: 'c' });
  linhaMista(ctx, cx, b1 + lh, [[c.q[0], 'regular', L], [c.q[1], 'heavy', L]], COR.branco, { align: 'c', maxw: w - 50 * s, rel, campo: 'Datas' });
  texto(ctx, cx, b1 + 2 * lh, c.hora, 'heavy', caber(ctx, rel, c.hora, 'heavy', L, w - 50 * s, 0, 'Horário'), COR.branco, { align: 'c' });
}

// Escala dos cards que se aceita sem apertar o resto; abaixo dela, primeiro cedem
// os espaços e a manchete, e só depois os cards.
const COMPLETA_CONFORTO = 0.85;
// O mínimo é menor que o das outras peças (0,7): janeiro de 2027 tem 21 cards, que
// dão 0,654 na TV vertical e 0,668 na horizontal, e a letra continua legível.
const COMPLETA_MINIMO = 0.65;
const mix = (a, b, t) => a + (b - a) * t;

/**
 * Diagramação da Programação Completa para `n` cards, com aperto `t` (0 = peça
 * aprovada, 1 = no limite) e `cols` colunas. O que cede com `t`:
 *  - a manchete encolhe até a altura do "CONFIRA NOSSA" impresso no fundo (nunca
 *    menor: a hierarquia se mantém). Na TV ela já tem essa altura e não muda;
 *  - a entrelinha da manchete fecha 10% (só maiúsculas, sem descendentes);
 *  - o respiro manchete → grade cai para ~0,9 da altura de maiúscula da manchete;
 *  - o espaço entre linhas de cards cai até 2x a distância título → card, para o
 *    título continuar visivelmente preso ao seu card.
 * Uma coluna a mais estreita os cards; os textos escalam junto com a largura.
 */
function layoutCompleta(ctx, c, n, t, cols) {
  const [, b1o, b2o, ms] = c.manchete;
  const [kb, kCap] = c.chamada;
  const m = mix(ms, Math.min(ms, (ms * kCap) / cap(ctx, 'heavy', ms)), t);
  const ent = (m / ms) * mix(1, 0.9, t);
  const b1 = kb + (b1o - kb) * ent;
  const b2 = b1 + (b2o - b1o) * ent;
  // altura dos títulos acima do card (atração + complemento), na escala 1
  const t0 = 24 * c.s + cap(ctx, 'heavy', 31 * c.s) + 16 * c.s + cap(ctx, 'heavy', 50 * c.s);
  const respiro = mix(c.top - t0 - b2o, 0.9 * cap(ctx, 'heavy', m), t);
  const rg0 = c.pitch - c.h - t0;
  const rg = mix(rg0, Math.min(rg0, 48 * c.s), t);
  const topo = b2 + respiro;
  const linhas = Math.ceil(n / cols);
  const natural = t0 + (linhas - 1) * (t0 + c.h + rg) + c.h;
  const kv = Math.min(1, (c.limite - topo) / natural);
  const total = cols > c.porLinha && c.larguraMax ? c.larguraMax : c.porLinha * c.w + (c.porLinha - 1) * c.gap;
  const w = Math.min(c.w, (total - (cols - 1) * c.gap) / cols);
  const k = Math.min(kv, w / c.w);
  // Sobra de altura (quando a largura limitou): primeiro volta para o espaço entre
  // linhas, até 3x a distância título → card (ou o espaço original, se maior); o
  // resto centraliza a grade entre a manchete e o rodapé.
  const sobra = Math.max(0, c.limite - topo - natural * k);
  const rgMax = Math.max(rg0, 72 * c.s) * k;
  const rgk = linhas > 1 ? Math.min(rg * k + sobra / (linhas - 1), Math.max(rg * k, rgMax)) : rg * k;
  const desce = (sobra - (rgk - rg * k) * (linhas - 1)) / 2;
  // linhas equilibradas (4-4-3-3-3, não 4-4-4-4-1): nenhum card fica sozinho no fim
  const base = Math.floor(n / linhas), resto = n % linhas;
  const porLinha = Array.from({ length: linhas }, (_, i) => base + (i < resto ? 1 : 0));
  return { m, b1, b2, topo: topo + desce, k, cols, w, linhas, porLinha, t0, rgk, t };
}

/**
 * 1. Nas colunas originais, o menor aperto que deixa os cards confortáveis.
 * 2. Senão, os maiores cards possíveis; empatando (±0,02), o layout menos apertado,
 *    e depois o de colunas originais. Uma coluna a mais com espaços folgados lê
 *    melhor que a grade original toda espremida.
 */
function escolherLayoutCompleta(ctx, c, n) {
  const todos = [];
  for (const cols of [c.porLinha, c.porLinha + 1]) {
    for (let i = 0; i <= 20; i++) {
      const L = layoutCompleta(ctx, c, n, i / 20, cols);
      if (cols === c.porLinha && L.k >= COMPLETA_CONFORTO) return L;
      todos.push(L);
    }
  }
  const kMax = Math.max(...todos.map((L) => L.k));
  return todos
    .filter((L) => L.k >= kMax - 0.02)
    .sort((a, b) => a.t - b.t || a.cols - b.cols)[0];
}

function completa(c) {
  return (ctx, d, R, rel) => {
    selo(ctx, R, ...c.selo);
    const cards = cardsCompleta(d);
    const L = escolherLayoutCompleta(ctx, c, cards.length);
    const [mx, , , , mw] = c.manchete;
    texto(ctx, mx, L.b1, 'PROGRAMAÇÃO', 'heavy', L.m, COR.deep, { align: 'c' });
    const esp = `ESPECIAL DE ${M(d.mes)}`;
    texto(ctx, mx, L.b2, esp, 'heavy', caber(ctx, rel, esp, 'heavy', L.m, mw, 0, 'Mês'), COR.deep, { align: 'c' });
    const { k } = L;
    if (k < COMPLETA_MINIMO) {
      rel.erros.push(`A Programação Completa (${c.nome}) não comporta ${cards.length} atrações. Remova alguma das outras atividades.`);
    } else if (k < 1) {
      rel.reducoes.push({ campo: 'Quantidade de atrações', texto: '', fator: k, minimo: COMPLETA_MINIMO });
    }
    let i = 0;
    for (let ln = 0; ln < L.linhas; ln++) {
      const n = L.porLinha[ln];
      const total = n * L.w + (n - 1) * c.gap;
      const top = L.topo + L.t0 * k + ln * ((L.t0 + c.h) * k + L.rgk);
      for (let j = 0; j < n; j++) cardCompleta(ctx, c.cx - total / 2 + j * (L.w + c.gap), top, L.w, c.h * k, c.s * k, cards[i++], rel);
    }
  };
}

// ------------------------------------------------------------ Música ao Vivo
function musica(c) {
  return (ctx, d, R, rel) => {
    const dias = d.musica.dias;
    const maxw = c.x1 - c.stylex - (c.dayx - c.x0);
    let size = c.size;
    for (const l of dias) size = Math.min(size, caber(ctx, null, M(l.estilo), 'heavy', c.size, maxw));
    if (size < c.size) rel.reducoes.push({ campo: 'Estilo musical', texto: '', fator: size / c.size });
    const cp = cap(ctx, 'heavy', size);
    const n = dias.length;
    const pitch = n > 7 ? (c.pitch * 7) / n : c.pitch;
    const h = c.h * (pitch / c.pitch);
    dias.forEach((l, i) => {
      const t = c.top + i * pitch;
      if (i % 2 === 0) caixa(ctx, c.x0, t, c.x1, t + h, c.r, FAIXA_MUSICA);
      const b = t + (h + cp) / 2;
      texto(ctx, c.dayx, b, M(l.dia), 'heavy', size, COR.branco);
      texto(ctx, c.stylex, b, M(l.estilo), 'heavy', size, COR.branco);
    });
    const [mt, mx, mbottom, ms] = c.mes;
    const linhaMes = M(mt.replace('{mes}', d.mes));
    ctx.font = `800 ${ms}px "Fibra One"`;
    const desc = ctx.measureText(linhaMes).actualBoundingBoxDescent;
    texto(ctx, mx, mbottom - desc, linhaMes, 'heavy', ms, COR.branco, { align: 'c' });
    const [tx, tb, ts] = c.todos;
    texto(ctx, tx, tb, M(d.musica.horario), 'heavy', caber(ctx, rel, M(d.musica.horario), 'heavy', ts, (c.x1 - c.x0) * 1.05, 0, 'Horário'), COR.branco, { align: 'c' });
    const [lx, lb, ls] = c.local;
    const loc = `LOCAL: ${M(d.musica.local)}`;
    texto(ctx, lx, lb, loc, 'heavy', caber(ctx, rel, loc, 'heavy', ls, c.x1 - c.x0, 0, 'Local'), COR.branco, { align: 'c' });
  };
}

// ---------------------------------------------------------- Lazer na Piscina
function piscina(c) {
  return (ctx, d, R, rel) => {
    const m = MEDIDAS[c.id];
    const [b0, b1, b2] = m.caixas;
    const x0 = b0[0], x1 = b0[2];
    const r = 0.014 * (x1 - x0);
    const corTxt = m.cor === '#ffffff' ? COR.deep : COR.branco;
    const f = c.size;
    const cp = cap(ctx, 'bold', f);
    const maxw = (c.xr - c.x) - 0.5 * f;
    const larguraTotal = x1 - c.x - 0.6 * f;

    // "Todos os dias": título + itens em duas colunas
    const itens = d.piscina.todosOsDias;
    const porColuna = Math.ceil(itens.length / 2);
    const lhT = 1.6 * f;
    const H0 = b0[3] - b0[1] + Math.max(0, porColuna - 2) * lhT;
    caixa(ctx, x0, b0[1], x1, b0[1] + H0, r, m.cor);
    const bt = b0[1] + (H0 - (porColuna * lhT + cp)) / 2 + cp;
    texto(ctx, c.x, bt, 'TODOS OS DIAS', 'bold', f, corTxt);
    itens.forEach((it, i) => {
      const col = i < porColuna ? 0 : 1;
      const lin = col ? i - porColuna : i;
      const t = `${it.hora} – ${it.atividade}`;
      texto(ctx, col ? c.xr : c.x, bt + (lin + 1) * lhT, t, 'bold', caber(ctx, rel, t, 'bold', f, col ? larguraTotal - (c.xr - c.x) : maxw, 0, 'Todos os dias'), corTxt);
    });

    // blocos da tarde
    const hb = b1[3] - b1[1];
    const gapTopo = b1[1] - b0[3];
    const gap = b2[1] - b1[3];
    const lh = 1.4 * f;
    let y = b0[1] + H0 + gapTopo;
    for (const bl of d.piscina.blocos) {
      caixa(ctx, x0, y, x1, y + hb, r, m.cor);
      const b = y + (hb - (lh + cp)) / 2 + cp;
      const rot = `${bl.quando}:`;
      const at = `${bl.hora} – ${bl.atividade}`;
      texto(ctx, c.x, b, rot, 'bold', caber(ctx, rel, rot, 'bold', f, larguraTotal, 0, 'Quando'), corTxt);
      texto(ctx, c.x, b + lh, at, 'bold', caber(ctx, rel, at, 'bold', f, larguraTotal, 0, 'Atividade'), corTxt);
      y += hb + gap;
    }
    if (y - gap > c.limite) rel.erros.push(`Lazer na Piscina (${c.nome}): há blocos demais para o espaço. Remova um bloco ou um item de "Todos os dias".`);
  };
}

// ------------------------------------------------------------------- Fitness
function fitnessBlocos(ctx, d, rel, x0, x1, top, bottom, f0, gap) {
  const blocos = d.fitness.blocos;
  const alturas = (f) => {
    const lh = 1.25 * f, pad = 0.78 * f;
    return { hs: blocos.map((b) => 2 * pad + cap(ctx, 'heavy', f) + (b.atividades.length + 1) * lh), lh, pad };
  };
  let f = f0;
  let { hs, lh, pad } = alturas(f);
  let total = hs.reduce((a, b) => a + b, 0) + gap * (hs.length - 1);
  if (total > bottom - top) {
    const k = (bottom - top - gap * (hs.length - 1)) / hs.reduce((a, b) => a + b, 0);
    f *= k;
    rel.reducoes.push({ campo: 'Quantidade de atividades', texto: '', fator: k });
    ({ hs, lh, pad } = alturas(f));
    total = hs.reduce((a, b) => a + b, 0) + gap * (hs.length - 1);
  }
  let y = top + (bottom - top - total) / 2;
  const xt = x0 + (70 * (x1 - x0)) / 953;
  const maxw = x1 - xt - 30;
  blocos.forEach((bl, i) => {
    const h = hs[i];
    caixa(ctx, x0, y, x1, y + h, 0.032 * (x1 - x0), i % 2 === 0 ? COR.blue : COR.deep);
    const b = y + pad + cap(ctx, 'heavy', f);
    const dia = M(bl.dia) + (bl.datas.trim() ? ` – ${rotuloDatas(bl.datas)}` : '');
    texto(ctx, xt, b, dia, 'heavy', caber(ctx, rel, dia, 'heavy', f, maxw, 0, 'Dia'), COR.branco);
    bl.atividades.forEach((a, j) => {
      const t = `${a.hora} – ${a.atividade}`;
      texto(ctx, xt, b + (j + 1) * lh, t, 'heavy', caber(ctx, rel, t, 'heavy', f, maxw, 0, 'Atividade'), COR.branco);
    });
    const loc = `Local: ${bl.local}`;
    texto(ctx, xt, b + (bl.atividades.length + 1) * lh, loc, 'bold', caber(ctx, rel, loc, 'bold', f, maxw, 0, 'Local'), COR.branco);
    y += h + gap;
  });
}

function fitness(c) {
  return (ctx, d, R, rel) => {
    const [linhas, cx, b1, size, lh] = c.titulo;
    linhas.forEach((l, i) => {
      const t = M(l.replace('{mes}', d.mes));
      texto(ctx, cx, b1 + i * lh, t, 'heavy', caber(ctx, rel, t, 'heavy', size, c.tituloMax, 0, 'Mês'), COR.deep, { align: 'c' });
    });
    fitnessBlocos(ctx, d, rel, ...c.area);
  };
}

function step(c) {
  return (ctx, d, R, rel) => {
    const s = d.step;
    const linha = (t, [b, size], key, campo) =>
      texto(ctx, c.cx, b, t, key, caber(ctx, rel, t, key, size, c.maxw, 0, campo), COR.branco, { align: 'c' });
    linha(M(s.titulo), c.titulo, 'heavy', 'Título');
    linha(M(s.quando), c.quando, 'heavy', 'Quando');
    linha(`${s.hora} – ${M(s.local)}`, c.hora, 'heavy', 'Horário e local');
    linha(M(s.aviso), c.aviso, 'bold', 'Aviso');
  };
}

// ---------------------------------------- Bingo, Xou da Xôxa, Samba, Nordeste
function bingo(c) {
  return (ctx, d, R, rel) => {
    const ic = R.ic;
    const b = d[c.chave || 'bingo'] || {};
    linhaIcones(ctx, c.cx, c.centro - c.dist / 2, [[ic.calendario, b.quando]], c.a, COR.deep, 34 * c.s, 0, { rel, campo: 'Datas' });
    linhaIcones(ctx, c.cx, c.centro + c.dist / 2, [[ic.relogio, b.hora], [ic.pin, b.local]], c.b, COR.deep, 34 * c.s, 100 * c.s, { rel, campo: 'Horário e local' });
  };
}

function xuxa(c) {
  return (ctx, d, R, rel) => {
    const ic = R.ic;
    const x = d.xuxa;
    linhaIcones(ctx, c.cxData, c.centro - c.dist / 2, [[ic.calendario, x.quando]], c.a, ROSA, c.gi, 0, { rel, campo: 'Datas' });
    linhaIcones(ctx, c.cxInfo, c.centro + c.dist / 2, [[ic.relogio, x.hora], [ic.pin, x.local]], c.b, ROSA, c.gi, c.gg, { rel, campo: 'Horário e local' });
  };
}

/**
 * Show de Mágica: na 1ª linha, calendário + datas (quebram na vírgula, como no PSD)
 * e relógio + horário; na 2ª, pino + local, centralizado. Medidas do PSD; a linha
 * se recentraliza conforme o texto e encolhe por inteiro se passar de `maxw`.
 */
function magica(c) {
  return (ctx, d, R, rel) => {
    const ic = R.ic;
    const g = d.magica;
    const q = (g.quando || '').trim();
    const v = q.indexOf(',');
    const linhas = v > 0 ? [q.slice(0, v + 1), q.slice(v + 1).trim()] : [q];
    const TR = -40;
    const larg = (t, s) => medir(ctx, t, 'bold', s, TR);
    const total = (k) =>
      c.cal[0] * k + c.cal[1] * k + Math.max(...linhas.map((t) => larg(t, c.fa * k))) +
      (g.hora ? c.gg * k + c.rel[0] * k + c.rel[1] * k + larg(g.hora, c.fa * k) : 0);
    const k = Math.min(1, c.maxw / total(1));
    if (k < 1) rel.reducoes.push({ campo: 'Datas e horário', texto: '', fator: k });
    const fa = c.fa * k;
    let x = c.cx - total(k) / 2;
    icone(ctx, ic.calendario, x, c.cal[2], c.cal[0] * k);
    x += (c.cal[0] + c.cal[1]) * k;
    if (linhas.length === 2) {
      // as duas linhas centradas no ícone, com a entrelinha do PSD
      const b1 = c.ty - (c.lead * k + cap(ctx, 'bold', fa)) / 2 + cap(ctx, 'bold', fa);
      texto(ctx, x, b1, linhas[0], 'bold', fa, COR.deep, { track: TR });
      texto(ctx, x, b1 + c.lead * k, linhas[1], 'bold', fa, COR.deep, { track: TR });
    } else {
      texto(ctx, x, c.ty + cap(ctx, 'bold', fa) / 2, linhas[0], 'bold', fa, COR.deep, { track: TR });
    }
    x += Math.max(...linhas.map((t) => larg(t, fa)));
    if (g.hora) {
      x += c.gg * k;
      icone(ctx, ic.relogio, x, c.rel[2], c.rel[0] * k);
      x += (c.rel[0] + c.rel[1]) * k;
      texto(ctx, x, c.ty + cap(ctx, 'bold', fa) / 2, g.hora, 'bold', fa, COR.deep, { track: TR });
    }
    if (g.local) {
      const fl = caber(ctx, rel, g.local, 'bold', c.fl, c.maxw - c.pin[0] - c.pin[1], TR, 'Local');
      const w = c.pin[0] + c.pin[1] + larg(g.local, fl);
      const x0 = c.cx - w / 2;
      icone(ctx, ic.pin, x0, c.pin[2], c.pin[0]);
      texto(ctx, x0 + c.pin[0] + c.pin[1], c.ly + cap(ctx, 'bold', fl) / 2, g.local, 'bold', fl, COR.deep, { track: TR });
    }
  };
}

/**
 * Papai Noel no Pratagy (sessão de fotos): título e Papai Noel no fundo; chamada
 * em até duas linhas equilibradas; calendário + datas e relógio + horário lado a
 * lado; pino + local embaixo. Corpos, tracking e posições das camadas do PSD
 * (`cxc`: a chamada é centrada no ponto da camada, que na TV não é o meio exato).
 */
function papainoel(c) {
  return (ctx, d, R, rel) => {
    const g = d.papainoel || {};
    const ch = (g.chamada || '').trim();
    if (ch) {
      // sempre em duas linhas quando dá, como no PSD (cabe numa só, mas fica comprida)
      const linhas = duasLinhasEquilibradas(ctx, ch, 'bold', c.fc, -20, c.maxw * 0.6, true);
      const f = Math.min(...linhas.map((t) => caber(ctx, rel, t, 'bold', c.fc, c.maxw, -20, 'Chamada', true)));
      // 1 linha: no meio do espaço das duas
      const b0 = linhas.length === 2 ? c.cb : c.cb + 0.6 * c.fc;
      linhas.forEach((t, i) => texto(ctx, c.cxc, b0 + i * 1.2 * c.fc, t, 'bold', f, COR.deep, { track: -20, align: 'c', ps: true }));
    }
    const quando = (g.quando || '').trim();
    const hora = (g.hora || '').trim();
    const local = (g.local || '').trim();
    const meio = (b) => b - cap(ctx, 'bold', c.f) / 2;
    const l1 = [quando && [R.ic.calendario, quando], hora && [R.ic.relogio, hora]].filter(Boolean);
    if (l1.length) linhaIcones(ctx, c.cx, meio(c.b1), l1, c.f, COR.deep, c.gi, c.gg, { rel, campo: 'Datas e horário', ps: true });
    if (local) linhaIcones(ctx, c.cx, meio(c.b2), [[R.ic.pin, local]], c.f, COR.deep, c.gp, 0, { rel, campo: 'Local', ps: true });
  };
}

function samba(c) {
  return (ctx, d, R, rel) => {
    const ic = R.ic;
    const m = MEDIDAS[c.id];
    const sb = d.samba;
    if (c.umaLinha) {
      linhaIcones(ctx, c.cx, centroY(m.calendario), [[ic.calendario, sb.quando], [ic.relogio, sb.hora], [ic.pin, sb.local]], c.a, SAMBA, 9, 70, { rel, campo: 'Data, horário e local' });
      // "Equipe Peixe Boi" sob o PRATAGY, como no A4 e na TV vertical
      texto(ctx, 950.5, 737, 'EQUIPE PEIXE BOI', 'bold', 19, SAMBA, { track: -40, align: 'c' });
      return;
    }
    linhaIcones(ctx, c.cx, centroY(m.calendario), [[ic.calendario, sb.quando]], c.a, SAMBA, 0.27 * c.a, 0, { rel, campo: 'Data' });
    linhaIcones(ctx, c.cx, centroY(m.relogio), [[ic.relogio, sb.hora], [ic.pin, sb.local]], c.b, SAMBA, 0.3 * c.b, 0.55 * c.b, { rel, campo: 'Horário e local' });
  };
}

/** Quebra "Toda quinta-feira" em ["TODA", "QUINTA-FEIRA"] e "Quinta, 25 de novembro" na vírgula. */
function duasLinhas(t) {
  const s = (t || '').trim();
  const m = s.match(/^(toda|todo|todas|todos)\s+(.*)$/i);
  if (m) return [m[1], m[2]];
  const i = s.indexOf(',');
  if (i > 0) return [s.slice(0, i), s.slice(i + 1).trim()];
  return ['', s];
}

function nordeste(c) {
  return (ctx, d, R, rel) => {
    const ic = R.ic;
    const m = MEDIDAS[c.id];
    const n = d.nordeste;
    if (c.quando.length === 1) {
      const [x, b, s] = c.quando[0];
      const t = M(n.quando);
      texto(ctx, x, b, t, 'bebas', caber(ctx, rel, t, 'bebas', s, 2000, 0, 'Quando'), NORDESTE, { align: 'c' });
    } else {
      const [l1, l2] = duasLinhas(n.quando);
      const [[x1, b1, s1, a1], [x2, b2, s2]] = c.quando;
      texto(ctx, x1, b1, M(l1), 'bebas', s1, NORDESTE, { align: a1 });
      texto(ctx, x2, b2, M(l2), 'bebas', caber(ctx, rel, M(l2), 'bebas', s2, c.quandoMax, 0, 'Quando'), NORDESTE, { align: a1 });
    }
    linhaIcones(ctx, c.cx, centroY(m.relogio), [[ic.relogio, n.hora], [ic.pin, n.local]], c.info, NORDESTE, 0.3 * c.info, 0.55 * c.info, { rel, campo: 'Horário e local' });
  };
}

// ---------------------------------------------------------------------- Cine
/** Divide o local em duas linhas equilibradas ("Teatro Pratagy" -> TEATRO / PRATAGY). */
function partirLocal(t) {
  const p = M(t).split(/\s+/).filter(Boolean);
  if (p.length < 2) return [p.join(' ')];
  let melhor = 1, dif = Infinity;
  for (let i = 1; i < p.length; i++) {
    const a = p.slice(0, i).join(' ').length, b = p.slice(i).join(' ').length;
    if (Math.abs(a - b) < dif) { dif = Math.abs(a - b); melhor = i; }
  }
  return [p.slice(0, melhor).join(' '), p.slice(melhor).join(' ')];
}

function cine(c) {
  return (ctx, d, R, rel) => {
    const m = MEDIDAS[c.id];
    const [mx0, my0, mx1, my1] = m.moldura;
    cobrir(ctx, R.poster, mx0, my0, mx1, my1, d.cine.enquadramento || {});

    // faixa do mês: ícone + mês centralizados juntos
    const [fx0, fy0, fx1, fy1] = m.faixa;
    const ic = R.ic.calendario;
    const gap = 0.35 * ic.naturalWidth;
    const mes = M(d.mes);
    const size = caber(ctx, rel, mes, 'semibold', m.mes_px, (fx1 - fx0) * 0.82 - ic.naturalWidth - gap, 10, 'Mês');
    const tw = medir(ctx, mes, 'semibold', size, 10);
    const gx = (fx0 + fx1) / 2 - (ic.naturalWidth + gap + tw) / 2;
    const cy = (fy0 + fy1) / 2;
    ctx.drawImage(ic, gx, cy - ic.naturalHeight / 2);
    texto(ctx, gx + ic.naturalWidth + gap, cy + cap(ctx, 'semibold', size) / 2, mes, 'semibold', size, COR.branco, { track: 10 });

    const larg = (fx1 - fx0) * 0.9;
    const dia = M(d.cine.dia);
    const md = m.dia;
    texto(ctx, (md.bbox[0] + md.bbox[2]) / 2, md.bbox[3], dia, 'heavy', caber(ctx, rel, dia, 'heavy', md.px, larg, 0, 'Dia'), COR.deep, { align: 'c' });
    const mh = m.hora;
    const hora = M(d.cine.hora);
    texto(ctx, mh.bbox[0], mh.bbox[3], hora, 'heavy', caber(ctx, rel, hora, 'heavy', mh.px, fx1 - mh.bbox[0] - 20, 0, 'Horário'), COR.deep);
    const ml = m.local;
    const [l1, l2] = partirLocal(d.cine.local);
    const b1 = ml.bbox[1] + cap(ctx, 'ultrabold', ml.px);
    const maxl = fx1 - ml.bbox[0] - 20;
    texto(ctx, ml.bbox[0], b1, l1, 'ultrabold', caber(ctx, rel, l1, 'ultrabold', ml.px, maxl, 0, 'Local'), COR.deep);
    if (l2) texto(ctx, ml.bbox[0], b1 + ml.lead, l2, 'ultrabold', caber(ctx, rel, l2, 'ultrabold', ml.px, maxl, 0, 'Local'), COR.deep);
  };
}

// ------------------------------------------------------------ eventos do mês
// Peças de evento sobre as artes do Marketing de dezembro (Solstício, Sunset,
// H3Samba, Festas, Cine Praia, Circuito Kids, Dance Party). O título é lettering
// e fica no fundo; o texto editável é um bloco centrado entre o título e a onda:
//
//   chamada (opcional, quebra em até 2 linhas equilibradas)
//   [calendário] DATAS
//   [relógio] HORÁRIO   [pino] LOCAL       (ou uma linha por atividade + o local)
//   nota (opcional)
//
// O bloco ocupa a faixa [top, bottom] de cada formato. Horário e local que não
// cabem lado a lado vão para linhas separadas antes de encolher; se o bloco não
// couber na altura, encolhe por inteiro (e avisa). `painel` desenha um cartão
// atrás do texto nas artes de foto movimentada; nas de fundo liso o texto vai
// direto, com uma sombra leve quando `sombra` pede.

const tintas = new WeakMap();
/** Ícone de uma cor só (PNG das camadas de forma) redesenhado na cor pedida. */
function tingir(img, cor) {
  let porCor = tintas.get(img);
  if (!porCor) tintas.set(img, (porCor = new Map()));
  if (!porCor.has(cor)) {
    const cv = document.createElement('canvas');
    cv.width = img.naturalWidth;
    cv.height = img.naturalHeight;
    const g = cv.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = cor;
    g.fillRect(0, 0, cv.width, cv.height);
    porCor.set(cor, { cv, w: img.naturalWidth, h: img.naturalHeight });
  }
  return porCor.get(cor);
}

/** Até duas linhas, cortando na palavra que deixa as duas mais parecidas. */
function duasLinhasEquilibradas(ctx, t, key, size, track, maxw, ps = false) {
  if (medir(ctx, t, key, size, track, ps) <= maxw) return [t];
  const p = t.split(/\s+/).filter(Boolean);
  let melhor = [t], larg = Infinity;
  for (let i = 1; i < p.length; i++) {
    const a = p.slice(0, i).join(' '), b = p.slice(i).join(' ');
    const w = Math.max(medir(ctx, a, key, size, track, ps), medir(ctx, b, key, size, track, ps));
    if (w < larg) { larg = w; melhor = [a, b]; }
  }
  return melhor;
}

// Corpos no A4 (px a 300 DPI); a TV usa os mesmos multiplicados por `s`.
const EV = { chamada: 74, data: 118, info: 90, nota: 64 };
const EV_TRACK = { heavy: -15, bold: -10 };

/**
 * Linhas do bloco no fator `k` (1 = corpo cheio). Cada linha: { h, antes, w, draw(cx, base) }.
 * `rel` só é passado na montagem final, para registrar o que precisou encolher.
 */
function linhasEvento(ctx, ev, c, R, k, rel) {
  const s = c.s * k;
  const maxw = c.maxw;
  const cor = c.cor, corIc = c.icone || c.cor, dest = c.destaque || c.cor;
  const linhas = [];
  const ic = (nome) => tingir(R.ic[nome], corIc);

  const linhaTexto = (t, key, size, corT, antes, campo) => {
    const tr = EV_TRACK[key] || 0;
    const f = caber(ctx, rel, t, key, size, maxw, tr, campo);
    linhas.push({
      h: cap(ctx, key, f), antes, w: medir(ctx, t, key, f, tr),
      draw: (x, b) => texto(ctx, x, b, t, key, f, corT, { track: tr, align: 'c' }),
    });
  };
  // pares [ícone, texto] lado a lado; o ícone tem 1,3x a altura das maiúsculas
  const medidaPar = (pares, key, f) => {
    const tr = EV_TRACK[key];
    const ch = cap(ctx, key, f), ih = 1.3 * ch, gi = 0.3 * f, gg = 0.85 * f;
    const ws = pares.map(([img, t]) => (ih * img.w) / img.h + gi + medir(ctx, t, key, f, tr));
    return { tr, ch, ih, gi, gg, ws, w: ws.reduce((a, b) => a + b, 0) + gg * (pares.length - 1) };
  };
  const linhaIcones = (pares, key, size, antes, campo) => {
    let f = size;
    let m = medidaPar(pares, key, f);
    if (m.w > maxw) {
      const fator = maxw / m.w;
      rel?.reducoes.push({ campo, texto: pares.map((p) => p[1]).join(' · '), fator });
      f *= fator;
      m = medidaPar(pares, key, f);
    }
    linhas.push({
      h: m.ch, antes, w: m.w,
      draw: (cx, b) => {
        let x = cx - m.w / 2;
        const meio = b - m.ch / 2;
        pares.forEach(([img, t], i) => {
          const iw = (m.ih * img.w) / img.h;
          ctx.drawImage(img.cv, x, meio - m.ih / 2, iw, m.ih);
          texto(ctx, x + iw + m.gi, b, t, key, f, cor, { track: m.tr });
          x += m.ws[i] + m.gg;
        });
      },
    });
  };

  const fc = EV.chamada * s, fd = EV.data * s, fi = EV.info * s, fn = EV.nota * s;
  const chamada = (ev.chamada || '').trim();
  if (chamada) {
    duasLinhasEquilibradas(ctx, chamada, 'bold', fc, EV_TRACK.bold, maxw).forEach((t, i) =>
      linhaTexto(t, 'bold', fc, dest, i ? 0.42 * fc : 0, 'Chamada'));
  }
  const quando = M(ev.quando);
  if (quando) linhaIcones([[ic('calendario'), quando]], 'heavy', fd, linhas.length ? 0.85 * fd : 0, 'Datas');

  // Horário, atividades e local saem como digitados (em caixa alta o "0" da Fibra
  // One vira "O": "16HOO"); só as datas, a manchete do bloco, ficam em maiúsculas.
  const local = (ev.local || '').trim();
  const antesInfo = () => (linhas.length ? 0.62 * fi : 0);
  if (Array.isArray(ev.atividades)) {
    for (const a of ev.atividades) {
      const t = [(a.hora || '').trim(), (a.atividade || '').trim()].filter(Boolean).join(' – ');
      if (t) linhaIcones([[ic('relogio'), t]], 'bold', fi, antesInfo(), 'Atividade');
    }
    if (local) linhaIcones([[ic('pin'), local]], 'bold', fi, antesInfo(), 'Local');
  } else {
    const hora = (ev.hora || '').trim();
    const pares = [hora && [ic('relogio'), hora], local && [ic('pin'), local]].filter(Boolean);
    // lado a lado quando cabem; senão, uma linha para cada (antes de encolher)
    if (pares.length === 2 && medidaPar(pares, 'bold', fi).w > maxw) {
      linhaIcones([pares[0]], 'bold', fi, antesInfo(), 'Horário');
      linhaIcones([pares[1]], 'bold', fi, antesInfo(), 'Local');
    } else if (pares.length) {
      linhaIcones(pares, 'bold', fi, antesInfo(), 'Horário e local');
    }
  }
  const nota = (ev.nota || '').trim();
  if (nota) {
    duasLinhasEquilibradas(ctx, nota, 'bold', fn, EV_TRACK.bold, maxw).forEach((t, i) =>
      linhaTexto(t, 'bold', fn, dest, i ? 0.42 * fn : 0.95 * fn, 'Nota'));
  }
  return linhas;
}

function evento(c) {
  return (ctx, d, R, rel) => {
    const ev = d[c.chave] || {};
    const p = c.painel;
    const padY = p ? p.padY * c.s : 0;
    const disponivel = c.bottom - c.top - 2 * padY;
    const altura = (ls) => ls.reduce((s, l) => s + l.antes + l.h, 0);
    let k = 1;
    const h1 = altura(linhasEvento(ctx, ev, c, R, 1, null));
    if (h1 > disponivel) {
      k = disponivel / h1;
      rel.reducoes.push({ campo: 'Quantidade de informações', texto: '', fator: k });
      if (k < 0.7) rel.erros.push(`${c.nome}: há informação demais para o espaço da arte. Encurte a chamada ou a nota.`);
    }
    const linhas = linhasEvento(ctx, ev, c, R, k, rel);
    if (!linhas.length) return;
    const H = altura(linhas);
    const meio = (c.top + c.bottom) / 2;
    let y = meio - H / 2;

    if (p) {
      const W = Math.max(...linhas.map((l) => l.w));
      const largura = Math.min(c.maxw + 2 * p.padX * c.s, Math.max(p.minW * c.s, W + 2 * p.padX * c.s));
      ctx.save();
      if (p.sombra) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
        ctx.shadowBlur = 40 * c.s;
        ctx.shadowOffsetY = 14 * c.s;
      }
      ctx.globalAlpha = p.alpha ?? 1;
      caixa(ctx, c.cx - largura / 2, y - padY, c.cx + largura / 2, y + H + padY, p.raio * c.s, p.cor);
      ctx.restore();
      if (p.borda) {
        ctx.save();
        ctx.strokeStyle = p.borda;
        ctx.lineWidth = 5 * c.s;
        ctx.beginPath();
        ctx.roundRect(c.cx - largura / 2, y - padY, largura, H + 2 * padY, p.raio * c.s);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.save();
    if (c.sombra) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 18 * c.s;
      ctx.shadowOffsetY = 5 * c.s;
    }
    for (const l of linhas) {
      y += l.antes + l.h;
      l.draw(c.cx, y);
    }
    ctx.restore();
  };
}

// ------------------------------------------------------------------ Infantil
const PAGINAS =[['Segunda-feira', 'Terça-feira'], ['Quarta-feira', 'Quinta-feira'], ['Sexta-feira', 'Sábado', 'Domingo']];
const TITULO = 1.7, RESPIRO = 0.7;
const altura = (dias, pag) => pag.reduce((s, dia) => s + (dias[dia]?.length || 0), 0) + TITULO * pag.length + RESPIRO * (pag.length - 1);

function infantil(c) {
  return (ctx, d, R, rel, pagina = 0) => {
    const dias = d[c.chave].dias;
    seloInfantil(ctx, R, c.seloI);
    // título na faixa azul (o template de dezembro é o mesmo para as duas faixas etárias)
    const [tx, tb, ts, tmax] = c.titulo;
    texto(ctx, tx, tb, c.nomeTitulo, 'heavy', caber(ctx, rel, c.nomeTitulo, 'heavy', ts, tmax, 0, 'Título'), COR.branco, { align: 'c' });
    const pFit = (c.bottom - c.top) / Math.max(...PAGINAS.map((p) => altura(dias, p)));
    const f = Math.min(c.f, pFit / 1.4);
    if (f < c.f * 0.999) rel.reducoes.push({ campo: 'Quantidade de atividades', texto: '', fator: f / c.f });
    const pag = PAGINAS[pagina];
    const p = Math.min((c.bottom - c.top) / altura(dias, pag), 1.75 * f);
    let y = c.top + (c.bottom - c.top - altura(dias, pag) * p) / 2;
    const cp = cap(ctx, 'heavy', f);
    const ft = f * 1.33;
    pag.forEach((dia, i) => {
      if (i) y += RESPIRO * p;
      texto(ctx, c.cx, y + (TITULO * p + cap(ctx, 'heavy', ft)) / 2, M(dia), 'heavy', ft, INFANTIL, { align: 'c' });
      y += TITULO * p;
      for (const a of dias[dia] || []) {
        const b = y + (p + cp) / 2;
        texto(ctx, c.xt, b, a.hora, 'heavy', f, INFANTIL);
        texto(ctx, c.xa, b, a.atividade, 'regular', caber(ctx, rel, a.atividade, 'regular', f, c.xl - c.xa - 0.6 * f, 0, 'Atividade'), INFANTIL);
        if (a.local) texto(ctx, c.xl, b, a.local, 'heavy', caber(ctx, rel, a.local, 'heavy', f, c.xmax - c.xl, 0, 'Local'), INFANTIL);
        y += p;
      }
    });
  };
}

// ------------------------------------------------------------------ catálogo
const A4 = { nome: 'Impressão A4', w: 2480, h: 3508, uso: 'impressao' };
// A5 (148×210 mm a 300 DPI): o folheto das programações de Natal e Réveillon.
const A5 = { nome: 'Impressão A5', w: 1748, h: 2480, uso: 'impressao', papel: 'A5' };
const TVV = { nome: 'TV vertical', w: 1080, h: 1920, uso: 'tela' };
const TVH = { nome: 'TV horizontal', w: 1920, h: 1080, uso: 'tela' };
const F = (base, id, desenhar, extra = {}) => ({ ...base, id, desenhar, icones: [], ...extra });

const icones = (id, nomes) => Object.fromEntries(nomes.map((n) => [n, `assets/lazer/icones/${id}-${n}.png`]));

// Eventos do mês (ver `evento`): arte do Marketing (fundos/<id>-a4|tvv.jpg, os PNG
// de "PEÇAS LAZER" de dezembro) + o bloco de informações. `a4`/`tvv` = faixa livre
// [top, bottom] entre o título e a onda, medida em cada arte. Os ícones são os do
// Show de Mágica, recoloridos com `icone` (ou `cor`). `tam` aumenta o bloco
// inteiro quando a faixa livre é grande; `maxw` = largura livre [a4, tvv] quando a
// arte tem desenho dos lados.
const BRANCO = COR.branco;
const PAINEL = { raio: 56, padX: 100, padY: 84, minW: 1500 };
const EVENTOS = [
  {
    id: 'solsticio', nome: 'Solstício de Verão', resumo: 'Data, programação e local',
    estilo: { cor: '#004EA3', icone: '#008BCE', destaque: '#008BCE', painel: { ...PAINEL, cor: '#FFFFFF', alpha: 0.95, sombra: true } },
    a4: [1880, 2800], tvv: [1050, 1490],
  },
  {
    id: 'sunset', nome: 'Sunset Pratagy', resumo: 'Atração, datas, horário e local',
    estilo: { cor: BRANCO, destaque: '#FFD66B', sombra: true, tam: 1.15 },
    a4: [2170, 2810], tvv: [1030, 1480],
  },
  {
    id: 'h3samba', nome: 'H3Samba', resumo: 'Datas, horário e local',
    estilo: { cor: BRANCO, painel: { ...PAINEL, cor: '#FF5728', raio: 40, sombra: true } },
    a4: [2080, 2790], tvv: [1040, 1395],
  },
  {
    id: 'cores', nome: 'Festa das Cores', resumo: 'Datas, horário, local e observação',
    estilo: { cor: BRANCO, sombra: true, tam: 1.25 },
    a4: [1900, 2790], tvv: [960, 1570],
  },
  {
    id: 'espuma', nome: 'Festa da Espuma', resumo: 'Datas, horário e local',
    estilo: { cor: BRANCO, destaque: '#FBBD03', painel: { ...PAINEL, cor: '#004EA3', alpha: 0.93, sombra: true } },
    a4: [1900, 2760], tvv: [1080, 1560],
  },
  {
    id: 'cinepraia', nome: 'Cine Praia Pratagy', resumo: 'Sessão, data, horário e local',
    estilo: { cor: BRANCO, destaque: '#F2CD95', sombra: true, tam: 1.15 },
    a4: [1980, 2820], tvv: [1060, 1580],
  },
  {
    id: 'circuito', nome: 'Circuito Kids', resumo: 'Atração, data, horário e local',
    estilo: { cor: '#0B1F68', icone: '#DE2C7C', destaque: '#DE2C7C', tam: 1.25 },
    a4: [1600, 2790], tvv: [800, 1530],
  },
  {
    id: 'dance', nome: 'Dance Party Pratagy', resumo: 'Equipe, datas, horário e local',
    estilo: { cor: BRANCO, destaque: '#FF5FCB', painel: { ...PAINEL, cor: '#0A0820', alpha: 0.6, borda: 'rgba(120, 220, 255, 0.6)' } },
    a4: [1940, 2790], tvv: [1080, 1540],
  },
  // Janeiro de 2027. Bobbie Goods: PSD do Marketing. Festa Kids: a arte do Circuito
  // Kids com "Festa" no título. DJ com Sax, Festa Tropical e Tardezinha: montadas
  // com imagens gratuitas do Adobe Stock (números no HISTORICO, 3.51).
  {
    id: 'bobbie', nome: 'Pintando Bobbie Goods', resumo: 'Datas, horário e local',
    estilo: { cor: COR.deep, destaque: COR.deep, tam: 1.05 },
    a4: [2560, 3260], tvv: [1425, 1700], maxw: [1690, 900],
  },
  {
    id: 'djsax', nome: 'DJ com Sax', resumo: 'Atrações, datas, horário e local',
    estilo: { cor: BRANCO, destaque: '#FFD147', sombra: true, tam: 1.05 },
    a4: [2330, 2800], tvv: [1200, 1550],
  },
  {
    id: 'tropical', nome: 'Festa Tropical', resumo: 'Atração, data, horário e local',
    estilo: { cor: BRANCO, destaque: '#FFD43B', sombra: true, tam: 1.1 },
    a4: [1760, 2720], tvv: [920, 1500], maxw: [1640, 740],
  },
  {
    id: 'festakids', nome: 'Festa Kids', resumo: 'Datas, horário e local',
    estilo: { cor: '#0B1F68', icone: '#DE2C7C', destaque: '#DE2C7C', tam: 1.25 },
    a4: [1600, 2790], tvv: [800, 1530],
  },
  {
    id: 'tardezinha', nome: 'Tardezinha Pratagy', resumo: 'Atração, datas, horário e local',
    estilo: { cor: BRANCO, destaque: '#FFD147', sombra: true, tam: 1.05 },
    a4: [2330, 2800], tvv: [1190, 1550],
  },
];

const pecaEvento = (e) => ({
  id: e.id, nome: e.nome, resumo: e.resumo,
  formatos: [
    F(A4, `${e.id}-a4`, evento({ ...e.estilo, chave: e.id, nome: `${e.nome} (Impressão A4)`, s: e.estilo.tam || 1, cx: 1240, maxw: e.maxw?.[0] || 1960, top: e.a4[0], bottom: e.a4[1] }),
      { icones: icones('magica-a4', ['calendario', 'relogio', 'pin']) }),
    F(TVV, `${e.id}-tvv`, evento({ ...e.estilo, chave: e.id, nome: `${e.nome} (TV vertical)`, s: 0.47 * (e.estilo.tam || 1), cx: 540, maxw: e.maxw?.[1] || 940, top: e.tvv[0], bottom: e.tvv[1] }),
      { icones: icones('magica-tvv', ['calendario', 'relogio', 'pin']) }),
  ],
});

// `grupo` organiza o menu do editor: 'programacao' (peças que listam várias
// atividades do mês) ou, sem grupo, atração (uma peça por evento). Peça nova de
// evento entra só com id, nome, resumo e formatos; o menu a põe em ordem alfabética.
export const ATRACOES = [
  // Natal e Réveillon: agenda de vários dias, um cartão por dia (js/lazer/festivas.js).
  // `grupo`: retângulo [x0, y0, x1] dos blocos de dias em cada formato, medido na
  // camada "Group 3" dos PSDs. `frente`: estrelas e presentes que o PSD põe na frente
  // dos cartões (só no A4 e no A5 do Natal; nas telas eles ficam atrás).
  ...[
    { id: 'natal', nome: 'Programação de Natal', resumo: 'Atividades de cada dia da semana do Natal', A4: [314, 679, 2166], A5: [228, 498, 1526], TVV: [68, 447, 1023], TVH: [1110, 51, 1837], frente: true },
    { id: 'reveillon', nome: 'Programação de Réveillon', resumo: 'Atividades de cada dia até o Ano Novo', A4: [257, 712, 2222], A5: [194, 530, 1553], TVV: [64, 502, 1016], TVH: [1024, 75, 1789] },
  ].map((t) => ({
    id: t.id, grupo: 'programacao', nome: t.nome, resumo: t.resumo,
    formatos: [
      F(A4, `${t.id}-a4`, festiva(t.id, t.id, t.A4), t.frente ? { frente: `assets/lazer/icones/${t.id}-a4-frente.png` } : {}),
      F(A5, `${t.id}-a5`, festiva(t.id, t.id, t.A5), t.frente ? { frente: `assets/lazer/icones/${t.id}-a5-frente.png` } : {}),
      F(TVV, `${t.id}-tvv`, festiva(t.id, t.id, t.TVV)),
      F(TVH, `${t.id}-tvh`, festiva(t.id, t.id, t.TVH)),
    ],
  })),
  {
    id: 'teatral', grupo: 'programacao', nome: 'Shows Teatrais', resumo: 'Shows, cinema e espetáculos no teatro',
    formatos: [
      F(A4, 'teatral-a4', teatral({ x0: 310, x1: 2171, y0: 1172, y1: 3080, mes: [1180.5, 1124, 94.4], nota: [1240, 3140, 40] })),
      F(TVV, 'teatral-tvv', teatral({ x0: 70, x1: 1010, y0: 718, y1: 1690, mes: [540, 688, 54.5], nota: [540, 1730, 22] })),
      F(TVH, 'teatral-tvh', teatral({ x0: 1081, x1: 1842, y0: 150, y1: 965, mes: [499, 871, 74.5], nota: [499, 935, 24] })),
    ],
  },
  {
    id: 'completa', grupo: 'programacao', nome: 'Programação Completa', resumo: 'Shows Teatrais e outras atividades',
    formatos: [
      F(A4, 'completa-a4', completa({ nome: 'Impressão A4', selo: [1240, 150, 1180], chamada: [1069, 66], manchete: [1240, 1224, 1387, 135.7, 2050], top: 1655, pitch: 420, limite: 2860, porLinha: 3, w: 712, h: 201, gap: 25, s: 1, cx: 1240 }), { comSelo: true }),
      F(TVV, 'completa-tvv', completa({ nome: 'TV vertical', selo: [540, 70, 600], chamada: [546, 35], larguraMax: 1000, manchete: [540, 606, 666, 50.4, 900], top: 772, pitch: 210, limite: 1658, porLinha: 2, w: 454, h: 128, gap: 21, s: 454 / 712, cx: 540 }), { comSelo: true }),
      F(TVH, 'completa-tvh', completa({ nome: 'TV horizontal', selo: [440, 236, 560], chamada: [104, 36], manchete: [1395, 164, 225, 50.9, 820], top: 338, pitch: 172, limite: 820, porLinha: 3, w: 294, h: 83, gap: 10, s: 294 / 712, cx: 1375 }), { comSelo: true }),
    ],
  },
  {
    id: 'musica', grupo: 'programacao', nome: 'Música ao Vivo', resumo: 'Estilo musical de cada dia no bar',
    formatos: [
      F(A4, 'musica-a4', musica({ x0: 273, x1: 2211, top: 1659, h: 152, pitch: 158, dayx: 348, stylex: 897, size: 74.9, r: 34, mes: ['Programação de {mes}', 1240, 1526, 57], todos: [1240, 1602, 63.8], local: [1240, 2960, 91.8] })),
      F(TVV, 'musica-tvv', musica({ x0: 97, x1: 984, top: 1017, h: 70, pitch: 72, dayx: 132, stylex: 380, size: 34.3, r: 16, mes: ['Programação de {mes}', 540, 936, 30.3], todos: [540, 976, 33.95], local: [540, 1615, 35.7] })),
      F(TVH, 'musica-tvh', musica({ x0: 1051, x1: 1837, top: 405, h: 61, pitch: 63.5, dayx: 1082, stylex: 1303, size: 30.3, r: 14, mes: ['Programação especial de {mes}', 1444.5, 324, 34.1], todos: [1444.5, 368, 34.1], local: [1444, 925, 37.7] })),
    ],
  },
  {
    id: 'piscina', grupo: 'programacao', nome: 'Lazer na Piscina', resumo: 'Atividades de todos os dias e da tarde',
    formatos: [
      F(A4, 'piscina-a4', piscina({ id: 'piscina-a4', nome: 'Impressão A4', x: 450, xr: 1308, size: 57.8, limite: 2900 })),
      F(TVV, 'piscina-tvv', piscina({ id: 'piscina-tvv', nome: 'TV vertical', x: 170, xr: 571, size: 27, limite: 1600 })),
      F(TVH, 'piscina-tvh', piscina({ id: 'piscina-tvh', nome: 'TV horizontal', x: 1120, xr: 1491, size: 25, limite: 1050 })),
    ],
  },
  {
    id: 'fitness', grupo: 'programacao', nome: 'Programação Fitness', resumo: 'Aulas da semana, horários e locais',
    formatos: [
      F({ nome: 'Feed e WhatsApp', w: 1080, h: 1440, uso: 'tela' }, 'fitness-feed', fitness({ titulo: [['Programação de {mes}'], 540, 392, 56, 0], tituloMax: 990, area: [64, 1017, 425, 1112, 29.7, 13] })),
      F({ nome: 'Stories', w: 1080, h: 1920, uso: 'tela' }, 'fitness-stories', fitness({ titulo: [['Programação', 'de {mes}'], 547, 626, 58, 68], tituloMax: 990, area: [52, 1029, 760, 1510, 30.3, 16] })),
      F(TVH, 'fitness-tvh', fitness({ titulo: [['Programação especial de {mes}'], 1382, 168, 36, 0], tituloMax: 900, area: [920, 1845, 192, 860, 28.6, 11] })),
    ],
  },
  {
    id: 'step', nome: 'Aula de Step', resumo: 'Peça de destaque da aula',
    formatos: [
      F({ nome: 'Feed e WhatsApp', w: 1080, h: 1440, uso: 'tela' }, 'step-feed', step({ cx: 540, maxw: 860, titulo: [853, 88.7], quando: [917, 43.1], hora: [963, 30], aviso: [1074, 15.8] })),
      F({ nome: 'Stories', w: 1080, h: 1920, uso: 'tela' }, 'step-stories', step({ cx: 540, maxw: 900, titulo: [1222, 93.2], quando: [1289, 45.4], hora: [1338, 31.4], aviso: [1455, 16.6] })),
    ],
  },
  // O Bingo Infantil tem fundo próprio; os ícones e a posição das datas são os do Bingo.
  ...[['bingo', 'Bingo'], ['bingoinfantil', 'Bingo Infantil']].map(([id, nome]) => ({
    id, nome, resumo: 'Datas, horário e local',
    formatos: [
      F(A4, `${id}-a4`, bingo({ chave: id, cx: 1240, centro: 2700, s: 1, a: 94.2, b: 85.8, dist: 190 }), { icones: icones('bingo-a4', ['calendario', 'relogio', 'pin']) }),
      F(TVV, `${id}-tvv`, bingo({ chave: id, cx: 540, centro: 1500, s: 0.4913, a: 94.2 * 0.4913, b: 85.8 * 0.4913, dist: 190 * 0.4913 }), { icones: icones('bingo-tvv', ['calendario', 'relogio', 'pin']) }),
    ],
  })),
  {
    id: 'cine', nome: 'Cine Pratagy', resumo: 'Filme do mês, dia e horário',
    formatos: [
      F(A4, 'cine-a4', cine({ id: 'cine-a4' }), { icones: icones('cine-a4', ['calendario']), comPoster: true }),
      F(TVV, 'cine-tvv', cine({ id: 'cine-tvv' }), { icones: icones('cine-tvv', ['calendario']), comPoster: true }),
      F(TVH, 'cine-tvh', cine({ id: 'cine-tvh' }), { icones: icones('cine-tvh', ['calendario']), comPoster: true }),
    ],
  },
  {
    id: 'magica', nome: 'Show de Mágica', resumo: 'Datas, horário e local',
    formatos: [
      // ícones: [largura, espaço até o texto, centro vertical]; ty/ly: centro dos textos
      F(A4, 'magica-a4', magica({ cx: 1240, maxw: 2000, fa: 87.1, lead: 103.8, fl: 91.5, gg: 285, ty: 2571.7, ly: 2811.4, cal: [117, 25, 2569], rel: [153, 26, 2578.5], pin: [115, 12, 2806.5] }), { icones: icones('magica-a4', ['calendario', 'relogio', 'pin']) }),
      F(TVV, 'magica-tvv', magica({ cx: 540, maxw: 900, fa: 43.5, lead: 51.8, fl: 45.7, gg: 142, ty: 1396.5, ly: 1516, cal: [60, 12, 1395], rel: [78, 12, 1399.5], pin: [59, 6, 1514] }), { icones: icones('magica-tvv', ['calendario', 'relogio', 'pin']) }),
    ],
  },
  {
    id: 'xuxa', nome: 'Xou da Xôxa', resumo: 'Datas, horário e local',
    formatos: [
      F(A4, 'xuxa-a4', xuxa({ centro: 2175, a: 88.3, b: 80.4, gi: 27, gg: 64, dist: 180, cxData: 1240, cxInfo: 1143 }), { icones: icones('xuxa-a4', ['calendario', 'relogio', 'pin']) }),
      F(TVV, 'xuxa-tvv', xuxa({ centro: 1159, a: 45.9, b: 46.3, gi: 13, gg: 36, dist: 104, cxData: 540, cxInfo: 534 }), { icones: icones('xuxa-tvv', ['calendario', 'relogio', 'pin']) }),
    ],
  },
  {
    id: 'papainoel', nome: 'Papai Noel no Pratagy', resumo: 'Sessão de fotos: datas, horário e local',
    formatos: [
      F(A4, 'papainoel-a4', papainoel({ cx: 1240, cxc: 1241, maxw: 2000, fc: 86.8, cb: 1697.9, f: 100.5, b1: 2176, b2: 2453.8, gi: 43, gg: 220, gp: 21 }),
        { icones: icones('papainoel-a4', ['calendario', 'relogio', 'pin']) }),
      F(TVV, 'papainoel-tvv', papainoel({ cx: 540, cxc: 547, maxw: 900, fc: 40.1, cb: 910.1, f: 44.9, b1: 1150, b2: 1273.8, gi: 18.5, gg: 98, gp: 8.5 }),
        { icones: icones('papainoel-tvv', ['calendario', 'relogio', 'pin']) }),
    ],
  },
  {
    id: 'samba', nome: 'Show Samba', resumo: 'Data, horário e local',
    formatos: [
      F(A4, 'samba-a4', samba({ id: 'samba-a4', cx: 1240, a: 98.3, b: 107 }), { icones: icones('samba-a4', ['calendario', 'relogio', 'pin']) }),
      F(TVV, 'samba-tvv', samba({ id: 'samba-tvv', cx: 540, a: 51.4, b: 56 }), { icones: icones('samba-tvv', ['calendario', 'relogio', 'pin']) }),
      F(TVH, 'samba-tvh', samba({ id: 'samba-tvh', cx: 960, a: 40, umaLinha: true }), { icones: icones('samba-tvh', ['calendario', 'relogio', 'pin']) }),
    ],
  },
  {
    id: 'nordeste', nome: 'Show Nordeste', resumo: 'Dia, horário e local',
    formatos: [
      F(A4, 'nordeste-a4', nordeste({ id: 'nordeste-a4', cx: 1225, info: 121, quando: [[1240, 276, 121.6]] }), { icones: icones('nordeste-a4', ['relogio', 'pin']) }),
      F(TVV, 'nordeste-tvv', nordeste({ id: 'nordeste-tvv', cx: 540, info: 47.6, quando: [[541, 143, 43.9, 'c'], [541, 215, 80.8]], quandoMax: 900 }), { icones: icones('nordeste-tvv', ['relogio', 'pin']) }),
      F(TVH, 'nordeste-tvh', nordeste({ id: 'nordeste-tvh', cx: 955, info: 43.7, quando: [[107, 283, 48, 'l'], [107, 327, 48]], quandoMax: 520 }), { icones: icones('nordeste-tvh', ['relogio', 'pin']) }),
    ],
  },
  ...EVENTOS.map(pecaEvento),
  // Template de dezembro (PSDs "Lazer - Programação Infantil_TV_*"): um fundo só para
  // as duas faixas etárias, título desenhado na faixa azul. Colunas e corpos do A4 vêm
  // da camada "tabela" do PSD; TV vertical e horizontal escalam pela caixa branca.
  // `bottom` para antes das nuvens 3D que invadem os cantos de baixo da caixa.
  ...['712', '46'].map((faixa) => {
    const c712 = faixa === '712';
    const chave = `infantil${faixa}`;
    const nomeTitulo = `PROGRAMAÇÃO INFANTIL (${c712 ? '7 A 12' : '4 A 6'} ANOS)`;
    const P = (fundo) => ({ paginas: 3, comSelo: true, seloInfantil: true, fundo });
    const I = (c) => infantil({ chave, nomeTitulo, ...c });
    return {
      id: chave, grupo: 'programacao', nome: `Infantil ${c712 ? '7 a 12' : '4 a 6'} anos`, resumo: 'Atividades da recreação, dia a dia',
      formatos: [
        F(A4, `inf${faixa}-a4`, I({
          titulo: [1240, 780, 66.1, 1480], cx: 1240, top: 880, bottom: 2900, xt: 312, xa: 643, xl: 1493, xmax: 2265, f: 50,
          seloI: { selo: [791, 138, 1725, 590], passagens: [1589, 355, 1844, 623], logo: [784, 426, 1024, 640] },
        }), P('infantil-a4')),
        F(TVV, `inf${faixa}-tvv`, I({
          titulo: [540, 494, 30.9, 690], cx: 538.5, top: 560, bottom: 1650, xt: 105, xa: 259, xl: 657, xmax: 1015, f: 23.4,
          seloI: { selo: [280, 117, 804, 371], passagens: [726, 240, 870, 391], logo: [275, 280, 410, 401] },
        }), P('infantil-tvv')),
        F(TVH, `inf${faixa}-tvh`, I({
          titulo: [1419, 151, 30.9, 690], cx: 1419, top: 200, bottom: 960, xt: 1050, xa: 1181, xl: 1520, xmax: 1820, f: 19.9,
          seloI: { selo: [129, 347, 841, 693], passagens: [715, 520, 910, 725], logo: [123, 569, 307, 732] },
        }), P('infantil-tvh')),
      ],
    };
  }),
];

export const PAGINAS_INFANTIL = ['Segunda e terça', 'Quarta e quinta', 'Sexta a domingo'];

// ---------------------------------------------------------------- produção
/** A peça entra no catálogo do mês? (o editor permite tirar as que não acontecem) */
export const noMes = (d, id) => !(d.foraDoMes || []).includes(id);

/** Carrega fundo, ícones, selo e pôster de um formato. */
export async function recursos(fmt, d, imagem) {
  const [fundo, ...ics] = await Promise.all([
    imagem(`assets/lazer/fundos/${fmt.fundo || fmt.id}.jpg`),
    ...Object.values(fmt.icones).map(imagem),
  ]);
  const ic = Object.fromEntries(Object.keys(fmt.icones).map((k, i) => [k, ics[i]]));
  if (fmt.seloInfantil) {
    [ic.infPassagens, ic.infLogo] = await Promise.all([
      imagem('assets/lazer/icones/infantil-passagens.png'),
      imagem('assets/lazer/icones/infantil-logo.png'),
    ]);
  } else if (fmt.comSelo) {
    ic.passagens = await imagem('assets/lazer/icones/passagens.png');
  }
  const seloInfo = fmt.comSelo ? seloDe(d) : null;
  const seloImg = seloInfo ? await imagem(seloInfo.src) : null;
  const poster = fmt.comPoster ? await imagem(d.cine.poster || seloDe(d).poster) : null;
  const frente = fmt.frente ? await imagem(fmt.frente) : null;
  return { fundo, ic, selo: seloImg, seloInfo, poster, frente };
}

/**
 * Desenha a peça inteira no canvas (tamanho real) e devolve o relatório de encaixe.
 * Uma redução abaixo de 70% (ou do `minimo` dela) vira bloqueio: o texto ficaria
 * pequeno demais para ler.
 */
export function desenhar(canvas, fmt, d, R, pagina = 0) {
  canvas.width = fmt.w;
  canvas.height = fmt.h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(R.fundo, 0, 0, fmt.w, fmt.h);
  const rel = { reducoes: [], erros: [] };
  fmt.desenhar(ctx, d, R, rel, pagina);
  if (R.frente) ctx.drawImage(R.frente, 0, 0, fmt.w, fmt.h);
  for (const r of rel.reducoes) {
    if (r.fator < (r.minimo ?? 0.7)) {
      rel.erros.push(
        `"${r.campo}"${r.texto ? ` (${r.texto})` : ''} ficaria pequeno demais em ${fmt.nome}. Encurte o texto.`
      );
    }
  }
  return rel;
}
