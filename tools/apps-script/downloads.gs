/**
 * Registro de downloads (aba "Downloads"): quem baixou o quê, quando.
 *
 * O sistema manda os registros em lote (os que ficaram guardados sem internet
 * vão juntos depois). A data é a do download, não a da chegada. Um registro
 * reenviado entra uma vez só (ID).
 *
 * Não recebe nomes de colaboradores (RH, Black Friday) nem de hóspedes: nessas
 * peças o sistema manda só a peça e o formato. A coluna "Quem" fica em branco
 * enquanto o sistema não tiver login.
 */

const DOWNLOADS_ABA = 'Downloads';
const DOWNLOADS_CABECALHO = [
  'Data', 'Quem', 'Setor', 'Peça', 'Formato', 'Arquivo', 'Quantidade', 'Conteúdo', 'Computador', 'ID',
];
const DOWNLOADS_MAX_LOTE = 200;

function registrarDownloads_(d) {
  const itens = Array.isArray(d.itens) ? d.itens.slice(0, DOWNLOADS_MAX_LOTE) : [];
  if (!itens.length) return { registrados: 0 };
  const aba = aba_(DOWNLOADS_ABA, DOWNLOADS_CABECALHO, { 1: 140, 2: 150, 4: 220, 5: 160, 8: 320 });
  const vistos = idsRecentes_(aba, 10, 2000);

  const linhas = [];
  itens.forEach((it) => {
    const id = limpo_(it.id, 60);
    if (!id || vistos[id]) return;
    vistos[id] = true;
    linhas.push([
      data_(it.data),
      limpo_(it.quem, 60), // em branco até existir login no sistema
      limpo_(it.setor, 40),
      limpo_(it.peca, 120),
      limpo_(it.formato, 80),
      limpo_(it.tipo, 30),
      Math.max(1, Math.min(9999, Number(it.quantidade) || 1)),
      limpo_(it.conteudo, 500),
      limpo_(it.computador, 20),
      id,
    ]);
  });
  if (linhas.length) {
    aba.getRange(aba.getLastRow() + 1, 1, linhas.length, DOWNLOADS_CABECALHO.length).setValues(linhas);
  }
  return { registrados: linhas.length };
}
