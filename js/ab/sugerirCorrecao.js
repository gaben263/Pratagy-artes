// "Sugerir correção" de um prato do A&B.
//
// A placa só usa o texto da biblioteca oficial (os campos são somente leitura
// de propósito). Quem encontra um erro de grafia ou de tradução escreve como
// deveria ser; a sugestão vai para a aba "Correções A&B" da planilha e o
// Marketing a leva para a biblioteca na próxima atualização.

import { openModal, showToast } from '../ui/common.js';
import { icon } from '../ui/icons.js';
import { escapeHtml } from '../utils.js';
import { sugerirCorrecao } from '../nuvem/correcoes.js';

const campo = (id, rotulo, valor, max, dica = '') => `
  <div>
    <label for="${id}" class="mb-1 block text-sm font-bold text-slate-700">${rotulo}</label>
    <input id="${id}" type="text" maxlength="${max}" value="${escapeHtml(valor)}" autocomplete="off" spellcheck="true"
      class="w-full rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm text-slate-800 outline-none transition-colors focus:border-brand-blue" />
    ${dica ? `<p class="mt-1 text-xs text-slate-400">${dica}</p>` : ''}
  </div>`;

/** @param {{ pt: string, es: string, provisorio?: boolean }} prato */
export function abrirSugestaoCorrecao({ pt, es, provisorio = false }) {
  openModal(
    `
    <form data-form-correcao class="p-6" novalidate>
      <div class="flex items-start justify-between gap-4">
        <h2 class="font-fibra text-xl font-extrabold text-brand-deep">Sugerir correção</h2>
        <button type="button" data-close aria-label="Fechar" class="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600">${icon('x', { size: 18 })}</button>
      </div>
      <p class="mt-1 text-sm leading-relaxed text-slate-600">
        Corrija o que estiver errado. A sugestão vai para o Marketing revisar e entra na biblioteca na próxima atualização.
        ${provisorio ? '' : 'Até lá, a placa continua com o texto oficial.'}
      </p>

      <dl class="mt-4 grid gap-x-4 gap-y-1 rounded-xl bg-slate-50 px-4 py-3 text-sm sm:grid-cols-[auto_1fr]">
        <dt class="font-semibold text-slate-500">Hoje está</dt>
        <dd class="text-slate-700">${escapeHtml(pt)}</dd>
        <dt class="font-semibold text-slate-500">Em espanhol</dt>
        <dd class="text-slate-700">${escapeHtml(es)}</dd>
      </dl>

      <div class="mt-4 space-y-3">
        ${campo('corr-pt', 'Como deveria ser (português)', pt, 90)}
        ${campo('corr-es', 'Como deveria ser (espanhol)', es, 110)}
        <div>
          <label for="corr-obs" class="mb-1 block text-sm font-bold text-slate-700">Observação <span class="font-normal text-slate-400">(opcional)</span></label>
          <textarea id="corr-obs" rows="2" maxlength="300" placeholder="Ex.: na cozinha o prato é chamado de outro jeito"
            class="w-full resize-y rounded-xl border-2 border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none transition-colors focus:border-brand-blue"></textarea>
        </div>
      </div>
      <p data-erro class="mt-2 hidden text-sm font-semibold text-brand-coral" role="alert">Altere o nome ou a tradução antes de enviar.</p>

      <div class="mt-6 flex justify-end gap-3">
        <button type="button" data-close class="rounded-lg px-4 py-2 text-sm font-bold text-slate-600 transition-colors hover:bg-slate-100">Cancelar</button>
        <button type="submit" class="rounded-lg bg-brand-blue px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-brand-deep">Enviar sugestão</button>
      </div>
    </form>`,
    {
      maxWidth: 'max-w-lg',
      onMount: (dialog, fechar) => {
        const form = dialog.querySelector('[data-form-correcao]');
        const inPt = form.querySelector('#corr-pt');
        const inEs = form.querySelector('#corr-es');
        const erro = form.querySelector('[data-erro]');
        const limpo = (v) => v.replace(/\s+/g, ' ').trim();
        inPt.focus();

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const sugPt = limpo(inPt.value);
          const sugEs = limpo(inEs.value);
          const mudouPt = sugPt && sugPt !== pt;
          const mudouEs = sugEs && sugEs !== es;
          if (!mudouPt && !mudouEs) {
            erro.classList.remove('hidden');
            inPt.focus();
            return;
          }
          sugerirCorrecao({
            pt,
            es,
            sugestaoPt: mudouPt ? sugPt : '',
            sugestaoEs: mudouEs ? sugEs : '',
            observacao: limpo(form.querySelector('#corr-obs').value),
          });
          fechar();
          showToast('Sugestão enviada ao Marketing. Obrigado!', { type: 'success', duration: 4000 });
        });
      },
    }
  );
}
