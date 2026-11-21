// Identificação do computador nos registros da planilha.
//
// Por enquanto o sistema não registra quem usa: não há login e nada é perguntado
// à pessoa. Os registros levam só um identificador curto e aleatório deste
// navegador, que distingue computadores (ex.: o do A&B e o do Marketing) sem
// dizer nada sobre quem os usa.
//
// Quando o TI implantar o login, o nome do usuário entra aqui (`usuarioAtual`)
// e vai sozinho para a coluna "Quem" das abas Downloads e Correções A&B e para
// o "salvo por" da programação de lazer, que hoje ficam em branco.

import { lerLocal, gravarLocal, novoId } from './planilha.js';

const CHAVE_COMPUTADOR = 'pratagy-computador';

/** Usuário logado. Sem login ainda: sempre vazio. */
export const usuarioAtual = () => '';

/** Identificador curto e aleatório deste navegador. */
export function idComputador() {
  let id = lerLocal(CHAVE_COMPUTADOR, '');
  if (!id) {
    id = novoId().replace(/-/g, '').slice(0, 8).toUpperCase();
    gravarLocal(CHAVE_COMPUTADOR, id);
  }
  return id;
}
