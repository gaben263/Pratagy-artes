// Sincronização da programação de lazer com a planilha (aba "Lazer").
//
// A edição continua no sistema; a planilha só guarda. Cada mês é uma linha
// ("2026-12", do começo de VERSAO). O rascunho local (dados.js) continua
// existindo: a tela abre na hora com ele e depois confere a planilha.
//
//   - Ao abrir: se a planilha tem uma versão mais nova e aqui não há nada por
//     enviar, adota a da planilha. Se os dois lados mudaram, pergunta.
//   - Ao alterar: salva aqui na hora e envia à planilha 2,5 s depois da última
//     alteração.
//   - Duas pessoas: cada envio diz em que revisão se baseou; se a planilha já
//     tiver outra mais nova, pergunta qual vale. A versão substituída não se
//     perde (aba "Lazer – versões substituídas").
//   - Sem internet: fica aqui, marcada como pendente, e vai quando a conexão
//     voltar. Com o editor aberto e nada pendente, confere a planilha a cada
//     minuto para mostrar o que outra pessoa salvou.

import { consultar, enviar, AcaoIndisponivel, planilhaConfigurada, lerLocal, gravarLocal } from '../nuvem/planilha.js';
import { usuarioAtual } from '../nuvem/identidade.js';
import { VERSAO, prepararProgramacao } from './dados.js';

const CHAVE_META = 'pratagy-lazer-nuvem';
export const CHAVE_NUVEM = VERSAO.slice(0, 7);
const ESPERA_MS = 2500;
const CONFERIR_MS = 60 * 1000;

/**
 * Estados enviados a `status`:
 *   carregando | salvando | sincronizado {em, por} | publicada | offline | indisponivel | erro {mensagem} | local
 *
 * @param {object} op
 * @param {() => object} op.obter                 programação atual da tela
 * @param {(p: object, info: {por: string, em: string}) => void} op.aplicar  troca a programação da tela
 * @param {(estado: object) => void} op.status
 * @param {(info: {por: string, em: string}) => Promise<'minha'|'deles'>} op.decidirConflito
 * @param {() => boolean} op.temRascunhoLocal     havia rascunho antes da sincronização existir
 * @param {() => boolean} op.ativo                o editor ainda está na tela
 */
export function criarSincronia(op) {
  let meta = lerLocal(CHAVE_META, null);
  if (!meta || meta.chave !== CHAVE_NUVEM) {
    // primeiro uso neste mês: um rascunho que já existia aqui sobe para a planilha
    meta = { chave: CHAVE_NUVEM, revisao: 0, pendente: op.temRascunhoLocal() };
    gravarLocal(CHAVE_META, meta);
  }
  let edicao = 0; // conta alterações locais (para saber se mudou durante um envio)
  let ocupado = false;
  let deNovo = false;
  let timer = null;
  let ultimo = { tipo: 'carregando' };
  let forcarProximo = false; // "manter a minha" decidido na conferência

  // Mesma versão = mesma revisão gravada no mesmo instante. Só a revisão não
  // basta: antes do conserto de dez/2026 toda gravação criava uma linha nova
  // com revisão 1, e um computador com "1" guardado parecia em dia com
  // qualquer uma delas. Sem o instante guardado (meta antiga), não é a mesma.
  const mesmaVersao = (r) =>
    r.revisao === meta.revisao &&
    Boolean(meta.em) &&
    Math.abs(Date.parse(r.atualizadoEm) - Date.parse(meta.em)) < 2000;

  const gravarMeta = () => gravarLocal(CHAVE_META, meta);
  const avisar = (e) => {
    ultimo = e;
    op.status(e);
  };

  function falha(err) {
    if (err instanceof AcaoIndisponivel) avisar({ tipo: 'indisponivel' });
    else if (!navigator.onLine || err?.name === 'AbortError' || err instanceof TypeError) avisar({ tipo: 'offline' });
    else avisar({ tipo: 'erro', mensagem: err?.message || String(err) });
  }

  function adotar(remoto, { recebida = false } = {}) {
    const p = prepararProgramacao(JSON.parse(remoto.dados));
    meta = { chave: CHAVE_NUVEM, revisao: remoto.revisao, em: remoto.atualizadoEm, pendente: false };
    gravarMeta();
    op.aplicar(p, { por: remoto.por, em: remoto.atualizadoEm, recebida });
    avisar({ tipo: 'sincronizado', em: remoto.atualizadoEm, por: remoto.por });
  }

  const gravar = (forcar) =>
    enviar('lazer.salvar', {
      chave: CHAVE_NUVEM,
      revisaoBase: meta.revisao,
      dados: JSON.stringify(op.obter()),
      por: usuarioAtual(),
      forcar,
    });

  async function enviarAgora() {
    if (!planilhaConfigurada()) return avisar({ tipo: 'local' });
    if (ocupado) {
      deNovo = true;
      return;
    }
    ocupado = true;
    clearTimeout(timer);
    const versao = edicao;
    try {
      avisar({ tipo: 'salvando' });
      let r = await gravar(forcarProximo);
      forcarProximo = false;
      if (r.conflito) {
        const escolha = await op.decidirConflito({ por: r.por, em: r.atualizadoEm });
        if (escolha === 'deles') {
          adotar(await consultar('lazer.ler', { chave: CHAVE_NUVEM }));
          return;
        }
        r = await gravar(true);
      }
      meta.revisao = r.revisao;
      meta.em = r.atualizadoEm;
      meta.pendente = edicao !== versao; // alterou de novo enquanto enviava
      gravarMeta();
      avisar({ tipo: 'sincronizado', em: r.atualizadoEm, por: r.por });
    } catch (err) {
      falha(err);
    } finally {
      ocupado = false;
    }
    if ((deNovo || meta.pendente) && ultimo.tipo === 'sincronizado') {
      deNovo = false;
      agendar(300);
    }
  }

  function agendar(ms = ESPERA_MS) {
    clearTimeout(timer);
    timer = setTimeout(enviarAgora, ms);
  }

  /** Lê a planilha e decide: adotar, enviar o pendente, ou perguntar. */
  async function conferir({ silencioso = false } = {}) {
    if (!planilhaConfigurada()) return avisar({ tipo: 'local' });
    if (ocupado) return;
    let r;
    try {
      r = await consultar('lazer.ler', { chave: CHAVE_NUVEM });
      if (typeof r.encontrada !== 'boolean') throw new AcaoIndisponivel('Resposta antiga da planilha.');
    } catch (err) {
      if (!silencioso || meta.pendente) falha(err);
      return;
    }
    if (ocupado) return; // começou um envio enquanto lia
    if (!r.encontrada) {
      if (meta.pendente) return enviarAgora();
      return avisar({ tipo: 'publicada' });
    }
    if (mesmaVersao(r)) {
      if (meta.pendente) return enviarAgora();
      return avisar({ tipo: 'sincronizado', em: r.atualizadoEm, por: r.por });
    }
    // a planilha tem uma versão que este computador ainda não viu
    if (!meta.pendente) return adotar(r, { recebida: silencioso });
    const escolha = await op.decidirConflito({ por: r.por, em: r.atualizadoEm });
    if (escolha === 'deles') return adotar(r);
    // "a minha" vale por cima; a da outra pessoa vai para as versões substituídas
    forcarProximo = true;
    return enviarAgora();
  }

  // conexão voltou / conferência periódica
  const aoVoltar = () => {
    if (meta.pendente) enviarAgora();
    else conferir({ silencioso: true });
  };
  window.addEventListener('online', aoVoltar);
  const intervalo = setInterval(() => {
    if (!op.ativo()) return parar();
    if (document.hidden || ocupado || meta.pendente) return;
    conferir({ silencioso: true });
  }, CONFERIR_MS);

  function parar() {
    clearInterval(intervalo);
    clearTimeout(timer);
    window.removeEventListener('online', aoVoltar);
  }

  return {
    /** Primeira conferência, logo depois de a tela abrir com o rascunho local. */
    iniciar: () => conferir(),
    /** A tela mudou algo: salva aqui (quem chama) e envia daqui a pouco. */
    alterou() {
      edicao++;
      if (!meta.pendente) {
        meta.pendente = true;
        gravarMeta();
      }
      if (planilhaConfigurada()) {
        if (ultimo.tipo !== 'offline' && ultimo.tipo !== 'indisponivel') avisar({ tipo: 'salvando' });
        agendar();
      } else avisar({ tipo: 'local' });
    },
    /** Envia já (ex.: antes de sair da tela). */
    enviarAgora,
    estado: () => ultimo,
    pendente: () => meta.pendente,
    parar,
  };
}
