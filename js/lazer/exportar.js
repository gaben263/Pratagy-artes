// Fontes e arquivos das peças de lazer, usados pelo editor e pelo catálogo.

import { limparCacheCap } from './kit.js';
import { PAGINAS_INFANTIL } from './pecas.js';
import { slugify } from '../utils.js';

let fontesProntas = null;

/** Fontes das peças carregadas (o Canvas não espera a fonte sozinho). */
export function carregarFontes() {
  if (!fontesProntas) {
    fontesProntas = Promise.all([
      ...['200', '400', '600', '700', '750', '800'].map((p) => document.fonts.load(`${p} 40px "Fibra One"`)),
      document.fonts.load('40px "Bebas Neue Pratagy"'),
    ]).then(() => limparCacheCap());
  }
  return fontesProntas;
}

export function nomeArquivo(a, fmt, pag, mes) {
  const p = fmt.paginas ? ` ${PAGINAS_INFANTIL[pag]}` : '';
  return slugify(`${a.nome} ${fmt.nome}${p} ${mes}`);
}

export function baixarBlob(blob, nome) {
  const url = URL.createObjectURL(blob);
  const el = document.createElement('a');
  el.href = url;
  el.download = nome;
  document.body.appendChild(el);
  el.click();
  el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export const jpg = (c) =>
  new Promise((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('Falha ao gerar a imagem.'))), 'image/jpeg', 0.92));

/**
 * PDF de uma peça de impressão, na página do tamanho dela. As peças são
 * desenhadas em 300 DPI, então o tamanho sai dos pixels: 2480×3508 px é o A4
 * (210×297 mm) e 1748×2480 px é o A5 (148×210 mm).
 */
export function pdfDaPeca(c) {
  const mm = (px) => Math.round((px * 25.4) / 300);
  const w = mm(c.width), h = mm(c.height);
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: w > h ? 'landscape' : 'portrait', unit: 'mm', format: [w, h] });
  pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h, undefined, 'FAST');
  return pdf;
}

/** Salva o canvas já desenhado: PDF no tamanho da peça (impressão) ou JPG. */
export async function salvarPeca(c, nome, tipo) {
  if (tipo === 'pdf') {
    pdfDaPeca(c).save(`${nome}.pdf`);
  } else {
    baixarBlob(await jpg(c), `${nome}.jpg`);
  }
}

/** O que vai para o registro de downloads. */
export const infoLazer = (a, fmt, tipo, mes, { pag = null, quantidade = 1, origem = '' } = {}) => ({
  setorId: 'lazer',
  setor: 'Esportes e Lazer',
  peca: origem ? `${a.nome} (${origem})` : a.nome,
  formato: fmt ? (pag != null && fmt.paginas ? `${fmt.nome}, ${PAGINAS_INFANTIL[pag] || `página ${pag + 1}`}` : fmt.nome) : 'Todos os formatos',
  tipo,
  quantidade,
  conteudo: `Programação de ${mes}`,
});
