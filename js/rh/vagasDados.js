// Divulgação de Vagas (RH): valores padrão e limites dos campos.
//
// Módulo sem imports de propósito: o estado inicial (js/state.js) usa
// `estadoVagasInicial`, e o editor/renderizador (js/rh/vagas.js) importa o
// estado — separar os dados evita a importação circular.

// Os benefícios do card original do RH. A pessoa pode tirar, editar e
// acrescentar; "Voltar aos benefícios padrão" restaura esta lista.
export const BENEFICIOS_PADRAO = [
  'Vale alimentação',
  'Refeições no local',
  'Staff Day',
  'Convênios com instituições de ensino',
  'Desconto em hospedagem',
  'Plano de saúde e odontológico',
  'Seguro de vida',
];

export const EMAIL_PADRAO = 'comunicados@pratagy.com.br';

// Sugestão de um toque para o campo de observação (que pode ficar vazio).
export const OBSERVACAO_SUGERIDA = 'Vagas afirmativas para pessoas com deficiência';

// Limites: a caixa azul tem duas colunas de quatro linhas; acima disso o corpo
// fica pequeno demais para ser lido no celular. Os limites de caracteres são
// os do maior texto que cabe no piso da fonte (ver js/rh/vagas.js).
export const LIMITES = {
  vagas: 8,
  beneficios: 8,
  caracteresVaga: 40,
  caracteresBeneficio: 48,
  caracteresEmail: 60,
  caracteresObservacao: 110,
};

export function estadoVagasInicial() {
  return {
    lista: [''],
    beneficios: [...BENEFICIOS_PADRAO],
    email: EMAIL_PADRAO,
    observacao: '',
  };
}

/** Só o que sai na arte: sem linhas em branco nem espaços nas pontas. */
export function itensPreenchidos(lista) {
  return (lista || []).map((t) => t.trim()).filter(Boolean);
}

export const emailValido = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((email || '').trim());
