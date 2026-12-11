// Registro de downloads (aba "Downloads" da planilha): quem baixou o quê, quando.
//
// Todos os pontos de download do sistema passam por `baixarRegistrando`: gera
// o arquivo e registra setor, peça, formato, tipo, quantidade e conteúdo. Nada é
// perguntado à pessoa e o nome dela não é registrado (sem login, a coluna "Quem"
// fica em branco; ver identidade.js). O registro nunca atrasa nem impede o
// download: vai para uma fila local e é enviado em segundo plano (sem internet,
// segue na fila e vai depois).
//
// Privacidade: `conteudo` só leva texto de peças públicas (nome de prato,
// aviso de manutenção, programação). Peças com nomes de colaboradores (RH,
// Black Friday) ou de hóspedes (carta da Hospitalidade) não mandam conteúdo.

import { criarFila, novoId } from './planilha.js';
import { usuarioAtual, idComputador } from './identidade.js';

const fila = criarFila({ chave: 'pratagy-downloads-pendentes', acao: 'downloads.registrar', lote: 100, max: 1000 });

/** Setores cujo texto da peça pode ir para o registro. */
const CONTEUDO_PERMITIDO = new Set(['ab', 'manutencao', 'acquapark', 'lazer', 'placas']);

export const enviarDownloadsPendentes = () => fila.enviarPendentes();
export const downloadsPendentes = () => fila.pendentes().length;

/**
 * @typedef {object} InfoDownload
 * @property {string} setorId    id do setor (ab, rh, lazer...): decide se `conteudo` pode ir
 * @property {string} setor      nome do setor como aparece no sistema
 * @property {string} peca       nome da peça (formato, modelo, título do catálogo)
 * @property {string} [formato]  tamanho ou mídia (10x15 cm, TV vertical, A4...)
 * @property {string} tipo       PNG, JPG, PDF, PDF (folha A4)...
 * @property {number} [quantidade]
 * @property {string} [conteudo] texto principal da peça (só setores permitidos)
 */

/** Registra um download já feito. */
export function registrarDownload(info) {
  fila.adicionar({
    id: novoId(),
    data: new Date().toISOString(),
    quem: usuarioAtual(),
    computador: idComputador(),
    setor: info.setor || '',
    peca: info.peca || '',
    formato: info.formato || '',
    tipo: info.tipo || '',
    quantidade: info.quantidade || 1,
    conteudo: CONTEUDO_PERMITIDO.has(info.setorId) ? String(info.conteudo || '').slice(0, 500) : '',
  });
}

/**
 * Executa o download e o registra. Erros do download sobem para quem chamou,
 * como antes: nada é registrado nesse caso.
 *
 * @param {InfoDownload | (() => InfoDownload)} info  função: lida depois do download
 * @param {() => Promise<void>} baixar
 */
export async function baixarRegistrando(info, baixar) {
  await baixar();
  try {
    registrarDownload(typeof info === 'function' ? info() : info);
  } catch (err) {
    console.warn('Download feito, mas não registrado:', err);
  }
  return true;
}
