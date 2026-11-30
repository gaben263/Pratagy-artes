// Baixar várias peças do Lazer de uma vez.
//
// A janela lista todas as peças da biblioteca (as do mês já marcadas) e os
// formatos disponíveis. A pessoa baixa tudo ou escolhe o que quer; as peças são
// desenhadas uma a uma com a programação em edição e vão num único ZIP,
// separadas em pastas por formato (o que vai para cada TV fica junto). Um ZIP
// evita o navegador bloquear dezenas de downloads seguidos.
//
// Peça com texto grande demais (erro de encaixe) não trava o lote: fica de fora
// e é avisada no fim.

import { icon } from './icons.js';
import { escapeHtml, slugify } from '../utils.js';
import { openModal, showToast } from './common.js';
import { comemorar } from './confetti.js';
import { baixarRegistrando } from '../nuvem/downloads.js';
import { ATRACOES, PAGINAS_INFANTIL, recursos, desenhar, noMes } from '../lazer/pecas.js';
import { imagem } from '../lazer/kit.js';
import { carregarFontes, nomeArquivo, baixarBlob, jpg } from '../lazer/exportar.js';

const JSZIP = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
let jszipPronto = null;

/** JSZip só é carregado quando alguém baixa em lote. */
function carregarJSZip() {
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

const GRUPOS = [
  { id: 'programacao', nome: 'Programações' },
  { id: 'atracao', nome: 'Atrações' },
];
const grupoDe = (a) => a.grupo || 'atracao';

/** Formatos na ordem em que aparecem nas peças (A4, TV vertical, TV horizontal, Feed, Stories). */
const FORMATOS = [...new Set(ATRACOES.flatMap((a) => a.formatos.map((f) => f.nome)))];

// A escolha fica guardada enquanto a página estiver aberta.
let escolha = null; // { pecas: Set<id>, formatos: Set<nome>, pdf: boolean }

/** Arquivos que a escolha gera: [atração, formato, página]. */
function tarefasDe(e) {
  return ATRACOES.filter((a) => e.pecas.has(a.id)).flatMap((a) =>
    a.formatos
      .filter((f) => e.formatos.has(f.nome))
      .flatMap((f) => Array.from({ length: f.paginas || 1 }, (_, p) => [a, f, p]))
  );
}

/**
 * Abre a janela de download em lote.
 * @param {object} prog          programação em edição
 * @param {(id: string) => string} miniatura  imagem do menu de cada peça
 */
export function abrirLoteLazer(prog, miniatura) {
  const doMes = ATRACOES.filter((a) => noMes(prog, a.id)).map((a) => a.id);
  if (!escolha) escolha = { pecas: new Set(doMes), formatos: new Set(FORMATOS), pdf: false };
  let gerando = false;

  const itemHtml = (a) => {
    const fora = !noMes(prog, a.id);
    const arquivos = a.formatos.reduce((s, f) => s + (f.paginas || 1), 0);
    return `
      <li>
        <label class="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-transparent p-1.5 pr-2 transition-colors hover:bg-slate-50 has-[:checked]:border-brand-light has-[:checked]:bg-brand-light/30">
          <input type="checkbox" data-peca="${a.id}" class="h-4 w-4 shrink-0 accent-brand-deep" />
          <img src="${miniatura(a.id)}" alt="" width="27" height="36"
            class="h-9 w-[27px] shrink-0 rounded bg-slate-200 object-cover ring-1 ring-slate-900/10 ${fora ? 'opacity-40 grayscale' : ''}" />
          <span class="min-w-0">
            <span class="block truncate font-fibra text-sm font-bold ${fora ? 'text-slate-400' : 'text-slate-700'}">${escapeHtml(a.nome)}</span>
            <span class="block truncate text-[11px] ${fora ? 'font-semibold text-amber-600' : 'text-slate-400'}">
              ${fora ? 'Fora deste mês · ' : ''}${arquivos} ${arquivos === 1 ? 'arquivo' : 'arquivos'}</span>
          </span>
        </label>
      </li>`;
  };

  const lista = GRUPOS.map((g) => {
    let pecas = ATRACOES.filter((a) => grupoDe(a) === g.id);
    if (g.id === 'atracao') pecas = [...pecas].sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
    if (!pecas.length) return '';
    return `
      <fieldset>
        <legend class="mb-1 px-1 font-fibra text-xs font-extrabold uppercase tracking-wide text-slate-400">${g.nome}</legend>
        <ul class="grid gap-1 sm:grid-cols-2" role="list">${pecas.map(itemHtml).join('')}</ul>
      </fieldset>`;
  }).join('');

  const chip = (nome) => `
    <label class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-2 border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-500 transition-colors has-[:checked]:border-brand-deep has-[:checked]:bg-brand-light/40 has-[:checked]:text-brand-deep">
      <input type="checkbox" data-formato-lote="${escapeHtml(nome)}" class="h-3.5 w-3.5 accent-brand-deep" /> ${escapeHtml(nome)}
    </label>`;

  const atalho = (acao, texto) =>
    `<button type="button" data-atalho="${acao}" class="rounded-lg px-2.5 py-1.5 text-xs font-bold text-brand-blue transition-colors hover:bg-brand-light/40">${texto}</button>`;

  const html = `
    <div class="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
      <div class="min-w-0">
        <h2 class="font-fibra text-lg font-extrabold text-brand-deep">Baixar peças de ${escapeHtml(prog.mes)}</h2>
        <p class="mt-0.5 text-xs text-slate-500">Marque as peças e os formatos. Tudo vem num arquivo ZIP, com uma pasta por formato.</p>
      </div>
      <button type="button" data-close aria-label="Fechar" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">${icon('x', { size: 18 })}</button>
    </div>
    <div class="max-h-[60vh] overflow-y-auto px-5 py-4">
      <div class="flex flex-wrap items-center gap-1">
        <span class="mr-1 text-xs font-bold text-slate-500">Selecionar:</span>
        ${atalho('todas', 'Todas')}${atalho('mes', 'Só as do mês')}${atalho('nenhuma', 'Nenhuma')}
      </div>
      <div class="mt-3 grid gap-4">${lista}</div>
      <div class="mt-5 border-t border-slate-100 pt-4">
        <p class="mb-2 text-xs font-bold text-slate-500">Formatos</p>
        <div class="flex flex-wrap gap-1.5">${FORMATOS.map(chip).join('')}</div>
        <label class="mt-3 flex cursor-pointer items-center gap-2 text-xs text-slate-600">
          <input type="checkbox" data-pdf class="h-4 w-4 accent-brand-deep" />
          Incluir também o PDF das peças A4, para imprimir
        </label>
      </div>
    </div>
    <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-5 py-3">
      <p data-resumo class="text-xs font-semibold text-slate-500" aria-live="polite"></p>
      <div class="flex gap-2">
        <button type="button" data-close class="rounded-lg px-4 py-2 text-sm font-bold text-slate-600 transition-colors hover:bg-slate-100">Cancelar</button>
        <button type="button" data-gerar
          class="inline-flex items-center gap-2 rounded-lg bg-brand-blue px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-50">
          ${icon('download', { size: 16 })} Baixar
        </button>
      </div>
    </div>`;

  openModal(html, {
    maxWidth: 'max-w-2xl',
    onMount(dialog, fechar) {
      const btn = dialog.querySelector('[data-gerar]');

      const pintar = () => {
        dialog.querySelectorAll('[data-peca]').forEach((el) => (el.checked = escolha.pecas.has(el.dataset.peca)));
        dialog.querySelectorAll('[data-formato-lote]').forEach((el) => (el.checked = escolha.formatos.has(el.dataset.formatoLote)));
        dialog.querySelector('[data-pdf]').checked = escolha.pdf;
        const tarefas = tarefasDe(escolha);
        const pdfs = escolha.pdf ? tarefas.filter(([, f]) => f.uso === 'impressao').length : 0;
        const total = tarefas.length + pdfs;
        const pecas = new Set(tarefas.map(([a]) => a.id)).size;
        dialog.querySelector('[data-resumo]').textContent = total
          ? `${pecas} ${pecas === 1 ? 'peça' : 'peças'} · ${total} ${total === 1 ? 'arquivo' : 'arquivos'}`
          : 'Nada marcado';
        if (!gerando) {
          btn.disabled = !total;
          btn.innerHTML = `${icon('download', { size: 16 })} ${total > 1 ? `Baixar ${total} arquivos (ZIP)` : 'Baixar'}`;
        }
      };

      dialog.addEventListener('change', (e) => {
        const el = e.target;
        if (el.dataset.peca) {
          if (el.checked) escolha.pecas.add(el.dataset.peca);
          else escolha.pecas.delete(el.dataset.peca);
        } else if (el.dataset.formatoLote) {
          if (el.checked) escolha.formatos.add(el.dataset.formatoLote);
          else escolha.formatos.delete(el.dataset.formatoLote);
        } else if ('pdf' in el.dataset) {
          escolha.pdf = el.checked;
        }
        pintar();
      });

      dialog.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b || gerando) return;
        const at = b.dataset.atalho;
        if (at) {
          escolha.pecas = new Set(at === 'todas' ? ATRACOES.map((a) => a.id) : at === 'mes' ? doMes : []);
          if (at !== 'nenhuma' && !escolha.formatos.size) escolha.formatos = new Set(FORMATOS);
          return pintar();
        }
        if ('gerar' in b.dataset) {
          gerando = true;
          dialog.querySelectorAll('input, [data-atalho]').forEach((el) => (el.disabled = true));
          try {
            const ok = await gerar(prog, tarefasDe(escolha), escolha.pdf, btn);
            if (ok) fechar();
          } finally {
            gerando = false;
            dialog.querySelectorAll('input, [data-atalho]').forEach((el) => (el.disabled = false));
            if (document.body.contains(dialog)) pintar();
          }
        }
      });

      pintar();
    },
  });
}

/** PDF A4 de um canvas já desenhado, como Blob. */
function pdfA4(c) {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [210, 297] });
  pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  return pdf.output('blob');
}

/** Desenha e baixa. Devolve true quando algo foi baixado. */
async function gerar(prog, tarefas, comPdf, btn) {
  const pdfs = comPdf ? tarefas.filter(([, f]) => f.uso === 'impressao').length : 0;
  const total = tarefas.length + pdfs;
  if (!total) return false;
  const progresso = (n) =>
    (btn.innerHTML = `${icon('spinner', { size: 16, className: 'spinner' })} Gerando ${n} de ${total}…`);
  progresso(0);

  const off = document.createElement('canvas');
  const arquivos = []; // { pasta, nome, blob }
  const pulados = [];
  let n = 0;
  try {
    const [JSZip] = await Promise.all([total > 1 ? carregarJSZip() : null, carregarFontes()]);
    for (const [a, fmt, p] of tarefas) {
      const rel = desenhar(off, fmt, prog, await recursos(fmt, prog, imagem), p);
      const vaiPdf = comPdf && fmt.uso === 'impressao';
      if (rel.erros.length) {
        pulados.push(`${a.nome} (${fmt.nome}${fmt.paginas ? `, ${PAGINAS_INFANTIL[p].toLowerCase()}` : ''})`);
        n += vaiPdf ? 2 : 1;
        progresso(n);
        continue;
      }
      const nome = nomeArquivo(a, fmt, p, prog.mes);
      arquivos.push({ pasta: fmt.nome, nome: `${nome}.jpg`, blob: await jpg(off) });
      progresso(++n);
      if (vaiPdf) {
        arquivos.push({ pasta: `${fmt.nome} (PDF)`, nome: `${nome}.pdf`, blob: pdfA4(off) });
        progresso(++n);
      }
      await new Promise((r) => setTimeout(r, 0)); // deixa a tela respirar entre peças
    }
    if (!arquivos.length) {
      showToast(`Nenhuma peça pôde ser gerada: texto grande demais em ${pulados.join(', ')}.`, { type: 'error', duration: 7000 });
      return false;
    }

    const pecas = [...new Set(tarefas.map(([a]) => a.nome))];
    const formatos = [...new Set(tarefas.map(([, f]) => f.nome))];
    const info = {
      setorId: 'lazer',
      setor: 'Esportes e Lazer',
      peca: pecas.length === 1 ? pecas[0] : `${pecas.length} peças (lote): ${pecas.join(', ')}`,
      formato: formatos.join(', '),
      tipo: arquivos.length > 1 ? 'ZIP' : arquivos[0].nome.endsWith('.pdf') ? 'PDF' : 'JPG',
      quantidade: arquivos.length,
      conteudo: `Programação de ${prog.mes}`,
    };
    await baixarRegistrando(info, async () => {
      if (arquivos.length === 1) return baixarBlob(arquivos[0].blob, arquivos[0].nome);
      btn.innerHTML = `${icon('spinner', { size: 16, className: 'spinner' })} Montando o ZIP…`;
      const zip = new JSZip();
      for (const f of arquivos) zip.folder(f.pasta).file(f.nome, f.blob);
      // JPG e PDF já vêm comprimidos: guardar sem recomprimir é bem mais rápido
      const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
      baixarBlob(blob, `${slugify(`programacao lazer ${prog.mes}`)}.zip`);
    });

    if (pulados.length) {
      showToast(`${arquivos.length} arquivos baixados. Ficaram de fora por texto grande demais: ${pulados.join(', ')}.`, { type: 'info', duration: 8000 });
    } else {
      showToast(`${arquivos.length} ${arquivos.length === 1 ? 'arquivo baixado' : 'arquivos baixados'}.`, { type: 'success' });
    }
    comemorar();
    return true;
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Não foi possível gerar as peças. Tente de novo.', { type: 'error' });
    return false;
  }
}
