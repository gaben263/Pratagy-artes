// Ponte com a planilha "Sistema de Artes – dados" (Google Planilhas).
//
// Uma planilha, uma aba por uso, e um Apps Script publicado como App da Web que
// recebe todos os pedidos (tools/apps-script/roteador.gs). Cada pedido diz a
// ação: 'provisorios.listar', 'lazer.salvar', 'downloads.registrar'...
//
// Nada no sistema depende da planilha para funcionar: sem internet, cada uso
// guarda neste navegador e tenta de novo depois.

// URL do App da Web (termina em /exec). Vazia = tudo só local.
export const PLANILHA_URL =
  'https://script.google.com/macros/s/AKfycbw0zftOPZbyXp9Q1w-OYGt0UC2jxFISVqJYsmN5OKdOwLIOWHpURr-tGAOwTC4IxNjw/exec';

export const planilhaConfigurada = () => Boolean(PLANILHA_URL);

/** Erro de uma ação que o código publicado ainda não conhece (planilha não atualizada). */
export class AcaoIndisponivel extends Error {}

async function comTempoLimite(url, opcoes, ms) {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), ms);
  try {
    return await fetch(url, { ...opcoes, signal: controle.signal, redirect: 'follow' });
  } finally {
    clearTimeout(timer);
  }
}

async function ler(resposta, acao) {
  const dados = await resposta.json();
  if (!dados || typeof dados !== 'object') throw new Error('Resposta inesperada da planilha.');
  // O código antigo da planilha (só provisórios) ignora a ação: num GET devolve a
  // lista de pratos, num POST tenta cadastrar um prato e recusa por falta de nome.
  const antigo = !acao.startsWith('provisorios.') && (
    (dados.ok && Array.isArray(dados.pratos)) || /Nome em português e espanhol/.test(dados.erro || '')
  );
  if (antigo) throw new AcaoIndisponivel(`A planilha ainda não tem a ação ${acao}: publique a versão nova do código.`);
  if (!dados.ok) {
    const erro = String(dados.erro || 'A planilha recusou o pedido.');
    if (/^Ação desconhecida/.test(erro)) throw new AcaoIndisponivel(erro);
    throw new Error(erro);
  }
  return dados;
}

/** GET: leitura. */
export async function consultar(acao, params = {}, { tempo = 12000 } = {}) {
  if (!planilhaConfigurada()) throw new Error('Planilha não configurada.');
  const q = new URLSearchParams({ ...params, acao, t: String(Date.now()) });
  return ler(await comTempoLimite(`${PLANILHA_URL}?${q}`, {}, tempo), acao);
}

/** POST: gravação. text/plain evita a consulta prévia de CORS, que o Apps Script não responde. */
export async function enviar(acao, dados = {}, { tempo = 20000 } = {}) {
  if (!planilhaConfigurada()) throw new Error('Planilha não configurada.');
  const resposta = await comTempoLimite(
    PLANILHA_URL,
    { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...dados, acao }) },
    tempo
  );
  return ler(resposta, acao);
}

// ------------------------------------------------- armazenamento local seguro

export function lerLocal(chave, padrao = null) {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? JSON.parse(bruto) : padrao;
  } catch {
    return padrao;
  }
}

export function gravarLocal(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
    return true;
  } catch {
    return false; // aba anônima, bloqueio ou cota: segue só em memória
  }
}

/**
 * Fila de envios que sobrevive a falta de internet e a recarregar a página.
 * Cada item tem `id`; a planilha descarta repetidos, então reenviar é seguro.
 *
 * @param {{ chave: string, acao: string, lote?: number, max?: number, corpo?: (itens: object[]) => object }} op
 *   lote: quantos itens por pedido; corpo: como o lote vira o pedido (padrão { itens }).
 */
export function criarFila({ chave, acao, lote = 100, max = 1000, corpo = (itens) => ({ itens }) }) {
  let enviando = null;
  const pendentes = () => {
    const l = lerLocal(chave, []);
    return Array.isArray(l) ? l : [];
  };

  async function enviarPendentes() {
    if (!planilhaConfigurada()) return;
    if (enviando) return enviando;
    // O "finally" vem depois da atribuição: com a fila vazia a função termina na
    // hora, e um `enviando = null` dentro dela rodaria antes de `enviando` receber
    // a promessa, travando a fila para sempre.
    enviando = (async () => {
      try {
        let fila = pendentes();
        while (fila.length) {
          const parte = fila.slice(0, lote);
          await enviar(acao, corpo(parte));
          const enviados = new Set(parte.map((i) => i.id));
          fila = pendentes().filter((i) => !enviados.has(i.id)); // relê: pode ter entrado item novo
          gravarLocal(chave, fila);
        }
      } catch (err) {
        // sem internet ou planilha desatualizada: fica para a próxima tentativa
        console.warn(`Planilha: ${acao} pendente (${pendentes().length}).`, err.message || err);
      }
    })().finally(() => {
      enviando = null;
    });
    return enviando;
  }

  function adicionar(item) {
    const fila = [...pendentes(), item].slice(-max); // nunca cresce sem limite
    gravarLocal(chave, fila);
    enviarPendentes();
  }

  return { adicionar, enviarPendentes, pendentes };
}

export const novoId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
