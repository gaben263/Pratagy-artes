# Sistema de Artes — Pratagy Beach

### Histórico completo do desenvolvimento

**Repositório:** https://github.com/gaben263/Pratagy-artes
**Publicado em:** https://pratagy-artes.vercel.app/
**Documento gerado em:** 10 de setembro de 2026 · **Atualizado em:** 11 de setembro de 2026

---

## Sobre este documento

Registra tudo que foi pedido e feito ao longo do desenvolvimento do sistema: cada solicitação,
as decisões técnicas tomadas, os bugs encontrados (inclusive os que eu mesmo introduzi) e o
estado atual do projeto.

**Uma ressalva honesta:** a conversa foi compactada duas vezes por limite de contexto. A parte
inicial — da construção do zero até o bloqueio dos campos de A&B — está reconstruída a partir
de um resumo, não do texto original. Os pedidos e as decisões estão corretos, mas as falas não
são transcrição literal. A partir da seção **"Atualização em 3 frentes"** o registro vem da
conversa direta.

---

## 1. O que é o sistema

Ferramenta interna para a equipe do resort gerar e baixar as artes oficiais sem depender do
time de Marketing para cada peça. O público-alvo não é técnico: recepcionistas, equipe de A&B,
governança e manutenção.

São quatro módulos:

| Módulo | O que faz |
|---|---|
| **Alimentos & Bebidas** | Gera a identificação de pratos a partir da biblioteca oficial (`.docx`), com tradução em espanhol — individual ou em folha A4 com várias placas — ou baixa uma das 5 artes prontas |
| **Manutenção** | Catálogo buscável de 22 avisos e sinalizações prontos para baixar |
| **Hospitalidade** | 8 artes prontas (cartões de hóspede, check-out, QR Code) + gerador da carta de boas-vindas manuscrita |
| **Acqua Park** | Gera comunicados 1080×1440 px (WhatsApp) sobre fundo azul ou branco |
| **RH** | Atenção (comunicado só-texto), Talento do Mês (foto no polaroid) e Aniversariantes do Dia (1 a 9 colaboradores). Dados só em memória |

---

## 2. A restrição que definiu a arquitetura

O pedido original trazia uma exigência que moldou todo o resto:

> "Se houver risco de falha no Node, faça em HTML, CSS e JS Vanilla (com ES Modules)
> utilizando CDNs confiáveis."

O ambiente é corporativo, com bloqueio de rede e política de execução do PowerShell restritiva.
Isso levou a decisões que se mantiveram até hoje:

- **Sem bundler, sem build, sem `npm install`.** HTML + CSS + JavaScript com ES Modules nativos.
- **Servidor local de desenvolvimento sem dependências** (`server.js`), usando só os módulos
  embutidos do Node — existe porque o navegador bloqueia `fetch` de arquivos locais sob `file://`.
- **Fontes locais, nunca de CDN.** A Fibra One vem de `assets/fonts/`; a Satisfy está embutida
  em Base64 no CSS, para a exportação nunca sair com fonte de fallback por falha de rede.
- **Bibliotecas externas com plano B.** Os ícones (Lucide) têm fallback inline: se o CDN cair
  ou for bloqueado, a interface continua legível.

Essa mesma lógica reapareceu no fim do projeto, na hora de fazer o confete: em vez de puxar
mais um CDN, escrevi a animação à mão em Canvas.

---

## 3. Histórico por pedido

### 3.1 Construção do zero

Especificação em 7 seções cobrindo arquitetura, fluxo de UX, design system, tipografia, regras
de negócio por setor, integração com o `.docx` e o motor de Canvas.

**Fluxo em etapas (Progressive Disclosure):** Setor → Formato → Modelo → Texto → Prévia → Download.
Em dezembro de 2026 o fluxo encurtou para Setor → Formato → Texto → Baixar: "Modelo" só
confirmava o único fundo do formato e "Prévia" repetia a prévia já visível no Texto.
No desktop, Split View com os controles à esquerda e a prévia fixa à direita; no mobile, etapas
empilhadas.

**Poka-Yoke:** se o texto ultrapassa a área segura, os botões de exportação ficam **desabilitados**
com alerta explícito. A regra vale até hoje e é testada a cada alteração no motor.

**Regras por setor:**
- A&B — 3 formatos (8×5, 8×10, 10×15 cm), texto vindo da busca, exige tradução em espanhol
- Manutenção — A3 e A4 (horizontal e vertical), texto livre, sem tradução
- Governança — apenas a Carta de Boas-Vindas A4, textarea longo com redução automática de fonte

**Regra inviolável de marca:** a logo do Grupo Pratagy é exclusiva do cabeçalho da interface.
**Nunca** entra na renderização do Canvas.

**Integração com a biblioteca de pratos:** leitura do `.docx` com mammoth, cache em IndexedDB
via idb, busca que ignora acento e caixa, com autocomplete.

---

### 3.2 Primeira refatoração — bugs críticos

Quatro frentes:

**Texto fora do centro no Canvas.** A causa era a área segura assimétrica: no formato 10×15 as
margens iam de 4% a 82%, o que jogava o centro para 43% em vez de 50%. Corrigido centralizando
em `canvas.width / 2` e espelhando sempre a margem mais restritiva dos dois lados. Resultado:
desvio ≤1px em todos os formatos.

**Biblioteca travando em "Carregando biblioteca…".** Ao voltar para a tela de texto, a condição
`if (!libraryCache)` pulava o bloco que habilitava o campo. Corrigido com `getLoadedLibrary()`
e renderizando o input já habilitado quando o cache existe.

**Fonte errada no Canvas.** Aqui está uma armadilha da API que vale registrar:

> `document.fonts.ready` **não basta**. Ele só espera as fontes que já foram requisitadas, e uma
> fonte usada apenas via `ctx.font` pode nunca ter sido solicitada — o Canvas então desenha
> silenciosamente com a fonte de fallback. É preciso chamar `document.fonts.load()`
> explicitamente para cada peso **antes** de aguardar o `ready`.

**Acabamento visual.** Ícones amadores substituídos por Lucide (com fallback inline), `toTitleCase`
editorial para os nomes de prato, mais densidade visual, sombras suaves e feedback imediato de
seleção.

---

### 3.3 Publicação na Vercel — três problemas em sequência

**Problema 1: o site publicava só o `index.html`.** Diagnostiquei comparando o que respondia 404 —
o `README.md`, o `server.js` e a logo da raiz também não existiam no site publicado, o que
descartava um erro de caminho e apontava para o próprio deploy. Resolvido com `vercel.json`
declarando `framework: null` e `outputDirectory: "."`.

> Cheguei a levantar a hipótese de que o Root Directory estivesse configurado como `app` no
> painel. **Estava errado** e corrigi isso explicitamente na conversa.

**Problema 2: a logo sumiu depois da correção.** Esse bug foi meu. O `.vercelignore` tinha o
padrão `logo-grupo-cinza.png` sem barra inicial — e essa sintaxe casa em **qualquer profundidade**,
excluindo também `assets/logo/logo-grupo-cinza.png`, que o site usa. Corrigido ancorando todos os
padrões com `/`, e o arquivo hoje carrega um comentário explicando a armadilha para não repetir.

**Problema 3: "Unable to merge unrelated histories" no GitHub Desktop.** Orientei a **não** usar
force push antes de entender a causa. O `git fetch` mostrou o local 1 commit à frente e 0 atrás,
o que não combinava com o erro. A raiz era um **segundo clone** do repositório em
`Documents\GitHub\Pratagy-artes`, com 2 commits sem relação. Verifiquei que aquele clone não tinha
nada exclusivo antes de recomendar a remoção.

---

### 3.4 Segunda refatoração — "Sistema de Artes"

Renomeação de **"Placa" para "Arte"** em toda a interface e nos nomes dos arquivos exportados,
com uma restrição explícita:

> "Altere APENAS strings de interface e nomes de arquivos de saída. NÃO altere variáveis internas,
> props, chaves de API ou rotas para evitar quebras de lógica."

Essa instrução virou princípio do projeto e continua valendo — é a razão de os IDs internos
`manutencao` e `governanca` existirem até hoje, apesar de a interface mostrar "Institucionais
Gerais" e "Hospitalidade".

Também nesta rodada:
- Cabeçalho reconstruído em grid de 3 colunas `[1fr auto 1fr]`, para o título e a logo nunca se
  sobreporem em tela pequena
- Fonte **Satisfy** na carta de Governança, embutida em Base64 para não depender de rede
- Margens de A&B convertidas de percentual para **milímetros**

**A descoberta que mudou a abordagem da geometria:** todas as imagens-base estão exatamente em
300 DPI (945px = 80,01 mm; 2480px = 209,97 mm). Isso permitiu abandonar percentuais e trabalhar
em medida física — "6 mm de respiro da onda azul" continua valendo 6 mm no PNG e no PDF
exportados, em qualquer formato.

---

### 3.5 Ajustes na carta de Governança

Base da caixa elevada para 78% da altura e texto ancorado no topo em vez de centralizado
verticalmente, mantendo a centralização horizontal — para a carta crescer para baixo como uma
carta escrita à mão.

---

### 3.6 Bloqueio dos campos de A&B

> "Como a intenção é limitar a escrita de quem for criar a placa de A&B para que não haja erros
> de português (por isso a implementação de um docs como biblioteca de pratos), preciso que vc
> deixe bloqueada para digitação a parte do nome do prato em português e espanhol."

Campos de nome e tradução passaram a `readonly` — **não** `disabled`. A diferença importa:
`readonly` mantém o texto legível, selecionável e presente na árvore de acessibilidade; `disabled`
deixaria o texto acinzentado e invisível para leitores de tela.

Depois foi pedido para remover a frase que explicava o bloqueio. Os selos 🔒 "preenchido pela busca"
e o fundo cinza dos campos ficaram — comunicam a restrição sem precisar do texto.

---

### 3.7 Atualização em 3 frentes

O maior pedido do projeto, em três partes: banco de dados do catálogo, refatoração de rotas e
módulo novo.

#### Frente 1 — Banco de dados do catálogo

Leitura dos diretórios `Institucional/` e `Hospitalidade/`, extraindo nome do arquivo, título
limpo, tamanho e tags inteligentes.

**Correções de grafia aplicadas** (o pedido citava "Lucas Descataveis" como exemplo, mas esse
arquivo já estava correto; os erros reais eram outros):

| Arquivo original | Título corrigido |
|---|---|
| `...Disjuntores risco de **descaga** elétrica` | Risco de Desc**ar**ga Elétrica |
| `...Atividades **Nauticas**` | Atividades N**á**uticas |
| `...Copos **Retornaveis**` | Copos Retorn**á**veis |
| `...Sorvete e **Picole**` | Sorvete e Picol**é** |
| `...Casa de **Maquinas**` | Casa de M**á**quinas |
| `...Carta Hóspedes **Agencias**` | Cartão Hóspede — Ag**ê**ncias |
| `...Carta Hóspedes **Habitue**` | Cartão Hóspede — Habitu**é** |

**Desvio consciente do pedido:** foi pedido `src/data/catalogData.ts`. Criei
`js/data/catalogData.js`. O projeto é ESM puro sem build — um arquivo `.ts` simplesmente não
carregaria no navegador. Mesma estrutura, mesmos nomes de campo.

**Segundo desvio:** foi pedido que o download servisse "o arquivo estático da pasta `Institucional`".
Publiquei cópias em `assets/catalogo/` com nomes ASCII. Os nomes originais têm acento, espaço
duplo e um acento agudo solto (`d´água`) — caracteres que quebram URL em host estático. O campo
`arquivoOriginal` guarda o nome de origem para rastreabilidade.

**Material de impressão:** conforme pedido, todos os itens usam o padrão `PVC Adesivado` e
`bestFormat: PDF`. Adicionei a flag `materialConfirmado: false`, que faz a interface exibir a
informação como **sugestão a validar** em vez de especificação confirmada.

**Miniaturas:** gerei 35 thumbnails de ~600px (1,4 MB no total). Servir 27 MB de PNGs em grade
deixaria o catálogo impraticável.

#### Frente 2 — Renomeação e catálogo

"Governança" → **Hospitalidade**. "Manutenção" → **Institucionais Gerais**, transformado em
interface de catálogo com busca, grade de cards e modal com instruções de impressão.

A ordem dos passos deixou de ser uma constante global e passou a ser calculada a partir do estado
(`getStepOrder`), porque um setor de catálogo tem caminho diferente de um setor gerador.

#### Frente 3 — Acqua Park

Módulo novo de comunicados. Ao abrir as artes-base, descobri que **o título "COMUNICADO" já vem
impresso** — o que definiu o layout: os campos entram abaixo dele.

**Área segura medida na própria imagem**, não estimada: o título impresso termina em y=414px e a
fita laranja com a logo do parque volta a entrar em y=1173px. A caixa vai de 478 a 1133, com as
laterais 30px dentro do cartão.

Conforme pedido, os textos usam **exclusivamente Fibra One**, no peso SemiBold — confirmei no
navegador que o peso 600 é o realmente aplicado no Canvas (777px de largura contra 700px do
fallback, medindo a mesma palavra).

---

### 3.8 Ajustes finais de escopo

| Pedido | O que mudou |
|---|---|
| Remover o Assunto do Acqua Park | Sobrou só o corpo do texto; o campo `corpo` do estado deixou de existir |
| Tirar "Cartões de Boas-Vindas — Em breve" | Cartão removido |
| Artes de hospitalidade na aba de Hospitalidade | Setor virou catálogo próprio + gerador da carta em destaque |
| Institucionais só com artes institucionais | Categoria fixa por aba |
| Remover "Criar aviso personalizado" | Removido, junto com os modelos editáveis A3/A4 |
| "Design" → "Marketing" | Trocado na interface e nos comentários do código |

**Sobre a mudança de arquivos:** você moveu 3 artes de Hospitalidade para Institucional
(Prato Vegano, Alimentos Sem Glúten e Zero Lactose, Proibido Fumar Florestal). Identifiquei pelo
`git status` e reclassifiquei no `catalogData.js`. Como os caminhos são derivados de
`categoria` + `id`, bateram automaticamente. Institucional: 24 → 27. Hospitalidade: 11 → 8.

**Arquivos apagados:** `assets/images/manutencao/` (4 PNGs) e a pasta `Manutenção/` com os PSDs.
Estão recuperáveis pelo commit `368cc94`.

---

### 3.9 Bug da quebra de linha

> **Revertida na 3.13.** A correção abaixo fatiava palavras por caractere — exatamente o que
> uma placa impressa não pode ter. O bug original (fonte virando fiapo) foi resolvido de outro
> jeito; o diagnóstico continua válido e por isso a seção fica.

Reportado com dois prints: o texto não quebrava, a fonte encolhia até o mínimo e virava um fiapo
ilegível.

**Causa:** `wrapLines` só quebrava em espaço. Uma sequência longa sem espaço nenhum nunca era
quebrada, então virava uma linha única que jamais cabia na largura. O ajuste automático encolhia
até o mínimo, a linha continuava estourando na horizontal, e a exportação era bloqueada por
"não cabe".

**Correção:** quando a palavra sozinha é mais larga que a linha inteira, ela é fatiada por
caractere e só o último pedaço segue para a linha seguinte, podendo receber a próxima palavra.
A iteração usa `for…of` para não partir pares substitutos no meio de um caractere.

O bug afetava **os três setores de texto**, não só o Acqua Park — a carta de Hospitalidade tinha
o mesmo problema, visível no segundo print enviado.

---

### 3.10 Confete na exportação

Dois canhões nos cantos inferiores disparam quando um arquivo termina de ser gerado, em todos os
setores e nos dois formatos.

**Decisão que tomei sozinho:** dispara no **sucesso**, não no clique. Uma exportação que falha
mostra o toast de erro e nenhum confete — comemorar um download que não aconteceu seria pior que
não comemorar.

Cuidados aplicados:
- Só cores oficiais da marca
- Canvas criado sob demanda e removido quando a última partícula sai da tela
- `pointer-events: none` e z-index acima do modal e do toast — nunca intercepta um clique
- Exportações seguidas reaproveitam o mesmo canvas em vez de empilhar loops concorrentes
- A força acompanha a altura da janela
- `prefers-reduced-motion` suprime a animação; o toast continua sendo o feedback

---

### 3.11 Reorganização do catálogo em três categorias

> **Nomenclatura revista na 3.15.** O setor voltou a se chamar "Manutenção" (ID `manutencao`).
> A divisão do catálogo e tudo o mais desta seção continuam valendo.

Os 27 itens que estavam em `institucional` foram divididos: **5 para A&B**, **22 para Operacional**.
O setor "Institucionais Gerais" virou **"Operacional"** e o A&B passou a oferecer os dois caminhos.

**As 5 artes que migraram para A&B:** Cardápio de Tapioca, Alimentos Sem Glúten e Zero Lactose,
Sorvete e Picolé — Teatro, Prato Vegano, Copos Retornáveis.

| Categoria | Antes | Depois |
|---|---|---|
| `institucional` | 27 | — |
| `operacional` | — | **22** |
| `ab` | — | **5** |
| `hospitalidade` | 8 | **8** |
| **Total** | **35** | **35** |

**O rename do ID interno finalmente ficou seguro.** Até aqui a chave `manutencao` era intocável
porque indexava `assets/images/manutencao/`. Aquela pasta foi apagada na rodada anterior, então o
ID deixou de apontar para qualquer caminho de asset e pôde virar `operacional`. O `governanca`
continua como está — ele ainda indexa `assets/images/governanca/`.

> Atenção para dois `manutencao` diferentes: o **ID do setor** (renomeado) e o **tipo de
> renderização** do Canvas (`tipo: 'manutencao'`, o renderizador de texto livre). São namespaces
> distintos. O segundo ficou intacto de propósito — e hoje é código morto, já que nenhum setor usa
> mais aquele renderizador. Limpeza separada, em outra rodada.

**Fluxo misto.** O A&B ganhou `fluxo: 'misto'`, que insere um passo `modo` antes dos demais:

```
misto + modo=null       → ['setor','modo']
misto + modo='gerador'  → ['setor','modo','formato','modelo','edicao','previa','download']
misto + modo='catalogo' → ['setor','modo','catalogo']
```

Considerei reaproveitar o padrão da Hospitalidade — catálogo com um cartão de "criar" no topo,
zero código de navegação novo. Optei pela tela dedicada porque a hierarquia de uso é inversa: na
Hospitalidade o catálogo é o prato principal; no A&B, criar identificação de prato é a tarefa
diária e as 5 artes prontas são consulta ocasional. Enterrar o gerador atrás de uma grade de
miniaturas inverteria essa relação.

**Estrutura de pastas.** `Institucional/` → `Operacional/`; as 5 artes que migraram foram para
`A&B/Artes Prontas/`, preservando os modelos do gerador na raiz de `A&B/`. Como `/A&B/` já estava
no `.vercelignore` desde o início, a subpasta nova já nasceu fora do deploy.

**Miniaturas: zero regeneração.** As 27 já existiam em ~600px; só mudaram de pasta.

**Migração de cache: considerada e descartada** — veja a seção "Em aberto".

---

### 3.12 A&B abre direto no catálogo — fim da tela de modo

A tela de escolha da seção anterior durou uma rodada. Na prática ela era um passo a mais para
chegar ao mesmo lugar, e o A&B passou a seguir o padrão que a Hospitalidade já usava: catálogo
com o cartão **"Criar uma nova arte"** no topo, separador "ou baixe uma arte pronta", busca e
grade.

**O que saiu:** `js/ui/steps/modoStep.js`, o passo `modo` do stepper (rótulo "Opção"), as
constantes `FLUXO_MISTO*`, a função `entrarNoCatalogo` e o bloco `modos` do A&B em `models.js`.

**O que entrou:** o A&B virou `fluxo: 'catalogo'` com `acaoGerador`, igual à Hospitalidade. Os
dois setores ganharam `subtituloCatalogo` (a frase abaixo do título, que antes era fixa na tela e
falava só da carta), e a busca ganhou um placeholder por categoria com termos que existem de fato
nas tags (`tapioca, vegano, sem glúten, sorvete`).

**`getStepOrder` voltou a ter três saídas:**

```
fluxo gerador / sem setor    → ['setor','formato','modelo','edicao','previa','download']
catalogo + modo=null         → ['setor','catalogo']
catalogo + modo='gerador'    → ['setor','catalogo','formato','modelo','edicao','previa','download']
```

O flag `modo` (`null | 'gerador'`) **ficou**: remover o fluxo misto não implica remover o
mecanismo que a Hospitalidade sempre usou para sair do catálogo rumo à carta — é ele que estende a
ordem de passos, sem nenhum passo de "modo" na interface. Renomear para `noGerador` custaria
mexer em `setorStep.js` e `entrarNoGerador` sem ganho.

**Rodapé do card de setor:** catálogo com mais de um formato no gerador mostra as duas modalidades
("3 formatos + 5 prontas"); com um formato só, o gerador é acessório e o card fala apenas das artes
prontas ("8 artes prontas"). A Hospitalidade não mudou.

**Stepper:** o A&B mostra "Setor → Catálogo" ao abrir e "Setor → Catálogo → Formato → … →
Download" ao clicar em criar — o mesmo que a Hospitalidade.

**Decisão consciente — Voltar não limpa o `modo`.** Ao voltar do Formato para o catálogo,
`modo: 'gerador'` permanece e os sete passos continuam no stepper, com Formato alcançável. O teste
expôs isso (a expectativa inicial era "Setor → Catálogo" de novo) e havia dois caminhos:

1. *Manter* — igual à Hospitalidade, que usa o mesmo `goBack`. Clicar em "Formato" no stepper leva
   a uma ação válida; não é bug.
2. *Limpar `modo` no `goBack`* — duas linhas, o stepper encolheria de volta, mas mudaria a
   Hospitalidade junto.

Ficou o caminho 1: consistência entre os dois setores vale mais que a perfeição local.

**Testes (Playwright, 48 verificações):** A&B abre no catálogo com o botão no topo e a ordem
botão → separador → busca → grade; busca escopada ("reservatório" e "manutenção" → 0, "buffet" → 3
via tag, vazio → os 5 de `ab`); PNG e PDF de arte pronta; fluxo completo do gerador com export;
Voltar do Formato ao catálogo; card do topo idêntico ao da Hospitalidade a menos de cor e texto;
Hospitalidade, Acqua Park e Operacional sem regressão. `node --check` nos 5 módulos alterados.

---

### 3.13 Palavra nunca é partida — reversão da 3.9

A correção da 3.9 resolvia o fiapo fatiando a palavra por caractere. Numa arte impressa isso é
pior que o problema: "Strogo/noff" lê como erro de gráfica, e a equipe do resort não tem como
revisar cada placa. Regra nova: **quebra só em espaço; palavra nunca é partida — nem por
caractere, nem por sílaba, nem com hífen.**

Para não reabrir o bug da 3.9, o encolhimento passou a distinguir **dois motivos**:

| Motivo | Regra |
|---|---|
| **Altura** — texto longo, linhas não cabem empilhadas | corpo desce livremente até `minSize`, como sempre (a carta depende disso) |
| **Palavra longa** — texto cabe em altura, mas uma palavra sozinha é mais larga que a área | corpo desce só até **60 % do tamanho natural** do bloco; se ainda não couber, `fits: false` com a palavra em `palavraLonga` |

"Tamanho natural" é o primeiro corpo em que a altura cabe — **não** o `maxSize` do bloco. A
diferença importa: um texto que já cai a 50 % por altura e cabe nesse 50 % não deve ser bloqueado
por um piso calculado sobre um corpo que ele nunca usaria. Foi a interpretação apresentada e
aprovada antes de codar.

**Como o motor sabe qual palavra estourou:** com quebra só por espaço, qualquer linha mais larga
que a área é, por construção, uma palavra só. `fitFontSize` guarda a linha mais larga do último
tamanho testado e a devolve. `renderCanvas` passa `palavraLonga` adiante; `previewPanel` grava no
estado ao lado de `fits`.

**Poka-Yoke nos quatro pontos** que já bloqueavam por `fits` (banner da prévia, hint do Continuar
em Texto, alerta em Prévia, alerta em Download): a mensagem passa a nomear o termo — *"A palavra
'X' é muito longa para este formato. Reduza o texto ou escolha outro modelo."* — montada uma vez
em `motivoNaoCoube()` (`common.js`) para que a pessoa leia a mesma coisa em qualquer tela. Quando
o estouro é de altura, o texto antigo continua.

**Testes (Playwright):** direto no `renderCanvas` — palavra média cabe encolhendo, gigante bloqueia
nomeada inteira, carta de 14 frases continua cabendo por altura, carta + palavra de 138
caracteres bloqueia, estouro de altura puro reporta sem palavra, A&B com prato real e com ES cabe.
Na interface: Acqua Park e Hospitalidade com os quatro pontos de bloqueio e a liberação ao
corrigir. Um detalhe que o teste ensinou: em A4 a 300 DPI (~1870 px úteis) uma palavra de 46
letras em Satisfy **cabe** — só bloqueia acima de ~100 caracteres. O piso está fazendo o que deve.

---

### 3.14 Biblioteca de pratos: 406 → 424 entradas

Arquivo novo (`biblioteca_pratos_bebidas_loucas_pratagy_pt_es_att1.docx`), copiado por cima de
`assets/docx/biblioteca_ab.docx` e da duplicata da raiz, mantendo os nomes.

**Estrutura mudou** — e de um jeito diferente do descrito no pedido, o que foi reportado antes de
adaptar: as categorias são parágrafos comuns (`1. Carnes, aves…`), **não** Heading, então o mammoth
emite `<p>`; as tabelas de pratos têm **três** colunas (`#`, PT, ES), não duas; e há uma tabela de
resumo no início (`#`, Categoria, Total) sem pratos. O parser anda o documento em ordem, usa o
último título `N. …` visto como categoria da tabela seguinte e ignora tabelas cujo cabeçalho não
tem "Nome em Português". A coluna "Origem/status" não existe mais: o selo "sugestão" do
autocomplete virou código morto e foi removido.

**Diferença, medida direto no XML antes de trocar (relatório aprovado):**

- 406 → 423 linhas; 389 em comum, 32 adicionadas, 17 removidas, 31 traduções alteradas
- 14 → 12 categorias: `Pratos principais – proteínas` fundiu em `Carnes, aves, peixes e frutos do
  mar`; `Petiscos e caldos` fundiu em `Petiscos, lanches e ações rápidas`
- 2 pratos repetidos no arquivo (`Caldo de camarão`, `Cachorro-quente`) → **deduplicação por PT
  normalizado, primeira ocorrência fica** → 421 únicas
- **3 itens ORIGINAL dos cardápios de 2025** haviam saído (Filé de peixe, Coxinha frita, Costelinha
  ao barbecue) → **mesclados de volta** com a tradução da versão anterior, em `LEGADOS` no módulo,
  com `origem: 'legado'` → **424**
- Traduções migraram do espanhol da Espanha para o rio-platense (`patata`→`papa`,
  `empanizado`→`rebozado`, `Palomitas`→`Pochoclo`, `cacahuete`→`Maní`…). Todas aceitas.

> **Acentuação em espanhol: mantida de propósito.** O relatório apontou "Pure de papas" e "Pernil
> suino" sem acento. Caixa e um ponto final solto foram corrigidos no documento; **os acentos não**
> — a tradutora do resort validou os termos assim. Sessões futuras: não "corrigir".

**Busca da biblioteca ganhou multi-termo.** Era substring simples, e "costelinha barbecue" (sem o
"ao") não achava "Costelinha ao barbecue". Agora cada palavra digitada precisa aparecer no item, em
qualquer ordem — a mesma regra do catálogo. Para um termo só, o comportamento é idêntico.

**Cache:** `DOCX_VERSION_TAG` `biblioteca_ab-v1` → `v2`. Na primeira visita o app descarta o
IndexedDB antigo e reprocessa; confirmado no teste (`meta.docxVersion = biblioteca_ab-v2`,
424 registros no store).

**Contagens (mesmo `searchLibrary` do app, sem limite):** camarão 15 — o relatório dizia 16
porque contava a linha duplicada de "Caldo de camarão" —, pizza 9, tapioca 1, empanado 3; "filé de
peixe" 4, "coxinha frita" 1, "costelinha barbecue" 2 (o legado **e** um "Costelinha barbecue" novo
do arquivo — o legado pode ser aposentado quando a cozinha confirmar). O autocomplete mostra no
máximo 8.

---

### 3.15 "Operacional" volta a ser "Manutenção"

Terceiro nome do mesmo setor: "Manutenção" (original, ID `manutencao`) → "Institucionais Gerais"
(3.7, ID mantido) → "Operacional" (3.11, ID `operacional`) → **"Manutenção"** (agora, ID
`manutencao`).

**A decisão da 3.11 foi revista.** Lá o argumento era que "Operacional" descrevia melhor um
catálogo que tinha crescido além da manutenção predial. O que pesou agora é outro critério, que o
projeto sempre colocou na frente: **o nome que a equipe usa no dia a dia**. Ninguém no resort
procura "arte operacional"; procura "a placa da manutenção". Não é indecisão — é a interface
seguindo o vocabulário de quem a usa.

**O que mudou**

| Onde | Antes | Agora |
|---|---|---|
| Interface (card, catálogo, selo do modal, meta description) | Operacional / `OPER` | **Manutenção** / `MANUT` |
| ID do setor, categoria do catálogo, ícone, descrição, placeholder | `operacional` | `manutencao` |
| `assets/catalogo/operacional/` (22 PNG) e `thumbs/operacional/` (22 JPG) | — | `…/manutencao/` |
| Pasta de trabalho na raiz (22 originais) + `.vercelignore` | `Operacional/` | `Manutencao/` |

Regra mantida: **interface com acento, código em ASCII** (`manutencao`), como todos os caminhos de
`assets/catalogo/` desde a 3.7. Os 66 arquivos foram movidos com `git mv` e o Git os registra
como rename (`R`), não como remoção + adição — o histórico de cada PNG continua acessível.

**Por que é seguro:** a 3.11 já verificou que nenhum cache é indexado por ID de setor —
`localStorage`/`sessionStorage` não são usados e o único IndexedDB é a biblioteca de pratos,
versionada pela própria tag. O estado é em memória e zera a cada reload. Renomear o ID é uma
troca de string, sem migração.

**Sobre o `tipo: 'manutencao'` do motor de Canvas:** continua sendo outro namespace (o
renderizador de texto livre, hoje sem setor que o use). O ID do setor voltou a coincidir com ele
por acaso histórico, não por dependência — os dois já coincidiam antes da 3.11.

**Verificação:** `grep -ri operacional` em código, HTML, config e README devolve zero (as menções
que restam estão só neste histórico, onde pertencem); `node --check` nos 5 módulos; Playwright com
62 verificações — os 4 setores abrindo, "Manutenção" com ç e ã no card, no catálogo e no selo,
22 cards com as 22 miniaturas carregadas de `thumbs/manutencao/`, busca ("poço" → 2, "tapioca" →
0), PNG e PDF, e o fluxo completo de A&B, Hospitalidade e Acqua Park sem regressão.

---

### 3.16 Impressão em lote: várias placas do A&B numa folha A4

As placas de buffet saem às dezenas e o sistema só exportava uma por vez. Agora o passo
**Download** do A&B tem um terceiro cartão, **"Impressão em lote"**, que abre um modal: quantas
placas por folha, o máximo do formato explícito, um diagrama da folha em SVG (retângulos, não
miniaturas) e o botão que gera o PDF. Só no gerador do A&B (`permiteLote: true` em `models.js`);
o catálogo de artes prontas e os outros setores não mudam.

**Grade por formato** — calculada, não tabelada. Para cada formato o código testa a folha A4 em
pé e deitada, com a placa sempre em pé, e fica com a que rende mais (empate → em pé). Margem de
10 mm; calha de 3 mm entre placas.

| Formato | Folha | Grade | Por folha |
|---|---|---|---|
| 8×5 cm | A4 em pé | 2 × 5 | **10** |
| 8×10 cm | A4 em pé | 2 × 2 | **4** |
| 10×15 cm | **A4 deitada** | 2 × 1 | **2** |

O 10×15 foi o caso que justificou a regra: em pé, duas colunas dão 200 mm numa área útil de 190
(só com margem de 5 mm, que impressoras comuns não respeitam) e 1 × 2 dá 300 mm > 297 — não cabe
nem sem margem. Deitada cabe com folga. O PDF já nasce em paisagem e o leitor escolhe a orientação
ao imprimir. Se entrar um formato novo, ele ganha a grade sozinho.

**Calha de 3 mm, e por quê.** A arte-base tem faixas azuis em cima e embaixo e laterais brancas.
Encostadas, duas placas viram uma faixa azul contínua e duas laterais sem fronteira: quem corta
com tesoura não vê onde termina uma. 3 mm de branco marcam o corte e toleram 1–2 mm de tremida
sem comer a vizinha.

**Sem marcas de corte, sem sangria.** É impressão interna, na impressora do resort, não arquivo de
gráfica. Marca de corte seria ruído para quem corta com tesoura.

**Downloads individuais intactos.** PNG e PDF de uma placa continuam exatamente como eram
(`handleExport` não foi tocado; o lote tem o próprio `handleLote`). O PDF individual segue no
tamanho físico da placa, sem folha em volta.

**Detalhes de implementação que valem lembrar**

- A placa da folha é o mesmo canvas da prévia, pixel a pixel o PNG individual — nada é
  renderizado de novo.
- O PNG vira imagem do PDF **uma vez** (mesmo `alias` no jsPDF) e as N placas apontam para ela:
  a folha com 10 pesa o mesmo que a com 3 (107 KB vs 108 KB no teste).
- `fits` é derivado do canvas a cada render, não um flag solto. O teste tentou injetar
  `fits: false` e o app o sobrescreveu na hora — o caminho real é um texto que não cabe, e o
  cartão de lote é desabilitado junto com PNG/PDF.
- Poka-Yoke do campo: acima do máximo corrige na hora com aviso ("15 → 10"); vazio ou zero
  desabilita o botão enquanto digita e, ao sair do campo, volta ao máximo — uma folha cheia é o
  caso comum e ninguém quer uma folha em branco. O modal é montado do zero a cada abertura:
  trocar o formato e reabrir já mostra o novo máximo.
- Nome do arquivo: `pratagy-lote-<formato>-<n>un.pdf`.

**Testes (Playwright, 48 verificações):** grade e posições direto no módulo; os 3 formatos gerados
e inspecionados nos bytes do PDF — `MediaBox` 595.28 × 841.89 pt (A4 exato) para 8×5 e 8×10,
841.89 × 595.28 para o 10×15, uma página, imagem embutida uma vez, N colocações com largura e
altura exatas em pontos e posições (10,10)/(93,10)/(10,63) mm para 3 placas; 15 → 10 com aviso;
vazio/zero; estado limpo ao reabrir; PNG/PDF individuais inalterados (80 × 50 mm, uma colocação em
0,0); arte inválida desabilita os três cartões; Acqua Park e Hospitalidade sem o cartão; catálogos
intactos. Os PDFs foram abertos e conferidos visualmente.

---

### 3.17 Setor RH: Atenção, Talento do Mês e Aniversariantes do Dia

O RH mandava modelos do Canva para o Marketing adaptar — e saía do padrão (fonte, cor, caixa
colada na borda). Este ciclo internaliza três peças no sistema, todas 1080×1440 px.

**Medições (pixel a pixel, via Canvas do Chromium — sem Pillow na máquina):**

| Peça | Medida | Valor (px) |
|---|---|---|
| Atenção | Cartão branco / barra "ATENÇÃO" | x 97–983 · y 77–1252 / x 283–779 · y 187–269 (`#008BCE`) |
| | Intrusões dos megafones no cartão | x ≤ 150 (y 405–555); x ≥ 754 (y ≥ 1131) |
| | **Área segura** | **x 175–905 · y 367–1145** (refinada, ver abaixo) — largura: livre 151–984 espelhada no centro do cartão (540), 24 px de respiro |
| Talento | Quadrado amarelo (cantos) | TL (290,429) · TR (730,368) · BR (790,843) · BL (346,895) |
| | Foto / rotação / centro | **445×474 px, −7,89°, centro (540, 631,5)**; placeholder `#E1CC1B` |
| | Moldura branca (`#E4E5E9`) | topo 45 · laterais 38–40 · **base 76** |
| Aniversariantes | Título "DO DIA" | x 315–765 · y 273–371 |
| | Limitadores | "INFO-313-REV.00" x 37–56; balão azul-claro x ≥ 942; balões de baixo y ≥ 1196; logo y ≥ 1326 |
| | **Área útil dos cards** | **x 140–940 · y 411–1174** (refinada duas vezes, ver 3.17.1 e 3.17.2) |

O Aniversariantes chegou primeiro em 1242×1754 (A4 a 150 DPI, apesar do nome do arquivo); a
versão 1080×1440 foi salva em `_Sistema de Placas - EDIT/RH/` e copiada para `RH/`. As medições
foram refeitas do zero — não escaladas.

**Arquitetura (`js/rh/`, 6 módulos, nada no motor):**

- `templates.js` — os 3 formatos do setor, com `editor` por formato (`'atencao' | 'talento' |
  'aniversariantes'`). O motor lê área segura em mm; `safeAreaMmDePx` converte as medições —
  **o motor não muda uma linha**. Cores das faixas: nome `#FDD945`/`#004F9F`, setor
  `#004F9F`/branco (o amarelo é o "do Mês" da própria arte; o azul, o do título "Talento").
- `cardRenderer.js` — foto (círculo ou quadrado girado; sem foto, placeholder `#004F9F` com
  iniciais `#C0E5FB`), faixas em pílula, e a regra de crescimento aprovada: **cresce em largura
  até 90 % do card → fonte reduz até 20 % → só o nome quebra em 2 linhas → senão, não coube**.
  `janelaDaFoto` guarda o enquadramento em frações da imagem (zoom + centro), então o editor de
  200 px e a arte de 445 px mostram exatamente o mesmo recorte.
- `gridLayout.js` — 1 pessoa centralizada; 2 lado a lado; 3–6 em duas colunas; 7–9 em três;
  linha incompleta centralizada; bloco centralizado na área. Medidas por número de linhas
  (foto 280/200/118 px) escolhidas para o pior caso (nomes em 2 linhas em todas as linhas) ainda
  caber. **Máximo: 9.**
- `render.js` — compõe template + cards e devolve `{ fits, aviso }`, o mesmo contrato do motor.
  Talento: foto recortada no quadrado girado com 6 px de sangria (cobre o anti-aliasing do
  amarelo), faixas **giradas junto com o polaroid** e empilhadas de baixo para cima a partir da
  borda da moldura — setor na tira branca, nome montado sobre a borda da foto, como legenda de
  polaroid. A ponta do "b" de "parabéns" fica por baixo; é fundo decorativo.
- `photoEditor.js` — `<input type=file>`, visor com máscara, arrastar por Pointer Events, zoom
  por roda e slider (1×–4×). Object URL revogada ao carregar.
- `editorRH.js` — tela do Talento (1 colaborador) e do Aniversariantes (quantidade 1–9, uma
  linha por pessoa). Colaboradores são objetos mutáveis em `state.rh` (a foto é um
  `HTMLImageElement`, não serializável); cada mudança faz `setState` com throttle por frame, e a
  guarda de montagem do passo evita recriar os campos.

**Despacho por formato, não por setor.** `modoDeEdicao(setor, formato) = formato.editor ||
setor.tipoTexto`: `edicaoStep` e `previewPanel` ganharam três linhas cada; os setores antigos
continuam despachando por `tipoTexto`. O Atenção é `editor: 'atencao'` → textarea existente +
renderizador `comunicado` do motor com `corCorpo: '#004F9F'` — zero código novo de render, e a
mesma regra de palavra longa da 3.13.

**Poka-Yoke.** `fits` continua derivado do render (a 3.16 provou que injetar `fits: false` não
cola). O compositor nomeia o culpado em `avisoEncaixe` — *"O nome 'X' não cabe no card, mesmo
reduzido e em duas linhas."* — e `motivoNaoCoube` mostra isso na prévia, no Continuar, na Prévia
e no Download. Continuar também exige nome e setor de todos. Quantidade acima de 9 corrige para 9.

**LGPD — sem persistência, por construção.** Nada do RH toca IndexedDB, localStorage ou
sessionStorage; o único banco continua sendo a biblioteca de pratos. Recarregar volta ao passo
Setor com a lista vazia. O teste confirma: stores = `biblioteca_ab, meta`, storages vazios,
nenhum nome ou `data:image` nos registros.

**Decisões registradas:** foto opcional (placeholder com iniciais) para não travar a publicação
quando falta a foto de alguém; faixas do Talento giradas (não havia lugar reto — abaixo do
polaroid está o "parabéns"); máximo 9 com 3 colunas em vez de sempre-2 (foto de 118 px em vez
de 105); Aniversariantes em 1080×1440 como as outras duas.

**Testes (Playwright, 57 verificações):** setor e 3 templates; Atenção com texto azul dentro da
área segura, palavra gigante bloqueando, PNG 1080×1440; Talento com upload (imagem gerada no
teste, 900 px), arraste mudando `cx/cy`, roda e slider mudando o zoom, placeholder e foto
sondados por pixel, nome absurdo bloqueando e nomeando, PNG/PDF, bloqueio no Download por setor
longo; Aniversariantes com 1, 2, 4, 6 e 9 — **centros das fotos sondados por pixel em posições
calculadas no teste**, independentes do código —, 15 → 9, nome absurdo em 1 de 4; reload limpo;
regressão dos 4 setores, catálogos e lote. Suítes anteriores (v5, v6, v7) repetidas: 159 verdes.

#### 3.17.1 Refinamentos visuais (segunda rodada)

Depois da validação em produção, três ajustes — nenhum estrutural. Antes de codar, três premissas
do pedido foram corrigidas com medição: "y 175–905" era o eixo **x**; os números 477/510/1395
eram da versão 1242×1754 do Aniversariantes; e o Aniversariantes **não tem onda** — embaixo, o
que limita são os balões (dourado da direita a partir de y 1202) e o logo (1326).

**Atenção — área simétrica e texto centralizado.** Medições novas: topo da onda verde em
**1243**; megafone inferior direito em x 754–983 · y 1131–1239, entrando na faixa de texto
(x ≤ 905) em **y 1165**. Área nova **y 367–1145**: teto de baixo = megafone − 20; os 98 px que
sobram até a onda são espelhados acima da barra (269 + 98). O problema real, porém, não era a
área: o renderizador `comunicado` do motor **alinha o bloco ao topo** (é o desenho do Acqua Park,
onde o texto continua o título impresso). Um comunicado curto ficava colado no topo com o vazio
embaixo, e mover a área não muda isso. Solução aprovada: o compositor do RH desenha o texto com
`fitFontSize` + `drawTextBlock` do motor — **mesma tipografia e limites do comunicado** (SemiBold,
2,1–5,8 % da largura, entrelinha 1,38, piso de 60 % para palavra longa) — com
`verticalAlign: 'middle'`. Para isso, `engine.js` ganhou **duas palavras `export`** e um
comentário; nenhuma lógica mudou, e cada ramo interno segue definindo o próprio alinhamento (o
teste confirma o comunicado do Acqua Park começando em y 482, no topo da área). A alternativa sem
tocar o motor era o renderizador `manutencao`, já centrado, mas Heavy até 97 px — cartaz, não
comunicado.

**Talento — faixas com cantos de 8 px.** O raio era `min(altura/2, fonte×0,85)` (pílula). O
template declara `raioFaixa: 8` e `desenharFaixa` aceita o raio por parâmetro; sem ele, continua
pílula. Aniversariantes fica em pílula nas duas faixas (confirmado nas referências).

**Aniversariantes — fotos maiores.** Pergunta respondida com medição: a área **já estava no
limite físico** — com 40 px de respiro do título (371) e do balão (1202), o retângulo de largura
total vai de **411 a 1161**, quase o que havia. O conservador era outra coisa: as fotos eram
dimensionadas para o pior caso (nome em duas linhas em todas as linhas). Agora são dimensionadas
para o caso comum e, quando um nome quebra e o bloco estoura, **só as fotos encolhem em passos**
(`ESCALAS_FOTO` 1 → 0,92 → 0,85 → 0,78 → 0,7) até caber; os nomes ficam legíveis. Se nem a 0,7
couber, bloqueia como antes.

| Pessoas | Foto antes | Foto agora (nomes em 1 linha) | Nome em 2 linhas numa linha da grade | Em todas as linhas |
|---|---|---|---|---|
| 1 | 280 | **320** | 320 | 320 |
| 2 | 280 | **320** | 320 | 320 |
| 4 | 200 | **240** | 240* | 204 (0,85) |
| 6 | 118 | **145** | 133 (0,92) | 113 (0,78) |
| 9 | 118 | **145** | 133 (0,92) | 113 (0,78) |

\* No layout de 4 a faixa vai até 320 px: nomes de duas palavras cabem em uma linha com a fonte
reduzida (a regra reduz antes de quebrar); só nomes de três palavras quebram. Valores medidos por
pixel no teste (corda vertical do círculo), não lidos do código.

**Testes (Playwright, 22 verificações novas):** centro do bloco do Atenção medido pela caixa
envolvente do texto (744–748 px para curto e longo, centro da área 756); Acqua Park ancorado ao
topo; canto das faixas sondado a 1 e 3 px (raio 8: vazio/cheio; pílula: vazio/vazio); diâmetro
das fotos para 1/2/4/6/9 e para os casos de duas linhas ("Alexssandro Davis", "Mayrla Leite");
PNGs em 1080×1440. Suítes v5–v8 repetidas (v8 atualizada para a grade nova): 216 verdes.

#### 3.17.2 Aniversariantes: área mais larga para o setor caber

O problema relatado era um caso concreto: **"Departamento Pessoal" não cabia na faixa** do layout
de 9. Isso é largura, não altura — e a 3.17.1 tinha tratado só o eixo Y, porque a pergunta de lá
era sobre o tamanho das fotos.

**Uma premissa corrigida:** o pedido dizia "topo em y 402"; o topo real já era **411** desde a
3.17.1 (402 vinha da versão anterior). 411 é mais baixo que 402, então mantê-lo respeita
"não subir a área" — ficou 411.

**Medições novas (1080×1440):**

| O que limita | Onde |
|---|---|
| Balão azul-claro da direita | x ≥ 942, de y ≈ 792 a ≈ 1200 → **x 940 é o teto lateral** |
| Balão dourado inferior direito | invade a faixa a partir de y **1195** (na largura 800) |
| Balão azul inferior esquerdo | x ≥ 174 a partir de y 1266 (abaixo da área) |
| "INFO-313-REV.00" | x 37–56 (não atrapalha) |
| Logo | y ≥ 1326 |

Varrendo faixas simétricas em torno do centro (540): largura 800 (x 140–940) fica limpa até
y 1194; a partir de 820 (x 130–950) o balão azul-claro corta já em y 792. **800 é o limite
físico da largura.**

**Área: x 169–911 · y 411–1161 → x 140–940 · y 411–1174.** Largura 742 → **800** (+58);
altura 750 → **763** (+13), com 20 px de respiro do balão dourado — o mínimo que o pedido
autorizava.

**"Departamento Pessoal" — a conta.** No layout de 9 (3 colunas) a célula é `largura/3`, o card
`célula − 16` e a faixa 90 % do card. Rodando o `ajustarFaixa` real:

| Área | Célula | Card | Faixa máx | Resultado |
|---|---|---|---|---|
| 742 (antes) | 247 | 231 | 208 | **não cabe** (212 px seria o mínimo, a 16 px) |
| **800 (agora)** | 267 | 251 | **226** | **cabe em 1 linha, 17 px** (faixa de 226 px) |

Cabe com a fonte reduzida a 85 % (17 de 20 px), sem quebrar em duas linhas — então a regra
"só o nome quebra, o setor nunca" **ficou como estava**. O pedido autorizava quebrar o setor em
duas linhas se necessário; não foi necessário, e a alternativa mais simples venceu. Se um dia
aparecer um setor ainda mais longo, o caminho é passar `permiteQuebra: true` na faixa de setor —
uma palavra.

**Fotos: cresceram onde a altura permitiu.** O ganho vertical foi pequeno (+13 px), então os
tamanhos subiram pouco. Com 1 ou 2 pessoas nada mudou: a altura permitiria muito mais, mas com
2 pessoas a célula tem 400 px e o card 384 — 320 já é quase o limite lateral.

| Pessoas | Antes | Agora | Limite pela altura |
|---|---|---|---|
| 1 | 320 | **320** (limite lateral, não vertical) | — |
| 2 | 320 | **320** (idem) | — |
| 4 | 240 | **250** | 256 |
| 6 | 145 | **150** | 151 |
| 9 | 145 | **150** | 151 |

O encolhimento adaptativo para nomes em duas linhas acompanha: 9 pessoas com uma linha da grade
quebrada → 138 (era 133); com todas quebradas → 117 (era 113); 4 pessoas com todas quebradas →
213 (era 204).

**Testes (Playwright, 27 verificações):** diâmetros de 1/2/4/6/9 e dos casos de duas linhas
medidos por pixel; `ajustarFaixa` real confirmando "Departamento Pessoal" em 1 linha a 17 px;
9 e 4 pessoas com esse setor em todos os cards liberando a exportação; nenhum card acima de
y 411. Suítes v5–v8 repetidas (v8 atualizada para a grade nova): 216 verdes.

### 3.18 Encontro Geral: o quarto template do RH

Uma peça 100 % texto com dois campos independentes — o comunicado no miolo e a **data** ao lado
do ícone de calendário que já vem impresso na arte. O horário ("15hOO") e o local ("No Teatro do
Pratagy Resort") são parte do PNG e não se editam.

**O arquivo tinha outro nome.** O pedido apontava `RH/encontro-geral.png`; o arquivo real é
`RH/Encontro Geral - Grupo Pratagy - 1080x1440px.png`, no mesmo padrão dos outros três.

#### Medições (1080×1440)

| Elemento | Caixa | Centro vertical |
|---|---|---|
| Ilustração (megafone e pessoas) | x 58–443 · y 43–**491** (o ponto mais baixo é uma engrenagem em x 377–426) | — |
| Badge "Encontro Geral" | x 480–980 · y 150–378 | — |
| **Vão limpo, 100 % livre na largura inteira** | **y 492–853** | 672,5 |
| Ícone de calendário | x 189–225 · y 864–897 | 880,5 |
| Ícone de relógio | x 482–516 · y 862–898 | 880 |
| Texto "15hOO" | x 531–610 · y 871–891 | 881 |
| Ícone de local | x 666–700 · y 863–899 | 881 |
| "No Teatro do / Pratagy Resort" | x 714–890 · y 854–908 (2 linhas) | 881 |
| Frase "Juntos, fazemos…" | x 190–891 · y 1004–1078 | — |

Espaço bruto entre o calendário e o relógio: **256 px** (x 226–481). Gaps de referência da própria
arte: ícone→texto **14 px**; texto→ícone, separando grupos, **55 px**.

**A medição que decidiu o layout:** a fileira de ícones (x 189–890) e a frase impressa de baixo
(x 190–891) têm **exatamente a mesma largura, 702 px, simétricas no centro (540)**. Essa é a coluna
de conteúdo da peça — a margem lateral do comunicado não foi escolhida, foi lida da arte.

**Tipografia dos irmãos impressos:** "15hOO" mede 80 px e "Pratagy Resort" 177 px; os dois batem em
**Fibra One Heavy (800) a 24 px**, e o bloco de duas linhas de 55 px dá **entrelinha 1,15**. Cor
amostrada: **#004F9F**, a mesma do Atenção. A data usa exatamente esses valores, então ela lê como
parte da arte e não como um texto colado por cima.

| Área | Caixa | Origem |
|---|---|---|
| **Comunicado** | x 189–891 · y 516–829 (702×313) | coluna de conteúdo da arte; 24 px de respiro da engrenagem (491) e da fileira de ícones (854); centro em 672,5, o centro exato do vão |
| **Data** | x 239–443 (204 px) · y 853–909 (56 px) | 239 = 225 + os 14 px de gap ícone→texto da arte; centro em 881, o mesmo dos três ícones e dos dois textos impressos |

#### Arquitetura: nem componente novo, nem modo novo no `cardRenderer`

As duas opções levantadas no pedido foram descartadas, porque **o motor já fazia tudo**:

- `drawTextBlock` já aceita `align: 'left'` (usa `safeAreaPx.x` como origem) e
  `verticalAlign: 'middle'`; `fitFontSize` já dá o auto-shrink, a quebra só por espaço e o
  `palavraLonga` do Poka-Yoke. Os dois já estavam exportados desde a 3.17.1 — **`engine.js` não
  mudou nesta rodada**.
- `cardRenderer.js` existe para desenhar uma *pílula dimensionada pelo texto*: padding derivado do
  corpo, cor de fundo, raio. A data não tem pílula, não tem padding e a caixa dela é fixa (o vão
  entre dois ícones impressos), não derivada do texto. Um `textAlign: 'left'` ali significaria
  quatro flags desligando quase tudo que o módulo faz — no módulo de que Talento e Aniversariantes
  dependem. Risco de regressão por zero reuso. **`cardRenderer.js` também não mudou.**

**O teto de duas linhas não é código.** Com entrelinha 1,15 e piso de 18 px, três linhas medem
62,1 px e a caixa tem 56: não existe terceira linha que caiba. A regra sai da geometria, e
`fitFontSize` bloqueia sozinho a partir daí.

O compositor ganhou `desenharComunicado`, que o Atenção e o Encontro compartilham — mesma
tipografia, mesmo auto-shrink, mesma centralização vertical, cada um com a sua área segura.

#### Casos de data (rodados com o `fitFontSize` real)

| Data | Resultado |
|---|---|
| `05/09` | 24 px · 1 linha |
| `20 de novembro de 2026` | 24 px · 2 linhas |
| `Sábado, 12 de setembro de 2026` | 21 px · 2 linhas ("Sábado, 12 de" / "setembro de 2026") |
| `Segunda-feira, 30 de dezembro de 2026` | 19 px · 2 linhas |
| `Sábado, 12 de setembro de 2026, às 15h em ponto no Teatro` | **bloqueia** |
| `Superextraordinariamentelongapalavra` | **bloqueia**, nomeando a palavra |

**Por que a caixa tem 204 px e não 188.** O respiro perfeitamente consistente com a arte seria
55 px (o gap texto→ícone impresso), o que daria 188 px. Mas a 188 px "Segunda-feira, 30 de dezembro
de 2026" bloqueia — e isso é uma data real, não um caso absurdo. O respiro caiu para 40 px.

Também foi testada a quebra equilibrada do `quebrarEmDuas` contra a quebra gulosa do motor: em
todos os casos reais o resultado é **idêntico**. Ficou a do motor, que já existia.

#### Dois campos, dois critérios

O comunicado pode ficar **em branco** (um Encontro Geral só com a data é legítimo); a data, não.
Quem libera o Continuar é `prontoEncontro`. O `maxlength` do comunicado é **400**, não 600 como no
Atenção: a área tem 313 px de altura contra 778, e a medição mostrou capacidade de ~476 caracteres
em texto corrido e ~425 no pior caso com quatro parágrafos (cada quebra custa uma linha inteira).
O Poka-Yoke continua sendo a rede de segurança; o limite do campo só evita digitar 600 para
descobrir o bloqueio no fim.

**Um remendo de microcópia.** O aviso genérico de encaixe mandava "Abrevie o texto ou reduza a
quantidade de pessoas" — correto para os cards, sem sentido para uma data. A ação genérica virou
"Abrevie o conteúdo para liberar a exportação", e o conselho sobre quantidade de pessoas foi para
dentro do aviso do Aniversariantes, onde ele é verdade.

#### Testes

**Suíte v10, 60 verificações.** A caixa da data é medida **por diferença** contra a mesma arte com
a data vazia: a fileira de ícones já tem tinta azul impressa, e procurar azul numa janela pegaria
o "15hOO". O diff isola exatamente os pixels que a data acrescentou — e é assim que o teste prova
que ela nunca alcança x 482 (o relógio) nem sobe acima de y 829 (a área do comunicado). Verificado
também: alinhamento à esquerda em x 239, centro vertical em 881, uma linha para data curta e duas
para longa, bloqueio da data absurda com aviso que fala de data e não de pessoas, comunicado vazio
liberando, comunicado de 400 caracteres cabendo dentro da área.

Suítes v5–v9 repetidas: **243 verdes**. As v8 e v9 precisaram de ajuste — não por regressão, mas
porque procuravam o template por **índice** (`FORMATOS_RH[1]`) e cravavam "3 formatos". Passaram a
buscar por `id`, para não quebrarem de novo no próximo template.

### 3.19 Seis peças de comunicado puro no RH

Comunicado, Comunicado Importante, Dica do Pratagynho, Fique por Dentro, Seus Benefícios e Você
Sabia — as seis que o RH editava no Canva. Todas são o Atenção com outra arte: texto livre,
auto-shrink, Poka-Yoke, Fibra One SemiBold, centralizado. O setor passou de 4 para **10
templates**; `templates.js` e a grade de formatos aceitaram os seis sem ajuste estrutural.

**Nomenclatura.** O arquivo veio como "Dica Prataginho", mas a arte diz **"Dica do Pratagynho"**
(com Y). O `id` segue a grafia ASCII pedida (`dica-prataginho`); o nome na interface segue a arte.
Todos os PNGs são 1080×1440 a 300 DPI (lido do chunk `pHYs`), o mesmo `BASE` das peças de RH
anteriores — nenhuma conversão nova.

#### Medições

O predicado de "fundo limpo" mudou em relação ao Encontro Geral: **saturação ≤ 22 e canal mínimo
≥ 195**. A saturação é quem separa fundo de objeto — todo elemento dessas artes (megafone vermelho,
prancheta azul, coração verde, "?" amarelo, badges) é saturado. O piso de brilho deixa passar as
**sombras difusas** dos badges 3D, que são cinza-claro e não atrapalham leitura; com o corte
anterior (215) a sombra do selo do Comunicado Importante (`#d6dada`, mínimo 214) roubava ~100 px
do topo. Os overlays das seis áreas foram conferidos a olho antes de codar.

| id | Área (x) | Área (y) | Altura | Fecha em cima | Fecha embaixo |
|---|---|---|---|---|---|
| `comunicado` | 175–905 | 301–1172 | 871 | megafone sup. dir. (y 276) | sombra do megafone inf. dir. (y 1197) |
| `comunicado-importante` | 175–905 | 424–926 | 502 | sombra do selo vermelho (y 399) | megafone vermelho (y 951) |
| `dica-prataginho` | 175–905 | 446–1229 | 783 | rabo do balão amarelo (y 421) | halo do "?" inf. dir. (y 1254) |
| `fique-por-dentro` | 175–905 | 304–977 | 673 | título + velocímetro (y 279) | prancheta azul (y 1002) |
| `seus-beneficios` | 175–905 | 367–1070 | 703 | badge verde (y 342) | halo do coração inf. esq. (y 1095) |
| `voce-sabia` | 175–905 | 414–1007 | 593 | canto arredondado do cartão (y 389) | "?" amarelo inf. dir. (y 1032) |

Cada `y` é o vão limpo medido menos 24 px de respiro em cima e embaixo, como no Atenção e no
Encontro. **A largura é 730 px (x 175–905) nas seis, a mesma do Atenção** — larguras de 601 a 881
foram testadas em cada arte e 730 cabe em todas; só o vão vertical varia.

**Alinhamento: centralizado nas seis.** As artes vêm vazias, então não há evidência direta de
alinhamento nelas. O que há é a **assimetria natural do vão** (até onde o fundo vai para cada
lado, sem forçar simetria): comunicado −1,5 px, comunicado-importante 0, dica −12, fique 0,
benefícios −19, você sabia +19,5. Nenhuma passa de 2 % da largura; nenhuma pede texto à esquerda.
`alinhamento` ficou como propriedade por template para que mudar qualquer uma seja uma palavra.

**Cor: `#004F9F` nas seis, incluindo o Comunicado Importante.** O cartão dele é `#f2f7f9` — o
vermelho é o selo e o megafone, não o fundo do texto. Contraste medido do azul sobre cada fundo:
7,36:1 a 7,62:1.

#### Limite de caracteres por uma regra só

Em vez de seis números estimados, uma régua: **o corpo não cai abaixo de 32 px** no arranjo mais
caro (3 parágrafos — cada quebra custa uma linha inteira), arredondado para baixo no múltiplo
de 50. A régua se confere sozinha: **o Atenção, com os 600 caracteres já aprovados, renderiza a
33 px.** Ela reproduz o número que existia em vez de inventar outro.

| peça | limite a 32 px | `maxCaracteres` | capacidade física | corpo no limite (medido) |
|---|---|---|---|---|
| comunicado | 735 | **700** | 1417 | 33 px / 19 linhas |
| comunicado-importante | 385 | **350** | 803 | 36 px / 10 linhas |
| dica-prataginho | 620 | **600** | 1177 | 35 px / 16 linhas |
| fique-por-dentro | 577 | **550** | 1114 | 32 px / 14 linhas |
| seus-beneficios | 577 | **550** | 1136 | 33 px / 15 linhas |
| voce-sabia | 478 | **450** | 875 | 33 px / 12 linhas |

O limite vive no template (`maxCaracteres`) e `bodyTextoLivre` o lê com fallback para a constante
de `CAMPO_TEXTO`. Nenhum formato antigo declara a propriedade — o Atenção segue em 600, o
Encontro em 400. O Poka-Yoke continua derivando do render; o `maxlength` só evita digitar 900
caracteres para descobrir o bloqueio no fim.

#### Arquitetura: `editor: 'texto'`, não `'comunicado'`

As seis declaram `editor: 'texto'`, um id novo que `render.js` despacha para o mesmo
`renderAtencao`. Não foi reaproveitado `'atencao'` (nomearia mal seis peças que não são o Atenção)
e **não pode ser `'comunicado'`**: `modoDeEdicao` cai no `tipoTexto` do setor quando o formato não
declara `editor`, e `'comunicado'` já é o `tipoTexto` do Acqua Park. Pôr `'comunicado'` em
`EDITORES_RH` faria o Acqua Park ser desenhado pelo compositor do RH — centralizado na vertical,
em vez de ancorado no topo como o desenho dele exige. A suíte verifica exatamente isso.

`engine.js`, `cardRenderer.js`, `photoEditor.js` e os quatro templates anteriores não mudaram.
A descrição do card do setor foi atualizada ("Comunicados e avisos internos, mais Talento do Mês e
Aniversariantes do Dia com foto"), porque 4 → 10 templates a deixou incompleta.

#### Testes

**Suíte v11, 117 verificações.** A tinta do texto é medida por diferença contra a arte vazia
(várias dessas artes já têm azul impresso). Por peça: textarea sem foto, colaborador ou data;
`maxlength` igual ao `maxCaracteres`; texto curto, médio e no limite do campo cabendo e ficando
dentro da área declarada (lida de `computeSafeAreaPx`, não copiada); centro horizontal em 539,5;
corpo ≥ 30 px no limite; palavra enorme bloqueando e nomeada; 1900 caracteres (injetados no
estado) bloqueando; PNG 1080×1440. Regressão dos quatro templates anteriores, dos quatro setores e
dos catálogos; e a prova de que o Acqua Park segue no motor, ancorado no topo (tinta em y 482–705
numa área que vai até 1133).

Suítes v5–v10 repetidas: **303 verdes**. A v10 (Encontro) cravava "4 formatos" e a lista de 4;
virou contagem dinâmica, como as v8 e v9 na rodada anterior.

### 3.20 Rodada 2A do RH: três peças de card e o Plantão de Gestores

Quatro templates: Destaque Administrativo, Destaque Operacional e Sejam Bem Vindos (a grade de
cards circulares do Aniversariantes, com outra arte) e G&G Gestores de Plantão (compositor novo:
foto no círculo impresso, nome e setor na faixa impressa, data e tipo ao lado dos ícones). O setor
foi de 10 para **14 templates**.

**Nomenclatura.** Dois desvios nos arquivos: `Destaque do Mês -  Grupo Pratagy` (espaço duplo) e
`G&G - Plantão Gestores` (sem "Grupo Pratagy"). Mais importante: **o arquivo "Destaque do Mês" diz
"Colaborador Destaque Operacional"** — o nome e o id (`destaque-operacional`) seguem a arte.

#### Grupo A — cards

**Os dois Destaques são a mesma arte com outro título.** Diff pixel a pixel: 65.502 pixels
diferentes, todos dentro de x 178–902 · y 180–421; o "parabéns" manuscrito, o mar e o rodapé são
byte-idênticos. Uma área serve para os dois, calculada do título mais baixo (Operacional, y 421) e
do "parabéns" (y 1005), com 24 px de respiro. É foto de fundo inteiro, sem placeholder: o card vai
sobre o mar.

| Peça | Card | Máx. | Área | Por quê |
|---|---|---|---|---|
| Destaque ADM / Operacional | círculo | **1** | x 140–940 · y 445–981 | título singular, "parabéns" para uma pessoa; o card de 1 (461 px) fica centrado com folga |
| Sejam Bem Vindos | círculo | **4** | x 160–920 · y 503–1116 | ver abaixo |

**Bem Vindos: o teto vem da arte, não do código.** O vão entre os dois textos impressos (o de
boas-vindas termina em y 486; "Mais uma vez, seja bem-vindo(a)!" começa em 1133) tem **646 px**,
contra 763 do Aniversariantes. Rodando o `distribuir` real com os degraus de foto da grade
(`ESCALAS_FOTO` até 0,7): com 24 px de respiro só 1–2 cabem; com **16 px**, 3–4 cabem com foto de
175 px; 5+ precisariam de 623 px, que a arte não tem. Ficou máximo 4 com respiro 16 — a menor
concessão que destrava 3–4 — **sem tocar na grade compartilhada**. Para mais gente, o caminho
certo é o designer liberar o texto de baixo, não um degrau de foto de 105 px.

**Cores: as três artes usam `#f7a600`**, não o `#FDD945` do Talento/Aniversariantes. O
"DESTAQUE", o "Vindos" e o "Sejam" são todos `#f7a600`; o azul é o `#004F9F` de sempre. A pílula
segue a arte em que está: `cores` por template, lidas em `desenharCard` com fallback para `CORES`.
Contraste do azul sobre `#f7a600`: 4,0:1 (texto grande em Heavy). O teste confirma que o
Aniversariantes não ganhou um pixel de `#f7a600`.

**Grupo A precisou de código?** Dois ajustes pequenos, ambos com fallback para o comportamento
atual: (1) o campo "Quantas pessoas?" some quando o template só aceita uma (mostrar "De 1 a 1" é
ruído), e o texto de ajuda descreve a distribuição só até o máximo da peça — o do Aniversariantes
continua idêntico, palavra por palavra; (2) `cores` por template. Fora isso, cadastro e medição.
Ao trocar de um template cheio (9 no Aniversariantes) para um de máximo menor, a lista é cortada
no máximo do destino — antes, os 9 seriam desenhados num template de 1.

#### Grupo B — Gestores de Plantão

Tudo medido no PNG e **calibrado no exemplo preenchido do RH** (Mario Cesar / Alimentos & Bebidas /
05/09 e 06/09 / Fim de Semana): a largura do "Mario Cesar" impresso bate com Heavy 48 px, a do
"Alimentos & Bebidas" com Regular 32, a do "05/09 e 06/09" com Heavy 32.

| Elemento | Medida |
|---|---|
| Círculo branco | centro (540, 617) · diâmetro 384; anel até raio 207 na cor da faixa (os dois são uma forma só) |
| Faixa azul-clara | x 248–830 · y 800–919 · `#4cc2f1` · cantos ~21 px |
| Ícone calendário / relógio | centro y 1044 / 1127; x 375–413 |
| Palmeira direita | x ≥ 877 na linha do relógio — limite direito dos textos: 861 |
| Fundo | `#0652a2` → `#0c5bab` |

Nada é desenhado além da foto e dos textos: círculo, anel, faixa e ícones já estão na arte. A foto
usa `desenharFoto(forma: 'circulo')` do `cardRenderer`, diâmetro 388 (4 px de sangria sobre o
anel, como no Talento). Nome (Heavy 48 → piso 34, `#004F9F`) e setor (Regular 32 → piso 24)
centrados na faixa; data e tipo (Heavy 32 → piso 24, branco) à esquerda, a 28 px do ícone. Cada
campo é uma linha só, e o teto de uma linha sai da geometria como na data do Encontro: a caixa é
mais baixa que duas linhas no piso (nome 56 < 78; setor 38 < 55; data e tipo 40 < 55).

**O tipo é um `<select>` nativo no formulário**, não um controle sobre o canvas — nada neste
sistema é sobreposto à prévia. Só existem três strings (`TIPOS_PLANTAO`); começa vazio para o RH
escolher de propósito; o compositor confere o valor de novo e um valor forjado no estado não
desenha nem libera. "Noturno e Fim de Semana", a opção mais longa, mede 410 px a 32 e cabe nos
420 da caixa: o tipo nunca encolhe, então as três opções têm o mesmo corpo.

**Uma diferença entre o exemplo e o PNG em branco:** o exemplo tem um subtítulo "Noturno e Fim de
Semana" sob o "PLANTÃO". Ele **não existe no PNG em branco** nem na especificação, e não foi
inventado. Se deve existir sempre, é o designer quem o põe na arte; se deve variar, é um campo a
mais.

Estado: o gestor em `rh.colaboradores[0]` (como o Talento), a data em `rh.data` (como o Encontro),
`rh.tipoPlantao` novo. A tela de edição reaproveita a linha de colaborador (com dica própria — a
dica dos cards fala em nome quebrando em duas linhas, o que aqui não acontece), o `photoEditor`
sem mudança, o campo de data e o select.

#### Um bug pré-existente que a rodada encontrou

`previaStep.js` escapava nome e setor e depois `linha()` escapava de novo: "Alimentos & Bebidas"
aparecia como `Alimentos &amp; Bebidas` no resumo da prévia, e com duas ou mais pessoas o `<br>`
entre elas aparecia como texto. Estava assim desde a 3.17 — nenhum teste lia a prévia com "&" ou
com mais de uma pessoa. Corrigido: `linha` escapa uma vez, e as pessoas se separam por quebra de
linha (o `<dd>` já era `whitespace-pre-wrap`, que era a intenção).

#### Testes

**Suíte v12, 79 verificações.** Lista de 14 na ordem; Destaques sem campo de quantidade, card
dentro da área e centrado, pílulas em `#f7a600` (18.384 pixels) e zero `#FDD945`; Bem Vindos com
1, 2, 3 e 4 entre os dois textos impressos, 9 corrigido para 4; troca Aniversariantes(9) →
Destaque cortando a lista para 1. Plantão: select com placeholder e exatamente as três opções,
Poka-Yoke em ordem (sem data → sem tipo → libera), nome e setor dentro das caixas da faixa e
centrados, data e tipo a x 441 e centrados nas linhas dos ícones, foto recortada exatamente no
círculo (346–733 × 423–810), os três tipos terminando antes da palmeira (x1 575 / 682 / 849),
tipo forjado bloqueando sem desenhar, nome/setor/data longos encolhendo e absurdos bloqueando
com o culpado nomeado, prévia sem `&amp;`, PNG 1080×1440. Regressão: Aniversariantes com a
ajuda intacta, 9 pessoas e prévia sem `<br>`; Talento, Atenção, Encontro, Comunicado; os quatro
setores e os catálogos. Suítes v5–v11 repetidas.

### 3.21 Correções em templates publicados: Plantão, Bem Vindos e Destaques

Quatro frentes sobre peças da 3.20, todas pedidas com o relatório antes do código: (1) o RH
corrigiu a arte do Plantão; (2) o nome estava alto na faixa; (3) o Bem Vindos precisava de 8
pessoas e de pílulas verdes; (4) os Destaques precisavam de 8 pessoas.

#### Plantão: a arte corrigida e a re-medição

O diff entre o PNG novo e o publicado tem **3.889 pixels, todos em x 334–414 · y 1023–1146**: os
dois ícones andaram exatamente 40 px para a esquerda. Círculo, anel, faixa, palmeiras e onda são
byte-idênticos, então nada mais mudou de lugar.

| Elemento | 3.20 | 3.21 |
|---|---|---|
| Círculo branco / anel | centro (540, 617) · ⌀ 384 / raio até 207 | igual |
| Faixa azul-clara | x 248–830 · y **800**–919 | x 248–830 · y **790**–919 (130 px) |
| Ícone calendário / relógio | x 375–413 / 376–413 | x **335–373** / **336–373** (centros y 1044 / 1127, iguais) |
| Início do texto (ícone + 28) | x 441 | x **401** |
| Caixa de data e tipo | x 441–861 (420) | x **401–861 (460)** |
| Palmeira direita / onda | x ≥ 877 / y 1238 | igual |

A faixa não mudou — eu é que a tinha medido errado: a janela de busca começava em y 800 e cortou
os 10 px de cima. "Noturno e Fim de Semana" (410 px) fica com 50 px de folga na caixa, em vez
de 10.

**O nome desceu na faixa.** Na 3.20 as maiúsculas do nome começavam 28 px abaixo do topo da faixa
e o setor terminava 14 px acima da base — o bloco estava alto. No exemplo preenchido do RH, as
maiúsculas do "Mario Cesar" começam ~41 px abaixo do topo e o vão nome→setor é ~12. A decisão foi
**casar com o exemplo**: nome 46 px Heavy (era 48; piso 34) na caixa y 826–878 e setor 32 Regular
na caixa y 878–915. Medido no canvas: maiúsculas em y 828 (38 px do topo), setor de 880 a 904,
descendentes do "Departamento Pessoal" em 911 — 8 px da base da faixa, nada cortado. As caixas
continuam menores que duas linhas no piso (52 < 78; 37 < 55), então o "uma linha só" segue
saindo da geometria, sem regra à parte.

#### Bem Vindos e Destaques: 8 pessoas pedem outra grade

A grade da 3.17 põe 7–9 pessoas em **três linhas**. O vão do Bem Vindos tem 613 px (os dois
textos impressos são o limite — não há como estender), e três linhas de cards precisam de 758,
ou 623 mesmo com fotos de 105 px. A referência do RH para 8 pessoas resolve com **4 colunas × 2
linhas** — e é isso que entrou: um modo **"duas linhas"** em `gridLayout.js`, ligado por
template (`grade: 'duasLinhas'`). Nele, colunas = ⌈n/2⌉, a foto é limitada pela largura da célula
(com 14 px de folga para a pílula) e as fontes vêm do número de colunas. **Quem não declara o
flag — o Aniversariantes — passa pelos mesmos caminhos de antes**: o teste confere os três tiers
antigos, as escalas e as colunas por n, valor a valor.

As fontes de 3 e 4 colunas saíram de simulação com as funções reais de medição, nos nomes e
setores mais longos da referência ("Alexssandro Davis", "Luciciley de Souza", "Departamento
Pessoal"): o maior par em que todos cabem na pílula da célula. Com 4 colunas o card tem 174 px
(Bem Vindos) ou 184 (Destaques) e a pílula 157/166 — "Alexssandro" sozinho só cabe a 14 px. 18/14
é **exatamente o tamanho das pílulas da referência de 8 pessoas** (na escala de 1080), então é o
que o RH já aceita — mas é pequeno, e foi avisado antes de entrar. A alternativa (a grade de três
linhas nos Destaques, onde caberia) daria fontes maiores e fotos menores, e duas formas de "8" na
mesma família; a consistência com a referência pesou mais.

| n | colunas × linhas | Bem Vindos (760×613): foto · fontes | Destaques (800×750): foto · fontes |
|---|---|---|---|
| 1 | 1×1 | 320 · 40/30 | 320 · 40/30 |
| 2 | 2×1 | 320 · 40/30 | 320 · 40/30 |
| 3–4 | 2×2 | 175 (escala 0,7) · 32/24 — como na 3.20 | 250 · 32/24 |
| 5–6 | 3×2 | 156 (0,7) · 26/20 | 237 · 26/20 |
| 7–8 | 4×2 | 160 · 18/14 | 170 · 18/14 |

Os Destaques cresceram de y 445–981 para **445–1195**: o "parabéns" manuscrito (y 1005–1230) é
decorativo e pode ficar sob os cards; o limite real são as ondas verdes, cuja crista mais alta,
medida coluna a coluna em x 250–800, está em y 1219 (as palmeiras são verde-oliva e ficaram fora
do predicado). 24 px de respiro → 1195. O teste confere que nenhum pixel é desenhado abaixo de
1195 com 1 a 8 pessoas. Com 4 pessoas o bloco mede exatamente 750 px — zero de folga, mas cabe.

**Verde fixo nas pílulas do Bem Vindos.** Todas as pílulas de nome, de todas as pessoas, no mesmo
verde — não existe mapa setor → cor nem sobrescrita por pessoa (o teste põe 4 setores diferentes
e confere as 4 células). O verde é o da onda da própria arte: moda de 31 amostras ao longo da
crista (y 1244–1271), **`#8dc139`** (mediana `#91c43f`; o token `status.green` do Tailwind,
`#8FB82A`, é indistinguível a olho). A referência do RH usa texto branco nessas pílulas, mas
branco sobre `#8dc139` dá **2,1:1** — reprova no mínimo de 3:1 para texto grande —, então o texto
ficou no `#004F9F` das outras pílulas de nome (3,8:1). A pílula do setor não mudou.

O que mudou de código fora do `gridLayout`: `render.js` passa `formato.grade` (duas linhas);
`editorRH.js` descreve a distribuição do modo de duas linhas no texto de ajuda; `templates.js`.
Motor, `cardRenderer`, setores e os outros dez templates do RH: intactos.

#### Testes

**Suíte v13, 182 verificações.** `gridLayout` sem o flag idêntico à 3.17 (colunas por n, os três
tiers, escalas; `distribuir` sem `colunas` nas medidas cai em `colunasPara`); com o flag, 3
colunas → 237 · 26/20 e 4 colunas → 170/160 · 18/14. Destaques e Bem Vindos de 1 a 8: libera,
dentro da área, colunas e linhas contadas nas projeções da máscara de diferença contra a arte pura
(4×2 com 7–8, 3×2 com 5–6, 2×2 com 3–4), cor da pílula presente em cada coluna, nenhuma tinta
abaixo de y 1195 nos Destaques, 8 com os nomes/setores mais longos da referência cabendo, nome
absurdo bloqueando com o culpado nomeado, 9 corrigido para 8, PNG 1080×1440. Plantão: asset
servido é a arte corrigida (1.560.824 bytes), ícones em x 335–373 no canvas, nome com maiúsculas
a 38 px do topo da faixa e setor não cortado, data e tipo a x 402 (gap de 29 px do ícone), os
três tipos terminando antes da palmeira (x1 535 / 642 / 809), Poka-Yoke em ordem, tipo forjado,
nome/setor/data longos e absurdos. Aniversariantes com 2, 4, 6, 8 e 9: 2×1, 2×2, 2×3, 3×3, 3×3,
`#FDD945` presente e nem `#f7a600` nem `#8dc139` na área. Os outros nove templates do RH, os
quatro setores e os catálogos. Suítes v5–v12 repetidas (a v12 atualizada para a nova
especificação: máximos, verde, x 401 e caixas da faixa).

Duas armadilhas de medição desta rodada, para não repetir: a "arte vazia" lida do canvas **não é
vazia** — o editor abre com uma pessoa em branco e o placeholder azul já está no centro, então a
referência limpa tem de ser a própria imagem desenhada num canvas à parte; e linhas incompletas
são centralizadas, então contar colunas na projeção da área inteira funde as colunas — conta-se
na primeira linha, que está sempre completa.

### 3.22 Rodada 2B do RH: Café com Gestor e Show de Talentos

Os dois últimos templates do RH, ambos "texto + campos ao lado de ícones impressos", como o
Encontro Geral. O setor foi de 14 para **16 templates**.

**O que cada arte já traz impresso decide o formulário.** No Café com Gestor a parte de baixo é
uma faixa marrom vazia com três ícones (calendário, relógio, pin): texto, data, horário e local
são editáveis. No Show de Talentos o PNG em branco já vem com o corpo ("Venha prestigiar…", até
y 1015) **e** com o local ("Teatro Pratagy", x 512–810 · y 1147–1189, `#004F9F`, Heavy ~40) —
então o Show tem só data e horário, e não mostra textarea (`semTexto`). Um campo que não desenha
em lugar nenhum seria uma armadilha.

#### Medições

| | Café com Gestor | Show de Talentos |
|---|---|---|
| Corpo do texto | x 140–940 · y 743–1075 (800×332): divisão de cores em y 719, calendário em 1099, 24 px de respiro nos dois; largura da coluna do exemplo do RH | impresso |
| Cor do texto | branco `#FFFFFF` sobre `#5e3712` (10,3:1); SemiBold centrado, o estilo do Encontro | — |
| Limite do corpo | **500** (pior arranjo, 4 parágrafos: 510 cabem no piso; múltiplo de 50 abaixo — a régua do Encontro, 435 → 400) | — |
| Calendário / relógio / pin | x 206–264 · y 1099–1159 / x 650–706 · y 1100–1156 / x 393–434 · y 1186–1240 (laranja) | x 237–284 · y 1064–1113 / x 268–317 · y 1141–1190 / x 456–494 (azul; pin fixo) |
| Caixa da data | x 288–626 (338) · y 1099–1159 — fecha no relógio | x 302–869 (567) · y 1064–1113 — fecha na palmeira direita (x 893) |
| Caixa do horário | x 730–916 (186) · y 1100–1156 — fecha no grão de café da direita (x 940, y 1077–1167) | x 335–438 (**103**) · y 1141–1190 — fecha no pin |
| Caixa do local | x 458–940 (482) · y 1186–1240 — espelha a margem esquerda | — |
| Gap ícone→texto | 24 (o exemplo usa 21 / 22 / 28) | 18, o gap da própria arte entre o pin (494) e o "Teatro Pratagy" (512) |
| Fonte dos campos | Heavy 42 → piso 30, calibrada no exemplo ("26/03/2026" = 275 px, "Manguezal" = 228) | Heavy 40 → piso 26, o corpo e o azul do "Teatro Pratagy" (dois azuis na mesma linha ficariam estranhos) |
| Uma linha | pela geometria: caixas de 54–60 px < duas linhas no piso (69) | idem (49 < 60) |

Cada caixa tem a altura do próprio ícone, então o texto centra na linha dele sem cálculo à parte.

#### Limitação conhecida da arte: o horário do Show

O relógio (x 317) e o pin do "Teatro Pratagy" (x 456) estão **na mesma linha, com 138 px entre
eles**. Descontando o gap e o respiro, o horário tem 103 px: "15H00" mede 139 a 40 e só cabe a
**28 px** (97); "15h" cabe a 40. O designer desenhou para um horário curto. Decisão do Gabriel:
publicar assim, porque o RH perde a peça se esperar — o placeholder sugere "15h", o `maxlength`
é 6, o Poka-Yoke bloqueia o que não couber ("15H00 às 17H00" nunca entra) e o que couber
encolhido sai menor que a data (o teste registra "15H00" a ~27 px de tinta e "15h" na altura do
"Teatro Pratagy"). **Alternativa futura:** afastar o pin ~60 px para a direita no PNG e re-medir
(`largura` do campo `hora` e `x` do `safeAreaMm` do Show).

#### Arquitetura: campos genéricos, gated por template

O Encontro Geral tinha um campo `data` fixo no renderizador, na tela e na prévia. Em vez de
copiar isso três vezes para "hora" e "local", os três lugares passaram a percorrer uma lista —
`camposDoEncontro(formato)`: a `campos` do template (Café: data, hora, local; Show: data, hora)
ou, **no Encontro Geral, o `data` de sempre embrulhado numa lista de um item** com os mesmos
rótulo, placeholder, ajuda, dica e avisos que ele sempre teve. O template do Encontro não mudou;
cada campo carrega o que o aviso precisa para nomear o culpado (`nome`, gênero, "ao lado do
calendário/relógio/pin"), e o estado ganhou `rh.hora` e `rh.local` ao lado de `rh.data`.

"Comportamento idêntico" foi conferido do jeito forte: a suíte serve o código anterior (worktree
de HEAD, porta 5235) ao lado do novo e compara o canvas do Encontro Geral **pixel a pixel** em três
cenários (texto + data, só data, data longa em duas linhas) — 0 pixels diferentes —, mais o
estado do Continuar, o hint, o banner, o texto de ajuda do campo e os dois avisos de encaixe
("não cabe… nem reduzida em duas linhas" e "palavra larga demais"), palavra por palavra.

Fora isso: `previewPanel` passa `hora` e `local`; a prévia lista os campos pelo rótulo; o
`setorStep` zera os campos novos ao trocar de setor; um ícone `mapPin` na tela. Motor, setores,
cards, grade e os 14 templates: intactos.

#### Testes

**Suíte v14, 84 verificações.** Lista de 16 na ordem; Café: cadastro e caixas valor a valor,
textarea de 500 + três inputs com rótulos, dica própria, Poka-Yoke em ordem (texto → data →
horário → local), texto do exemplo do RH dentro da área e centrado, em branco, data/horário/local
ao lado dos ícones (x 288 / 730 / 458, centros y 1129 / 1128 / 1213), texto curto centrado na
vertical, texto de 500 caracteres cabendo, palavra absurda bloqueando, texto vazio liberando com
os três campos, campos longos encolhendo e absurdos bloqueando com o culpado nomeado, prévia com
os quatro itens, PNG 1080×1440. Show: sem textarea, dois inputs, placeholder "Ex: 15h",
"Teatro Pratagy" confirmado na arte pura, "15h" a 40 e "15H00" a ~27 antes do pin, horário absurdo
bloqueando, data mais larga possível cabendo, prévia sem linha de texto, arquivo nomeado pela data. Encontro pixel a pixel (acima).
Os outros 13 templates, os quatro setores, os catálogos e o comunicado do Acqua Park (sem campos
do RH na tela). Suítes v5–v13 repetidas.

Uma armadilha de teste desta rodada: "absurdo" tem de caber no `maxlength` do input — os
primeiros casos eram truncados pelo próprio input (a primeira camada do Poka-Yoke) e chegavam ao
renderizador já cabendo. Os casos ficaram em maiúsculas, dentro do limite ("SEGUNDA-FEIRA
30/03" = 358 px > 338 no Café). E a data do Show é o caso em que o input é o guarda inteiro: com
567 px de caixa, nem a data mais larga em maiúsculas nos 32 caracteres estoura (492 no piso) — o
teste confere isso em vez de fingir um bloqueio.

### 3.23 Setor Black Friday: cards de comemoração dos vendedores

Sexto setor, para a campanha **Black Friday Pratagy 2026**. Quatro peças 1080×1440, sobre as artes
"Sem Texto" aprovadas (pasta de trabalho `BFP 2026 - COMEMORAÇÃO VENDEDORES/VISUALIZAÇÃO`):

| Peça | Pessoas | Texto variável |
|---|---|---|
| Já Vendi | vendedor | nome (faixa vermelha) + conquista (pílula dourada): 50K…95K e 100K…2MI de 50 em 50 mil |
| Meta Batida | vendedor | nome |
| Meta com Ajuda | vendedor + ajudante | nome dos dois — o do ajudante entra na pílula de baixo, onde a referência repetia "META BATIDA!" |
| Top 3 | 1º, 2º, 3º | nenhum (a referência mostra só as fotos) |

**Medição.** Diff pixel a pixel entre "Com texto" e "Sem texto": o que muda é só o texto. Dele saíram
o centro de cada texto, a altura de maiúscula e a cor (`#820d02` no dourado, branco no vermelho,
`#16151c` na tira do "JÁ VENDI"). A fonte é a **Intro Black** da pasta da campanha: largura e
maiúscula batem em todos os textos (maiúscula = 0,705 do corpo). Exceção: o "JÁ VENDI" da referência
é de outra família, mais larga; sai em Intro Black com a mesma altura de maiúscula.

**Fotos atrás das faixas.** Os círculos brancos ficam parcialmente sob as faixas, e o PNG é achatado.
Cada círculo ganhou uma máscara feita do próprio branco da arte (região clara conectada ao centro,
alfa pelo menor canal 170→248): a foto entra só onde a arte era branca — atrás da faixa, atrás dos
selos 1-2-3 do Top 3 — e funde no brilho dourado da borda. No Top 3 as máscaras do 2º e do 3º
descontam o disco do 1º, que está na frente.

**Vendedores.** 26 fotos da pasta `fotos/` (JPG, PNG, HEIC, HEIF; até 26 MB) viraram JPG com lado
menor de até 1000 px, nome ASCII, + miniaturas de 160 px (5,8 MB no total). O enquadramento inicial
vem de detecção de rosto (OpenCV): janela de 3,1× a altura do rosto, centro um pouco abaixo dos olhos.
Acertou 25 de 26; a Rebeca Santos foi ajustada à mão. O usuário ainda arrasta e dá zoom (editor de
foto do RH, reaproveitado).

**Tela.** Seletor próprio com foto (combobox: busca por nome sem acento, setas, Enter, Esc); quem já
está em outra posição do card fica desabilitado. O nome na arte vem com o primeiro nome e é editável.
Conquista é `<select>` com as 20 opções — o compositor confere o valor de novo. Nome que não cabe nem
no piso bloqueia a exportação nomeando o nome.

**Privacidade.** As fotos ficam em `assets/` e vão para o deploy (o seletor precisa delas), ao
contrário das fotos do RH, que ficam só em memória. Ver README.

**Times.** Time My Pratagy e Time B2B entraram depois (27ª e 28ª opções do seletor). São equipes: a foto usa
enquadramento aberto e `nomeArte` traz o nome completo, porque a regra do primeiro nome deixaria só "TIME".
Em 16/11 entraram o Time B2C (foto de grupo larga, 1280×1157, sem zoom para não cortar as pontas) e o
Time Acqua Park, nos cards, no botton e no retrato. A foto do Acqua Park foi trocada no mesmo dia por
um círculo com cinco pessoas (PNG com cantos transparentes, preenchidos com o escuro das artes), e o
Gleydson Silva ganhou foto nova (PNG 4032×3024), reenquadrada pelo rosto com os parâmetros de sempre.

**Super e mega meta (16/11).** Meta Batida e Meta com Ajuda ganharam o nível da meta (`bf.nivel`:
`meta`, `super` ou `mega`, em `NIVEIS_META`), escolhido em três botões no topo da tela. O título da
pílula dourada de cima deixou de ser fixo (`fonte: 'nivel'`): "SUPER META BATIDA!" e "MEGA META
BATIDA!" não cabem no corpo do "META BATIDA!", então reduzem até a largura da pílula (640 px no Meta
Batida, 510 no Meta com Ajuda) e ficam em uma linha. O "META BATIDA!" continua no corpo da
referência. O nível entra na prévia e no nome do arquivo (`arte-bf-2026-super-meta-batida-…`).

**Testes.** Fluxo completo nos quatro cards no Chrome (Playwright): 26 pessoas no seletor, escolha por
teclado e por clique, conquistas 100K→2MI na ordem, bloqueios (sem vendedor, sem conquista, nome
absurdo, mesma pessoa em duas posições), prévia, PNG exportado com nome
`arte-bf-2026-ja-vendi-italo-1-5mi.png`. Comparação lado a lado com a referência aprovada. Regressão:
RH (Atenção, Talento), Acqua Park e catálogo do A&B sem erro de console.

### 3.24 Setor Esportes e Lazer: programação de novembro

**Pedido.** Um setor novo, "Esportes e Lazer", para publicar as peças da programação mensal de
lazer — começando por novembro de 2026, a partir das peças de outubro e do Word com a programação.
Manter a identidade das peças, trocar o selo "Outubro no Pratagy" pelo de novembro, deixar de fora
as pastas "Arquivos abertos" (só leitura dos PSDs, autorizada) e "Video Tv Hospede".

**Decisão: catálogo, não gerador.** São 32 peças muito diferentes entre si (grades de 8 shows,
listas de 7 dias, pôster de filme). O setor é um catálogo como Manutenção; um gerador editável fica
para depois.

**Como as peças foram refeitas.** Fora do sistema, em Python: cada PSD foi recomposto (psd-tools)
com as camadas de texto ocultas, o que dá o fundo limpo com qualidade de origem (diferença média
< 1 nível de cor contra os JPG exportados). O texto novo foi desenhado na Fibra One com kerning GPOS
e o tracking do PSD; ícones, logo e selos saíram das próprias camadas. Exceção: no Show Nordeste o
psd-tools não reproduz o modo de mesclagem do "Com a equipe Peixe Boi", então a base é o JPG de
outubro e só o retângulo da data veio do fundo limpo.

**O que mudou nas peças.** Shows Teatrais passou de 7 para 8 linhas (Udara e Samba em quartas
diferentes, Xuxa entrou) com nota "às segundas não há espetáculo"; "FROZEM" corrigido. Programação
Completa com selo de novembro (mesmo tratamento do Banner MyGuest: passagens sobre as ondas). Música
ao Vivo sem o H3Samba e com corpo único nos estilos (outubro tinha três corpos). Lazer na Piscina com
Segundas e quartas / Sábados (Xou da Xôxa) / Demais dias (aula de dança). Fitness com 5 blocos
(alongamento e funcional entraram). Bingo com uma data só, Cine com pôster do Hotel Transilvânia 4
montado a partir do key visual horizontal + logo, Xuxa sem "Estreia / Dia das Crianças", Samba no
dia 25, Nordeste toda quinta. Na TV vertical do Lazer na Piscina a camada de texto do PSD não
renderiza a coluna esquerda (o JPG de outubro já tinha saído sem 10h15/10h30) — o bloco foi
redesenhado inteiro.

**No sistema.** Itens com `extensao: 'jpg'` (fotos pesariam 3–4× em PNG) e `uso`: 'impressao'
(A4, instruções de gráfica + PDF) ou 'tela' (TV, stories, feed, banner: formato de exibição e só a
imagem). `exportCatalogPNG/PDF` passaram a respeitar a extensão (PDF embute JPEG sem recompressão).
Material dos A4 sugerido como "Papel couché", marcado como sugestão a validar.

**Testes.** Chrome headless via DevTools Protocol: 32 cards, busca "tv vertical" → 9, modais de
tela e de impressão, PDF gerado com o JPEG embutido (`/DCTDecode`), sem erro de console novo.

### 3.25 Esportes e Lazer: revisão de novembro e Programação Infantil

**Correções pedidas.** Música ao Vivo (TV horizontal) ganhou a linha "Todos os dias das 20h às
22h30"; Show Samba (TV horizontal) ganhou "Equipe Peixe Boi" sob o PRATAGY; Xou da Xôxa passou para
as sextas 6 e 20 (o Word dizia "sábado dias 6 e 20", mas 6 e 20/11/2026 são sextas — confirmado com o
usuário).

**Bug meu.** No A4 do Samba o "PRATAGY" sumiu: o PSD tem dois grupos chamados "DATA" e o filtro
de camadas comparava pelo nome. A primeira correção comparou pelo bbox do grupo e falhou de outro
jeito — o bbox de um grupo é recalculado pelos filhos visíveis e muda assim que o texto é ocultado,
então o ícone escapava. Ficou por `layer_id`.

**Programação Infantil.** 18 peças novas — 7 a 12 anos (PDF) e 4 a 6 anos (Word), 9 de cada (3 páginas × A4, TV vertical, TV horizontal),
a partir do PDF da recreação. O texto foi normalizado: horários HH:MM, atividade em caixa de frase,
local na coluna própria, "Momento hidratação" unificado. Cada página traz dias inteiros (em outubro
a quarta ficava partida entre duas páginas); o corpo é o mesmo nas três páginas de cada formato.

### 3.26 Editor da programação de lazer

**Pedido.** Que o usuário comum consiga visualizar e editar as informações das peças da
programação de lazer, sem depender do Marketing para cada mudança.

**Decisão.** Um passo próprio (`lazer`) a partir do catálogo, com o formulário à esquerda e a peça
real à direita, redesenhada a cada tecla. Cada atração é editada uma vez e vale para os 2 ou 3
formatos; a Programação Completa sai dos Shows Teatrais (nada é digitado duas vezes). Mês e selo
são campos gerais; o pôster do Cine aceita envio com zoom e posição.

**Compartilhamento.** O site é estático: as edições ficam no localStorage de quem editou. O usuário
escolheu o "arquivo de programação" (.json) para levar a edição a outro computador ou colega, com a
explicação na própria tela (por que o arquivo existe e os 3 passos para usá-lo).

**Como as peças são desenhadas.** Os modelos em Python que produziram novembro foram portados para
Canvas (`js/lazer/pecas.js`). Fundos sem os textos editáveis saíram dos PSDs; para tudo virar campo,
alguns fundos limparam mais coisas que antes (caixas da Piscina, horário e local do Samba, Nordeste e
Cine). Comparados lado a lado, os 48 desenhos reproduzem as peças publicadas.

**Encaixe.** Texto que não cabe encolhe e gera aviso; abaixo de 70% vira bloqueio de download com o
nome do campo. Nos Shows Teatrais, nome longo sem complemento quebra em duas linhas (como "TRIBUTO /
A MICHAEL JACKSON") em vez de encolher; a grade da Programação Completa se compacta quando há mais
atrações que o previsto.

**Testes.** Chrome headless via DevTools Protocol: edição, adicionar/remover/mover linhas, troca de
formato e página, rascunho salvo, abrir arquivo válido e inválido, voltar à publicada, PDF/JPG,
largura de 390 px. Bug achado no teste: a faixa de atrações esticava a coluna da grade (faltava
`min-w-0` no `#step-container`).

### 3.27 Alterações de novembro (02/11)

**Pedido.** Programação Completa com os shows **e** as outras atividades (Xou da Xôxa uma vez só);
pôster do Cine com o "4" no título; Xou da Xôxa fora do card da Piscina; arte nova do Xou da Xôxa
(antes "Show da Xuxa"); revisão do Word.

**Decisões.**
- `outras.linhas` em `dados.js` (Alongamento, Sunset, Dance Party, Bingo), editável na própria
  Programação Completa. `linhasCompleta()` junta com os Shows Teatrais, ordena por dia e horário e
  descarta a atividade com o mesmo nome de um show. Horário com intervalo vira "DAS 16H30 ÀS 17H45".
- Com 12 cards a grade só encolhe na **altura**; a largura dos cards se mantém (texto ganha folga).
  Na TV vertical o topo e o limite da grade foram ajustados (772–1658) para os 12 cards passarem em 75%.
- Word dizia "Sábado dias 6 e 20" para o Xou da Xôxa em "Outras atividades", mas 6 e 20/11 são
  sextas (e é o que está na arte e na lista de shows): mantido sexta.
- Música: terça virou "Samba com H3Samba".
- Xou da Xôxa: catálogo usa as artes do Marketing sem retoque (ids `xou-da-xoxa-*`); o editor usa
  fundo e ícones novos tirados dos PSDs (a logo fica no fundo).
- Pôster do Cine: o PNG oficial de 356×512 ampliado em duas etapas com nitidez leve. Suave no A4;
  trocar quando houver versão em alta.
- As peças alteradas do catálogo foram geradas pelo próprio editor (iguais ao que o usuário baixa).
  `VERSAO` subiu para `2026-11-b`, descartando rascunhos antigos.

---

### 3.28 Folha A4 montada: peças diferentes na mesma folha

**Pedido.** O lote (3.16) repete uma arte só. A equipe do A&B imprime pratos diferentes na mesma
folha, e o lote precisava continuar existindo.

**O que entrou.** Um passo novo, **Montar folha** (`js/ui/steps/folhaStep.js`), aberto pelo cartão
"Montar folha A4" no catálogo do A&B ou por "Adicionar a uma folha A4" no Download. A pessoa busca
o prato, escolhe o tamanho e a quantidade, e vê a folha real em escala, com as artes verdadeiras.
Enter adiciona o primeiro resultado e devolve o foco à busca, para lançar vários pratos em sequência.
O modal de lote, `calcularGrade`, `posicoes` e `exportLotePDF` não mudaram.

**Decisões.**
- "Peças diferentes" foi lido como pratos diferentes **e** tamanhos diferentes (8×5, 8×10 e 10×15).
  As artes prontas do catálogo de A&B ficaram de fora: são A4 ou quase, ocupam a folha sozinhas.
- Sem campo de texto livre: só a biblioteca oficial, a mesma regra do gerador.
- Encaixe nos espaços livres (`montarFolhas`), não em linhas fixas: maiores primeiro, cada peça no
  espaço mais alto e mais à esquerda. Linhas desperdiçam papel quando 8×5 e 8×10 se misturam. Mantém
  margem de 10 mm e calha de 3 mm, com a placa sempre em pé.
- Cada folha escolhe em pé ou deitada pelo papel aproveitado (empate → em pé), e o que não couber
  abre outra folha em vez de bloquear. O PDF pode misturar orientações.
- `state.folha` guarda arte e quantidade; miniatura e PDF são renderizados pelo mesmo `renderCanvas`
  do PNG individual. Repetir uma arte aponta para a imagem já embutida, inclusive entre páginas.
- Uma arte que não cabe no tamanho escolhido é apontada na lista e bloqueia o PDF até trocar o tamanho.
- A folha sobrevive à criação de outras artes no meio do caminho. "Nova arte" e recarregar esvaziam.

**Testes.** Módulo: 3.000 combinações aleatórias sem peça perdida, fora da margem ou a menos de
3 mm da vizinha; com um tamanho só, o encaixe reproduz exatamente posições e orientação da grade do
lote. Navegador (Edge via Playwright): fluxo completo, foco, várias folhas, bloqueio por texto que
não cabe, celular a 390 px sem rolagem lateral, entrada pelo Download e lote antigo com o mesmo nome
de arquivo. PDFs conferidos nos bytes: A4 exato, medidas físicas, uma imagem por arte.

---

### 3.29 Biblioteca de pratos: 424 → 467 entradas (proteínas genéricas)

**Pedido.** O analista de alimentos mandou o modelo antigo com 6 pratos: Cioba inteira, Carne ao molho
chimichurri, Carne assada, Coxa e sobrecoxa, Carne suína ao molho de maçã e pera e Filé de peixe
assado. Nenhum existia com esse nome: a biblioteca era específica demais e a cozinha precisa de
nomes genéricos. O texto da placa continua sem digitação livre.

**Decisões.**
- 43 pratos genéricos no próprio `.docx` (as duas cópias), no fim da tabela `1. Carnes, aves, peixes e
  frutos do mar`: categoria 72 → 115 e total do documento 423 → 466. Os 421 pratos únicos do arquivo
  anterior conferiram com português e espanhol intactos. `DOCX_VERSION_TAG` foi para `v3`.
- Montar o nome por menus (proteína + preparo + molho) foi descartado: geraria erro de concordância e
  combinações nunca revisadas. Se a lista crescer, gerar uma vez, revisar e pôr no documento.
- **Espanhol dos 43 pratos ainda não validado.** Foi traduzido no padrão rio-platense do documento.
  Ver "Em aberto".
- Busca: limite de 8 → 50 resultados, porque "carne" já dá 29 e "frango" 34, e um prato cadastrado
  podia não aparecer. Nome mais curto primeiro, para o genérico vir antes do composto.
- Prato não encontrado agora orienta a pedir a inclusão ao Setor de Marketing. A mensagem antiga
  mandava digitar à mão num campo que é bloqueado.

**Testes (Edge via Playwright, 12 verificações):** 467 entradas; os 43 achados pelo próprio nome em
primeiro lugar e sem estouro nos 3 tamanhos; cache `v2` substituído na visita seguinte; os 6 do print
numa folha A4 com PDF; a mensagem do Marketing nas duas telas. O arquivo não foi aberto no Word, só
lido pelo mesmo leitor do sistema (mammoth).

**Pratos adicionados:**

| Português | Espanhol |
|---|---|
| Carne assada | Carne asada |
| Carne grelhada | Carne a la parrilla |
| Carne acebolada | Carne con cebolla |
| Carne de panela | Carne estofada |
| Carne moída | Carne picada |
| Carne ao molho chimichurri | Carne con salsa chimichurri |
| Carne ao molho madeira | Carne con salsa madeira |
| Carne ao molho de mostarda | Carne con salsa de mostaza |
| Carne ao molho de ervas | Carne con salsa de hierbas |
| Carne ao molho de vinho tinto | Carne con salsa de vino tinto |
| Carne ao molho barbecue | Carne con salsa barbacoa |
| Carne suína assada | Carne de cerdo asada |
| Carne suína acebolada | Carne de cerdo con cebolla |
| Carne suína ao molho de maçã e pera | Carne de cerdo con salsa de manzana y pera |
| Carne suína ao molho barbecue | Carne de cerdo con salsa barbacoa |
| Carne suína ao molho de mostarda | Carne de cerdo con salsa de mostaza |
| Carne suína ao molho de laranja | Carne de cerdo con salsa de naranja |
| Carne suína ao molho de ervas | Carne de cerdo con salsa de hierbas |
| Frango assado | Pollo asado |
| Frango grelhado | Pollo a la parrilla |
| Frango frito | Pollo frito |
| Frango ensopado | Pollo estofado |
| Frango ao molho de ervas | Pollo con salsa de hierbas |
| Frango ao molho de mostarda | Pollo con salsa de mostaza |
| Frango ao molho branco | Pollo con salsa blanca |
| Frango ao molho barbecue | Pollo con salsa barbacoa |
| Filé de frango grelhado | Filete de pollo a la parrilla |
| Filé de frango empanado | Filete de pollo rebozado |
| Coxa e sobrecoxa | Muslo y contramuslo de pollo |
| Coxa e sobrecoxa grelhada | Muslo y contramuslo de pollo a la parrilla |
| Peixe assado | Pescado asado |
| Peixe grelhado | Pescado a la parrilla |
| Peixe frito | Pescado frito |
| Peixe inteiro assado | Pescado entero asado |
| Filé de peixe assado | Filete de pescado asado |
| Filé de peixe grelhado | Filete de pescado a la parrilla |
| Filé de peixe ao molho de ervas | Filete de pescado con salsa de hierbas |
| Filé de peixe ao molho de limão | Filete de pescado con salsa de limón |
| Filé de peixe ao molho de coco | Filete de pescado con salsa de coco |
| Posta de peixe assada | Posta de pescado asada |
| Posta de peixe grelhada | Posta de pescado a la parrilla |
| Cioba inteira | Cioba entera |
| Linguiça assada | Salchicha asada |

---

### 3.30 Aniversariantes: data do aniversário ao lado do setor

O RH não tinha onde pôr a data, e na sexta publica também os aniversários do fim de semana. Pedido
de Gabriel, com print de referência: um campo de texto por colaborador e, na arte, a data na faixa
azul do setor, separada por barra vertical (`Lazer | 06/11`).

Uma primeira versão, com selo branco sobre a foto, foi feita e descartada antes de ir para
produção: a referência do RH resolve na própria faixa, sem elemento novo na arte.

**O campo** é texto livre, opcional e por pessoa, abaixo do Setor. Em branco, a faixa sai só com o
setor, exatamente como antes: o teste apaga a data e confere a arte idêntica pixel a pixel. Só o
Aniversariantes declara `dataPorPessoa`; Destaque e Bem Vindos usam o mesmo editor e a lista de
pessoas sobrevive à troca de template, por isso é o flag que manda, não a existência de `c.data`.

**Uma regressão evitada.** A faixa do setor nunca quebrava linha, e com a data `Departamento Pessoal
| 08/11` deixava de caber com 1, 2 e 7 a 9 pessoas, travando a exportação. A faixa com data agora
pode usar a coluna inteira (menos 6 px) e, se ainda não couber, quebra em duas linhas com a data
junto do setor; a grade já reduz as fotos para acomodar. Sem data, a regra do setor segue a mesma.

**Limite conhecido:** 9 pessoas com nome e setor longos ao mesmo tempo não cabem, e a arte bloqueia
pedindo para abreviar. O teste usou 9 vezes `Alexssandro Davis de Souza` + `Departamento Pessoal`.

**Testes (Playwright, pela interface):** o exemplo do print; 1 a 9 pessoas com os setores mais longos
e data, sem aviso de encaixe; data em só uma pessoa; resumo da Prévia; Bem Vindos, Destaque, Talento
e Plantão sem o campo; troca Aniversariantes → Bem Vindos sem a data; nenhum erro de JS.

### 3.31 Black Friday: Botton

Quinta peça do setor, e a primeira de impressão: o botton dos colaboradores da campanha, sobre a
moldura de lâmpadas entregue pelo Marketing (pasta `Bottons-black`).

**Tamanho:** 6,5 cm de diâmetro, com 0,5 cm de margem em volta que dobra na prensa. A face visível
(o aro) tem 5,5 cm. O arquivo é um disco de 1536 px (600 DPI) com cantos transparentes; a moldura
entra ampliada 2,5× para o aro medido (raio 260 px no PNG de 580) dar 55 mm. Fora do aro o fundo é
escuro, para a lateral do botton não sair branca.

**A arte:** foto no furo, por trás da moldura; nome livre em Intro Black numa pílula dourada que
atravessa o aro embaixo, como as pílulas dos cards. Nome longo reduz e depois quebra em duas linhas;
se nem assim couber, a exportação bloqueia.

**As fotos:** as 59 da pasta (JPG, PNG e HEIC) convertidas como as dos vendedores, numa lista à
parte (`colaboradores.js`), com o rosto detectado e posicionado acima da pílula. Rebeca Santos e os
dois times usam o enquadramento manual dos vendedores. Também dá para enviar uma foto do computador
(só em memória).

**Saída:** PNG e PDF de um botton; lote da mesma arte numa A4; e o passo novo **Folha A4**, com
bottons de pessoas diferentes, como a folha montada do A&B (mesmo `montarFolhas`): 8 por folha
(2 × 4), folhas extras automáticas, PDF em JPEG com cantos brancos para não pesar dezenas de MB.

**Verificação:** sem navegador automatizado disponível nesta sessão; a geometria foi conferida por
mockup em Python com as mesmas medidas e fonte, e os módulos por carga em Node.

### 3.32 Black Friday: Retrato A4

Sexta peça do setor: a moldura de retratos da campanha (`VISUALIZAÇÃO/moldura-retratos.png` da
pasta de trabalho, agora `assets/images/blackfriday/retrato-moldura.png`), A4 retrato em
2480×3508 px (300 DPI).

**A arte:** a moldura é um PNG com a janela da foto transparente — medida pelo alfa, x 325–2206 ·
y 541–3120 (1882×2580, aspecto 0,729). A foto entra por trás, então o selo, a polaroid e o brilho
do selo ficam por cima dela, como na arte. O nome vai na mesma pílula dourada do botton,
atravessando o pé da foto. A pílula e o encaixe do nome saíram de `botton.js` para `pilula.js`,
usados pelas duas peças (o botton não mudou de desenho).

**As fotos:** mesmas pessoas do botton, mas com a foto grande em `retratos/` (lado menor até
1800 px; a de 1000 px do botton sairia mole em A4) e enquadramento próprio no aspecto do furo:
janela de 5,2× a altura do rosto, rosto a 34% do topo, abaixo do selo e da polaroid. Rebeca Santos
e os dois times, à mão. Entraram 4 pessoas novas da pasta `fotos` (Bruna, Iara, Julia, Maria Clara),
que valem também para o botton. A lista de vendedores dos cards não mudou.

**Saída:** PNG e PDF A4. **Verificação:** prévias geradas no Chrome headless (Playwright) com
foto individual, time, nome longo em duas linhas e o botton de uma pessoa nova.

### 3.33 Biblioteca de pratos: 467 → 923 entradas (cardápios oficiais do buffet)

**Pedido.** O analista de alimentos mandou os 5 documentos oficiais de A&B (`A&B/cardapios/`,
IF-A&B-01 a 05: serviços, café regional/petiscos/pizzas/ações, café da manhã, almoço e jantar, todos
de 2026) para que tudo o que o buffet usa possa ser buscado no sistema.

**Decisões.**
- 456 itens novos no próprio `.docx` (as duas cópias), cada um no fim da tabela da sua categoria e
  com o zebrado da tabela; totais por categoria e da tabela de resumo atualizados (466 → 922 linhas).
  Os 466 itens antigos não foram tocados. `DOCX_VERSION_TAG` foi para `v4`.
- Entraram pratos, guarnições, saladas, sobremesas, frutas, frios, pães, sachês, molhos e os drinks
  da casa do IF-A&B-01. **Ficaram de fora:** marcas de cerveja e whisky, linhas compostas
  ("Café/Leite/Suco", "Prato vegano do dia", "Frutas laminadas") e variações de um prato já
  cadastrado (ex.: "Frango à passarinha", "Camarão alho e óleo", "Lagostin", "Canja", "Fritada de
  legumes" = "Frittata de legumes"). Conferido por nome exato e por semelhança contra os 466.
- Nomes normalizados ao entrar: "3 tipos de doce" virou 5 itens (`Doce de abóbora`, `de mamão`…);
  os sabores soltos sob "BOLOS" viraram `Bolo formigueiro`, `Bolo mesclado` etc.; grafias corrigidas
  (`Massa do cheff` → `Massa do chef`, `Croque monsier` → `Croque monsieur`, `Tortilede de banoffe`
  → `Tortilete de banoffee`, `Arroz refolgado` → `Arroz refogado`, `Chiles com carne` → `Chili com
  carne`, `arome` → `aroma`).
- **Espanhol dos 456 itens não validado**, no mesmo padrão rio-platense (papas, panceta, maní,
  frutilla, torreja). Nomes regionais sem equivalente ficaram em português com explicação curta
  (`Baião de dois (arroz con frijoles y queso)`, `Cartola nordestina (plátano con queso y canela)`).

**Verificação:** o `.docx` gerado foi lido com o mesmo mammoth 1.8.0 do app e a mesma regra de
extração: 922 linhas nas 12 categorias certas, zero avisos, 923 entradas únicas com os legados. Não
foi testado no navegador nem aberto no Word.

**Correção no mesmo dia: nomes simples (923 → 1014 entradas).** Gabriel testou no ar: "cuscuz" e
"tortilete" só traziam variações ("Cuscuz recheado", "Tortilete de limão"), e a placa de um prato
que muda de sabor precisa do nome sozinho. Levantei todas as famílias da biblioteca com 2+ variações
e sem nome simples e entraram 91 (`Cuscuz`, `Tortilete`, `Bolo`, `Torta`, `Folheado`, `Mousse`,
`Pudim`, `Escondidinho`, `Frango`, `Peixe`, `Arroz`, `Feijão`, `Suco`…), cada um na categoria da
família. Ficaram de fora os vagos demais sozinhos ("Isca", "Creme", "Doce", "Calda") e os utensílios.
`DOCX_VERSION_TAG` → `v5`. Verificado com o `searchLibrary` real do app sobre o `.docx` lido pelo
mammoth: em 9 buscas ("cuscuz", "tortilete", "bolo", "torta"…) o nome simples vem em 1º, porque a
busca já ordena pelo nome mais curto.

### 3.34 A&B: cadastro de prato de última hora, com corretor e tradutor

**Pedido.** Pratos definidos na hora precisam virar placa sem esperar o Marketing incluir no
`.docx`, mas sem voltar aos erros de grafia de antes do sistema. Restrição de Gabriel: **custo
zero** além do Claude Pro usado na construção. Nada de API paga.

**O que foi descartado e por quê.**
- API do Claude: custo por uso. O Pro não tem chave de API e não pode servir de motor do site.
- MyMemory (tradutor gratuito): devolveu vazio em 3 de 4 pratos testados.
- Excel Online: gravar exige login da Microsoft; um site não grava lá anonimamente.

**Como ficou.**
- **Tradutor** (`js/ab/tradutor.js`): monta o espanhol a partir dos pares da biblioteca. Usa
  trechos fixos ("ao molho de" → "con salsa de"), pratos inteiros (o trecho mais longo primeiro) e
  palavra solta aprendida por coocorrência (Dice ≥ 0,5, com pelo menos 2 ocorrências, exceto
  palavra igual nas duas línguas). Faz concordância de preparo com o prato ("Papas fritas"). O que
  ele não conhece fica em português e vai para `lacunas`, para a pessoa completar. **Medição:**
  tirando cada prato composto da biblioteca e traduzindo só com os outros, 60% saem idênticos ao
  oficial (768 pratos). Boa parte do resto é variação aceitável ("en salsa" × "con salsa"); a
  própria biblioteca usa as duas.
- **Corretor** (`js/revisao/corretor.js`), em duas camadas:
  1. vocabulário da casa (palavras da biblioteca + termos do resort), no navegador;
  2. LanguageTool público (gratuito, sem chave, CORS aberto).

  A sugestão da casa só vale se o LanguageTool também marcar a palavra, para evitar "goiaba" →
  "goiabada". Sem o LanguageTool, só ficam as seguras (acento, ou uma letra em palavra de 5+).
  Pega "Tortilede", "banoffe", "cheff", "monsier", "feijao" e "pure". **Escape conhecido:**
  "refolgado" existe como palavra no LanguageTool, então a troca para "refogado" é vetada.
- **Caixa de revisão** (`js/revisao/caixaRevisao.js`): é a ideia do Gabriel. Cada achado tem
  Aceitar correção / Manter, há "Aceitar todas" e a prévia "Fica assim". Só avança depois de
  decidir tudo. Pronta para o RH e o Acqua Park: `revisarComCaixa()` abre o próprio modal.
- **Cadastro** (`js/ab/cadastroPrato.js`): nome e categoria (sugerida), depois os parecidos já
  cadastrados (distância de edição; "Tortilede de banoffe" aponta o oficial "Tortilete de
  banoffee"), depois a revisão e por fim o espanhol editável. Entra pela busca da edição e da folha
  A4 ("Cadastrar …" quando nada é encontrado, "Não achou?" no fim da lista) e por um link fixo
  abaixo da busca.
- **Planilha** (`js/ab/provisorios.js` + `tools/apps-script/provisorios.gs`): Google Planilhas
  com um Apps Script publicado como App da Web. A planilha pode ficar **Restrita**: o script grava
  com a conta do dono. O POST vai como `text/plain` para evitar a consulta prévia de CORS. O prato
  fica primeiro no `localStorage`, então a placa sai mesmo sem internet e o reenvio acontece a cada
  visita. O script ignora duplicados (id ou nome). `PROVISORIOS_URL` vazio = modo só local.
- **Busca:** `getLoadedLibrary()` devolve a oficial + provisórios, com o selo "provisório". O
  provisório cujo nome já está no `.docx` é descartado sozinho. Por isso a orientação é limpar a
  planilha só depois de publicar a biblioteca atualizada. Tradutor e corretor usam só a oficial
  (`getBibliotecaOficial()`): um provisório não ensina grafia nem tradução.

**Verificação (Edge via Playwright):**
- Cadastro, 15 verificações: botão na busca vazia, categoria sugerida, parecido, caixa de revisão
  bloqueando até decidir, espanhol, placa preenchida, aviso de provisório, selo na busca,
  persistência após recarregar e entrada pela folha A4. O único erro no console é o
  `favicon.ico`, que já faltava antes.
- Planilha, contra um servidor falso que imita o Apps Script (inclusive o 302 do POST), 8
  verificações: o computador A grava e o B encontra; com a planilha fora do ar, o prato fica local
  e o aviso muda; quando volta, é reenviado uma vez só e a fila zera.
- **Contra o Google de verdade**, depois que Gabriel publicou o script: um cadastro pelo navegador
  gravou na planilha; um navegador novo leu o prato de volta em 1 a 2 s (3 rodadas); o mesmo prato
  enviado duas vezes entrou uma vez só. Ficaram duas linhas de teste na planilha ("Teste do
  sistema pode apagar" e "Tortilete de maracujá com coco"), que Gabriel deve apagar.
- O teste mostrou que a planilha era lida só ao abrir a página. Agora as telas de busca do A&B a
  releem ao abrir, se a última leitura tiver mais de 1 minuto (`atualizarProvisoriosSeAntigos`).

### 3.35 Lazer: template novo da Programação Infantil e select do selo do mês

**Pedido.** Começo da programação de dezembro: trocar o template da Programação Infantil pelo novo
(PSDs `Lazer - Programação Infantil_TV_Impressão/Vertical/Horizontal`) e pôr um select que troca o
selo do mês de todas as peças que o levam de uma vez. O resto da programação continua de novembro.

**Fundos.** Um fundo só por formato (`fundos/infantil-a4|tvv|tvh.jpg`) para as duas faixas etárias,
via `fmt.fundo`; os seis `inf712-*`/`inf46-*` saíram. O template traz o selo de dezembro embutido,
então o fundo foi feito sem o grupo "selo dezembro". O psd-tools não reproduz os gradientes nem as
sombras idênticos ao Photoshop (diferença de 5 a 20 níveis), por isso o fundo é **híbrido**: PNG
oficial em tudo, e só na área do selo (dilatada 28 px por causa da sombra) o composto sem selo,
mais a diferença de cor PNG − composto interpolada da borda para dentro (Laplace). Sem emenda visível.

**Título.** No template novo a faixa azul vem vazia: "PROGRAMAÇÃO INFANTIL (7 A 12 ANOS)" / "(4 A 6
ANOS)" é desenhado (Fibra One Heavy, branco, 66 px no A4, linha de base e centro da camada oculta do
PSD; TVs pela largura da faixa). Colunas e corpos do A4 vêm da camada oculta "tabela"; as TVs escalam
pela caixa branca. O `bottom` para antes das nuvens 3D que invadem os cantos de baixo da caixa.

**Selo.** Tratamento novo do template: passagens atrás, à direita; logo Pratagy na frente, embaixo à
esquerda; sombra do PSD (preto 25%, 10 px, tamanho 8) via sombra do Canvas. Posições das caixas
das camadas em cada formato (a TV horizontal não é proporcional às outras). A Programação Completa
mantém o tratamento antigo (passagens sobre as ondas), mas as ondas mudam de lugar entre os selos:
cada selo em `SELOS` (`pecas.js`) tem a âncora `ondas`, medida pela cor das ondas no PNG.

**Select.** `prog.seloMes` (id de `SELOS`, padrão `novembro`) vale para Programação Completa e as
duas Infantis. "Enviar outro" continua aceitando um PNG próprio (`prog.selo`, com prioridade, e o
select mostra "Selo enviado"); escolher um mês descarta o enviado. `VERSAO` não mudou: rascunhos e
arquivos antigos ganham `seloMes` pelo `completar()`. Para um mês novo: PNG recortado em
`assets/lazer/icones/selo-<mes>.png` + uma linha em `SELOS` com a âncora das ondas.

**Mês e selo sincronizados** (pedido seguinte, para ninguém trocar um e esquecer o outro). Escolher
o selo escreve o mês dele no campo Mês (`SELOS[].mes`); digitar o mês troca o selo quando há um
cadastrado (sem diferenciar maiúsculas e acentos, `seloDoMes`). Mês sem selo cadastrado (ex.:
"Janeiro") mantém o selo atual e mostra um aviso âmbar dizendo qual selo vai sair. Selo enviado pelo
usuário não é trocado pelo mês. Rascunhos antigos são sincronizados ao abrir o editor.

**Só o selo escolhe o mês** (pedido seguinte, substitui os dois parágrafos acima na interface).
Saíram o campo de texto do Mês, o select e o "Enviar outro". A barra virou "Mês da programação":
os selos de `SELOS` lado a lado como botões de um grupo de rádio (clique ou setas do teclado), o
escolhido com borda azul e check, os outros apagados em cinza. `prog.mes` é sempre `SELOS[].mes`
do selo escolhido; `prog.selo` (selo enviado) não existe mais e é apagado de rascunhos e arquivos
antigos ao abrir (`normalizarMes`, que aproveita o mês digitado quando há selo dele). Por enquanto
só Novembro e Dezembro; com mais meses a fileira rola na horizontal.

**Encaixe.** Com a programação de novembro, as Infantis reduzem para caber: A4 81% (igual ao
template antigo), TV vertical 94%, TV horizontal 74% (antes ~85%: a caixa branca do template novo é
mais baixa). O bloqueio é abaixo de 70%, então na TV horizontal cabem só mais uma ou duas linhas na
página de sexta a domingo.

**Testes (Edge via Playwright).** As 18 peças Infantis (3 páginas × 3 formatos × 2 faixas) e as 3 da
Completa com os dois selos, sem erro de encaixe; select pela interface, troca refletida na prévia,
persistência após recarregar, envio de selo próprio e volta para um mês; 390 px sem rolagem lateral;
nenhum erro de JS nem 404 de asset. As peças prontas do catálogo não foram regeradas.

### 3.36 Lazer: programação de dezembro no editor

A programação publicada (`js/lazer/dados.js`) passou a ser a de dezembro, a partir dos três Word do
Lazer (Programação Lazer, Infantil 4 a 6 e Infantil 7 a 12). `VERSAO` foi para `2026-12-b`, então o
rascunho de novembro de quem editou é descartado ao abrir o editor; o selo padrão virou o de dezembro.

- **Shows Teatrais:** entrou o Show de Mágica com Jesus Rojo (segundas 7 e 14) no lugar de Frozen;
  Udara, Samba, Nordeste, Michael Jackson passam a ser semanais; Xou da Xôxa 4 e 18, Fadas e Duendes
  11 e 25; Cine com "Operação Presente". A nota virou "Nas demais segundas-feiras…". A opção
  "Destacar em laranja" saiu (pedido do Gabriel): todas as linhas são azuis, e `destaque` de
  rascunhos antigos é ignorado.
- **Programação Completa:** as 9 outras atividades de dezembro entraram (17 cards no total), com o
  Solstício na praia (o Word foi corrigido) e o "Bem-vindos" do dia 13 renomeado para Circuito Kids.
  Eventos em dois dias da semana diferentes usam o dia composto ("Segunda e terça", dias 7 e 15).
- **Música, Piscina, Bingo, Xuxa, Samba** (agora "Toda quarta-feira"), **Nordeste**: atualizados.
- **Fitness e Step:** não estão no Word de dezembro; seguem com os dados de novembro.
- **Infantis:** transcritas do Word com a grafia acertada (Jokenpô, Quiz, O chão é lava, Caça às
  bolinhas, Acqua Park…). Avisos de data entram no nome ("Pique-bandeira (dias 21 e 28)").
- **TV horizontal infantil:** a 4 a 6 anos de sexta a domingo tem 31 linhas e passava do limite (70%).
  A área da tabela foi de 205–935 para 200–960: a caixa branca vai até 1012 e, na coluna dos horários
  (x=1050), a nuvem só começa em ~975. Agora fica em 73% (7 a 12: 75%).

Testado renderizando as 48 páginas de todas as peças com os dados novos: nenhum erro de encaixe.

**Programação Completa que se ajusta à quantidade de atrações.** Antes cabiam 12 cards (a grade só
encolhia, e abaixo de 75% bloqueava). Agora `escolherLayoutCompleta` testa um "aperto" `t` de 0 a 1
nas colunas originais e com uma coluna a mais, e escolhe nesta ordem:

1. com a grade original, o menor aperto que deixa os cards em 85% ou mais: até 12 cards a peça fica
   como a aprovada;
2. senão, os maiores cards possíveis; empatando (±0,02), o layout menos apertado. Na prática, a partir
   de ~16 cards o A4 e a TV horizontal vão para 4 colunas com os espaços originais, que lê melhor que
   3 colunas espremidas.

O que cede com o aperto (regras de projeto):
- **Manchete:** encolhe até a altura de maiúscula do "CONFIRA NOSSA" impresso no fundo (`chamada`:
  linha de base e altura medidas no JPG), nunca abaixo, para a hierarquia se manter. No A4 vira um
  bloco de três linhas iguais, como já era nas TVs; nas TVs a manchete já tinha essa altura e não muda.
  A entrelinha fecha 10% (só maiúsculas, sem descendentes).
- **Respiro manchete → grade:** cai de ~1,7 para ~0,9 da altura de maiúscula da manchete.
- **Entre linhas de cards:** cai até 2× a distância título → card, para cada título continuar preso ao
  seu card. A sobra de altura volta primeiro para esse espaço (até 3×) e o resto centraliza a grade.
- **Linhas equilibradas:** 17 cards em 4 colunas saem 4-4-3-3-3, não 4-4-4-4-1.
- **TV vertical:** é o gargalo (2 colunas). Na coluna extra, os cards usam 1000 px de largura
  (`larguraMax`, margem de 40 px), o que dá 3 colunas a 70%.
- O bloqueio passou de 75% para 70%, o mesmo das outras peças.

Capacidade testada (cards sem erro): A4 e TV horizontal até 20; TV vertical até 18. Dezembro (17):
A4 74%, TV vertical 70%, TV horizontal 73%.

### 3.37 Lazer: peça Show de Mágica e menu de peças em biblioteca

**Show de Mágica** (A4 e TV vertical), dos PSDs "Pocket Show com Mágico Rojo". O título "Show de
Mágica com Jesus Rojo" é lettering e fica no fundo; editáveis são datas, horário e local
(`d.magica`). O bloco de texto do PSD fica sobre branco puro (conferido no contorno), então o fundo é
o PNG oficial com esse retângulo pintado de branco; os três ícones saem das camadas de forma
(`magica-*-calendario|relogio|pin.png`). Fibra One Bold, `#004F9F`, tracking −40, corpos e entrelinha
do PSD. As datas quebram na vírgula, como no original; a 1ª linha (calendário + datas, relógio +
horário) se recentraliza pela largura do texto e encolhe inteira se passar de `maxw`. Comparado com o
PNG oficial: mesma posição, só o espaço entre palavras um pouco maior (o `WORD_SPACE` do kit).

**Menu de peças.** A nuvem de botões não comportava "todas as peças que o Lazer pede, usadas ou não
no mês". Virou um índice à esquerda do formulário (3 colunas no desktop: menu 224 px, formulário,
prévia 400 px; fixo e com rolagem própria), em dois grupos com regra estável:
- **Programações** (`grupo: 'programacao'` em `ATRACOES`): peças que listam várias atividades, na
  ordem de uso;
- **Atrações** (sem `grupo`): uma peça por evento, em ordem alfabética. Peça nova de evento entra aqui
  sozinha, só com o cadastro em `ATRACOES`.

Cada item mostra a **miniatura da peça real** (`assets/lazer/miniaturas/<id>.jpg`, 120×160, ~6 KB,
`loading="lazy"`), o nome e o que se baixa ("A4 e TV", "Feed, Stories e TV", "3 páginas"). A
miniatura é o reconhecimento rápido: o pessoal do Lazer identifica a Xuxa ou o Bingo pela arte antes
do nome. Peça nova precisa da sua miniatura: gerar renderizando o 1º formato vertical com os dados
publicados e recortando 3:4 do topo com `python tools/miniaturas-lazer.py` (servidor rodando), que refaz todas.
No celular o menu vira grade de 2 colunas acima do formulário e, ao tocar, a tela desce até o
formulário. O item escolhido usa `aria-current="page"`, o foco volta para ele depois que o menu é
refeito e o menu mantém a rolagem, centralizando a peça escolhida se ela sair de vista.

Testado no Edge: as 50 páginas de todas as peças sem erro; troca de peça por clique e Enter; peça
escolhida sempre visível no menu; 390 px sem rolagem lateral.

### 3.38 Planilha única do sistema: Lazer sincronizado, correções do A&B e registro de downloads

**Decisão.** Em vez de uma planilha por necessidade, a planilha dos provisórios do A&B virou a
planilha do sistema ("Sistema de Artes – dados"), uma aba por uso, com **um** Apps Script e **um**
endereço `/exec`. Cada pedido diz a ação (`lazer.salvar`, `downloads.registrar`...) e
`tools/apps-script/roteador.gs` entrega ao arquivo do uso (`provisorios.gs`, `lazer.gs`,
`correcoes.gs`, `downloads.gs`). Uso novo = uma aba e um arquivo, sem endereço novo. A publicação é
"Gerenciar implantações → Editar → Nova versão" (o endereço não muda). Passo a passo em
`tools/apps-script/COMO-PUBLICAR.md`.

**Compatibilidade.** O roteador aceita os pedidos antigos (GET sem ação ou `?acao=listar`, POST de
prato sem ação). No sistema, `js/nuvem/planilha.js` reconhece as respostas do código antigo (lista de
pratos num GET, "nome obrigatório" num POST) como `AcaoIndisponivel`: até a versão nova ser
publicada, o Lazer avisa "a planilha ainda não foi atualizada" e salva só local, e downloads e
correções esperam na fila.

**Ponte no sistema (`js/nuvem/`).**
- `planilha.js`: `PLANILHA_URL` (saiu de `ab/provisorios.js`), `consultar` (GET), `enviar` (POST
  text/plain, sem preflight de CORS) e `criarFila`: fila no localStorage, enviada ao abrir o sistema,
  ao voltar a conexão e a cada item novo; a planilha descarta IDs repetidos, então reenviar é seguro.
- `identidade.js`: **sem nome de pessoa** (pedido do Gabriel). Uma primeira versão perguntava "Quem
  está baixando?" antes de cada download e mostrava no rodapé em nome de quem se registrava; saiu: o
  registro não deve ficar exposto nem pedir nada a quem baixa. Os registros levam só `idComputador()`,
  um id curto e aleatório do navegador. A coluna "Quem" (Downloads, Correções) e o "salvo por" do
  Lazer ficam em branco; quando o TI implantar o login, basta `usuarioAtual()` devolver o usuário.
- `downloads.js`: `baixarRegistrando(info, baixar)` em **todos** os pontos de download: gerador
  (PNG, PDF, lote), catálogo de artes prontas, folha A4 do A&B, folha de bottons e Lazer (peça e
  "baixar todas"). Registra, sem nada na tela, data, setor, peça, formato, tipo de arquivo,
  quantidade, conteúdo e o id do computador. **Privacidade:** o conteúdo só vai para A&B (prato), Manutenção, Acqua
  Park e Lazer; RH e Black Friday (colaboradores) e a carta da Hospitalidade (hóspedes) mandam só
  peça e formato.
- `correcoes.js` + `js/ab/sugerirCorrecao.js`: os campos do prato no A&B continuam somente leitura
  (só a biblioteca oficial vai para a placa). Com um prato escolhido aparece "Encontrou um erro no
  nome ou na tradução? Sugerir correção": a pessoa escreve como deveria ser, e a sugestão vai para a
  aba "Correções A&B" para o Marketing levar à biblioteca. A placa não muda.

**Lazer sincronizado (`js/lazer/nuvem.js`).** Uma linha por mês (`VERSAO.slice(0, 7)`, "2026-12").
A programação (JSON com o pôster em base64) passa do limite de 50 mil caracteres por célula, então
vai em partes de 45 mil, uma por coluna, cada uma começando com "~" (nunca vira fórmula). O Drive foi
descartado para o pôster: pediria uma autorização nova. A tela abre na hora com o rascunho local e
confere a planilha; ao alterar, salva local e envia 2,5 s depois. Cada envio diz em que revisão se
baseou; se a planilha tiver uma mais nova, a tela pergunta "Usar a de Fulano / Manter a minha", e a
versão que perde vai para a aba "Lazer – versões substituídas". Com o editor aberto e nada pendente,
confere a planilha a cada minuto e mostra o que outra pessoa salvou. A linha sob o título diz o
estado ("Salvo para todos os computadores às 15:21", "Sem internet: …"); no conflito, "Outro
computador salvou uma versão…". "Voltar à
programação publicada" agora vale para todos (a confirmação diz isso). Salvar/Abrir arquivo viraram
cópia de segurança.

**Testes.**
- `tools/apps-script/testes/testar.js` roda os `.gs` reais numa planilha simulada em Node
  (12 testes: compatibilidade, partes, conflito, versão substituída, repetidos, "=" no começo de uma
  parte). Rodar antes de publicar uma versão nova.
- De ponta a ponta no Edge, com um servidor que roda os mesmos `.gs` no lugar do Google (23
  verificações): download sem nada perguntado e sem menção a registro na tela, registro sem nome na
  aba, correção, Lazer em
  dois computadores (um sem internet), conflito com "manter a minha" e a versão substituída guardada,
  o outro computador recebendo a versão nova, e tudo com o código **antigo** publicado (aviso no
  Lazer, fila de downloads, provisórios carregando). Também o caminho real do A&B: botão de sugestão
  só com prato escolhido e o download da placa registrado ("Identificação de prato", "10x15 cm",
  "Arroz / Arroz", coluna "Quem" vazia).


### 3.39 Corretor do cadastro de prato especializado em gastronomia

**Problema (exemplo do Gabriel).** "Carpacho" (querendo Carpaccio): o quadro de pratos parecidos
oferecia **Gazpacho** e a revisão sugeria **Capacho**. Duas causas:
- A camada da casa achava carpaccio e gazpacho à mesma distância (2) e, no empate, desistia. Sobrava a
  sugestão do LanguageTool, que é português geral e não conhece carpaccio.
- `parecidos()` comparava o nome inteiro: "carpacho" × "carpaccio de carne" ficava longe demais, e
  "gazpacho" passava.

**Solução (`js/revisao/culinaria.js`).**
- `VOCABULARIO_CULINARIO`: ~600 termos de cozinha, confeitaria, bar e cardápio, além da biblioteca
  (inclui os estrangeiros de uso corrente: carpaccio, tartare, panna cotta, funghi, mojito...). Só
  grafias certas: variantes erradas comuns (nhoqui, panacota, capuccino) ficaram de fora de propósito.
- `distanciaCulinaria`: Damerau-Levenshtein com custos de cozinha. Letras que soam igual custam pouco
  (s/z, c/k/q, i/y, g/j); grupos equivalentes também (ch/cc/cci do italiano, ch/x, ss/ç, ph/f, qu/k);
  letra dobrada a mais ou a menos 0,3, "h" 0,5. Errar a **primeira letra** custa +0,5, porque quase
  ninguém erra o começo. No empate vence quem começa igual (`prefixoComum`), e grafias da mesma
  palavra (risoto/risotto, tiramisu/tiramisù) não contam como empate.
- No corretor, a sugestão da casa é **forte** quando a diferença é só de som ou letra dobrada (≤ 0,7,
  5+ letras). Ela vale mesmo quando o LanguageTool aceita a palavra: "capuchino" e "rizoto" passam no
  português geral, mas não num cardápio. Das sugestões do LanguageTool fica a primeira que for palavra
  de cozinha.
- `parecidos()` agora compara palavra por palavra: cada palavra digitada precisa achar uma parecida no
  nome do prato; palavras do prato não digitadas pesam pouco. Palavra curta (até 4 letras) só aceita
  troca de som: caju e cajá são frutas diferentes.

**Testes (Edge, biblioteca real).** 25 erros comuns de cardápio, corrigidos sem internet: Carpacho,
Rizoto, Nhoqui, Bruscheta, Tiramissu, Espagete, Lazanha, Fetuccine, Guacamoli, Caipirina, Capuchino,
Feijoda, Muqueca, Macaxera, Tapioka, Picanya, Xurrasco, Sufle, Parmeggiana, Strogonof... Palavras
certas ficam intactas (ceviche, mousse, gazpacho, shitake). No modal real, com o LanguageTool, nomes
corretos passaram sem correção nenhuma (Galinha caipira, Picanha na brasa, Bolo de cenoura com
cobertura, Escondidinho de carne seca).

### 3.40 Lazer: sem arquivo .json

**Pedido.** Com a planilha guardando a programação, o arquivo de programação (.json) virou um
caminho paralelo: "Salvar programação" ainda baixava o arquivo e "Abrir programação" o carregava.
O usuário pediu para tirar os dois e manter só salvar e voltar à versão anterior às alterações.

**Decisão.** "Abrir programação" saiu, assim como `lerArquivo` (dados.js). "Salvar programação"
continua, agora enviando na hora para a planilha (`sincronia.enviarAgora`) em vez de esperar os
2,5 s do salvamento automático, e o aviso diz onde ficou: em todos os computadores, só neste (sem
internet ou planilha desatualizada) ou que já estava salva. "Voltar à programação publicada" não
mudou. Isso substitui a decisão de compartilhamento por arquivo da seção do editor de lazer.

### 3.41 Miniaturas vivas e catálogo agrupado por arte

**Miniaturas do menu de Lazer.** As de `assets/lazer/miniaturas` são da programação publicada; quem
trocava o pôster do Cine continuava vendo o filme antigo no menu. Agora a tela abre com elas e, em
segundo plano, redesenha cada uma com a programação atual (topo 3:4, 120×160, mesmo recorte do
script). A peça aberta se atualiza a cada redesenho da prévia; as demais, 2,5 s depois da última
alteração (mês e Shows Teatrais mudam outras peças).

**Catálogo.** O Lazer mostrava 50 cards, um por formato. `agruparCatalogo` (catalogData.js) junta os
formatos de cada arte pelo título antes do " — ": 19 cards. O card mostra a capa (o primeiro formato
em pé) e um retângulo por formato na proporção real. No modal, o seletor "Escolha o formato" mostra
as miniaturas na mesma altura (A4, TV em pé e TV deitada se distinguem antes de ler), como grupo de
rádio com setas. A busca continua filtrando por formato: quem procura "tv vertical" vê as artes
que têm esse formato e o modal abre nele. Setores sem `formato` (os outros) seguem um card por item.

### 3.42 Catálogo do Lazer direto do editor, com escolha de mês

**Pedido.** O catálogo mostrava as artes fixas de novembro; dezembro só existia no editor. O usuário
escolheu (entre arquivos fixos por mês e peças desenhadas na hora) que o catálogo use a programação do
editor, que os dois meses apareçam na virada e que MyGuest e Wallpaper (artes à mão, sem modelo no
editor) fiquem só em novembro.

**Como ficou.** `js/lazer/catalogoVivo.js` monta itens no formato do catálogo a partir de `ATRACOES`
(um por formato e página) e desenha cada peça com a programação da planilha (`lazer.ler`); fica a
deste computador quando há alteração não enviada ou a planilha não responde. Miniaturas são desenhadas
uma por vez (640 px), capas da grade primeiro. O download desenha no tamanho real e salva igual ao
editor (funções comuns em `js/lazer/exportar.js`); texto grande demais bloqueia com o motivo.
`MES_CATALOGO_LAZER` (catalogData.js) diz de que mês são os arquivos fixos: aparecem até o último dia
desse mês, junto com o mês do editor; depois fica só o do editor. O seletor de mês usa os selos
"<Mês> no Pratagy", como no editor, com "Em vigor até 30/11" / "A partir de 1º/12"; o título do
catálogo e a linha de origem ("Peças geradas com a programação salva pela equipe do Lazer em…")
acompanham.

**Virar o mês daqui em diante.** Só o editor: atualizar `PROGRAMACAO_PUBLICADA` e `VERSAO`. Não há
mais arquivos de catálogo do Lazer para trocar.

### 3.43 Premium Class (A&B): cardápios editáveis

**Pedido.** Uma seção no A&B para os cardápios do Premium Class (restaurante à la carte), editáveis,
a partir da pasta "Premium Class - Cardapio Sistema de Artes" (PSDs, PNGs e a fonte Amiri).

**Peças** (`js/premium/pecas.js`), medidas tiradas das camadas dos PSDs:
- Menu degustação: A4 deitado com dois cardápios iguais (corta ao meio). Fundo = o arquivo "TELA"
  da pasta. As seções descem conforme os pratos e o espaço entre elas se distribui (nos PSDs cada
  seção tinha lugar fixo, o que só servia até 4 pratos).
- Petisco 15×21 cm: título em até 3 linhas entre fios, "MENU" fixo no fundo, bloco de pratos
  centralizado com quadradinhos arredondados.
- Cartela de bebidas 1080×1920: categorias divididas em duas colunas pelo corte que mais equilibra
  as alturas (com os dados originais dá Rum/Vodkas/Destilados | Whiskies/Cervejas, como no PSD);
  texto entre parênteses sai pequeno, reto e em caixa alta ("(SEM GLÚTEN)").
Fundos de Petisco e Bebidas: PSD composto com as camadas de texto escondidas (psd-tools); o
composto completo difere do PNG oficial em menos de 1 nível médio. Texto longo quebra a linha; muito
conteúdo encolhe tudo junto até 75% e, abaixo disso, bloqueia o download.

**Editor** (`js/ui/steps/premiumStep.js`, passo `premium` depois do catálogo de A&B): o formulário
imita o cardápio (papel cinza, Amiri Bold entre fios, pratos em itálico com bolinha). Enter cria o
próximo prato, Backspace num vazio apaga, colar várias linhas cria um prato por linha. Ao sair de um
prato, o corretor de cozinha confere a grafia (não na cartela: marcas não são palavras). Os seis
menus degustação da pasta viram "Cardápios anteriores", com a grafia corrigida (Ceasar, Feticcine,
provencial, mateiga, brocolis, meuniere, solterado); "Guardar este cardápio" guarda o atual neste
computador. Rascunho em localStorage (não vai para a planilha). Downloads: PDF no tamanho real
(Menu e Petisco) e JPG, registrados na aba Downloads como A&B, "Premium Class: <peça>".

**Entrada** no catálogo de A&B: o único cartão com a identidade do restaurante (verde da faixa,
textura e selo "Premium à la carte" recortado do fundo, Amiri). Fonte Amiri (OFL) em
`assets/fonts`, registrada como "Amiri Pratagy".

### 3.44 Lazer: eventos de dezembro, pôster do Cine e peças fora do mês

**Pedido.** Implementar os templates que faltavam da programação de dezembro (pasta "PEÇAS LAZER":
Solstício, Sunset, H3Samba, Festa das Cores, Festa da Espuma, Cine Praia, Circuito Kids, Dance Party)
com as informações do Word, revisar todas as peças de dezembro contra o documento e resolver o pôster
do Cine Pratagy, que ainda mostrava o filme de novembro.

**Peças novas (A4 + TV vertical).** Os templates não têm camada de data, horário nem local: só o
título em lettering. O fundo é o PNG exportado pelo Marketing (JPG em `fundos/<id>-a4|tvv.jpg`) e o
texto é um bloco desenhado em Canvas (`evento` em `pecas.js`): chamada opcional (até 2 linhas
equilibradas), calendário + datas em maiúsculas, relógio + horário e pino + local lado a lado (em
linhas separadas quando não cabem, antes de encolher), ou uma linha por atividade no Solstício, e
uma nota opcional. O bloco fica centrado na faixa livre entre o título e a onda, medida em cada arte;
se não couber na altura, encolhe por inteiro (aviso; abaixo de 70% bloqueia). Ícones do Show de
Mágica recoloridos em Canvas (`tingir`). Nas artes de foto movimentada há um cartão atrás do texto
(Solstício branco, H3Samba laranja do "show music", Espuma azul, Dance Party escuro translúcido com
borda neon); nas de fundo liso o texto vai direto, com sombra leve. Horário e local saem como
digitados: em maiúsculas o "0" da Fibra One parece "O" ("16HOO").

**`CINE PRATAGY.psd`.** Está na raiz da pasta do Cine, sem visualização: é o rascunho sobre o qual o
Cine Praia foi montado (é a "Layer 1" oculta do `CINE PRAIA.psd`). A peça nova é o Cine Praia
Pratagy (praia, dia 17); o Cine Pratagy do teatro segue com o template azul.

**Pôster.** A planilha não tem programação de dezembro salva, então o catálogo usa a publicada, com
`cine.poster` vazio, e o Cine caía no `poster-padrao.jpg` (filme de novembro). `POSTER_PADRAO` passou
a ser `poster-dezembro.jpg` (Operação Presente, do arquivo "operação resgate.jpg" da pasta de
dezembro); o antigo saiu. "Usar o pôster publicado" no editor volta para ele.

**Revisão contra o Word.** Shows Teatrais, Completa, Música, Piscina, Bingo, Xou da Xôxa, Mágica,
Samba, Nordeste e Infantis conferem. Fitness e Step não estão no Word e traziam as datas de novembro
("Segunda-feira 9 e 23" cai numa quarta em dezembro): `prog.foraDoMes` (padrão `['fitness', 'step']`)
tira peças do catálogo do mês. No editor, cada peça tem a chave "Faz parte da programação de
<mês>"; fora do mês, o menu mostra "Fora deste mês" e a miniatura apagada, e a peça continua
editável. `VERSAO` não mudou: rascunhos de dezembro ganham os campos novos pelo `completar()`.

**Testes (Edge via Playwright).** As 16 peças novas e o Cine nos 3 formatos renderizados com a
programação publicada, sem erro de encaixe; catálogo de dezembro com 24 artes, as 8 novas e sem
Fitness/Step; editor: campo do Solstício redesenhando a prévia, chave dentro/fora do mês refletida no
menu, 390 px sem rolagem lateral; nenhum erro de JS nem 404 de asset. Miniaturas do menu refeitas.

### 3.45 Lazer: baixar várias peças de uma vez e Papai Noel no Pratagy

**Download em lote.** Pedido: baixar todas as peças da programação de uma vez ou escolher quais.
O editor ganhou o botão "Baixar várias peças" (`js/ui/lazerLote.js`): uma janela com todas as
peças (as do mês já marcadas; atalhos Todas / Só as do mês / Nenhuma), os formatos como filtro
(A4, TV vertical, TV horizontal, Feed, Stories) e a opção de incluir o PDF das A4. As peças são
desenhadas uma a uma com a programação em edição e vão num ZIP só, uma pasta por formato. ZIP e
não downloads soltos: com 60 arquivos o navegador bloqueia a rajada. JSZip 3.10.1 do cdnjs, carregado
só quando há mais de um arquivo; um arquivo só baixa direto. Peça com erro de encaixe não trava o
lote: fica de fora e é listada no aviso final. O download registra um item na aba Downloads (tipo
ZIP, quantidade = arquivos). Teste: as 20 peças de dezembro, 61 arquivos, em ~9 s.

**Papai Noel no Pratagy** (sessão de fotos; A4 e TV vertical), dos PSDs "Sessão de fotos Papai
Noel". Título e Papai Noel ficam no fundo; editáveis são chamada, datas, horário e local
(`d.papainoel`). Fundo híbrido: PNG oficial, e só a área do texto (mais 6 px) vem do PSD composto
sem os grupos "Texto", "Data e hora" e "Local" (o composto completo difere do PNG em 0,4 nível
médio). Ícones das próprias camadas vetoriais (`papainoel-a4|tvv-calendario|relogio|pin.png`).
Fibra One Bold, `#004F9F`, corpos, tracking (−20 na chamada, −40 nas informações) e linhas de base
do PSD. Para bater com o Photoshop, o texto dessa peça usa `ps: true` no kit: o tracking vale também
para o espaço e não há o espaço extra entre palavras das outras peças (as demais não mudam; as
miniaturas refeitas saíram idênticas). Na TV a chamada é centrada em x 547, onde está a camada.
Conferido contra o PNG: contornos do texto a 3–7 px do original nos dois formatos.
As informações não estão no Word de dezembro: ficaram as da arte (dias 10 e 17/12, início às 17h,
tablado próximo ao Teatro). Catálogo de dezembro: 25 artes.

### 3.46 Lazer: template novo do Papai Noel no Pratagy

**Pedido.** O Marketing atualizou o template da sessão de fotos com o Papai Noel; trocar no sistema
e publicar.

**O que mudou na arte.** O topo trocou a foto da equipe por uma ilustração (Papai Noel e renas) que
desce até y 1292 no A4 e 617 na TV. O título "PAPAI NOEL / NO PRATAGY" colidia com ela e saiu da
arte (grupo "Selo" oculto no A4, apagado na TV); os PNGs novos vêm sem nenhum texto. Por isso o
fundo deixou de ser híbrido: `fundos/papainoel-a4|tvv.jpg` é o PNG inteiro.

**Posições.** A4: as camadas ocultas de texto continuam onde estavam e o bloco (1629–2498) já fica
centrado na faixa livre (1292–2839), então nada mudou. TV: o PSD não tem mais as camadas de texto;
o bloco antigo ficava baixo na faixa nova (617–1545), e chamada, datas e local subiram 74 px
(`cb` 910,1, `b1` 1150, `b2` 1273,8), centrados como no A4. Campos do editor e ícones iguais.
Renderizado nos dois formatos sem erro de encaixe; miniatura do menu refeita (só ela mudou).

### 3.47 Lazer: templates novos de Shows Teatrais e Música ao Vivo

**Pedido.** O Marketing mandou templates novos (A4 e TV vertical) das duas peças; trocar no
sistema e publicar.

**O que mudou na arte.** Só a foto do topo: crianças num palco de teatro no Teatral e show com
público no Música ao Vivo. O resto do fundo é idêntico ao anterior (diferença só de ruído JPEG) e as
camadas de texto ocultas nos PSDs estão nas mesmas posições, então as medidas em `pecas.js` não
mudaram. `fundos/teatral-a4|tvv.jpg` e `fundos/musica-a4|tvv.jpg` vêm da imagem mesclada gravada no
PSD (sem a perda do JPG exportado). A TV horizontal (`-tvh`) não veio no pacote e continua com a
foto antiga. Renderizado nos seis formatos sem erro de encaixe; miniaturas do menu refeitas (só
essas duas mudaram).

### 3.48 Catálogo: baixar várias artes de uma vez

**Pedido.** Na tela de artes prontas só dava para baixar uma arte por vez; pedir para escolher
quais baixar ou baixar todas. (O lote da 3.45 existia só dentro do editor do Lazer.)

**Como ficou.** Vale para todos os setores do catálogo. Ao lado do contador, dois botões:
- **Baixar todas (N)**: baixa direto o que a grade mostra. Com busca vira "Baixar as N encontradas"
  e leva só os formatos encontrados ("tv vertical" baixa só as TVs verticais). Leva só as imagens.
- **Selecionar**: o clique no card passa a marcar (botão de alternância, `aria-pressed`, caixinha no
  canto); "Marcar todas"/"Desmarcar todas" e "Cancelar" ficam no lugar dos botões. Uma barra fixa no
  pé da janela mostra miniaturas do que foi marcado, quantas artes e arquivos, os formatos como filtro
  (só quando há mais de um) e "Incluir PDF para impressão" (só quando há peça de impressão).
  A seleção guarda a arte inteira e sobrevive à busca; trocar de setor ou de mês limpa.

Um arquivo só baixa direto; mais de um vai num ZIP, com uma pasta por formato quando há mais de um
(`programacao-lazer-<mes>.zip` no mês do editor, `artes-<setor>.zip` nos demais). Peças do mês do
editor são desenhadas na hora como no download avulso; arte com erro (arquivo fora do ar, texto
grande demais) fica de fora e é listada no aviso. Um registro na aba Downloads (tipo ZIP).

**Código.** `js/ui/catalogoLote.js` (gera os arquivos), `js/ui/zip.js` (JSZip e o ZIP, agora
usado também pelo lote do editor), `catalogArquivo`/`catalogPDF` em `js/canvas/export.js` (as
mesmas funções do download avulso, devolvendo o arquivo em vez de baixar). A barra é `fixed`, não
`sticky` (a página rola dentro de um contêiner), com um espaço no fim da grade para não cobrir os
últimos cards. Testado no Edge: Lazer (3 artes = 8 arquivos; com PDF, 11; "tv vertical" = 25),
Manutenção (2 artes + PDF; todas = 22), lote do editor igual a antes, 390 px sem rolagem lateral.

### 3.49 Lazer: template novo da TV horizontal de Shows Teatrais

**Pedido.** Completar a 3.47: o Marketing mandou a TV horizontal ("Espetáculo Teatral Tv.jpg",
1920×1080). Só mudou a foto do topo (as crianças no palco, como no A4 e na TV vertical); abaixo da
onda a diferença é só ruído de JPEG. Veio sem PSD e o JPG é bem comprimido (143 KB), então o
`fundos/teatral-tvh.jpg` é híbrido: linhas 0–290 do JPG novo (a foto termina na 278), transição de
10 px e, da linha 300 para baixo, o fundo anterior. Medidas iguais; renderizado sem erro de encaixe.

---

### 3.50 Lazer: programação de janeiro de 2027, com dezembro ainda no ar

**Pedido.** Acrescentar janeiro a partir do Word do Lazer e do selo novo, sem parar para perguntar, e
listar no fim as peças que faltaram.

**Dois meses ao mesmo tempo.** O editor só comportava um mês: virar em 24/12 tiraria do ar dezembro, o
Natal e o Réveillon. Cada mês virou um arquivo em `js/lazer/programacoes/`, com rascunho, sincronia e
linha na planilha próprios. O seletor que trocava o selo agora troca o mês inteiro. Dezembro manteve as
chaves antigas do localStorage, para não perder rascunho. Ao trocar de mês, o que faltava enviar vai na
hora, sempre para a linha do mês certo.

**Selo e pôster.** O selo veio sem transparência (fundo preto, 1152 px): fundo recortado e imagem
ampliada 2x. O pôster do filme é o do Word (365x547 px), ampliado; na impressão perde nitidez.

**Decisões sobre o Word.** Xou da Xôxa nas sextas 8, 15, 22 e 29, porque o dia 1 é da Mágica no mesmo
horário e local. Mágica nos dias 1, 7 e 21 (a lista do teatro só trazia o dia 1). "Boobie Goods" virou
"Bobbie Goods". O aviso da Aula de Step ("não haverá atividade na piscina") saiu, por não estar no Word.

**Programação Completa.** São 21 atividades; o limite de redução dessa peça passou de 0,70 para 0,65.

**Sem arte própria (só na Programação Completa):** Pintando Bobbie Goods, Tardezinha Pratagy, DJ com Sax,
Festa Tropical, Festa Kids e Bingo Infantil. **Programação infantil:** não veio; as peças ficam fora do
catálogo, com a rotina de dezembro no editor como ponto de partida. (As artes foram resolvidas na 3.51.)

### 3.51 Lazer: cinco peças novas em janeiro

**Pedido.** Bobbie Goods com a arte do Marketing, Festa Kids a partir do Circuito Kids, Bingo Infantil com
a arte do Bingo, e artes novas para DJ com Sax e Festa Tropical no padrão das outras. Fadas e Duendes e
Michael Jackson ficam sem peça individual. A programação infantil será preenchida pelo próprio Lazer.

- **Pintando Bobbie Goods:** PNGs do Marketing (era de março) com a data, o horário e o local apagados.
- **Festa Kids:** `circuito-*.jpg` com "Festa" (Fredoka Bold, a fonte original não está instalada) no lugar
  de "Circuito"; o fundo atrás da palavra veio do PSD.
- **Bingo Infantil:** a primeira versão usava o fundo do Bingo; a pedido, ganhou arte própria
  (`bingoinfantil-*.jpg`): título "BINGO INFANTIL" junto, fundo turquesa, urso com cartela, balões e globo
  com bolinhas sorrindo, em desenho vetorial próprio. Ícones e posição das datas continuam os do Bingo.
- **DJ com Sax** (título em Limelight) e **Festa Tropical** (Shrikhand): montagens com fotos da coleção
  gratuita do Adobe Stock: 87772258 (sax), 370884325 (vinil), 510471795 (água), 866406324 (folhas),
  617603544 (hibiscos) e 836036527 (estrelítzia). Onda e logo vêm da Festa das Cores.

**Peça nova e meses já salvos.** `completar` (dados.js) põe em `foraDoMes` a peça que a programação salva
ainda não conhecia, quando ela não é do mês. Sem isso, dezembro mostraria as cinco vazias.

**Testes.** Todas as peças dos dois meses sem bloqueio; no Edge com planilha simulada, janeiro com 23 peças
(54 arquivos) e dezembro com as mesmas 27.

**Tardezinha Pratagy** (acrescentada depois, no mesmo dia): praia ao pôr do sol com cavaquinho e pandeiro,
título em Damion. Fotos gratuitas do Adobe Stock: 377336015 (praia), 553515118 (cavaquinho) e 1148660086
(pandeiro); folhas, onda e logo como nas outras. Com ela, janeiro tem 24 peças.

### 3.52 B2B: setor novo com o card de Feliz Aniversário

**Pedido.** Um setor B2B com o card de Feliz Aniversário editável: os textos entre "Parabéns" e "Feliz
Aniversário", as fotos dos dois polaroids e a logo antiga do grupo trocada pela atual.

- Passo único (`fluxo: 'b2b'`), com card e story a partir dos dois PSDs. As camadas saíram do Photoshop com as
  sombras originais; as janelas das fotos (posição e inclinação) vieram dos vetores do PSD.
- A logo atual ficou com 420 px de largura (a antiga tinha 302), porque agora tem quatro marcas embaixo.
- O texto original tinha "alegrias,sorrisos", sem espaço; o padrão saiu corrigido.
- Textos e fotos só em memória (LGPD); o registro de downloads não leva o conteúdo.
- A tela de setores passou a três colunas no computador: nove setores fecham três linhas.

**Testes.** Arte padrão comparada pixel a pixel com o PSD (só mudam texto, logo e o recorte fino das fotos);
troca de foto, arquivo inválido, arrastar, zoom, teclado, texto longo e vazio, celular 375 px e tema escuro.

## 4. Bugs que eu mesmo introduzi

Registro porque são os que mais ensinam sobre o código:

| Bug | Causa | Correção |
|---|---|---|
| Fila da planilha travada depois do primeiro envio | `enviando = (async () => { …; finally { enviando = null } })()`: com a fila vazia a função termina antes da atribuição, e `enviando` ficava com a promessa já resolvida para sempre | `.finally(() => enviando = null)` depois da atribuição (achado no teste de ponta a ponta) |
| Guia da área segura vazando para o PNG exportado | O guia era desenhado no canvas de exportação | Canvas overlay separado, nunca exportado |
| Tela de Edição em branco ao voltar da Prévia | `dataset.sig` sobrevivia à troca de `innerHTML` de outra etapa | Marcador único `data-edicao-root` |
| Logo 404 depois da correção do deploy | Padrão sem barra inicial no `.vercelignore` casa em qualquer profundidade | Todos os padrões ancorados com `/` |
| Medição da área segura errada | Suavização por percentil descartava as linhas onde o sol invade | Interseção estrita, depois varredura por faixas verticais |
| `toTitleCase` em texto todo maiúsculo | "CAMARÃO ALHO E ÓLEO" virava "CAMARÃO ALHO e ÓLEO" | Minusculizar antes quando a entrada é toda maiúscula |
| `downloadStep.js` quebrado por um `\n` | Um escape virou quebra de linha real dentro de uma string | Corrigido; passei a rodar `node --check` em todos os módulos |
| `&amp;` e `<br>` literais no resumo da prévia do RH | Nome e setor escapados duas vezes (na montagem e em `linha()`) | Escapar uma vez; pessoas separadas por quebra de linha num `<dd>` `pre-wrap` (3.20) |

A primeira tentativa de correção da tela em branco usou `[data-continue]` como marcador de
presença — e **falhou**, porque a tela de Prévia também tem esse atributo.

---

## 5. Decisões técnicas que valem lembrar

**IDs internos ≠ nomes de interface.** As chaves `manutencao` e `governanca` indexam caminhos de
assets e o cache já gravado no navegador dos usuários. Renomeá-las quebraria tudo isso sem ganho.

**Medida física, não percentual.** Todas as áreas seguras estão em milímetros. As imagens-base
são 300 DPI, então a conversão mm↔px é exata.

**Margens laterais sempre simétricas.** A medição bruta de espaço livre costuma ser assimétrica,
mas usar esses valores como caixa de texto joga o texto para fora do centro óptico da arte.

**Busca insensível a acento, caixa e pontuação.** O índice guarda duas versões de cada texto —
a normalizada e uma sem pontuação nenhuma. Assim `caixa dagua` encontra `caixa d'água` e
`checkout` encontra `check-out`.

**Estado de busca fora do estado global.** Qualquer `setState` dispara um render completo, o que
recriaria o campo e faria o cursor saltar a cada letra. A grade é atualizada por manipulação
direta do DOM.

**PDF do catálogo sem passar por Canvas.** O jsPDF embute o PNG diretamente. O Regulamento da
Academia tem 7087×14173 px — rasterizar isso em Canvas estouraria a memória do navegador.

---

## 6. Estado atual

### Estrutura

```
index.html                  Página principal
server.js                   Servidor estático local (sem dependências)
vercel.json                 Configuração do deploy
.vercelignore               Pastas de trabalho fora do deploy

css/
  fonts.css                 @font-face da Fibra One (400/600/700/800)
  satisfy-embedded.css      Satisfy em Base64 (GERADO — veja tools/)
  styles.css                Estilos e animações auxiliares

js/
  main.js                   Bootstrap
  state.js                  Estado central e ordem dinâmica dos passos
  utils.js                  Normalização, slugify, Title Case, debounce
  data/
    models.js               Setores, formatos e áreas seguras
    catalogData.js          Catálogo de artes prontas
    docxLibrary.js          Biblioteca de pratos + cache IndexedDB
  canvas/
    engine.js               Motor de renderização
    export.js               Exportação PNG/PDF
    lote.js                 Folha A4: grade de uma arte e encaixe de peças diferentes (+ PDF)
  ui/
    confetti.js             Confete da exportação
    loteModal.js            Modal da impressão em lote
  rh/                       Setor RH: templates, card, grade, compositor, editor de foto, tela
                            (16 templates: Atenção, Encontro Geral, Talento, Aniversariantes,
                            6 comunicados puros — 3.19 —, Destaque ADM/Operacional,
                            Bem Vindos e Gestores de Plantão — 3.20; grade de duas
                            linhas e ajustes — 3.21; Café com Gestor e Show de
                            Talentos — 3.22)
    previewPanel.js         Prévia ao vivo
    stepper.js, common.js, icons.js
    steps/                  Uma tela por etapa do fluxo

assets/
  images/{ab,governanca,acquapark}/       Modelos do gerador
  images/rh/                              Templates do RH (16 peças, 1080×1440)
  catalogo/{ab,manutencao,hospitalidade}/ Artes prontas (300 DPI)
  catalogo/thumbs/                        Miniaturas
  fonts/                                  Fibra One e Satisfy
  logo/                                   Logo do cabeçalho
  docx/                                   Biblioteca de pratos PT/ES
```

### Números

- **35 artes prontas** no catálogo — 22 operacionais, 8 de hospitalidade, 5 de A&B
- **35 miniaturas** geradas (~1,4 MB)
- **5 módulos**, 28 arquivos JavaScript
- **1014 entradas** na biblioteca A&B (1013 linhas em 12 categorias no `.docx`, menos 2 repetidas, mais 3 legados dos cardápios de 2025)

### Commits desta fase

| Hash | Descrição |
|---|---|
| `2874335` | Confete ao concluir qualquer exportação |
| `3b397f0` | Quebra palavras maiores que a largura da área segura |
| `562f263` | Separa catálogo por setor e simplifica o comunicado do Acqua Park |
| `368cc94` | Catálogo de artes prontas, Acqua Park e renomeação dos módulos |
| `e7c9ca3` | Remove a nota sobre o bloqueio dos campos |
| `10aa3fb` | Trava nome e tradução na biblioteca; alarga a caixa da Governança |
| `d13205a` | Ancora a carta no topo e sobe a base da caixa para 78% |
| `914f3de` | Renomeia Placa para Arte, header, Governança e margens em mm |
| `4a74b16` | Ancora padrões do `.vercelignore` na raiz |
| `37365e2` | Publica o site estático completo na Vercel |

---

## 7. Como rodar

```bash
node server.js
```

Depois abra http://localhost:5173 no Chrome ou Edge. Para outra porta: `node server.js 8080`.

O servidor existe porque o navegador bloqueia o carregamento de arquivos locais (o `.docx` da
biblioteca, as imagens dos modelos) quando a página é aberta como `file://`.

---

## 8. Em aberto

**Duplicação de 27 MB no repositório.** As pastas de trabalho `Manutencao/`, `A&B/Artes Prontas/`,
`Hospitalidade/` e `AcquaPark/` estão versionadas, e as cópias em `assets/` são byte a byte idênticas. Diferente
das pastas de PSD, aqui não há valor extra nos originais além do nome do arquivo — que o campo
`arquivoOriginal` já registra. Removê-las do Git com `git rm -r --cached` economizaria o espaço
sem apagá-las do seu computador. **Fica a seu critério.**

**Rotina de migração de cache: considerada e descartada.** Ao renomear o ID do setor de
`manutencao` para `operacional`, a hipótese era que usuários com o sistema já aberto pudessem
carregar cache indexado pelo ID antigo. Investiguei antes de escrever a rotina e **não há nada a
limpar**:

- `localStorage` e `sessionStorage` não são usados em lugar nenhum do código
- O único IndexedDB é o banco `pratagy-placas`, que guarda a biblioteca de pratos e é versionado
  pela própria tag `biblioteca_ab-v*` — não tem relação com o ID do setor
- O estado da aplicação é em memória e zera a cada reload

O que pode ficar defasado é o **cache HTTP** dos PNGs em `/assets/catalogo/institucional/`, e isso
o JavaScript não consegue limpar (não há Service Worker nem Cache API no projeto) — aquelas URLs
simplesmente param de ser pedidas. Uma rotina versionada rodaria, não acharia nada e gravaria a
flag: código defensivo que vira bug latente. **Decisão: não implementar.** Se um dia o app passar a
persistir algo indexado por setor, este parágrafo é o lembrete de que a migração vira necessária.

**Espanhol das proteínas genéricas.** Os 43 pratos da 3.29 foram traduzidos sem validação da
tradutora; Gabriel vai enviar para revisão. Correções: alterar no `.docx` e subir a `DOCX_VERSION_TAG`.
O mesmo vale para os 456 itens dos cardápios oficiais (3.33). Um nome a confirmar com a cozinha:
`Pescado com ameixas` — no cardápio de jantar está "Pescado de ameixas".

**Legados da biblioteca.** `Filé de peixe`, `Coxinha frita` e `Costelinha ao barbecue` estão em
`LEGADOS` (`docxLibrary.js`) porque saíram do `.docx` novo sem confirmação da cozinha. O arquivo
novo já traz um "Costelinha barbecue" quase igual. Quando a cozinha bater o martelo, apague da
lista os que saíram do cardápio e suba a `DOCX_VERSION_TAG`.

**Material de impressão não confirmado.** Os 35 itens carregam `PVC Adesivado` como padrão
sugerido e `materialConfirmado: false`. Quando o Marketing confirmar o material de um item,
ajuste o valor e marque `materialConfirmado: true` para o aviso de "sugestão" sumir daquele item.

**Cache do navegador.** Quem já tinha o sistema aberto pode receber o JavaScript antigo. Um
Ctrl+F5 resolve.

---

*Documento gerado por Claude Opus 5 a pedido de Gabriel Nascimento.*
