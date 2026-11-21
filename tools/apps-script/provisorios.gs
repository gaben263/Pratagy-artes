/**
 * Pratos provisórios do A&B (aba "Provisórios").
 *
 * Recebe os pratos cadastrados de última hora no Sistema de Artes e devolve a
 * lista para que todos os computadores os encontrem na busca, até o Marketing
 * incluí-los na biblioteca oficial (.docx).
 */

const PROVISORIOS_ABA = 'Provisórios';
const PROVISORIOS_CABECALHO = ['Data', 'Prato (português)', 'Tradução (espanhol)', 'Categoria', 'Revisão ortográfica', 'Tela', 'ID'];
const PROVISORIOS_LIMITES = { pt: 90, es: 110, categoria: 60, revisao: 200, tela: 20, id: 60 };

function abaProvisorios_() {
  return aba_(PROVISORIOS_ABA, PROVISORIOS_CABECALHO, { 2: 280, 3: 280, 5: 260 });
}

function lerProvisorios_() {
  const aba = abaProvisorios_();
  const n = aba.getLastRow() - 1;
  if (n < 1) return [];
  return aba
    .getRange(2, 1, n, PROVISORIOS_CABECALHO.length)
    .getValues()
    .filter((linha) => linha[1])
    .map((linha) => ({
      data: linha[0] instanceof Date ? linha[0].toISOString() : String(linha[0]),
      pt: texto_(linha[1]),
      es: texto_(linha[2]),
      categoria: String(linha[3]),
      id: String(linha[6]),
    }));
}

function listarProvisorios_() {
  return { pratos: lerProvisorios_() };
}

function cadastrarProvisorio_(dados) {
  const L = PROVISORIOS_LIMITES;
  const pt = limpo_(dados.pt, L.pt);
  const es = limpo_(dados.es, L.es);
  if (!pt || !es) throw new Error('Nome em português e espanhol são obrigatórios.');

  // O mesmo prato enviado duas vezes (reenvio após falha de internet, ou dois
  // computadores) entra uma vez só.
  const id = limpo_(dados.id, L.id);
  if (lerProvisorios_().some((p) => (id && p.id === id) || chave_(p.pt) === chave_(pt))) {
    return { duplicado: true };
  }

  abaProvisorios_().appendRow([
    new Date(),
    pt,
    es,
    limpo_(dados.categoria, L.categoria),
    limpo_(dados.revisao, L.revisao),
    limpo_(dados.tela, L.tela),
    id,
  ]);
  return {};
}
