# Sistema de Artes — Pratagy

Sistema interno de artes oficiais do Pratagy Beach. Nove módulos:

| Módulo | O que faz |
|---|---|
| **Alimentos & Bebidas** | Dois caminhos: gera a identificação de pratos a partir da biblioteca oficial (.docx), com tradução em espanhol — individual, em folha A4 com várias placas da mesma arte ou em folha A4 montada com pratos e tamanhos diferentes, também nos modelos 8x5 e 10x15 de Natal e Réveillon —, ou baixa uma das 7 artes prontas |
| **Manutenção** | Catálogo buscável de 22 avisos e sinalizações prontos para baixar. Só consulta — não gera arte |
| **Hospitalidade** | 8 artes prontas (cartões de hóspede, check-out, QR Code) mais o gerador da carta de boas-vindas manuscrita em A4 |
| **Acqua Park** | Gera comunicados 1080×1440 px (WhatsApp) sobre fundo azul ou branco |
| **RH** | Três peças 1080×1440 px: **Atenção** (comunicado só-texto), **Talento do Mês** (foto no polaroid + nome e setor) e **Aniversariantes do Dia** (de 1 a 9 colaboradores com foto circular, distribuídos automaticamente, com a data do aniversário ao lado do setor). Fotos e nomes ficam só em memória — recarregar apaga (LGPD) |
| **Esportes e Lazer** | Programação mensal de lazer (shows, música ao vivo, piscina, fitness, bingo, cinema, programação infantil de 4 a 6 e de 7 a 12 anos e os eventos do mês: Solstício, Sunset, H3Samba, Festa das Cores, Festa da Espuma, Cine Praia, Circuito Kids, Dance Party, Papai Noel no Pratagy, Pintando Bobbie Goods, DJ com Sax, Festa Tropical, Tardezinha Pratagy, Festa Kids, Bingo Infantil) e as programações de Natal e Réveillon (um cartão por dia, também em A5), em A4 para impressão e nos formatos de tela (TV vertical e horizontal, stories, feed). O catálogo do mês é desenhado na hora com a programação do editor; peças de tela baixam só a imagem, as de impressão também em PDF, no tamanho do papel (A4 ou A5) |
| **Black Friday** | Seis cards 1080×1440 px de comemoração de vendedor da campanha 2026: **Já Vendi** (vendedor + conquista de 50K a 2MI), **Já Vendi Dourado** (o mesmo na arte dourada), **Meta Batida**, **Meta Batida Dourado** (a mesma comemoração na arte dourada), **Meta com Ajuda** (vendedor + o colega que ajudou) e **Top 3**. Meta Batida, Meta Batida Dourado e Meta com Ajuda têm o nível da meta: "META BATIDA!", "SUPER META BATIDA!" ou "MEGA META BATIDA!". Vendedor escolhido num seletor com foto; a foto já vem enquadrada no rosto. E o **Botton** (6,5 cm, para impressão): foto do colaborador na moldura de lâmpadas + nome livre numa pílula dourada, um arquivo por botton ou vários colaboradores na mesma folha A4. E o **Retrato** (A4): a foto do colaborador na moldura de retratos da campanha, com o nome na pílula dourada |
| **Placas Gerais** | Placa de porta das salas (36,5 × 12,5 cm): digita o nome, vê a placa na hora e baixa em PDF no tamanho real. Vários nomes vão para um lote, baixado num PDF só (uma placa por página) ou num ZIP com um PDF por placa |
| **B2B** | Card (1080×1400) e story (1080×1920) de Feliz Aniversário para parceiros: os dois textos entre "Parabéns" e "Feliz Aniversário" e as duas fotos dos polaroids são editáveis. Textos e fotos ficam só em memória |

> Cada setor mostra uma categoria só, definida em `categoriaCatalogo`. `fluxo: 'catalogo'` abre
> direto na busca; `fluxo: 'gerador'` (Acqua Park) vai direto para o Canvas. Hospitalidade e A&B
> são catálogos com um cartão de "criar" no topo, declarado em `acaoGerador` — a carta manuscrita
> num caso, a identificação de prato no outro.

> Os IDs internos dos dois módulos renomeados continuam `manutencao` (Institucionais Gerais) e `governanca` (Hospitalidade): eles indexam os caminhos dos assets e o cache já gravado no navegador dos usuários. Só os nomes de interface mudaram.

## Placas Gerais

Modelo e medidas em `js/placas/placa.js`; a tela em `js/ui/steps/placasStep.js`.

- **Origem:** `_Sistema de Placas - EDIT/Placas Portas Salas ADM` (Illustrator). O PDF tem 365 × 125 mm e **nenhuma margem de impressão**: sem sangria e sem marcas de corte (MediaBox = TrimBox = BleedBox). O arquivo gerado tem o mesmo tamanho.
- **Fundo:** `assets/images/placas/porta-salas.png` é o PDF renderizado em 300 DPI (4311 × 1476 px) sem o texto. A faixa de 1,9 mm na borda esquerda, onde o retângulo de fundo do .ai não chegava, foi preenchida com a cor do fundo.
- **Texto:** Fibra One UltraBold, #0F69A3, até 101,8 pt (o corpo do "DIRETORIA" original), centralizado nos mesmos eixos do modelo. A área de escrita vai de 110 a 333,2 mm na largura e de 27,3 a 88 mm na altura (10 mm depois do logo, 7 mm antes das ondas). Nome longo quebra em até 4 linhas ou diminui; abaixo de 50% do corpo aparece um aviso, sem bloquear.
- **Lote:** fica salvo no navegador (localStorage), nomes de salas não são dados pessoais.

Se o designer mudar o modelo, renderize o PDF novo sem o texto no mesmo tamanho e substitua o PNG; se o texto mudar de posição, ajuste `EIXO_X`, `EIXO_Y` e `AREA_MM`.

## Como rodar

Este projeto é **HTML, CSS e JavaScript puro** — não precisa de `npm install`, build ou qualquer ferramenta extra. A única dependência é o Node.js (já usado só para servir os arquivos localmente).

```bash
node server.js
```

Depois abra **http://localhost:5173** no navegador (Chrome ou Edge).

> Por quê um servidor e não abrir o `index.html` direto?
> O navegador bloqueia por segurança o carregamento de arquivos locais (a biblioteca de pratos `.docx`, as imagens dos modelos) quando a página é aberta como `file://`. O `server.js` é um servidor local mínimo, sem dependências, que resolve isso.

Para usar outra porta: `node server.js 8080`.

## Estrutura

```
index.html              Página principal
server.js                Servidor estático local (sem dependências)
tools/
  embed-font.js            regenera css/satisfy-embedded.css
css/
  fonts.css               @font-face da Fibra One
  satisfy-embedded.css     Satisfy em Base64 (GERADO — veja tools/)
  styles.css               estilos e animações auxiliares
js/
  main.js                  bootstrap da aplicação
  state.js                 estado central (setor, formato, texto, navegação)
  utils.js                 normalização de texto, slugify, debounce
  data/
    models.js               setores, formatos e áreas seguras de cada modelo
    catalogData.js           catálogo de artes prontas (títulos, tags, tamanhos, material)
    docxLibrary.js           leitura da biblioteca de pratos (.docx) + cache IndexedDB
  canvas/
    engine.js                motor de renderização (texto + quebra de linha + auto-shrink)
    export.js                exportação PNG/PDF
    lote.js                  folha A4: grade de uma arte e encaixe de peças diferentes (+ PDF)
  ui/
    loteModal.js             modal da impressão em lote (quantidade, diagrama, gerar)
    steps/folhaStep.js       montagem da folha A4 com pratos e tamanhos diferentes
  blackfriday/
    templates.js             os 4 cards (medições em px, máscaras, textos, conquistas)
    vendedores.js            lista de vendedores com foto e enquadramento inicial
    render.js                compositor: arte + fotos mascaradas + textos, devolve `fits`
    editorBF.js              seletor de vendedor com foto, nome na arte e conquista
    botton.js                compositor do botton: foto no furo da moldura, pílula dourada, nome em 1 ou 2 linhas
    retrato.js               compositor do retrato A4: foto no furo da moldura, pílula com o nome
    pilula.js                pílula dourada + nome em 1 ou 2 linhas (botton e retrato)
    colaboradores.js         colaboradores com foto para o botton e o retrato
    (ui/steps/folhaBottonStep.js: folha A4 com bottons de pessoas diferentes)
  rh/
    templates.js             os 3 templates do RH (medições em px, áreas seguras, cores das faixas)
    cardRenderer.js          card de colaborador: foto (círculo/quadrado), faixas que crescem com o texto
    gridLayout.js            distribuição de N cards na área do Aniversariantes
    render.js                compositor: template + cards, devolve `fits` como o motor
    photoEditor.js           upload + arrastar + zoom (Pointer Events), tudo em memória
    editorRH.js              tela de edição (nome, setor, foto por colaborador)
    steps/                   telas de cada etapa do fluxo
    previewPanel.js          painel de prévia (canvas ao vivo)
    stepper.js, common.js, icons.js
assets/
  images/{ab,governanca,acquapark}/             modelos oficiais do gerador (PNG)
  images/blackfriday/                           artes da Black Friday, máscaras dos círculos e vendedores/ (JPG + thumbs/)
  catalogo/{ab,manutencao,hospitalidade}/       artes prontas do catálogo (PNG, 300 DPI)
  catalogo/thumbs/                              miniaturas das artes prontas (JPG)
  fonts/                                        Fibra One (.otf) e Satisfy (.ttf)
  logo/                                         logo do cabeçalho (não aparece nas artes)
  docx/                                         biblioteca de pratos PT/ES
```

## Bibliotecas usadas (via CDN, sem npm)

- **Tailwind CSS** (play CDN) — estilos
- **mammoth.js** — leitura do `.docx` da biblioteca de pratos
- **idb** — cache da biblioteca no IndexedDB do navegador
- **jsPDF** — exportação em PDF no tamanho físico real da arte
- **Lucide Icons** — ícones da interface (com fallback inline caso o CDN seja bloqueado)

As tipografias são locais, não vêm de CDN: **Fibra One** (interface e artes), **Satisfy** (carta de Hospitalidade) e **Intro Black** (cards da Black Friday).

## Vendedores da Black Friday

Para incluir alguém: converta a foto para JPG (lado menor até 1000 px, nome ASCII sem espaço), salve em `assets/images/blackfriday/vendedores/<id>.jpg`, gere a miniatura de 160 px em `.../thumbs/<id>.jpg` e acrescente a linha em `js/blackfriday/vendedores.js` com o enquadramento inicial (`zoom`, `cx`, `cy` — `{ zoom: 1, cx: 0.5, cy: 0.4 }` serve de partida para foto de meio corpo). HEIC/HEIF precisa ser convertido: o Chrome e o Edge não abrem.

> **Privacidade:** diferente das peças do RH (fotos só em memória), as fotos dos vendedores ficam em `assets/` e vão para o deploy, porque o seletor precisa delas. Se o site for público, qualquer pessoa com o link vê as fotos. Para tirá-las do site, acrescente `/assets/images/blackfriday/vendedores/` ao `.vercelignore` e rode o sistema localmente.

## Bottons da Black Friday

Em **Black Friday › Botton**: escolha a foto na lista (as 59 fotos da pasta `Bottons-black/fotos`, já enquadradas no rosto) ou envie uma do computador, e escreva o nome.

- **Tamanho:** 6,5 cm de diâmetro = 5,5 cm de face (o aro de lâmpadas) + 0,5 cm de margem escura em volta, que dobra na prensa. O arquivo é um disco de 1536 px (600 DPI); a borda do disco é a linha de corte.
- **Um arquivo por botton:** no Download, PNG (cantos transparentes) ou PDF em 65×65 mm. "Impressão em lote" repete o mesmo botton numa A4 (até 8).
- **Vários bottons de pessoas diferentes numa A4:** "Adicionar à folha A4" (na tela do botton ou no Download) leva o botton para o passo **Folha A4**. De lá, "Adicionar outro botton" volta para a tela com o campo limpo. Cada botton tem quantidade; cabem 8 por folha (2 × 4) e as folhas extras abrem sozinhas. "Gerar PDF" baixa todas as folhas em tamanho real.

As fotos e a folha ficam só em memória: recarregar a página ou "Nova arte" esvazia tudo.

Para incluir alguém: mesmo processo dos vendedores, mas em `assets/images/blackfriday/bottons/` e uma linha em `js/blackfriday/colaboradores.js`.

## Atualizando os modelos oficiais

Se um modelo (imagem de fundo) for atualizado pelo design, substitua o PNG correspondente em `assets/images/...` mantendo o mesmo nome de arquivo. Se as dimensões da imagem mudarem, ajuste `largura`/`altura` em `js/data/models.js`.

As áreas seguras ficam em `js/data/models.js`, no campo `safeAreaMm`: **margens em milímetros** a partir de cada borda da arte.

A medida é física, não percentual. Todas as imagens-base estão em **300 DPI** (945px = 80,01mm; 2480px = 209,97mm), então a conversão mm↔px é exata e um respiro de 6 mm continua valendo 6 mm no PNG e no PDF exportados, em qualquer formato.

Três regras valem para esses valores:

1. **As margens laterais são simétricas** (`left = right`). O texto centralizado usa o eixo central da arte; margens assimétricas deslocam a composição visualmente.
2. **A faixa vertical evita as ilustrações**, em vez de cobrir toda a altura útil. O sol e as palmeiras ficam concentrados no topo e na base: incluí-los estrangula a caixa inteira e força quebras de linha desnecessárias no miolo, que está livre.
3. **Nas artes de A&B há 5–8 mm de respiro da onda azul.** A onda superior do 8x5 termina a 3,4 mm do topo e a inferior a 12,1 mm da base — daí `top: 9.4` e `bottom: 18.1` (6 mm de folga em cada).

## Editor da programação de lazer

Em **Esportes e Lazer › Editar a programação do mês**, qualquer pessoa altera datas, horários e
atrações e baixa as peças atualizadas (JPG para tela, PDF + JPG para A4). Cada atração é editada uma
vez e vale para todos os formatos; a Programação Completa junta os Shows Teatrais com as outras
atividades do mês (em ordem de dia e horário, sem repetir atração).

"Baixar várias peças" (`js/ui/lazerLote.js`) baixa todas as peças do mês de uma vez ou só as
escolhidas, filtrando também por formato (e, se pedido, com o PDF das A4). Vem um ZIP com uma
pasta por formato; peça com texto grande demais fica de fora e é avisada no fim. O JSZip é carregado
do cdnjs só na hora do download em lote.

- `js/lazer/programacoes/`: a programação publicada de cada mês, em campos. `js/lazer/dados.js` escolhe
  o mês e cuida dos rascunhos. O seletor no topo do editor troca de mês. As edições ficam salvas no navegador
  (localStorage) e na planilha (aba Lazer, via `js/lazer/nuvem.js`), que as leva aos outros
  computadores. "Salvar programação" envia na hora; "Voltar à programação publicada" descarta.
- `js/lazer/pecas.js`: os modelos de cada atração, desenhados em Canvas sobre os fundos oficiais.
  Texto longo encolhe para caber; abaixo de 70% do corpo o download é bloqueado e o aviso diz qual
  campo encurtar.
- `js/lazer/festivas.js`: as programações de Natal e Réveillon (um cartão por dia). Um layout só,
  medido no A4 e aplicado em escala no A5 e nas TVs. Na atividade, `*texto*` sai em negrito e ` / `
  quebra a linha. No Natal A4/A5, as estrelas e presentes da frente vêm de
  `assets/lazer/icones/natal-<formato>-frente.png`, desenhado por cima dos cartões.
- `js/lazer/kit.js`: desenho de texto (tracking, linha de base, encaixe), caixas e imagens.
- `js/lazer/medidas.js` (gerado): posições de caixas e ícones medidas nos PSDs.
- `assets/lazer/fundos/`: as peças sem os textos editáveis, uma por formato. `assets/lazer/icones/`:
  ícones, logos, selo do mês e pôster padrão.

Os fundos e as medidas saem dos PSDs do Marketing por um script em Python (psd-tools), fora deste
repositório. Se o layout de uma peça mudar no PSD, os fundos precisam ser exportados de novo.

## Cardápios do Premium Class (A&B)

No catálogo de A&B, o cartão verde "Cardápios do Premium Class" abre o editor de três peças: menu
degustação (A4 deitado, dois por folha), petisco (15×21 cm) e cartela de bebidas (1080×1920).

- `js/premium/pecas.js`: desenho das peças em Canvas sobre `assets/premium/fundos/` (medidas dos PSDs).
- `js/premium/dados.js`: conteúdo padrão, cardápios de degustação anteriores e rascunho local.
- `js/ui/steps/premiumStep.js`: o editor.
- Fonte Amiri (OFL) em `assets/fonts/`, registrada em `css/fonts.css` como "Amiri Pratagy".

Para trocar um fundo, exporte do PSD sem as camadas de texto no mesmo tamanho e substitua o JPG.

## Placa de avaliação Google e Tripadvisor (A&B)

No catálogo de A&B, o cartão "Placa de avaliação Google e Tripadvisor" abre o editor da placa A4, uma
folha por plataforma. O título e a mensagem são editáveis e valem para as duas placas; o QR code de
cada plataforma é fixo.

- `js/ab/avaliacao.js`: desenho em Canvas a 300 DPI (2480×3508).
- `js/ui/steps/avaliacaoStep.js`: o editor.
- A arte original era um cartão de 5×9 cm. A placa é esse cartão ampliado 3,3 vezes (90 mm × 3,3 =
  297 mm): a altura bate e as proporções verticais se mantêm; a largura que sobra vira margem.
- De `assets/ab/avaliacao/`: a caixa branca com o QR code (`qr-*.png`) e o ícone de cada plataforma
  (`icone-*.png`), renderizados do PDF original já no tamanho do A4, e o logo atual do grupo
  (`logo-grupo.png`). A faixa azul e a onda verde são redesenhadas em vetor com as curvas do PDF.
- Downloads: PDF A4 com uma página por placa marcada, e PNG A4.

Se um QR code mudar, renderize de novo a caixa do QR a partir do PDF novo (990 DPI, que dá 300 DPI no
A4) e confira se ele ainda é lido.

## Feliz Aniversário (B2B)

Desenho em `js/b2b/aniversario.js`; a tela em `js/ui/steps/aniversarioB2BStep.js`.

- **Origem:** os PSDs `Pratagy - Feliz Aniversario` (card e story). As camadas foram exportadas do Photoshop para
  `assets/images/b2b/` e são empilhadas na ordem do PSD: fundo, foto de trás, quadro, foto da frente, degradê
  (multiplicar), textos e `*-frente.webp` (balões, títulos e a logo atual do grupo, já embutida nesse arquivo).
- **Textos:** Fibra One Bold e Regular nas medidas do PSD. Texto longo encolhe até 60%; abaixo disso o download é bloqueado.
- **Fotos:** a mesma foto e o mesmo enquadramento valem para os dois formatos. Sem foto enviada, usa a original.

## Virando o mês em Esportes e Lazer

Cada mês é um arquivo em `js/lazer/programacoes/` (`2026-12.js`, `2027-01.js`...). Os meses convivem:
catálogo e editor mostram do mês corrente em diante, cada um com o seu rascunho e a sua linha na
planilha, e o mês que passou some sozinho. Para criar o próximo:

1. Copie o arquivo do mês anterior para `programacoes/<ano-mês>.js`, troque `versao`, `mes`, `seloMes` e
   os dados, e registre-o em `PUBLICADAS` (`js/lazer/dados.js`).
2. Ponha o selo (PNG transparente, recortado rente) e o pôster do Cine em `assets/lazer/icones/`, com uma
   linha em `SELOS` (`pecas.js`): `ondas` é o canto das passagens sobre as ondas do selo.
3. Peças que não acontecem no mês vão em `foraDoMes` (ou na chave "Faz parte da programação do mês" do
   editor) e saem do catálogo.
4. Rode `python tools/miniaturas-lazer.py` com o servidor aberto (usa o mês mais novo).

Evento novo com arte do Marketing: o PNG de cada formato vira `assets/lazer/fundos/<id>-a4|tvv.jpg`, uma
linha em `EVENTOS` (`pecas.js`, com a faixa livre entre o título e a onda), os dados no arquivo do mês e o
formulário em `FORMULARIOS` (`lazerStep.js`, helper `EVENTO`); depois `python tools/miniaturas-lazer.py`. Atração nova ou removida = acrescentar ou apagar o item
correspondente em `catalogData.js`. O campo `uso` decide a tela de download: `'impressao'` mostra
instruções de gráfica e PDF; `'tela'` mostra o formato de exibição e baixa só a imagem.

## Atualizando o catálogo de artes prontas

As artes ficam em `assets/catalogo/<categoria>/<id>.png` e as miniaturas em
`assets/catalogo/thumbs/<categoria>/<id>.jpg`. Os metadados (título, tags, tamanho,
material de impressão) vivem em `js/data/catalogData.js`.

Para adicionar uma arte:

1. Copie o PNG para `assets/catalogo/ab/`, `.../manutencao/` ou `.../hospitalidade/` com um
   **nome em ASCII, sem espaço nem acento** — os nomes originais das pastas de trabalho
   têm acento, espaço duplo e um acento agudo solto (`d´água`), que quebram a URL em
   host estático.
2. Gere uma miniatura de ~600px na maior dimensão em `assets/catalogo/thumbs/...`.
3. Adicione o objeto correspondente em `ITENS`, no `catalogData.js`. As `tags` são o que
   faz a arte aparecer na busca — escreva-as com acento, porque elas também são exibidas
   no modal; a busca continua insensível a acento.

O campo `printMaterial` vem preenchido com o padrão `"PVC Adesivado"` e `materialConfirmado: false`,
o que faz a interface exibir a informação como **sugestão a validar**. Quando o time de Marketing
confirmar o material de um item, ajuste o valor e marque `materialConfirmado: true` para o aviso sumir.

Para mover uma arte de categoria, troque o campo `categoria` no `catalogData.js` e mova o PNG e a
miniatura para a pasta correspondente — os caminhos são derivados de `categoria` + `id`.

As pastas de trabalho `Manutencao/`, `A&B/Artes Prontas/`, `Hospitalidade/` e `AcquaPark/` continuam versionadas
no Git, mas ficam fora do deploy (`.vercelignore`) — o site consome só o que está em `assets/`.

## Atualizando a biblioteca de pratos (A&B)

Substitua o arquivo em `assets/docx/biblioteca_ab.docx` mantendo a estrutura atual: cada categoria é um parágrafo `N. Nome da categoria` seguido de uma tabela de três colunas (`#`, `Nome em Português`, `Tradução em Espanhol`). Tabelas sem a coluna "Nome em Português" no cabeçalho são ignoradas. Pratos repetidos ficam com a primeira ocorrência. Depois da troca, mude a constante `DOCX_VERSION_TAG` em `js/data/docxLibrary.js` (`v2` → `v3`…) para forçar o app a reprocessar o arquivo em vez de usar o cache antigo do navegador.

Os três itens em `LEGADOS` no mesmo módulo vieram dos cardápios oficiais de 2025 e não estão no `.docx` — quando a cozinha confirmar que saíram do cardápio, basta apagá-los da lista.

**Acentuação em espanhol:** os termos foram validados pela tradutora do resort e devem ser usados como estão no arquivo (ex.: "Pure de papas", "Pernil suino"). Não "corrija" acentos no código nem no documento sem passar por ela.
