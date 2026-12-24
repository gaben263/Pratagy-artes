// Programação publicada de janeiro de 2027 (ver js/lazer/dados.js), a partir do
// Word "PROGRAMAÇÃO JANEIRO" do Lazer.
//
// O que o Word deixa em aberto e como ficou aqui:
//  - Sexta, dia 1: o Word traz a Mágica e o Xou da Xôxa às 20h. A Mágica fica com
//    o dia 1 e a Xôxa com as demais sextas (8, 15, 22 e 29).
//  - Mágica: a lista do teatro só cita o dia 1; o bloco próprio diz 1, 7 e 21.
//    Valem os três. Dias 7 e 21 são quintas, antes do Show Nordeste (21h).
//  - Programação infantil: não veio. Ver `foraDoMes`.

const TP = 'Tablado próximo ao teatro';
const PG = 'Área do playground';
const AK = 'Área kids';
const A = (hora, atividade, local = '') => ({ hora, atividade, local });

export default {
  versao: '2027-01-a',
  mes: 'Janeiro',
  seloMes: 'janeiro',

  teatral: {
    linhas: [
      { dia: 'Terça-feira', datas: '', atracao: 'Fadas e Duendes', complemento: '', horario: '20h00', local: 'No teatro' },
      { dia: 'Quarta-feira', datas: '', atracao: 'Show Samba', complemento: '', horario: '21h00', local: 'No teatro' },
      { dia: 'Quinta-feira', datas: '7 e 21', atracao: 'Show de Mágica', complemento: 'Com o mágico Jesus Rojo', horario: '20h00', local: 'No teatro' },
      { dia: 'Quinta-feira', datas: '', atracao: 'Show Nordeste', complemento: '', horario: '21h00', local: 'No teatro' },
      { dia: 'Sexta-feira', datas: '1', atracao: 'Show de Mágica', complemento: 'Com o mágico Jesus Rojo', horario: '20h00', local: 'No teatro' },
      { dia: 'Sexta-feira', datas: '8, 15, 22 e 29', atracao: 'Xou da Xôxa', complemento: '', horario: '20h00', local: 'No teatro' },
      { dia: 'Sábado', datas: '', atracao: 'Tributo a Michael Jackson', complemento: '', horario: '21h00', local: 'No teatro' },
      { dia: 'Domingo', datas: '', atracao: 'Cine Pratagy', complemento: 'Shrek para Sempre', horario: '19h30', local: 'No teatro' },
    ],
    nota: 'Às segundas-feiras não há espetáculo no teatro.',
  },

  outras: {
    linhas: [
      { dia: 'Segunda-feira', datas: '', atracao: 'Pintando Bobbie Goods', complemento: '', horario: '16h00', local: 'No gramado multicultural' },
      { dia: 'Segunda-feira', datas: '11, 18 e 25', atracao: 'Tardezinha Pratagy', complemento: 'Samba com Música Boa a 3', horario: '16h15', local: 'Na praia' },
      { dia: 'Segunda-feira', datas: '4', atracao: 'Festa Tropical', complemento: 'Com DJ Alex Goldmann', horario: '20h00', local: 'No bar da piscina' },
      { dia: 'Terça-feira', datas: '', atracao: 'Bingo Infantil', complemento: '', horario: '16h00', local: 'Na varanda do restaurante' },
      { dia: 'Terça-feira', datas: '12 e 19', atracao: 'DJ com Sax', complemento: 'DJ Alex Goldmann e Ruan Pablo', horario: '16h15', local: 'Na piscina' },
      { dia: 'Quarta-feira', datas: '13, 20 e 27', atracao: 'Cine Praia Pratagy', complemento: '', horario: '18h00', local: 'Na praia' },
      { dia: 'Quinta-feira', datas: '7 e 21', atracao: 'Festa Kids', complemento: '', horario: '16h00', local: 'No bar da piscina' },
      { dia: 'Quinta-feira', datas: '14 e 28', atracao: 'Dance Party Pratagy', complemento: 'Com a equipe Peixe-Boi', horario: '16h15', local: 'Na praia' },
      { dia: 'Sexta-feira', datas: '15 e 22', atracao: 'Festa das Cores', complemento: '', horario: '16h00', local: 'Na praia' },
      { dia: 'Sábado', datas: '16 e 30', atracao: 'H3Samba', complemento: '', horario: '12h15', local: 'No bar da piscina' },
      { dia: 'Sábado', datas: '9, 16 e 23', atracao: 'Sunset Pratagy', complemento: 'Música ao vivo com Nando Almeida', horario: '16h30', local: 'Na praia' },
      { dia: 'Domingo', datas: '10 e 24', atracao: 'Festa da Espuma', complemento: '', horario: '14h30', local: 'Na área kids' },
      { dia: 'Domingo', datas: '10, 17 e 24', atracao: 'Bingo', complemento: '', horario: '17h00', local: 'Na área da piscina' },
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

  // Ficam no editor, mas fora do catálogo do mês: as peças de dezembro que não se
  // repetem e a programação infantil, que o Lazer ainda não mandou (os dias abaixo
  // são a rotina de dezembro, para servir de ponto de partida).
  foraDoMes: ['natal', 'reveillon', 'papainoel', 'solsticio', 'circuito', 'infantil712', 'infantil46'],

  fitness: {
    blocos: [
      { dia: 'Segunda-feira', datas: '4 e 25', atividades: [A('17h00', 'Alonga Yoga')], local: 'Gramado' },
      { dia: 'Terça-feira', datas: '5 e 26', atividades: [A('09h20', 'Aula de GAP')], local: 'Gramado Multicultural' },
      { dia: 'Sexta-feira', datas: '8 e 29', atividades: [A('16h30', 'Aula de Step')], local: 'Gramado Multicultural' },
      { dia: 'Sexta-feira', datas: '15 e 22', atividades: [A('09h15', 'Movimentar-se')], local: 'Gramado Multicultural' },
    ],
  },

  step: { titulo: 'Aula de Step', quando: 'Sexta-feira, dias 8 e 29', hora: '16h30', local: 'Gramado Multicultural', aviso: '' },

  bingo: { quando: 'Domingos 10, 17 e 24 de Janeiro', hora: '17H', local: 'Área da Piscina' },

  cine: { poster: null, enquadramento: { zoom: 1, cx: 0.5, cy: 0.5 }, dia: 'Domingo', hora: '19H30', local: 'Teatro Pratagy' },

  xuxa: { quando: 'Sextas 8, 15, 22 e 29 de Janeiro', hora: '20H', local: 'Teatro' },
  magica: { quando: 'Sexta 01/01, quintas 07 e 21/01', hora: '20h00', local: 'No Teatro' },
  samba: { quando: 'Toda quarta-feira', hora: 'às 21h00', local: 'Teatro' },
  nordeste: { quando: 'Toda quinta-feira', hora: 'às 21h00', local: 'Teatro' },

  sunset: { chamada: 'Música ao vivo com Nando Almeida', quando: 'Sábados, dias 9, 16 e 23/01', hora: '16h30', local: 'Praia' },
  h3samba: { chamada: '', quando: 'Sábados, dias 16 e 30/01', hora: '12h15', local: 'Bar da Piscina' },
  cores: { chamada: '', quando: 'Sextas, dias 15 e 22/01', hora: '16h00', local: 'Praia', nota: '' },
  espuma: { chamada: '', quando: 'Domingos, dias 10 e 24/01', hora: '14h30', local: 'Área kids' },
  cinepraia: { chamada: '', quando: 'Quartas, dias 13, 20 e 27/01', hora: '18h00', local: 'Praia' },
  dance: { chamada: 'Com a equipe Peixe-Boi', quando: 'Quintas, dias 14 e 28/01', hora: '16h15', local: 'Praia' },

  bobbie: { chamada: '', quando: 'Dias 4, 11, 18 e 25/01', hora: '16h00', local: 'Gramado Multicultural' },
  tardezinha: { chamada: 'Samba com Música Boa a 3', quando: 'Segundas, dias 11, 18 e 25/01', hora: '16h15', local: 'Praia' },
  djsax: { chamada: 'Com DJ Alex Goldmann e Ruan Pablo', quando: 'Terças, dias 12 e 19/01', hora: '16h15', local: 'Piscina' },
  tropical: { chamada: 'Com DJ Alex Goldmann', quando: 'Segunda, dia 4/01', hora: '20h00', local: 'Bar da Piscina' },
  festakids: { chamada: '', quando: 'Quintas, dias 7 e 21/01', hora: '16h00', local: 'Bar da Piscina' },
  bingoinfantil: { quando: 'Terças 5, 12, 19 e 26 de Janeiro', hora: '16H', local: 'Varanda do Restaurante' },

  // Peças de dezembro que podem voltar: sem datas, para ninguém publicar as antigas.
  papainoel: { chamada: 'Venha tirar fotos com o bom velhinho e levar essa lembrança para casa!', quando: '', hora: '', local: 'Tablado próx. ao Teatro' },
  solsticio: { chamada: '', quando: '', atividades: [], local: 'Praia' },
  circuito: { chamada: 'Tarde de brincadeiras com pula-pula e inflável', quando: '', hora: '', local: 'Gramado Multicultural' },
  natal: { dias: [] },
  reveillon: { dias: [] },

  infantil712: {
    dias: {
      'Segunda-feira': [A('10:00', 'Resgate de brincadeiras', 'Praia'), A('10:30', 'Momento hidratação', 'Teatro'), A('10:50', 'Piscina', 'Resort'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Momento interação', AK), A('15:00', 'Alvo das cores', AK), A('15:30', 'Hidratação kids', 'Teatro'), A('16:00', 'Passe 10', 'Pelo resort'), A('17:00', 'Hora do banho'), A('19:00', 'Jantar do colorido', 'Restaurante'), A('19:50', 'Pique-bandeira', 'Gramado')],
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
      'Segunda-feira': [A('10:00', 'Funcional kids', 'Praia'), A('10:30', 'Momento hidratação', 'Teatro'), A('10:50', 'Atividades molhadas', 'Piscina do resort'), A('12:00', 'Almoço com os tios', 'Restaurante'), A('14:00', 'Momento integração', 'Kids club'), A('15:00', 'Quem sou eu?', PG), A('15:30', 'Momento hidratação', TP), A('16:00', 'Caça às bolinhas', 'Pelo resort'), A('17:30', 'Hora do banho'), A('19:00', 'Jantar do colorido', 'Restaurante'), A('19:50', 'Sequência das cores', PG)],
      'Terça-feira': [A('10:00', 'Funcional kids', 'Praia'), A('10:30', 'Momento hidratação', 'Teatro'), A('10:50', 'Pique sardinha', 'Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Momento interação', 'Kids club'), A('15:30', 'Momento hidratação', TP), A('16:00', 'Brincadeiras cantadas', 'Kids club'), A('19:00', 'Jantar do óculos', 'Restaurante'), A('19:50', 'Revezamento criativo', PG)],
      'Quarta-feira': [A('10:00', 'Maratona kids', 'Praia'), A('10:30', 'Momento hidratação', 'Teatro'), A('10:50', 'Atividades molhadas', 'Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Criart', 'Kids club'), A('15:00', 'Movimentar-se', PG), A('15:30', 'Hidratação kids', TP), A('16:00', 'Era uma vez', 'Dependências do resort'), A('17:00', 'Hora do banho'), A('19:00', 'Jantar do óculos', 'Teatro'), A('19:50', 'Circuito kids', AK)],
      'Quinta-feira': [A('10:00', 'Jogos interativos', 'Praia'), A('10:30', 'Hidratação kids', 'Teatro'), A('10:50', 'Atividades molhadas', 'Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Varanda do restaurante'), A('14:00', 'Criart', AK), A('15:00', 'Quente ou frio', AK), A('15:30', 'Hidratação kids', TP), A('16:00', 'Caixa musical', AK), A('17:00', 'Hora do banho'), A('19:00', 'Jantar dos piratas', 'Restaurante'), A('19:50', 'Caça ao tesouro', AK)],
      'Sexta-feira': [A('10:00', 'Circuito dos obstáculos', 'Praia'), A('10:30', 'Momento hidratação kids', 'Teatro'), A('10:50', 'Atividades molhadas', 'Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Ateliê', AK), A('15:00', 'Circuito animado', AK), A('15:30', 'Hidratação kids', 'Teatro'), A('16:00', 'Passeio ecológico', PG), A('17:00', 'Hora do banho'), A('20:00', 'Show no teatro', 'Teatro')],
      'Sábado': [A('10:00', 'Corrida dos balões', 'Praia'), A('10:30', 'Hidratação kids', 'Teatro'), A('10:50', 'Atividades molhadas', 'Acqua Park'), A('12:00', 'Almoço com os tios', 'Restaurante'), A('14:00', 'Brincadeiras cantadas', AK), A('15:00', 'Coelho sai da toca', AK), A('15:30', 'Hidratação kids', TP), A('16:00', 'Hora da caça', 'Dependências do resort'), A('17:00', 'Hora do banho'), A('19:00', 'Jantar do neon', 'Varanda do restaurante'), A('19:50', 'Cores em ação', AK)],
      'Domingo': [A('10:15', 'Torta na cara', 'Piscina'), A('10:30', 'Momento hidratação', 'Teatro'), A('10:50', 'Atividades molhadas', 'Acqua Park'), A('12:00', 'Almoço coletivo com os tios', 'Restaurante'), A('14:00', 'Hora da diversão', AK), A('15:00', 'O chão é lava', AK), A('15:30', 'Momento hidratação', 'Teatro'), A('16:00', 'Bolinhas ao alvo', PG), A('17:00', 'Hora do banho'), A('19:30', 'Cine Pratagy', 'Teatro')],
    },
  },
};
