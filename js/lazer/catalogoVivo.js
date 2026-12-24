// Catálogo dos meses do editor: as peças desenhadas na hora com a programação
// salva na planilha.
//
// As artes de novembro de 2026 são arquivos fixos (js/data/catalogData.js). Os
// meses que o editor edita (PUBLICADAS em dados.js) não têm arquivo: o catálogo
// desenha cada peça com a mesma programação que a equipe do Lazer salvou, então
// o que eles salvam é o que todos baixam, sem trocar arquivos todo mês.
//
// Os itens têm o mesmo formato dos do catalogData (titulo "Nome — Formato",
// formato, largura, altura, uso...), para a grade e o modal servirem aos dois.
// `vivo` guarda a peça a desenhar; `thumb` fica vazio e a miniatura é desenhada
// depois (miniaturaViva).

import { ATRACOES, PAGINAS_INFANTIL, recursos, desenhar, noMes } from './pecas.js';
import { imagem } from './kit.js';
import { carregar, temRascunho, prepararProgramacao, chaveMeta } from './dados.js';
import { carregarFontes } from './exportar.js';
import { consultar, lerLocal, planilhaConfigurada } from '../nuvem/planilha.js';
import { normalizeSearch } from '../utils.js';

/**
 * A programação mais recente do mês ("2027-01"): a da planilha. Fica a deste computador quando ela
 * tem alterações ainda não enviadas, ou quando a planilha não responde.
 *
 * @returns {Promise<{ prog: object, origem: 'planilha'|'local'|'publicada', em?: string }>}
 */
export async function programacaoDoMes(chave) {
  const local = () => ({ prog: carregar(chave), origem: temRascunho(chave) ? 'local' : 'publicada' });
  const meta = lerLocal(chaveMeta(chave));
  if (meta?.chave === chave && meta.pendente) return local();
  if (!planilhaConfigurada()) return local();
  try {
    const r = await consultar('lazer.ler', { chave }, { tempo: 8000 });
    if (r.encontrada) return { prog: prepararProgramacao(JSON.parse(r.dados), chave), origem: 'planilha', em: r.atualizadoEm };
    return local();
  } catch {
    return { ...local(), semConexao: true };
  }
}

/** Uma entrada por formato e página, no formato do catálogo. */
export function itensVivos(prog) {
  const itens = [];
  for (const a of ATRACOES) {
    if (!noMes(prog, a.id)) continue; // a equipe marcou que não acontece neste mês
    for (const fmt of a.formatos) {
      for (let pag = 0; pag < (fmt.paginas || 1); pag++) {
        const nome = fmt.paginas ? `${a.nome} (${PAGINAS_INFANTIL[pag].toLowerCase()})` : a.nome;
        const impressao = fmt.uso === 'impressao';
        const item = {
          id: fmt.paginas ? `${fmt.id}-${pag + 1}` : fmt.id,
          categoria: 'lazer',
          titulo: `${nome} — ${fmt.nome}`,
          formato: fmt.nome,
          uso: impressao ? 'impressao' : 'tela',
          size: impressao ? `${fmt.papel || 'A4'} Vertical` : `${fmt.w}×${fmt.h} px`,
          largura: fmt.w,
          altura: fmt.h,
          extensao: 'jpg',
          printMaterial: 'Papel couché',
          bestFormat: 'PDF',
          materialConfirmado: false,
          tags: [a.resumo.toLowerCase(), prog.mes.toLowerCase(), fmt.nome.toLowerCase()],
          thumb: '',
          vivo: { a, fmt, pag },
        };
        item.indiceBusca = normalizeSearch([item.titulo, item.size, ...item.tags].join(' '));
        itens.push(item);
      }
    }
  }
  return itens.sort((x, y) => x.titulo.localeCompare(y.titulo, 'pt-BR'));
}

/** Filtro de busca igual ao do catálogo fixo: todas as palavras precisam aparecer. */
export function buscarVivos(itens, termo) {
  const termos = normalizeSearch(termo).split(' ').filter(Boolean);
  if (!termos.length) return itens;
  const sem = (t) => t.replace(/[^a-z0-9 ]+/g, '');
  return itens.filter((i) => termos.every((t) => i.indiceBusca.includes(t) || sem(i.indiceBusca).includes(sem(t))));
}

/** Desenha a peça inteira; `erros` não vazio = texto grande demais (download bloqueado). */
export async function desenharViva(item, prog, canvas = document.createElement('canvas')) {
  const { fmt, pag } = item.vivo;
  await carregarFontes();
  const rel = desenhar(canvas, fmt, prog, await recursos(fmt, prog, imagem), pag);
  return { canvas, erros: rel.erros };
}

// Miniaturas: uma por vez (cada peça é desenhada no tamanho real), na ordem em
// que foram pedidas, para as capas da grade saírem primeiro.
const cache = new Map(); // id → Promise<dataURL>
let fila = Promise.resolve();
const LADO = 640;
let progDoCache = null;

export function miniaturaViva(item, prog) {
  if (progDoCache !== prog) {
    cache.clear();
    progDoCache = prog;
  }
  if (!cache.has(item.id)) {
    const tarefa = fila.then(async () => {
      await new Promise((r) => setTimeout(r, 0)); // deixa a tela respirar entre uma e outra
      if (progDoCache !== prog) throw new Error('Trocou de mês.'); // não atrasa as do mês escolhido
      const { canvas } = await desenharViva(item, prog);
      const k = Math.min(1, LADO / Math.max(canvas.width, canvas.height));
      const s = document.createElement('canvas');
      s.width = Math.round(canvas.width * k);
      s.height = Math.round(canvas.height * k);
      const g = s.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(canvas, 0, 0, s.width, s.height);
      return s.toDataURL('image/jpeg', 0.85);
    });
    fila = tarefa.catch(() => {});
    cache.set(item.id, tarefa);
  }
  return cache.get(item.id);
}
