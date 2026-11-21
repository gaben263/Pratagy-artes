// Fontes e arquivos das peças de lazer, usados pelo editor e pelo catálogo.

import { limparCacheCap } from './kit.js';
import { PAGINAS_INFANTIL } from './pecas.js';
import { slugify } from '../utils.js';

let fontesProntas = null;

/** Fontes das peças carregadas (o Canvas não espera a fonte sozinho). */
export function carregarFontes() {
  if (!fontesProntas) {
    fontesProntas = Promise.all([
      ...['400', '600', '700', '750', '800'].map((p) => document.fonts.load(`${p} 40px "Fibra One"`)),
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

/** Salva o canvas já desenhado: PDF A4 (impressão) ou JPG. */
export async function salvarPeca(c, nome, tipo) {
  if (tipo === 'pdf') {
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [210, 297] });
    pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    pdf.save(`${nome}.pdf`);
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
