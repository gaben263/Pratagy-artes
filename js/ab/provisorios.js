// Pratos provisórios do A&B: cadastrados pela equipe na hora, guardados numa
// planilha do Google e visíveis na busca de todos os computadores até o
// Marketing incluí-los na biblioteca oficial (.docx).
//
// A planilha recebe os dados pela ponte comum (js/nuvem/planilha.js, aba
// "Provisórios"). Sem a planilha, ou sem internet, o prato fica guardado neste
// navegador e o envio é tentado de novo a cada visita — a placa nunca deixa de
// sair por causa da planilha.
//
// Quando um provisório entra na biblioteca oficial, ele some daqui sozinho:
// docxLibrary.js descarta o provisório cujo nome já existe no .docx.

import { normalizeSearch } from '../utils.js';
import { planilhaConfigurada, consultar, enviar as enviarPlanilha, lerLocal as lerJson, gravarLocal, novoId } from '../nuvem/planilha.js';

const CHAVE_PENDENTES = 'pratagy-ab-provisorios-pendentes';
const CHAVE_CACHE = 'pratagy-ab-provisorios-cache';

let remotos = [];
let pendentes = lerLocal(CHAVE_PENDENTES);
let carregamento = null;
let carregadoEm = 0;
const RELER_APOS_MS = 60 * 1000;
const ouvintes = new Set();

function lerLocal(chave) {
  const lista = lerJson(chave, []);
  return Array.isArray(lista) ? lista : [];
}

function avisar() {
  for (const fn of ouvintes) {
    try {
      fn();
    } catch (err) {
      console.error(err);
    }
  }
}

/** Ser avisado quando a lista muda (carregou da planilha, cadastro novo). */
export function aoMudarProvisorios(fn) {
  ouvintes.add(fn);
  return () => ouvintes.delete(fn);
}

function paraEntrada(p, { pendente = false } = {}) {
  return {
    id: `prov-${p.id}`,
    categoria: p.categoria || 'Provisório',
    pt: p.pt,
    es: p.es,
    origem: 'provisorio',
    provisorio: true,
    pendente,
    searchKey: normalizeSearch(`${p.pt} ${p.es}`),
  };
}

/** Provisórios conhecidos agora (planilha + os ainda não enviados daqui). */
export function getProvisorios() {
  const vistos = new Set();
  const saida = [];
  for (const [lista, pendente] of [[pendentes, true], [remotos, false]]) {
    for (const p of lista) {
      const chave = normalizeSearch(p.pt);
      if (!p.pt || vistos.has(chave)) continue;
      vistos.add(chave);
      saida.push(paraEntrada(p, { pendente }));
    }
  }
  return saida;
}

const enviar = (prato) => enviarPlanilha('provisorios.cadastrar', prato);

/** Tenta mandar os que ficaram guardados aqui. Não lança erro. */
async function enviarPendentes() {
  if (!planilhaConfigurada() || !pendentes.length) return;
  for (const prato of [...pendentes]) {
    try {
      await enviar(prato);
      pendentes = pendentes.filter((p) => p.id !== prato.id);
      remotos = [...remotos.filter((p) => p.id !== prato.id), prato];
      gravarLocal(CHAVE_PENDENTES, pendentes);
    } catch (err) {
      console.warn('Prato provisório ainda não enviado à planilha:', err);
      break; // sem conexão: os próximos falhariam igual
    }
  }
  avisar();
}

/**
 * Carrega a lista da planilha (uma vez por sessão; `forcar` recarrega).
 * Sem conexão, usa a última lista recebida neste navegador.
 */
export function carregarProvisorios({ forcar = false } = {}) {
  if (carregamento && !forcar) return carregamento;
  carregamento = (async () => {
    if (!planilhaConfigurada()) {
      remotos = [];
      avisar();
      return getProvisorios();
    }
    try {
      const dados = await consultar('provisorios.listar', {}, { tempo: 10000 });
      if (!Array.isArray(dados.pratos)) throw new Error('Resposta inesperada da planilha.');
      remotos = dados.pratos;
      carregadoEm = Date.now();
      gravarLocal(CHAVE_CACHE, remotos);
    } catch (err) {
      console.warn('Planilha de provisórios indisponível, usando a última cópia:', err);
      remotos = lerLocal(CHAVE_CACHE);
    }
    avisar();
    await enviarPendentes();
    return getProvisorios();
  })();
  return carregamento;
}

/**
 * Relê a planilha se a última leitura tiver mais de 1 minuto. As telas de
 * busca do A&B chamam ao abrir: um computador com o sistema aberto desde
 * cedo passa a ver o prato que outro cadastrou depois.
 */
export function atualizarProvisoriosSeAntigos() {
  if (!planilhaConfigurada() || Date.now() - carregadoEm < RELER_APOS_MS) return;
  carregarProvisorios({ forcar: true });
}

/**
 * Cadastra um prato provisório. Sempre guarda aqui primeiro, depois tenta a
 * planilha: o prato já pode ir para a placa mesmo se o envio falhar.
 *
 * @returns {Promise<{entrada: object, enviado: boolean}>}
 */
export async function cadastrarProvisorio({ pt, es, categoria, revisao, tela }) {
  const id = novoId();
  const prato = { id, pt, es, categoria, revisao, tela, data: new Date().toISOString() };
  pendentes = [...pendentes, prato];
  gravarLocal(CHAVE_PENDENTES, pendentes);
  avisar();

  let enviado = false;
  if (planilhaConfigurada()) {
    try {
      await enviar(prato);
      pendentes = pendentes.filter((p) => p.id !== id);
      remotos = [...remotos, prato];
      gravarLocal(CHAVE_PENDENTES, pendentes);
      gravarLocal(CHAVE_CACHE, remotos);
      enviado = true;
      avisar();
    } catch (err) {
      console.warn('Cadastro guardado neste computador; a planilha será tentada de novo:', err);
    }
  }
  return { entrada: paraEntrada(prato, { pendente: !enviado }), enviado };
}
