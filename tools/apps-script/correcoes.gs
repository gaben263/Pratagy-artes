/**
 * Sugestões de correção de pratos do A&B (aba "Correções A&B").
 *
 * No sistema, o nome e a tradução de uma placa só vêm da biblioteca oficial.
 * Quem encontra um erro sugere a grafia certa; a sugestão fica aqui para o
 * Marketing revisar e levar para a biblioteca na próxima atualização.
 */

const CORRECOES_ABA = 'Correções A&B';
const CORRECOES_CABECALHO = [
  'Data', 'Quem', 'Prato (oficial)', 'Tradução (oficial)',
  'Prato (sugestão)', 'Tradução (sugestão)', 'Observação', 'Computador', 'ID',
];

function enviarCorrecao_(d) {
  const aba = aba_(CORRECOES_ABA, CORRECOES_CABECALHO, { 3: 240, 4: 240, 5: 240, 6: 240, 7: 260 });
  const pt = limpo_(d.pt, 90);
  const es = limpo_(d.es, 110);
  const sugPt = limpo_(d.sugestaoPt, 90);
  const sugEs = limpo_(d.sugestaoEs, 110);
  if (!pt) throw new Error('Prato não informado.');
  if (!sugPt && !sugEs) throw new Error('Escreva a correção do prato ou da tradução.');

  const id = limpo_(d.id, 60);
  if (id && idsRecentes_(aba, 9, 300)[id]) return { duplicado: true };

  aba.appendRow([
    data_(d.data), limpo_(d.quem, 60), pt, es,
    sugPt, sugEs, limpo_(d.observacao, 300), limpo_(d.computador, 20), id,
  ]);
  return {};
}
