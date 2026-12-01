// ZIP dos downloads em lote (editor do Lazer e catálogo).
//
// Um ZIP só em vez de downloads soltos: com dezenas de arquivos o navegador
// bloqueia a rajada. JSZip vem do cdnjs e só é carregado quando alguém baixa
// mais de um arquivo.

import { baixarBlob } from '../lazer/exportar.js';

const JSZIP = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
let jszipPronto = null;

export function carregarJSZip() {
  if (window.JSZip) return Promise.resolve(window.JSZip);
  if (!jszipPronto) {
    jszipPronto = new Promise((ok, erro) => {
      const s = document.createElement('script');
      s.src = JSZIP;
      s.onload = () => (window.JSZip ? ok(window.JSZip) : erro(new Error('ZIP indisponível')));
      s.onerror = () => {
        jszipPronto = null;
        s.remove();
        erro(new Error('Não foi possível preparar o ZIP. Verifique a internet e tente de novo.'));
      };
      document.head.appendChild(s);
    });
  }
  return jszipPronto;
}

/**
 * Baixa os arquivos: um só vai direto; mais de um vai num ZIP.
 * @param {{ pasta?: string, nome: string, blob: Blob }[]} arquivos
 * @param {string} nomeZip  sem extensão
 */
export async function baixarArquivos(arquivos, nomeZip) {
  if (arquivos.length === 1) return baixarBlob(arquivos[0].blob, arquivos[0].nome);
  const JSZip = await carregarJSZip();
  const zip = new JSZip();
  const usados = new Set();
  for (const f of arquivos) {
    // dois arquivos com o mesmo nome na mesma pasta: o segundo ganha um número
    let nome = f.nome;
    const ponto = nome.lastIndexOf('.');
    for (let n = 2; usados.has(`${f.pasta || ''}/${nome}`); n++) nome = `${f.nome.slice(0, ponto)}-${n}${f.nome.slice(ponto)}`;
    usados.add(`${f.pasta || ''}/${nome}`);
    (f.pasta ? zip.folder(f.pasta) : zip).file(nome, f.blob);
  }
  // JPG, PNG e PDF já vêm comprimidos: guardar sem recomprimir é bem mais rápido
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  baixarBlob(blob, `${nomeZip}.zip`);
}
