// Programação de lazer de cada mês, em campos editáveis.
//
// PUBLICADAS traz a versão oficial de cada mês (js/lazer/programacoes/). O que o
// usuário edita fica salvo neste navegador (localStorage) e na planilha do
// Sistema de Artes (js/lazer/nuvem.js), que leva a edição aos outros
// computadores. Cada mês tem o seu rascunho e a sua linha na planilha: editar
// janeiro não mexe em dezembro.
//
// Mês novo: crie programacoes/<ano-mês>.js, importe aqui e acrescente em
// PUBLICADAS. Um mês passado some sozinho do catálogo e do editor; o arquivo
// dele pode ser apagado depois. Para publicar uma correção que descarte os
// rascunhos de um mês, troque a `versao` no arquivo dele.

import dezembro2026 from './programacoes/2026-12.js';
import janeiro2027 from './programacoes/2027-01.js';

const PUBLICADAS = {
  '2026-12': dezembro2026,
  '2027-01': janeiro2027,
};

/** Mês corrente ("2026-12"). */
export function mesDeHoje() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Meses que se pode ver e editar: do corrente em diante (ou o último, se todos passaram). */
export function mesesDisponiveis() {
  const todos = Object.keys(PUBLICADAS).sort();
  const validos = todos.filter((m) => m >= mesDeHoje());
  return validos.length ? validos : todos.slice(-1);
}

// Mês aberto no catálogo e no editor: quem escolhe janeiro num encontra janeiro no outro.
let aberto = null;
export function mesAberto() {
  const meses = mesesDisponiveis();
  return meses.includes(aberto) ? aberto : meses[0];
}
export function abrirMes(chave) {
  aberto = chave;
}

/** Mês ("2027-01") de uma programação, pelo começo da versão. */
export const chaveDaProgramacao = (p) => p.versao.slice(0, 7);

// Dezembro de 2026 é de quando só havia um mês: segue na chave sem sufixo, para
// não perder o rascunho de quem já editou.
const comMes = (nome, chave) => (chave === '2026-12' ? nome : `${nome}-${chave}`);
const chaveRascunho = (chave) => comMes('pratagy-lazer-programacao', chave);
/** Onde a sincronização guarda a situação de cada mês neste navegador. */
export const chaveMeta = (chave) => comMes('pratagy-lazer-nuvem', chave);

export const DIAS_SEMANA = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];

const copia = (o) => JSON.parse(JSON.stringify(o));

/** A programação oficial do mês, sem edições. */
export const programacaoPublicada = (chave) => copia(PUBLICADAS[chave]);

/** Rascunho deste navegador, ou a programação publicada se não houver um válido. */
export function carregar(chave) {
  try {
    const salvo = JSON.parse(localStorage.getItem(chaveRascunho(chave)) || 'null');
    if (salvo && salvo.versao === PUBLICADAS[chave].versao) return completar(salvo, chave);
  } catch {
    // rascunho corrompido: segue com a publicada
  }
  return programacaoPublicada(chave);
}

/**
 * Preenche campos que não existiam quando a programação foi salva. Peça criada depois
 * e que não é do mês continua fora: senão apareceria vazia no catálogo dele.
 */
function completar(p, chave) {
  const base = programacaoPublicada(chave);
  for (const k of Object.keys(base)) {
    if (p[k] !== undefined) continue;
    p[k] = base[k];
    if (base.foraDoMes?.includes(k) && Array.isArray(p.foraDoMes) && !p.foraDoMes.includes(k)) p.foraDoMes.push(k);
  }
  return p;
}

/** Programação vinda de fora (planilha): valida, marca a versão atual e completa campos novos. */
export function prepararProgramacao(p, chave) {
  if (!p || typeof p !== 'object' || !p.teatral || !p.musica) throw new Error('Programação inválida na planilha.');
  p.versao = PUBLICADAS[chave].versao;
  return completar(p, chave);
}

/** Salva o rascunho no mês da programação. Imagens enviadas (pôster) podem estourar a cota: avisa sem quebrar. */
export function salvar(p) {
  try {
    localStorage.setItem(chaveRascunho(chaveDaProgramacao(p)), JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}

export function temRascunho(chave) {
  return Boolean(localStorage.getItem(chaveRascunho(chave)));
}

export function descartarRascunho(chave) {
  localStorage.removeItem(chaveRascunho(chave));
  return programacaoPublicada(chave);
}
