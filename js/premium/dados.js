// Conteúdo dos cardápios do Premium Class: o padrão, os cardápios de degustação
// já usados (para recomeçar de um deles) e o rascunho deste navegador.
//
// Os textos vêm das artes da pasta "Premium Class - Cardapio Sistema de Artes",
// com a grafia corrigida (Ceasar → Caesar, Feticcine → Fettuccine, provencial →
// provençal, mateiga → manteiga, brocolis → brócolis, meuniere → meunière...).

const CHAVE = 'pratagy-premium';
const CHAVE_GUARDADOS = 'pratagy-premium-guardados';
const VERSAO = 1;

const S = (titulo, itens) => ({ titulo, itens });
const menu = (entradas, principais, sobremesas) => ({
  secoes: [S('Entradas', entradas), S('Pratos principais', principais), S('Sobremesas', sobremesas)],
});

/** Cardápios de degustação já servidos, na ordem dos arquivos. */
export const CARDAPIOS_ANTERIORES = [
  menu(
    ['Lagostim grelhado', 'Camarão provençal', 'Salada de polvo com manga', 'Salada Caesar'],
    ['Fettuccine aos frutos do mar', 'Risoto de filé', 'Salmão grelhado com arroz e tomates confit', 'Filé com fettuccine ao pesto de rúcula'],
    ['Petit gâteau', 'Compota de abacaxi', 'Cocada']
  ),
  menu(
    ['Dadinho de tapioca', 'Polvo ao aioli', 'Salada de polvo com manga', 'Salada Caesar'],
    ['Risoto de filé', 'Contrafilé com creme de macaxeira trufado', 'Salmão grelhado com risoto cítrico', 'Moqueca de camarão'],
    ['Brownie', 'Abacaxi grelhado', 'Cocada']
  ),
  menu(
    ['Salada Caesar', 'Ceviche'],
    ['Filé com arroz à piamontese', 'Chiclete de camarão com batata sauté', 'Peixe à belle meunière com legumes'],
    ['Sorvete com cocada quente', 'Brownie']
  ),
  menu(
    ['Camarão provençal', 'Risoto de camarão'],
    ['Risoto de polvo', 'Salmão ao molho de maracujá com arroz cremoso'],
    ['Cartola com sorvete de creme', 'Sorvete de queijo']
  ),
  menu(
    ['Polvo ao alho e óleo', 'Dadinho de tapioca'],
    ['Moqueca mista', 'Medalhão de filé com purê de macaxeira'],
    ['Compota de abacaxi', 'Sorvete de tapioca']
  ),
  menu(
    ['Camarão tailandês', 'Risoto de filé'],
    ['Lagosta grelhada na manteiga de ervas com legumes salteados e arroz com brócolis', 'Peixe à delícia com arroz e purê de banana-da-terra'],
    ['Doce de banana com canela', 'Ambrosia']
  ),
];

export const PADRAO = {
  versao: VERSAO,
  degustacao: CARDAPIOS_ANTERIORES[0],
  petisco: {
    titulo: 'Petisco\nPremium Class',
    itens: ['Carne de sol acebolada', 'Frango a passarinho', 'Dadinho de tapioca com geleia de pimenta', 'Pastel de carne', 'Pastel de frango'],
  },
  bebidas: {
    titulo: 'Cardápio bebidas',
    categorias: [
      { nome: 'Rum', itens: ['Bacardi Carta Blanca', 'Malibu'] },
      { nome: 'Vodkas', itens: ['Smirnoff', 'Absolut', 'Ketel One'] },
      { nome: 'Destilados', itens: ['Tanqueray', 'Tequila Teqpar', 'Tequila José Cuervo', 'Campari', 'Licor Amarula', 'Licor Cointreau'] },
      { nome: 'Whiskies', itens: ['Chivas 12 anos', 'Black Label 12 anos', 'Old Parr 12 anos', 'Ballantine’s 8 anos'] },
      { nome: 'Cervejas*', itens: ['Stella Artois', 'Stella Artois (sem glúten)', 'Budweiser', 'Spaten', 'Skol'] },
    ],
    nota: '*Cardápio sujeito a alteração\nsem aviso prévio.',
  },
};

export const copia = (o) => JSON.parse(JSON.stringify(o));

function lerJSON(chave, padrao) {
  try {
    return JSON.parse(localStorage.getItem(chave) || 'null') ?? padrao;
  } catch {
    return padrao;
  }
}

function gravarJSON(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

/** Rascunho deste navegador, completado com o padrão no que faltar. */
export function carregarPremium() {
  const salvo = lerJSON(CHAVE, null);
  const base = copia(PADRAO);
  if (!salvo || salvo.versao !== VERSAO) return base;
  for (const k of Object.keys(base)) if (salvo[k] === undefined) salvo[k] = base[k];
  return salvo;
}

export const salvarPremium = (d) => gravarJSON(CHAVE, d);

/** Volta uma peça ao conteúdo padrão. */
export function restaurarPeca(d, id) {
  d[id] = copia(PADRAO[id]);
  salvarPremium(d);
  return d;
}

// ------------------------------------------- cardápios guardados pela equipe
/** Cardápios de degustação guardados neste computador para usar de novo. */
export const cardapiosGuardados = () => lerJSON(CHAVE_GUARDADOS, []);

export function guardarCardapio(degustacao) {
  const lista = cardapiosGuardados();
  const assinatura = JSON.stringify(degustacao.secoes);
  const sem = lista.filter((c) => JSON.stringify(c.secoes) !== assinatura);
  sem.unshift({ ...copia(degustacao), guardadoEm: new Date().toISOString() });
  gravarJSON(CHAVE_GUARDADOS, sem.slice(0, 30));
}

export function esquecerCardapio(indice) {
  const lista = cardapiosGuardados();
  lista.splice(indice, 1);
  gravarJSON(CHAVE_GUARDADOS, lista);
}

/** Nome curto de um cardápio: os pratos principais. */
export function nomeCardapio(c) {
  const principais = c.secoes?.find((s) => /principa/i.test(s.titulo))?.itens || c.secoes?.[0]?.itens || [];
  return principais.filter(Boolean).join(', ') || 'Cardápio sem pratos';
}
