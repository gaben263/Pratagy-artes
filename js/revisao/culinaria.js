// Conhecimento de cozinha do corretor: vocabulário de gastronomia e uma
// distância entre palavras que entende como as pessoas erram nomes de pratos.
//
// Por que existe: o corretor geral (LanguageTool) não conhece "carpaccio" e
// sugere "Capacho" para "Carpacho". Aqui ficam as palavras que se sabe estarem
// certas num cardápio — portuguesas e as estrangeiras de uso corrente no Brasil
// — e uma régua que acha "carpaccio" a partir de "carpacho".

/**
 * Termos de cozinha, confeitaria, bar e cardápio, além dos que já estão na
 * biblioteca de pratos (que entram sozinhos). Grafia como se escreve no
 * cardápio; variantes aceitas aparecem lado a lado (risoto e risotto).
 */
export const VOCABULARIO_CULINARIO = `
abacate abacaxi abóbora abobrinha açafrão acarajé acém acelga acerola achocolatado açaí açúcar agrião
agridoce aipim aïoli aioli ajinomoto alcachofra alcaparra alcatra alecrim alface alfajor alho almôndega
almondega ameixa amêndoa amendoim ananás anchova anchovas angu anis antepasto aperitivo arroz aspargo
assado atum avelã aveia azeite azeitona

bacalhau bacalhoada bacon baguete baião banana banoffee barreado batata baunilha bechamel béchamel
beijinho beiju bem-casado berinjela beterraba bife biscoito bisque bisteca blini bobó bolinho bolo
bolonhesa bombom bouillabaisse brandade branzino brigadeiro brioche brócolis brownie bruschetta burrata
burrito buchada

cabrito caçarola cação cacau cajá caju calabresa caldeirada caldo camarão camembert canapé canela
canelone cannelloni cannoli canjica canjiquinha cappuccino caqui carambola caramelo carbonara
cardamomo carne carpaccio carré caruru casquinha castanha catupiry cavaquinha ceviche cebola cebolinha
cenoura cereja chantili chantilly charque cheddar cheesecake chester chia chimichurri
chipotle chocolate choripán chorizo churrasco churros ciabatta cebiche coalho cocada coco codorna
coentro cogumelo cominho compota confit consommé cookie copa coq cordeiro costela costelinha couscous
coxa coxinha cozido cranberry cream creme crème crepe croissant croquete crostini crocante crumble
cupcake cupim curau curry cuscuz cúrcuma cuscuz

damasco demi-glace dadinho dijon dobradinha doce donut 

éclair edamame empada empadão empanada emmental endívia ensopado erva-doce ervilha escabeche escalope
escondidinho espaguete espeto espinafre espresso expresso esfiha esfirra estrogonofe 
strogonoff

fajita falafel farinha farofa fava feijão feijoada fettuccine fettuccini figo filé filet fiorentina
flambado flan focaccia fondant fondue fraldinha framboesa frango frappé frappuccino fricassê
frisée frittata fritada fritas frutos fubá funghi

galeto galinhada ganache gaspacho gazpacho gelatina gelato geleia gengibre gergelim gnocchi goiaba
goiabada gorgonzola gouda granola gratinado gratin graviola grão-de-bico grelhado gremolata gruyère
guacamole guaraná guisado

hambúrguer hortelã hummus

inhame iogurte

jabuticaba jaca jalapeño jambu jerimum jiló

kafta kebab ketchup kibe kiwi kombucha

lagosta lagostim lasanha laranja latte leitão lentilha lichia limão linguado linguiça linhaça lombo
louro lula

maçã macadâmia macaron macarrão macarronada macaxeira macchiato madeleine maionese malagueta mamão
mandioca mandioquinha manga manjericão manjar manteiga maminha maracujá margherita 
marinado mariscos marmelada mascarpone massa matambre medalhão mel melancia melão merengue mexilhão
migas milho milkshake mil-folhas mingau minestrone mirtilo missô misto mocotó molho moqueca morango
mortadela mostarda mousse muçarela mussarela muffin mungunzá

nachos napolitano nhoque niçoise nozes noz-moscada nuggets

omelete orégano ossobuco ostra ovo

paçoca paella paillard palmito pamonha panna cotta panqueca pão pão-de-queijo páprica
parmegiana parmesão parmigiana pastel pastrami patê pato pavê pavlova pecã pêra pera pernil peru
pescada pescadinha pêssego pesto petit gâteau petit-gâteau picadinho picanha picles pimenta pimentão
pinhão pinoli pirão pistache pitaia pitanga pitu pizza polenta polpetone polvo porchetta pudim
purê

queijadinha queijo quesadilla quiche quiabo quibe quindim quinoa

rabada rabanada raclette ragu ragù rapadura ratatouille ravióli ravioli repolho requeijão ricota
rigatoni risoto risotto robalo rocambole rosbife rúcula

saint-peter salada salame salmão salpicão salsicha sálvia sanduíche sardinha sashimi sarapatel
shimeji shitake shiitake shoyu siri sorvete sopa sobrecoxa strudel suflê sundae sururu sushi suspiro

tabule tacos tagliatelle tahine tainha tamarindo tâmara tapenade tapioca tartare tarte tartelete
temaki tempurá tempura teriyaki terrine tilápia tiramisu tiramisù tomate tomilho torresmo torta
tortilete tortilla toscana trufa truta tucumã tucupi tutu

umbu uva

vatapá vieira vinagrete vitela vôngole vongole

waffle wasabi wrap

xinxim

yakisoba yakissoba

zabaione zaatar

aperol bellini bloody caipirinha caipiroska cachaça campari cerveja chope chopp conhaque
cosmopolitan daiquiri drink drinks espumante frozen gim gin licor margarita martini mojito moscow
mule negroni piña colada prosecco rum sangria saquê spritz tequila tônica vermute vinho vodka whisky
uísque cabernet sauvignon merlot malbec carménère chardonnay pinot noir rosé tannat syrah
`
  .split(/\s+/)
  .filter(Boolean);

const semAcento = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

// Letras que soam igual ou parecido em nomes de pratos: trocar uma pela outra
// custa pouco. Mais barato quanto mais comum a confusão.
// As palavras chegam sem acento, então "ç" já virou "c".
const PARES = [
  ['c', 'k', 0.4], ['c', 'q', 0.5], ['k', 'q', 0.5], ['c', 's', 0.5],
  ['s', 'z', 0.4], ['x', 'z', 0.6], ['x', 's', 0.6], ['g', 'j', 0.5], ['i', 'y', 0.3], ['i', 'e', 0.6],
  ['u', 'o', 0.6], ['v', 'w', 0.4], ['m', 'n', 0.6], ['l', 'u', 0.7],
];
const CUSTO_TROCA = new Map();
for (const [a, b, c] of PARES) {
  CUSTO_TROCA.set(a + b, c);
  CUSTO_TROCA.set(b + a, c);
}
// Grupos de letras com o mesmo som: o "cc" italiano soa "tch" e vira "ch" na mão
// de quem escreve (carpacho, capuchino); ç vira ss; ph vira f. Já sem acento.
const EQUIVALENTES = [
  ['ch', 'cci', 0.4], ['ch', 'cc', 0.4], ['ch', 'ci', 0.5], ['ch', 'x', 0.3], ['ss', 'c', 0.3],
  ['ph', 'f', 0.3], ['qu', 'k', 0.3], ['qu', 'c', 0.5], ['ck', 'k', 0.3], ['gh', 'g', 0.3],
  ['lh', 'li', 0.5], ['nh', 'ni', 0.5], ['sc', 's', 0.5], ['gn', 'nh', 0.4], ['tt', 't', 0.3],
];

const troca = (a, b) => (a === b ? 0 : CUSTO_TROCA.get(a + b) ?? 1);

/**
 * Distância entre duas palavras (minúsculas, sem acento) pensada para nomes de
 * pratos. Damerau-Levenshtein com custos:
 *  - letras que soam igual (s/z, c/k/q, i/y, g/j...): 0,3 a 0,7;
 *  - grupos que soam igual (ch/cc do italiano, ch/x, ss/ç, ph/f, qu/k...): 0,3 a 0,5;
 *  - letra dobrada a mais ou a menos (carpacio/carpaccio): 0,3;
 *  - "h" a mais ou a menos (iogurte/yoghurt, chantili/chantilly): 0,5;
 *  - errar a primeira letra custa 0,5 a mais: quase ninguém erra o começo.
 * Para em `teto` (devolve teto + 1).
 */
export function distanciaCulinaria(a, b, teto = 3) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > teto * 2) return teto + 1;
  const n = a.length;
  const m = b.length;
  const D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  // inserir/apagar: barato se repete a letra vizinha (dobrada) ou se é "h"
  const custoIndel = (s, i) => {
    const ch = s[i];
    if ((i > 0 && s[i - 1] === ch) || (i + 1 < s.length && s[i + 1] === ch)) return 0.3;
    if (ch === 'h') return 0.5;
    return 1;
  };
  for (let i = 1; i <= n; i++) D[i][0] = D[i - 1][0] + custoIndel(a, i - 1) + (i === 1 ? 0.5 : 0);
  for (let j = 1; j <= m; j++) D[0][j] = D[0][j - 1] + custoIndel(b, j - 1) + (j === 1 ? 0.5 : 0);
  for (let i = 1; i <= n; i++) {
    let menor = Infinity;
    for (let j = 1; j <= m; j++) {
      const primeira = i === 1 && j === 1 ? 0.5 : 0;
      let v = Math.min(
        D[i - 1][j] + custoIndel(a, i - 1) + (i === 1 ? 0.5 : 0),
        D[i][j - 1] + custoIndel(b, j - 1) + (j === 1 ? 0.5 : 0),
        D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : troca(a[i - 1], b[j - 1]) + primeira)
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, D[i - 2][j - 2] + 0.8);
      // grupos de letras que soam igual (ch/cc do italiano, ch/x, ss/ç, ph/f...)
      for (const [x, y, c] of EQUIVALENTES) {
        if (i >= x.length && j >= y.length && a.endsWith(x, i) && b.endsWith(y, j)) v = Math.min(v, D[i - x.length][j - y.length] + c);
        if (i >= y.length && j >= x.length && a.endsWith(y, i) && b.endsWith(x, j)) v = Math.min(v, D[i - y.length][j - x.length] + c);
      }
      D[i][j] = v;
      menor = Math.min(menor, v);
    }
    if (menor > teto + 1) return teto + 1;
  }
  return Math.min(D[n][m], teto + 1);
}

/** Quantas letras do começo as duas palavras têm em comum (sem acento). */
export function prefixoComum(a, b) {
  const x = semAcento(a);
  const y = semAcento(b);
  let i = 0;
  while (i < x.length && i < y.length && x[i] === y[i]) i++;
  return i;
}

/** Quanto erro se aceita numa palavra deste tamanho. */
// Palavra curta aceita só troca de som (caju e cajá são frutas diferentes, a uma letra).
export const tolerancia = (palavra) => (palavra.length >= 8 ? 2.5 : palavra.length >= 5 ? 2 : 0.8);

/**
 * Candidatos mais próximos de `palavra` numa lista, do melhor para o pior.
 * Ordena pela distância de cozinha e, no empate, por quem começa igual.
 * @returns {Array<{palavra: string, d: number, prefixo: number}>}
 */
export function maisProximas(palavra, lista, { teto = tolerancia(palavra), limite = 3 } = {}) {
  const p = semAcento(palavra.toLocaleLowerCase('pt-BR'));
  const achadas = [];
  const vistas = new Set(); // "tiramisu" e "tiramisù" são a mesma: fica a primeira
  for (const c of lista) {
    const k = semAcento(c);
    if (vistas.has(k)) continue;
    vistas.add(k);
    if (Math.abs(k.length - p.length) > teto * 2) continue;
    const d = distanciaCulinaria(p, k, teto);
    if (d <= teto) achadas.push({ palavra: c, d, prefixo: prefixoComum(p, k) });
  }
  return achadas.sort((x, y) => x.d - y.d || y.prefixo - x.prefixo).slice(0, limite);
}
