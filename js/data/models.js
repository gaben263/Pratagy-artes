// Configuração estática dos setores, formatos e modelos oficiais.
//
// IDs INTERNOS x NOMES DE INTERFACE
// `governanca` continua sendo um ID histórico: ele indexa
// assets/images/governanca/ e o `tipo` do motor de Canvas, e renomeá-lo quebraria
// esses caminhos sem ganho nenhum. O usuário lê "Hospitalidade".
//
// `manutencao` é o ID do setor "Manutenção". O nome de interface mudou três
// vezes e o ID acompanhou a última (HISTORICO 3.7, 3.11 e 3.15). Nenhum cache é
// indexado por ID de setor (verificado na 3.11), então renomear é seguro. Atenção: o `tipo: 'manutencao'` do motor de Canvas é OUTRO
// namespace (o renderizador de texto livre, hoje sem uso) — a coincidência de
// nome é histórica, não uma dependência.
//
// FLUXO
// `fluxo: 'gerador'` segue o passo a passo de Canvas (formato → modelo → texto →
// prévia → download). `fluxo: 'catalogo'` abre a busca de artes prontas da
// categoria indicada em `categoriaCatalogo`.
//
// Um setor de catálogo só oferece o gerador se declarar `acaoGerador` E tiver
// formatos: o cartão de "criar" aparece no topo do catálogo, seguido do
// separador e da grade de artes prontas. Hospitalidade (carta de boas-vindas) e
// A&B (identificação de pratos) usam esse mesmo padrão; o A&B chegou a ter uma
// tela de escolha própria (`fluxo: 'misto'`), descartada por ser um passo a mais
// para chegar ao mesmo lugar.
//
// safeAreaMm expressa as margens em MILÍMETROS a partir de cada borda da arte.
// A medida é física, não percentual: as imagens-base estão todas em 300 DPI
// (945px = 80,01mm; 2480px = 209,97mm), então "6 mm de respiro" continua
// valendo 6 mm no PNG e no PDF exportados, em qualquer formato.
//
// Duas regras valem para esses valores:
//
// 1. As margens laterais são SIMÉTRICAS (left = right). A medição bruta de
//    espaço livre costuma ser assimétrica — o sol no canto superior direito
//    restringe mais que o lado esquerdo, por exemplo — mas usar esses valores
//    brutos como caixa de texto joga o texto para fora do centro da arte.
//    Por isso espelhamos sempre a margem mais restritiva dos dois lados.
//
// 2. A faixa vertical evita as ilustrações, em vez de cobrir toda a altura.
//    O sol e as palmeiras ficam concentrados no topo e na base: incluí-los
//    estrangula a caixa inteira e força quebras de linha desnecessárias no
//    miolo, que está livre.

import { FORMATOS_RH } from '../rh/templates.js';
import { FORMATOS_BF } from '../blackfriday/templates.js';

export const SETORES = {
  ab: {
    id: 'ab',
    nome: 'Alimentos & Bebidas',
    sigla: 'A&B',
    corDestaque: '#008BCE',
    icone: 'ab',
    // Catálogo com gerador no topo: cria a identificação de um prato (biblioteca
    // .docx) ou baixa uma das artes prontas de A&B.
    fluxo: 'catalogo',
    categoriaCatalogo: 'ab',
    tituloCatalogo: 'Artes prontas de A&B',
    subtituloCatalogo: 'Crie a identificação de um prato ou baixe uma das artes já aprovadas.',
    acaoGerador: {
      titulo: 'Criar uma nova arte',
      descricao: 'Escolha o tamanho e busque o prato na biblioteca oficial',
    },
    // Cardápios do restaurante à la carte (menu degustação, petisco, bebidas).
    acaoPremium: {
      titulo: 'Cardápios do Premium Class',
      descricao: 'Menu degustação, petisco e cartela de bebidas, prontos para imprimir',
    },
    // Placa A4 com o QR code de avaliação (js/ab/avaliacao.js).
    acaoAvaliacao: {
      titulo: 'Placa de avaliação Google e Tripadvisor',
      descricao: 'Folha A4 com QR code. Edite o texto e baixe para imprimir',
    },
    permiteTraducao: true,
    // Placas de buffet saem às dezenas: o passo Download oferece a folha A4
    // com várias placas para imprimir na impressora do resort (js/canvas/lote.js).
    permiteLote: true,
    tipoTexto: 'busca', // busca na biblioteca do docx
    // Nomes de pratos são rótulos: recebem Title Case editorial na renderização.
    // Os demais setores escrevem frases/parágrafos, onde Title Case atrapalharia
    // a leitura — por isso a regra é por setor, não global.
    titleCase: true,
    formatos: [
      {
        id: '8x5',
        nome: '8x5 cm',
        descricao: 'Arte pequena de balcão',
        imagem: 'assets/images/ab/8x5cm.png',
        largura: 945,
        altura: 591,
        mmLargura: 80,
        mmAltura: 50,
        // Onda azul superior termina a 3,4mm do topo e a inferior a 12,1mm da
        // base: +6mm de respiro em cada uma. Laterais a 10,8mm por causa das
        // palmeiras e do sol, que restringem mais que a moldura azul.
        safeAreaMm: { top: 9.4, bottom: 18.1, left: 10.8, right: 10.8 },
      },
      {
        id: '8x10',
        nome: '8x10 cm',
        descricao: 'Arte média de buffet',
        imagem: 'assets/images/ab/8x10cm.png',
        largura: 945,
        altura: 1181,
        mmLargura: 80,
        mmAltura: 100,
        // Onda superior a 11,9mm do topo e inferior a 16,3mm da base, +6mm de
        // respiro. Laterais a 15,6mm (palmeiras, sol e as ondinhas decorativas).
        safeAreaMm: { top: 17.9, bottom: 22.3, left: 15.6, right: 15.6 },
      },
      {
        id: '10x15',
        nome: '10x15 cm',
        descricao: 'Arte grande de estação',
        imagem: 'assets/images/ab/10x15cm.png',
        largura: 1181,
        altura: 1772,
        mmLargura: 100,
        mmAltura: 150,
        safeAreaMm: { top: 33, bottom: 39, left: 18, right: 18 },
      },
      // Edição de fim de ano: o mesmo 8x5 cm de balcão, sobre as artes de
      // Natal e Réveillon do buffet (pasta 002-PRG-A&B de dez/2026). O texto vem
      // da mesma biblioteca de pratos. `grupo` separa esses modelos dos tamanhos
      // fixos na tela de formato; `corTema` pinta o retângulo do seletor de
      // tamanho na folha A4, para distinguir três placas de mesma medida.
      //
      // As duas artes têm um cartão cinza (#EDEEEF) de x=69 a x=876 px, que
      // termina a 476 px (Natal) e 470 px (Réveillon); o selo do tema no topo vai
      // até y=139 e y=146 px. Caixa = selo + ~2,4 mm até o rodapé − ~2,4 mm.
      // Laterais de 10,8 mm como no 8x5 normal: a bola vermelha do Natal invade
      // o cartão a partir de x=857 px, e 10,8 mm (128 px) ainda deixa 40 px de
      // folga até ela.
      //
      // Cores tiradas das próprias artes, conferidas sobre o cinza do cartão:
      // verde do rodapé 7,6:1 e vermelho 5,6:1 no Natal; o dourado do rodapé do
      // Réveillon (#BD9757) dá só 2,3:1, então o nome do prato sai num bronze
      // mais fechado da mesma família (5,6:1).
      {
        id: '8x5-natal',
        nome: 'Natal 8x5 cm',
        descricao: 'Placa de balcão com a arte de Natal',
        grupo: 'fim-de-ano',
        imagem: 'assets/images/ab/8x5cm-natal.png',
        largura: 945,
        altura: 591,
        mmLargura: 80,
        mmAltura: 50,
        // Base a 14,6 mm, e não nos 12,1 mm da borda do cartão: o nome do prato
        // se apoia na linha de 62% da caixa, e com a caixa até o fim do cartão
        // um nome curto ficava 111 px abaixo do selo e só 86 px acima do rodapé
        // (centro em y=320, contra 307 do espaço livre). Subir a base 2,5 mm
        // traz o bloco para ~y=302, um pouco acima do centro, que é onde o olho
        // o lê como centralizado.
        safeAreaMm: { top: 14.2, bottom: 14.6, left: 10.8, right: 10.8 },
        corTexto: '#10553B',
        corTextoEs: '#B3242B',
        corTema: '#B3242B',
      },
      {
        id: '8x5-reveillon',
        nome: 'Réveillon 8x5 cm',
        descricao: 'Placa de balcão com a arte de Réveillon',
        grupo: 'fim-de-ano',
        imagem: 'assets/images/ab/8x5cm-reveillon.png',
        largura: 945,
        altura: 591,
        mmLargura: 80,
        mmAltura: 50,
        safeAreaMm: { top: 14.7, bottom: 12.6, left: 10.8, right: 10.8 },
        corTexto: '#7A5826',
        corTextoEs: '#9A7438',
        corTema: '#BD9757',
      },
      // As mesmas artes em 10x15, remontadas na vertical com as peças do PSD do
      // 8x5. Barra e logo ficam onde estão na 10x15 oficial, e as laterais são os
      // mesmos 18 mm dela.
      //
      // O cartão vai de x=85 a x=1095 px (centro no eixo da arte) e termina na
      // barra, em y=1460. O selo acaba em y=336 px (Natal) e y=468 px (Réveillon).
      // A caixa deixa 6 mm de folga do selo e da barra, então o meio dela é o meio
      // do espaço livre do cartão; `centralizarBloco` põe o conjunto português +
      // espanhol exatamente ali, com qualquer número de linhas.
      {
        id: '10x15-natal',
        nome: 'Natal 10x15 cm',
        descricao: 'Placa grande de estação com a arte de Natal',
        grupo: 'fim-de-ano',
        imagem: 'assets/images/ab/10x15cm-natal.png',
        largura: 1181,
        altura: 1772,
        mmLargura: 100,
        mmAltura: 150,
        safeAreaMm: { top: 34.4, bottom: 32.4, left: 18, right: 18 },
        centralizarBloco: true,
        corTexto: '#10553B',
        corTextoEs: '#B3242B',
        corTema: '#B3242B',
      },
      {
        id: '10x15-reveillon',
        nome: 'Réveillon 10x15 cm',
        descricao: 'Placa grande de estação com a arte de Réveillon',
        grupo: 'fim-de-ano',
        imagem: 'assets/images/ab/10x15cm-reveillon.png',
        largura: 1181,
        altura: 1772,
        mmLargura: 100,
        mmAltura: 150,
        safeAreaMm: { top: 45.6, bottom: 32.4, left: 18, right: 18 },
        centralizarBloco: true,
        corTexto: '#7A5826',
        corTextoEs: '#87642E',
        corTema: '#BD9757',
      },
    ],
    // Títulos dos grupos de formato que não são os tamanhos fixos.
    gruposFormato: {
      'fim-de-ano': {
        titulo: 'Fim de ano',
        descricao: 'As placas de 8x5 e 10x15 cm com a arte de Natal ou de Réveillon do buffet.',
      },
    },
  },

  // Já teve outros dois nomes (HISTORICO 3.7 e 3.11) e voltou a "Manutenção":
  // é o nome que a equipe usa no dia a dia.
  //
  // Não tem gerador: os modelos editáveis A3/A4 foram removidos junto com as
  // imagens-base. O setor é consulta e download de artes já aprovadas.
  manutencao: {
    id: 'manutencao',
    nome: 'Manutenção',
    sigla: 'MANUT',
    corDestaque: '#E95029',
    icone: 'manutencao',
    fluxo: 'catalogo',
    categoriaCatalogo: 'manutencao',
    tituloCatalogo: 'Catálogo de artes de Manutenção',
    permiteTraducao: false,
    titleCase: false,
    formatos: [],
  },

  // ID interno mantido: era "Governança", hoje aparece como "Hospitalidade".
  //
  // Setor híbrido: lista as artes prontas de hospitalidade (cartões de hóspede,
  // carta de check-out, QR Code do web check-in) e ainda oferece o gerador da
  // carta de boas-vindas, declarado em `acaoGerador`.
  governanca: {
    id: 'governanca',
    nome: 'Hospitalidade',
    sigla: 'HOSP',
    corDestaque: '#8FB82A',
    icone: 'hospitalidade',
    fluxo: 'catalogo',
    categoriaCatalogo: 'hospitalidade',
    tituloCatalogo: 'Artes de Hospitalidade',
    subtituloCatalogo: 'Escreva uma carta personalizada ou baixe uma das artes já aprovadas.',
    acaoGerador: {
      titulo: 'Escrever uma carta de boas-vindas',
      descricao: 'Sua própria mensagem na arte oficial A4, com letra manuscrita',
    },
    permiteTraducao: false,
    tipoTexto: 'carta', // textarea longo com auto-shrink
    titleCase: false,
    // Carta manuscrita: usa a Satisfy no Canvas, centralizada.
    fonteManuscrita: true,
    formatos: [
      {
        id: 'a4-vertical-boas-vindas',
        nome: 'Carta de Boas-Vindas',
        descricao: 'A4 Vertical',
        imagem: 'assets/images/governanca/a4-vertical-boas-vindas.png',
        largura: 2480,
        altura: 3508,
        mmLargura: 210,
        mmAltura: 297,
        // Caixa alta e centralizada. A base para a 65,3mm da borda (78% da
        // altura): a logo Pratagy Beach começa a 263mm do topo e o quiosque
        // desenhado no canto inferior direito ocupa a faixa logo acima dela.
        //
        // A largura é o limite real do desenho: nessa faixa vertical, a maior
        // caixa simétrica livre tem 24mm de margem (o traço das palmeiras e da
        // cabana entra a partir daí, nos cantos de baixo). Usamos 26mm para
        // deixar ~2mm de respiro em vez de encostar exatamente no desenho.
        safeAreaMm: { top: 41.6, bottom: 65.3, left: 26, right: 26 },
      },
    ],
  },

  acquapark: {
    id: 'acquapark',
    nome: 'Acqua Park',
    sigla: 'AQUA',
    corDestaque: '#4CC2F1',
    icone: 'acquapark',
    fluxo: 'gerador',
    permiteTraducao: false,
    tipoTexto: 'comunicado', // assunto em destaque + corpo do texto
    titleCase: false,
    formatos: [
      {
        id: 'fundo-azul',
        nome: 'Fundo Azul',
        descricao: 'Cartão azul, texto branco',
        imagem: 'assets/images/acquapark/fundo-azul.png',
        largura: 1080,
        altura: 1440,
        // 1080 × 1440 px em 300 DPI. É uma peça digital (WhatsApp), mas o
        // tamanho físico está declarado para o PDF sair sem distorção.
        mmLargura: 91.4,
        mmAltura: 121.9,
        digital: true,
        // O título "COMUNICADO" já vem impresso na arte e termina em y=414px;
        // a fita laranja e a logo do parque voltam a entrar em y=1173px. A
        // caixa vai de 478px a 1133px: 64px de respiro sob o título impresso
        // (para o assunto não encostar nele nos comunicados longos) e 40px
        // acima da fita. As laterais ficam 30px dentro do cartão, que começa
        // em x=80px.
        safeAreaMm: { top: 40.5, bottom: 26, left: 9.3, right: 9.3 },
        corCorpo: '#FFFFFF',
      },
      {
        id: 'fundo-branco',
        nome: 'Fundo Branco',
        descricao: 'Cartão branco, texto azul',
        imagem: 'assets/images/acquapark/fundo-branco.png',
        largura: 1080,
        altura: 1440,
        mmLargura: 91.4,
        mmAltura: 121.9,
        digital: true,
        safeAreaMm: { top: 40.5, bottom: 26, left: 9.3, right: 9.3 },
        corCorpo: '#004F9F',
      },
    ],
  },

  // RH: comunicados internos e peças com foto de colaborador. Cada template
  // declara o próprio `editor` (js/rh/templates.js); `tipoTexto: 'rh'` só
  // identifica o setor — o despacho real é por formato. Dados pessoais ficam
  // em memória e somem no reload (LGPD): nada é gravado em cache.
  rh: {
    id: 'rh',
    nome: 'RH',
    sigla: 'RH',
    corDestaque: '#F7A600',
    icone: 'rh',
    fluxo: 'gerador',
    permiteTraducao: false,
    tipoTexto: 'rh',
    titleCase: false,
    formatos: FORMATOS_RH,
  },

  // Esportes e Lazer: peças da programação mensal de lazer (shows, música ao vivo,
  // piscina, fitness, bingo, cinema), em impressão A4 e nos formatos de tela.
  // Só catálogo: as peças são refeitas a cada mês sobre os PSDs do Marketing e
  // publicadas em assets/catalogo/lazer/. O título do catálogo diz de qual mês é
  // a programação publicada — atualize-o junto com os arquivos.
  lazer: {
    id: 'lazer',
    nome: 'Esportes e Lazer',
    sigla: 'LAZER',
    corDestaque: '#004F9F',
    icone: 'lazer',
    fluxo: 'catalogo',
    categoriaCatalogo: 'lazer',
    tituloCatalogo: 'Programação de lazer', // o catálogo completa com o mês escolhido
    // Cartão no topo do catálogo: abre o editor da programação (js/lazer/).
    acaoEditor: {
      titulo: 'Editar a programação do mês',
      descricao: 'Altere datas, horários e atrações e baixe as peças atualizadas em todos os formatos.',
    },
    subtituloCatalogo:
      'Peças do mês para imprimir em A4 e para as TVs, stories e app. Busque pela atração ou pelo formato.',
    permiteTraducao: false,
    titleCase: false,
    formatos: [],
  },

  // Black Friday 2026: cards de comemoração de meta dos vendedores, sobre as
  // artes aprovadas da campanha (js/blackfriday/templates.js). As pessoas vêm
  // de uma lista fixa com foto (js/blackfriday/vendedores.js), escolhidas por
  // seletor — não há upload obrigatório nem campo de nome em branco.
  blackfriday: {
    id: 'blackfriday',
    nome: 'Black Friday',
    sigla: 'BF 2026',
    corDestaque: '#A3120C',
    icone: 'blackfriday',
    fluxo: 'gerador',
    permiteTraducao: false,
    tipoTexto: 'blackfriday',
    titleCase: false,
    tituloFormato: 'Qual peça da Black Friday?',
    subtituloFormato:
      'Os cards de comemoração saem em 1080×1440 px, para WhatsApp e redes. O botton sai no tamanho de impressão, avulso ou numa folha A4, e o retrato em A4.',
    dicaModelo: 'A foto entra no círculo, atrás das faixas, e os nomes e o valor nas faixas da arte, na fonte da campanha.',
    formatos: FORMATOS_BF,
  },
};

// Placas Gerais: placa de porta das salas (36,5 × 12,5 cm). Um passo só: o nome
// é digitado, a placa se redesenha ao lado e sai em PDF, uma a uma ou em lote.
// O modelo e as medidas ficam em js/placas/placa.js.
SETORES.placas = {
  id: 'placas',
  nome: 'Placas Gerais',
  sigla: 'PLACAS',
  corDestaque: '#0F69A3',
  icone: 'placas',
  fluxo: 'placas',
  permiteTraducao: false,
  titleCase: false,
  formatos: [],
};

// B2B: peças para parceiros e agentes de viagem. Hoje, o card de Feliz
// Aniversário (card e story), em um passo só (js/b2b/aniversario.js).
SETORES.b2b = {
  id: 'b2b',
  nome: 'B2B',
  sigla: 'PARCEIROS',
  corDestaque: '#0B7A75',
  icone: 'b2b',
  fluxo: 'b2b',
  permiteTraducao: false,
  titleCase: false,
  formatos: [],
};

export function getSetor(setorId) {
  return SETORES[setorId] || null;
}

export function getFormato(setorId, formatoId) {
  const setor = getSetor(setorId);
  if (!setor) return null;
  return setor.formatos.find((f) => f.id === formatoId) || null;
}
