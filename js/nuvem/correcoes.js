// Sugestões de correção de pratos do A&B (aba "Correções A&B").
//
// A placa só usa o texto da biblioteca oficial. Quem acha um erro de grafia ou
// de tradução sugere a correção aqui; o Marketing revisa na planilha e leva
// para a biblioteca na próxima atualização. A sugestão não muda a placa.

import { criarFila, novoId } from './planilha.js';
import { usuarioAtual, idComputador } from './identidade.js';

const fila = criarFila({
  chave: 'pratagy-correcoes-pendentes',
  acao: 'correcoes.enviar',
  lote: 1,
  max: 200,
  corpo: (itens) => itens[0],
});

export const enviarCorrecoesPendentes = () => fila.enviarPendentes();

/**
 * @param {{ pt: string, es: string, sugestaoPt: string, sugestaoEs: string, observacao?: string }} c
 */
export function sugerirCorrecao(c) {
  fila.adicionar({
    id: novoId(),
    data: new Date().toISOString(),
    quem: usuarioAtual(),
    computador: idComputador(),
    pt: c.pt,
    es: c.es,
    sugestaoPt: c.sugestaoPt,
    sugestaoEs: c.sugestaoEs,
    observacao: c.observacao || '',
  });
}
