// Programação de lazer do mês, em campos editáveis.
//
// PROGRAMACAO_PUBLICADA é a versão oficial (a mesma das peças prontas do
// catálogo). O que o usuário edita fica salvo neste navegador (localStorage) e
// na planilha do Sistema de Artes (js/lazer/nuvem.js), que leva a edição aos
// outros computadores.
//
// Para virar o mês: atualize este objeto junto com as peças do catálogo e
// troque VERSAO (o rascunho antigo de quem editou o mês passado é descartado).

export const VERSAO = '2026-12-b';
const CHAVE = 'pratagy-lazer-programacao';

const TP = 'Tablado próximo ao teatro';
const PG = 'Área do playground';
const AK = 'Área kids';
const A = (hora, atividade, local = '') => ({ hora, atividade, local });

export const PROGRAMACAO_PUBLICADA = {
  versao: VERSAO,
  mes: 'Dezembro',
  // Selo de todas as peças que o levam (Programação Completa e Infantil): um id de
  // SELOS em pecas.js. O editor escolhe o mês pelo selo, então `mes` acompanha `seloMes`.
  seloMes: 'dezembro',

  teatral: {
    linhas: [
      { dia: 'Segunda-feira', datas: '7 e 14', atracao: 'Show de Mágica', complemento: 'Com o mágico Jesus Rojo', horario: '20h00', local: 'No teatro' },
      { dia: 'Terça-feira', datas: '', atracao: 'Show Udara', complemento: 'Dança afro-brasileira', horario: '21h00', local: 'No teatro' },
      { dia: 'Quarta-feira', datas: '', atracao: 'Show Samba', complemento: '', horario: '21h00', local: 'No teatro' },
      { dia: 'Quinta-feira', datas: '', atracao: 'Show Nordeste', complemento: '', horario: '21h00', local: 'No teatro' },
      { dia: 'Sexta-feira', datas: '4 e 18', atracao: 'Xou da Xôxa', complemento: '', horario: '20h00', local: 'No teatro' },
      { dia: 'Sexta-feira', datas: '11 e 25', atracao: 'Show Fadas e Duendes', complemento: '', horario: '20h00', local: 'No teatro' },
      { dia: 'Sábado', datas: '', atracao: 'Tributo a Michael Jackson', complemento: '', horario: '21h00', local: 'No teatro' },
      { dia: 'Domingo', datas: '', atracao: 'Cine Pratagy', complemento: 'Operação Presente', horario: '19h30', local: 'No teatro' },
    ],
    nota: 'Nas demais segundas-feiras não há espetáculo no teatro.',
  },

  // Entram na Programação Completa junto com os Shows Teatrais (em ordem de dia e
  // horário). Uma atração que já está nos Shows Teatrais não é repetida. Com mais
  // cards, a peça aperta a manchete e os espaços antes de diminuir os cards.
  outras: {
    linhas: [
      { dia: 'Segunda e terça', datas: '7 e 15', atracao: 'Festa da Espuma', complemento: '', horario: '14h00', local: 'Na área kids' },
      { dia: 'Segunda-feira', datas: '21', atracao: 'Solstício de Verão', complemento: 'DJ Prestígio e alongamento com Sax', horario: '15h00', local: 'Na praia' },
      { dia: 'Terça-feira', datas: '8 e 15', atracao: 'Dance Party Pratagy', complemento: 'Com a equipe Peixe-Boi', horario: '16h00', local: 'Na piscina' },
      { dia: 'Terça e quarta', datas: '22 e 30', atracao: 'Sunset Pratagy', complemento: 'Voz e violão com Well Filho', horario: '16h30 às 17h45', local: 'Na praia' },
      { dia: 'Quinta-feira', datas: '17', atracao: 'Cine Praia Pratagy', complemento: 'Sessão Cinema Família', horario: '18h00', local: 'Na praia' },
      { dia: 'Sábado', datas: '5 e 12', atracao: 'H3Samba', complemento: '', horario: '12h15', local: 'No bar da piscina' },
      { dia: 'Sábado e terça', datas: '26 e 29', atracao: 'Festa das Cores', complemento: '', horario: '16h00', local: 'Na praia' },
      { dia: 'Domingo', datas: '13', atracao: 'Circuito Kids', complemento: 'Pula-pula e inflável', horario: '14h00 às 16h00', local: 'No gramado multicultural' },
      { dia: 'Domingo', datas: '6 e 13', atracao: 'Bingo', complemento: '', horario: '17h00', local: 'Na área da piscina' },
    ],
  },

  musica: {
    horario: 'Todos os dias das 20h às 22h30',
    local: 'Bar da Piscina',
    dias: [
      { dia: 'Segunda', estilo: 'MPB' },
      { dia: 'Terça', estilo: 'Eclético' },
      { dia: 'Quarta', estilo: 'Sertanejo com Jonas Melo' },
      { dia: 'Quinta', estilo: 'Samba e pagode' },
      { dia: 'Sexta', estilo: 'Forró com Manu Paes' },
      { dia: 'Sábado', estilo: 'Axé e piseiro' },
      { dia: 'Domingo', estilo: 'Eclético com Kleber Kanto' },
    ],
  },

  piscina: {
    todosOsDias: [A('10h15', 'Alongamento'), A('10h30', 'Momento esporte'), A('11h30', 'Hidro recreativa'), A('14h30', 'Jogos e desafios')],
    blocos: [
      { quando: 'Segundas e quartas', hora: '16h15', atividade: 'Hidro recreativa' },
      { quando: 'Demais dias', hora: '16h15', atividade: 'Aula de dança' },
    ],
  },

  // Peças que não acontecem neste mês: continuam no editor, mas saem do catálogo
  // (o editor tem a chave "Faz parte da programação do mês" em cada peça).
  // Fitness e Step não estão no Word de dezembro e ainda trazem as datas de novembro.
  foraDoMes: ['fitness', 'step'],

  // Fitness e Step não estão na programação de dezembro: seguem os de novembro
  // até o Lazer mandar as aulas do mês.
  fitness: {
    blocos: [
      { dia: 'Segunda-feira', datas: '9 e 23', atividades: [A('16h30', 'Aula de Aeróbico')], local: 'Tablado próximo à academia' },
      { dia: 'Terça-feira', datas: '17 e 24', atividades: [A('07h00', 'Aula de Alongamento')], local: 'Tablado em frente à academia' },
      { dia: 'Quinta-feira', datas: '', atividades: [A('16h15', 'Aula de Ritmos (dia 5)'), A('16h15', 'Aula de Step (dias 19 e 26)')], local: 'Gramado Multicultural' },
      { dia: 'Sexta-feira', datas: '', atividades: [A('09h15', 'Aula de GAP')], local: 'Gramado' },
      { dia: 'Sábado', datas: '', atividades: [A('07h00', 'Funcional')], local: 'Praia' },
    ],
  },

  step: {
    titulo: 'Aula de Step',
    quando: 'Quinta-feira, dias 19 e 26',
    hora: '16h15',
    local: 'Gramado Multicultural',
    aviso: 'Nestes dias não haverá atividade na piscina à tarde',
  },

  bingo: { quando: 'Domingos 6 e 13 de Dezembro', hora: '17H', local: 'Área da Piscina' },

  cine: { poster: null, enquadramento: { zoom: 1, cx: 0.5, cy: 0.5 }, dia: 'Domingo', hora: '19H30', local: 'Teatro Pratagy' },

  xuxa: { quando: 'Sextas 4 e 18 de Dezembro', hora: '20H', local: 'Teatro' },
  magica: { quando: 'Segundas-feiras, dias 07 e 14/12', hora: '20h00', local: 'No Teatro' },
  papainoel: {
    chamada: 'Venha tirar fotos com o bom velhinho e levar essa lembrança para casa!',
    quando: 'Dias 10 e 17/12',
    hora: 'Início às 17h',
    local: 'Tablado próx. ao Teatro',
  },
  samba: { quando: 'Toda quarta-feira', hora: 'às 21h00', local: 'Teatro' },
  nordeste: { quando: 'Toda quinta-feira', hora: 'às 21h00', local: 'Teatro' },

  // Eventos com arte própria (peças de dezembro do Marketing). Campos: chamada e nota
  // são opcionais; `atividades` (Solstício) substitui o horário único.
  solsticio: {
    chamada: 'Início da nova estação: vamos dar boas-vindas à estação mais quente do ano!',
    quando: 'Segunda-feira, dia 21/12',
    atividades: [A('15h', 'DJ Prestígio'), A('16h', 'Aula de alongamento com Sax')],
    local: 'Praia',
  },
  sunset: { chamada: 'Com voz e violão – Well Filho', quando: 'Dias 22 e 30/12', hora: '16h30 às 17h45', local: 'Praia' },
  h3samba: { chamada: '', quando: 'Sábados, dias 5 e 12/12', hora: '12h15', local: 'Bar da Piscina' },
  cores: { chamada: '', quando: 'Dias 26 e 29/12', hora: '16h00', local: 'Praia', nota: 'Logo após o dance com a equipe Peixe-Boi' },
  espuma: { chamada: '', quando: 'Dias 7 e 15/12', hora: '14h00', local: 'Área kids' },
  cinepraia: { chamada: 'Sessão Cinema Família', quando: 'Quinta-feira, dia 17/12', hora: '18h00', local: 'Praia' },
  circuito: { chamada: 'Tarde de brincadeiras com pula-pula e inflável', quando: 'Domingo, dia 13/12', hora: '14h às 16h', local: 'Gramado Multicultural' },
  dance: { chamada: 'Com a equipe Peixe-Boi', quando: 'Dias 8 e 15/12', hora: '16h00', local: 'Piscina' },

  // Programações de Natal e Réveillon (pastas "Programação de Natal / Ano Novo -
  // Lazer" de dez/2026). Na atividade, *asteriscos* marcam negrito e " / " quebra a
  // linha. Correções em relação à arte: "Abertura do Verão dom" -> "com", e
  // "Grmd. Multicultural" -> "Gram. Multicultural", a abreviação usada no Natal.
  natal: {
    dias: [
      { dia: 'Segunda-feira', data: '21 dez', itens: [A('15h00', 'Abertura do Verão com *DJ Prestígio*', 'Praia'), A('16h00', 'Solstício de verão com sax e alongayoga / *Chegada do verão*', 'Praia')] },
      { dia: 'Terça-feira', data: '22 dez', itens: [A('16h30', 'Sunset com música ao vivo', 'Praia')] },
      { dia: 'Quarta-feira', data: '23 dez', itens: [A('16h00', '*Paradinha de Natal*', 'Resort')] },
      {
        dia: 'Quinta-feira', data: '24 dez', itens: [
          A('16h00', 'Apresentação teatral “Meu primeiro Natal”', 'Gram. Multicultural'),
          A('19h00', 'Presépio vivo', 'Gram. Multicultural'),
          A('19h00', 'Ceia Natalina', 'Rest. Canavial'),
          A('20h00', 'Apresentação de Natal com a Equipe Peixe-boi', 'Área kids'),
          A('20h15', 'Chegada do Papai Noel', 'Praia'),
          A('20h45', 'Início da entrega dos presentes', 'Teatro'),
          A('21h45', 'Música ao vivo na praia', 'Praia'),
        ],
      },
      { dia: 'Sexta-feira', data: '25 dez', itens: [A('10h00', '*Missa*', 'Gram. Multicultural'), A('16h00', '*Chá com os duendes*', 'Varanda do restaurante')] },
      { dia: 'Sábado', data: '26 dez', itens: [A('07h00', 'Aula de Funcional', 'Praia'), A('16h00', 'Festa das Cores', 'Praia'), A('16h40', 'Dance com Equipe Peixe-Boi', 'Praia')] },
    ],
  },
  reveillon: {
    dias: [
      { dia: 'Segunda-feira', data: '28 dez', itens: [A('16h30', 'Samba na praia', 'Praia')] },
      { dia: 'Terça-feira', data: '29 dez', itens: [A('07h00', 'Aula de Alongamento', 'Praia'), A('16h00', 'Festa das Cores', 'Praia'), A('16h40', 'Dance com Equipe Peixe-Boi', 'Praia')] },
      { dia: 'Quarta-feira', data: '30 dez', itens: [A('16h30', 'Sunset na praia', 'Praia')] },
      {
        dia: 'Quinta-feira', data: '31 dez', itens: [
          A('19h00', 'Ceia com música ao vivo', 'Rest. Canavial'),
          A('20h00', 'Berçário', 'Sala Manguezal'),
          A('20h00', 'Abertura do Réveillon com DJ Kadu Lobo', 'Praia'),
          A('22h30', 'Show da virada com Kleber Kanto e banda', 'Praia'),
          A('00h00', 'Queima de fogos + Kleber Kanto e banda', 'Praia'),
          A('01h00', 'DJ Kadu', 'Praia'),
        ],
      },
      { dia: 'Sexta-feira', data: '01 jan', itens: [A('10h00', 'Missa', 'Gram. Multicultural'), A('16h00', 'Chá com as princesas', 'Varanda do Restaurante')] },
    ],
  },

  infantil712: {
    dias: {
      'Segunda-feira': [A('10:00', 'Resgate de brincadeiras', 'Praia'), A('10:30', 'Momento hidratação', 'Teatro'), A('10:50', 'Piscina', 'Resort'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Momento interação', AK), A('15:00', 'Alvo das cores', AK), A('15:30', 'Hidratação kids', 'Teatro'), A('16:00', 'Passe 10', 'Pelo resort'), A('17:00', 'Hora do banho'), A('19:00', 'Jantar do colorido', 'Restaurante'), A('19:50', 'Pique-bandeira (dias 21 e 28)', 'Gramado')],
      'Terça-feira': [A('10:00', 'Funcional kids', 'Praia'), A('10:30', 'Momento hidratação', 'Teatro'), A('10:50', 'Vamos ao Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Brincadeiras com bambolê', AK), A('15:00', 'Passe a bola', AK), A('15:30', 'Momento hidratação', 'Teatro'), A('16:00', 'Caça ao autógrafo', 'Pelo resort'), A('17:30', 'Hora do banho'), A('19:00', 'Jantar do óculos', 'Varanda do restaurante'), A('19:50', 'Revezamento criativo', 'Gramado')],
      'Quarta-feira': [A('10:00', 'Maratona kids', 'Praia'), A('10:30', 'Hidratação kids', 'Teatro'), A('10:50', 'Vamos ao Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Bexiga maluca', AK), A('15:00', 'Abelha rainha', AK), A('15:30', 'Hidratação kids', 'Teatro'), A('16:00', 'Caça aos elementos da natureza', 'Pelo resort'), A('17:00', 'Hora do banho'), A('19:00', 'Jantar do pirata', 'Restaurante'), A('19:50', 'Tubarão e peixinhos', 'Gramado')],
      'Quinta-feira': [A('10:00', 'Jogos interativos', 'Praia'), A('10:30', 'Momento hidratação', 'Teatro'), A('10:50', 'Vamos ao Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Miniolimpíadas', AK), A('15:00', 'Desafio dos exploradores', AK), A('15:30', 'Momento hidratação', 'Teatro'), A('16:00', 'Gira o cone', AK), A('17:00', 'Hora do banho'), A('19:00', 'Jantar do chapéu', 'Restaurante'), A('19:50', 'Avance o cone', 'Gramado')],
      'Sexta-feira': [A('10:00', 'Circuito de obstáculos', 'Praia'), A('10:30', 'Hidratação kids', 'Teatro'), A('10:50', 'Vamos ao Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Quiz divertido', AK), A('15:00', 'Campo minado', AK), A('15:30', 'Momento hidratação', 'Teatro'), A('16:00', 'Jokenpô', AK), A('17:00', 'Hora do banho'), A('20:00', 'Show no teatro', 'Teatro')],
      'Sábado': [A('10:00', 'Corrida dos balões', 'Praia'), A('10:30', 'Momento hidratação', 'Teatro'), A('10:50', 'Vamos ao Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Resgate de brincadeiras', PG), A('15:00', 'Acerte o gol', 'Dependências do resort'), A('15:30', 'Hidratação kids', 'Teatro'), A('16:00', 'Jogo das cores', AK), A('17:30', 'Hora do banho'), A('19:00', 'Jantar neon', 'Restaurante'), A('19:50', 'Queimada russa', AK)],
      'Domingo': [A('10:15', 'Torta na cara', 'Piscina'), A('10:30', 'Hidratação kids', 'Teatro'), A('10:50', 'Vamos ao Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Hora da diversão', AK), A('15:00', 'Passe 10', AK), A('16:00', 'Vôlei Xiga', AK), A('17:00', 'Hora do banho'), A('19:30', 'Cine Pratagy', 'Teatro')],
    },
  },

  infantil46: {
    dias: {
      'Segunda-feira': [A('10:00', 'Funcional kids', 'Praia'), A('10:30', 'Momento hidratação', 'Teatro'), A('10:50', 'Atividades molhadas', 'Piscina do resort'), A('12:00', 'Almoço com os tios', 'Restaurante'), A('14:00', 'Momento integração', 'Kids club'), A('15:00', 'Quem sou eu?', PG), A('15:30', 'Momento hidratação', TP), A('16:00', 'Caça às bolinhas', 'Pelo resort'), A('17:30', 'Hora do banho'), A('19:00', 'Jantar do colorido', 'Restaurante'), A('19:50', 'Sequência das cores (dias 21 e 28)', PG)],
      'Terça-feira': [A('10:00', 'Funcional kids', 'Praia'), A('10:30', 'Momento hidratação', 'Teatro'), A('10:50', 'Pique sardinha', 'Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Momento interação', 'Kids club'), A('15:30', 'Momento hidratação', TP), A('16:00', 'Brincadeiras cantadas', 'Kids club'), A('19:00', 'Jantar do óculos', 'Restaurante'), A('19:50', 'Revezamento criativo', PG)],
      'Quarta-feira': [A('10:00', 'Maratona kids', 'Praia'), A('10:30', 'Momento hidratação', 'Teatro'), A('10:50', 'Atividades molhadas', 'Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Criart', 'Kids club'), A('15:00', 'Movimentar-se', PG), A('15:30', 'Hidratação kids', TP), A('16:00', 'Era uma vez', 'Dependências do resort'), A('17:00', 'Hora do banho'), A('19:00', 'Jantar do óculos', 'Teatro'), A('19:50', 'Circuito kids', AK)],
      'Quinta-feira': [A('10:00', 'Jogos interativos', 'Praia'), A('10:30', 'Hidratação kids', 'Teatro'), A('10:50', 'Atividades molhadas', 'Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Varanda do restaurante'), A('14:00', 'Criart', AK), A('15:00', 'Quente ou frio', AK), A('15:30', 'Hidratação kids', TP), A('16:00', 'Caixa musical', AK), A('17:00', 'Hora do banho'), A('19:00', 'Jantar dos piratas', 'Restaurante'), A('19:50', 'Caça ao tesouro', AK)],
      'Sexta-feira': [A('10:00', 'Circuito dos obstáculos', 'Praia'), A('10:30', 'Momento hidratação kids', 'Teatro'), A('10:50', 'Atividades molhadas', 'Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Ateliê', AK), A('15:00', 'Circuito animado', AK), A('15:30', 'Hidratação kids', 'Teatro'), A('16:00', 'Passeio ecológico', PG), A('17:00', 'Hora do banho'), A('20:00', 'Show no teatro', 'Teatro')],
      'Sábado': [A('10:00', 'Corrida dos balões', 'Praia'), A('10:30', 'Hidratação kids', 'Teatro'), A('10:50', 'Atividades molhadas', 'Acqua Park'), A('12:00', 'Almoço com os tios', 'Restaurante'), A('14:00', 'Brincadeiras cantadas', AK), A('15:00', 'Coelho sai da toca', AK), A('15:30', 'Hidratação kids', TP), A('16:00', 'Hora da caça', 'Dependências do resort'), A('17:00', 'Hora do banho'), A('19:00', 'Jantar do neon', 'Varanda do restaurante'), A('19:50', 'Cores em ação', AK)],
      'Domingo': [A('10:15', 'Torta na cara', 'Piscina'), A('10:30', 'Momento hidratação', 'Teatro'), A('10:50', 'Atividades molhadas', 'Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Hora da diversão', AK), A('15:00', 'O chão é lava', AK), A('15:30', 'Momento hidratação', 'Teatro'), A('16:00', 'Bolinhas ao alvo', PG), A('17:00', 'Hora do banho'), A('19:30', 'Cine Pratagy', 'Teatro')],
    },
  },
};

export const DIAS_SEMANA = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];

const copia = (o) => JSON.parse(JSON.stringify(o));

/** Rascunho deste navegador, ou a programação publicada se não houver um válido. */
export function carregar() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
    if (salvo && salvo.versao === VERSAO) return completar(salvo);
  } catch {
    // rascunho corrompido: segue com a publicada
  }
  return copia(PROGRAMACAO_PUBLICADA);
}

/** Preenche campos que não existiam quando a programação foi salva. */
function completar(p) {
  const base = copia(PROGRAMACAO_PUBLICADA);
  for (const k of Object.keys(base)) if (p[k] === undefined) p[k] = base[k];
  return p;
}

/** Programação vinda de fora (planilha): valida, marca a versão atual e completa campos novos. */
export function prepararProgramacao(p) {
  if (!p || typeof p !== 'object' || !p.teatral || !p.musica) throw new Error('Programação inválida na planilha.');
  p.versao = VERSAO;
  return completar(p);
}

/** Salva o rascunho. Imagens enviadas (pôster, selo) podem estourar a cota: avisa sem quebrar. */
export function salvar(p) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}

export function temRascunho() {
  return Boolean(localStorage.getItem(CHAVE));
}

export function descartarRascunho() {
  localStorage.removeItem(CHAVE);
  return copia(PROGRAMACAO_PUBLICADA);
}
