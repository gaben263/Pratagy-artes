// Download em lote do catálogo: várias artes (ou todas) num arquivo só.
//
// Serve aos dois tipos de item da grade: as artes fixas (arquivo aprovado em
// assets/catalogo) e as do mês do editor do Lazer (desenhadas na hora com a
// programação da planilha). Cada item vira a imagem e, se pedido, o PDF de
// impressão; com mais de um formato no lote, o ZIP ganha uma pasta por formato
// (o que vai para cada TV fica junto).
//
// Item que falha (arquivo fora do ar, texto grande demais numa peça do Lazer)
// não trava o lote: fica de fora e é listado no aviso final.

import { CATEGORIAS, tamanhoMm } from '../data/catalogData.js';
import { desenharViva } from '../lazer/catalogoVivo.js';
import { nomeArquivo, jpg } from '../lazer/exportar.js';
import { catalogArquivo, catalogPDF } from '../canvas/export.js';
import { baixarRegistrando } from '../nuvem/downloads.js';
import { carregarJSZip, baixarArquivos } from './zip.js';
import { slugify } from '../utils.js';

const vaiPdf = (item, comPdf) => comPdf && item.uso === 'impressao';

/** Quantos arquivos os itens geram. */
export function contarArquivos(itens, comPdf) {
  return itens.reduce((n, i) => n + (vaiPdf(i, comPdf) ? 2 : 1), 0);
}

function pdfA4(c) {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [210, 297] });
  pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  return pdf.output('blob');
}

/** Arquivos de um item: [{ nome, blob, pdf? }]. Lança erro com mensagem para a pessoa. */
async function arquivosDe(item, comPdf, prog) {
  if (item.vivo) {
    const { a, fmt, pag } = item.vivo;
    const { canvas, erros } = await desenharViva(item, prog);
    if (erros.length) throw new Error('texto grande demais');
    const nome = nomeArquivo(a, fmt, pag, prog.mes);
    const out = [{ nome: `${nome}.jpg`, blob: await jpg(canvas) }];
    if (vaiPdf(item, comPdf)) out.push({ nome: `${nome}.pdf`, blob: pdfA4(canvas), pdf: true });
    return out;
  }
  const out = [await catalogArquivo(item, item.titulo)];
  if (vaiPdf(item, comPdf)) out.push({ ...(await catalogPDF({ arquivo: item.arquivo, ...tamanhoMm(item) }, item.titulo)), pdf: true });
  return out;
}

/**
 * Gera e baixa o lote.
 * @param {object}   o
 * @param {object[]} o.itens        itens do catálogo
 * @param {boolean}  o.comPdf       inclui o PDF das peças de impressão
 * @param {object}   [o.prog]       programação do Lazer (itens do mês do editor)
 * @param {object}   o.setor        setor da tela (nome, para o registro e o ZIP)
 * @param {(feitos: number, total: number, fase?: string) => void} o.progresso
 * @returns {Promise<{ baixados: number, pulados: string[] }>}
 */
export async function baixarLote({ itens, comPdf, prog, setor, progresso }) {
  const total = contarArquivos(itens, comPdf);
  const porFormato = new Set(itens.map((i) => i.formato || '')).size > 1;
  const arquivos = [];
  const pulados = [];
  let feitos = 0;
  progresso(0, total);

  if (total > 1) await carregarJSZip(); // falha de internet aparece antes de gerar tudo
  for (const item of itens) {
    const n = vaiPdf(item, comPdf) ? 2 : 1;
    try {
      for (const f of await arquivosDe(item, comPdf, prog)) {
        const pasta = porFormato ? item.formato : '';
        arquivos.push({ pasta: f.pdf ? (pasta ? `${pasta} (PDF)` : 'PDF') : pasta, nome: f.nome, blob: f.blob });
      }
    } catch (err) {
      console.warn('Ficou de fora do lote:', item.titulo, err);
      pulados.push(item.titulo.replace(' — ', ', '));
    }
    feitos += n;
    progresso(feitos, total);
    await new Promise((r) => setTimeout(r, 0)); // deixa a tela respirar entre artes
  }
  if (!arquivos.length) return { baixados: 0, pulados };

  const categoria = itens[0].categoria;
  const nomes = [...new Set(itens.map((i) => i.titulo.split(' — ')[0]))];
  const formatos = [...new Set(itens.map((i) => i.formato).filter(Boolean))];
  const lazerVivo = itens.some((i) => i.vivo);
  await baixarRegistrando(
    {
      setorId: categoria,
      setor: setor?.nome || CATEGORIAS[categoria]?.nome || categoria,
      peca: nomes.length === 1 ? `${nomes[0]} (catálogo)` : `${nomes.length} artes (lote do catálogo): ${nomes.join(', ')}`,
      formato: formatos.join(', '),
      tipo: arquivos.length > 1 ? 'ZIP' : arquivos[0].nome.split('.').pop().toUpperCase(),
      quantidade: arquivos.length,
      conteudo: lazerVivo && prog ? `Programação de ${prog.mes}` : '',
    },
    async () => {
      if (arquivos.length > 1) progresso(total, total, 'zip');
      const base = lazerVivo && prog ? `programacao lazer ${prog.mes}` : `artes ${setor?.nome || categoria}`;
      await baixarArquivos(arquivos, slugify(base));
    }
  );
  return { baixados: arquivos.length, pulados };
}
