/**
 * Programação de lazer (aba "Lazer").
 *
 * Guarda a programação editada no sistema, uma linha por mês ("2026-12"), para
 * que qualquer computador abra a versão mais recente. A edição é sempre no
 * sistema; aqui só se guarda.
 *
 * A programação (JSON, com o pôster do Cine em base64) passa do limite de 50 mil
 * caracteres de uma célula, então é gravada em partes, uma por coluna a partir
 * de "Dados". Cada parte começa com "~" para a planilha nunca interpretar um
 * pedaço como fórmula ou número.
 *
 * Duas pessoas editando: cada gravação diz em que revisão se baseou. Se a
 * planilha já tiver uma revisão mais nova (outra pessoa salvou no meio), a
 * gravação é recusada com `conflito` e o sistema pergunta o que fazer.
 */

const LAZER_ABA = 'Lazer';
const LAZER_CABECALHO = ['Programação', 'Revisão', 'Atualizado em', 'Por', 'Tamanho', 'Dados'];
const LAZER_COL_DADOS = 6;
const LAZER_PARTE = 45000;
const LAZER_MAX = 3000000; // ~3 MB: muito acima de uma programação com pôster

function abaLazer_() {
  return aba_(LAZER_ABA, LAZER_CABECALHO, { 1: 110, 3: 150, 4: 160 });
}

/**
 * Chave da coluna A como texto ("2026-12"). Até dez/2026 a chave era gravada sem
 * apóstrofo e o Google Planilhas a convertia em data (1º/12/2026): a busca pelo
 * texto nunca achava a linha, e cada salvamento criava uma linha nova. As linhas
 * antigas continuam como data; aqui elas voltam a "2026-12".
 */
function chaveDaCelula_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return Utilities.formatDate(v, SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), 'yyyy-MM');
  }
  return texto_(v);
}

/**
 * Linha (1-based) da programação `chave`, ou 0. Com linhas repetidas do mesmo mês
 * (as criadas pelo defeito acima), vale a última: é o salvamento mais recente.
 */
function linhaLazer_(aba, chave) {
  const n = aba.getLastRow() - 1;
  if (n < 1) return 0;
  const chaves = aba.getRange(2, 1, n, 1).getValues();
  for (let i = chaves.length - 1; i >= 0; i--) if (chaveDaCelula_(chaves[i][0]) === chave) return i + 2;
  return 0;
}

function chaveLazer_(valor) {
  const chave = String(valor || '').trim();
  if (!/^\d{4}-\d{2}$/.test(chave)) throw new Error('Programação inválida: ' + chave);
  return chave;
}

function metaLazer_(aba, linha) {
  const [, revisao, atualizadoEm, por] = aba.getRange(linha, 1, 1, 4).getValues()[0];
  return {
    revisao: Number(revisao) || 0,
    atualizadoEm: atualizadoEm instanceof Date ? atualizadoEm.toISOString() : String(atualizadoEm || ''),
    por: texto_(por),
  };
}

function lerLazer_(p) {
  const chave = chaveLazer_(p.chave);
  const aba = abaLazer_();
  const linha = linhaLazer_(aba, chave);
  if (!linha) return { encontrada: false, revisao: 0 };
  const ultimaCol = aba.getLastColumn();
  const partes = ultimaCol >= LAZER_COL_DADOS
    ? aba.getRange(linha, LAZER_COL_DADOS, 1, ultimaCol - LAZER_COL_DADOS + 1).getValues()[0]
    : [];
  const dados = partes.map((v) => String(v || '').replace(/^~/, '')).join('');
  return Object.assign({ encontrada: true, dados: dados }, metaLazer_(aba, linha));
}

function salvarLazer_(d) {
  const chave = chaveLazer_(d.chave);
  const dados = String(d.dados || '');
  if (!dados) throw new Error('Programação vazia.');
  if (dados.length > LAZER_MAX) throw new Error('A programação passou do tamanho máximo. Use um pôster menor.');
  JSON.parse(dados); // só grava JSON válido

  const aba = abaLazer_();
  let linha = linhaLazer_(aba, chave);
  if (linha) {
    const atual = metaLazer_(aba, linha);
    if (!d.forcar && Number(d.revisaoBase || 0) !== atual.revisao) {
      return Object.assign({ conflito: true }, atual);
    }
    // Conflito resolvido com "manter a minha": a versão da outra pessoa não se
    // perde, vai para a aba de versões substituídas.
    if (d.forcar && Number(d.revisaoBase || 0) !== atual.revisao) guardarSubstituida_(aba, linha);
  } else {
    linha = aba.getLastRow() + 1;
  }
  const revisao = linha <= aba.getLastRow() ? metaLazer_(aba, linha).revisao + 1 : 1;

  const partes = [];
  for (let i = 0; i < dados.length; i += LAZER_PARTE) partes.push('~' + dados.slice(i, i + LAZER_PARTE));
  const precisa = LAZER_COL_DADOS + partes.length - 1;
  if (aba.getMaxColumns() < precisa) aba.insertColumnsAfter(aba.getMaxColumns(), precisa - aba.getMaxColumns());

  const agora = new Date();
  const por = limpo_(d.por, 60); // em branco até existir login no sistema
  // apaga as partes antigas (a nova pode ter menos) antes de gravar
  const ultimaCol = Math.max(aba.getLastColumn(), LAZER_COL_DADOS);
  aba.getRange(linha, LAZER_COL_DADOS, 1, ultimaCol - LAZER_COL_DADOS + 1).clearContent();
  // apóstrofo: a planilha guarda "2026-12" como texto, e não como a data 1º/12/2026
  aba.getRange(linha, 1, 1, 5).setValues([["'" + chave, revisao, agora, por, dados.length]]);
  aba.getRange(linha, LAZER_COL_DADOS, 1, partes.length).setValues([partes]);
  return { revisao: revisao, atualizadoEm: agora.toISOString(), por: por };
}

/** Copia a linha atual (inteira, com os dados) para "Lazer – versões substituídas". */
function guardarSubstituida_(aba, linha) {
  const destino = aba_('Lazer – versões substituídas', ['Substituída em'].concat(LAZER_CABECALHO), { 1: 150 });
  const valores = aba.getRange(linha, 1, 1, aba.getLastColumn()).getValues()[0];
  const precisa = valores.length + 1;
  if (destino.getMaxColumns() < precisa) destino.insertColumnsAfter(destino.getMaxColumns(), precisa - destino.getMaxColumns());
  destino.getRange(destino.getLastRow() + 1, 1, 1, precisa).setValues([[new Date()].concat(valores)]);
}
