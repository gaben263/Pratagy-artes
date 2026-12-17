# Planilha do Sistema de Artes: como publicar

Uma planilha só guarda tudo o que o sistema precisa compartilhar entre os
computadores, uma aba por uso:

| Aba | Para quê |
|---|---|
| **Provisórios** | Pratos de última hora cadastrados pela equipe do A&B |
| **Lazer** | Programação de lazer editada no sistema (uma linha por mês) |
| **Lazer – versões substituídas** | Versão que foi trocada quando duas pessoas editaram ao mesmo tempo |
| **Correções A&B** | Sugestões de correção de nome ou tradução de pratos |
| **Downloads** | Qual arte foi baixada, de qual setor, quando e em qual formato |

As abas novas são criadas sozinhas no primeiro uso. **Ninguém edita a
planilha à mão**: quem escreve é o código abaixo, com a conta de quem o
publicou.

O código fica em vários arquivos, um por uso, todos dentro do mesmo projeto
do Apps Script:

- `roteador.gs`: recebe os pedidos e entrega a cada uso (obrigatório)
- `provisorios.gs`, `lazer.gs`, `correcoes.gs`, `downloads.gs`

---

## Atualizar a planilha que já existe (a dos provisórios do A&B)

O endereço do sistema **não muda**. Os provisórios continuam funcionando
durante e depois da troca.

### 1. Trocar o código

1. Abra a planilha dos provisórios. Se quiser, renomeie para
   **Sistema de Artes – dados**: o nome não importa para o sistema.
2. Menu **Extensões → Apps Script**.
3. No arquivo **Código.gs**, que hoje tem o código antigo, **apague tudo** e
   cole o conteúdo de `roteador.gs`. Se quiser, renomeie o arquivo para
   `roteador` (três pontinhos ao lado do nome → Renomear).
   > Não deixe o código antigo em nenhum arquivo: dois `doGet` no mesmo
   > projeto fazem o Google usar o errado.
4. Para cada um dos outros quatro arquivos: clique no **+** ao lado de
   "Arquivos" → **Script**, dê o nome (`provisorios`, `lazer`, `correcoes`,
   `downloads`) e cole o conteúdo do arquivo correspondente.
5. Clique no disquete (**Salvar projeto**).

### 2. Publicar a versão nova (mesmo endereço)

1. **Implantar → Gerenciar implantações**.
2. Selecione a implantação que já existe ("Sistema de Artes") e clique no
   **lápis (Editar)**.
3. Em **Versão**, escolha **Nova versão**. Descrição: "Lazer, correções e
   downloads".
4. Clique em **Implantar**.

> **Não use "Nova implantação"**: ela cria outro endereço, e o sistema
> continuaria falando com o código antigo.

O código usa as mesmas permissões de antes (só a planilha), então o Google
não deve pedir autorização de novo. Se pedir, autorize com a mesma conta.

### 3. Conferir

Abra no navegador o endereço do app da Web com `?acao=lazer.ler&chave=2026-12`
no final:

```
https://script.google.com/macros/s/…/exec?acao=lazer.ler&chave=2026-12
```

Deve aparecer `{"ok":true,"encontrada":false,"revisao":0}`. Se aparecer uma
lista de pratos (`"pratos":[…]`), a versão nova ainda não está publicada:
repita o passo 2.

Enquanto a versão nova não estiver no ar, o sistema funciona normalmente:
a programação de lazer fica salva só em cada computador (a tela avisa) e os
registros de download e as correções esperam numa fila, que é enviada sozinha
assim que a planilha for atualizada.

---

## Conserto da aba Lazer (dezembro de 2026)

Até este conserto, o editor de Lazer dizia "Salvo para todos os computadores",
mas nenhum computador conseguia ler o que foi salvo. A chave do mês ("2026-12")
era gravada sem apóstrofo, o Google Planilhas a convertia na data 1º/12/2026, e a
busca pelo texto nunca achava a linha: cada salvamento criava uma linha nova.

Para publicar o conserto, só o `lazer.gs` muda:

1. **Extensões → Apps Script**, arquivo `lazer`: apague tudo e cole o conteúdo
   novo de `tools/apps-script/lazer.gs`. Salve.
2. **Implantar → Gerenciar implantações → lápis (Editar) → Versão: Nova
   versão** → Implantar. Não use "Nova implantação".
3. Na aba **Lazer**, apague as duas linhas de teste de **17/12/2026, por volta
   de 11h16 e 11h17** (coluna "Atualizado em"). As outras linhas antigas podem
   ficar: o código agora reconhece as datas e usa a mais recente de cada mês.
4. Confira: abra o editor de Lazer, altere qualquer campo, espere aparecer
   "Salvo para todos os computadores" e abra o endereço do app com
   `?acao=lazer.ler&chave=2026-12`. Deve aparecer `"encontrada":true`. Salve de
   novo: a revisão sobe (2, 3...) e não surgem linhas novas.

Antes de publicar qualquer mudança nos `.gs`, rode os testes:
`node tools/apps-script/testes/testar.js`. A planilha simulada converte
textos com cara de data como a de verdade, para este defeito não voltar.

---

## Criar do zero (se um dia for preciso outra planilha)

1. Crie uma planilha nova no Google Planilhas, com a conta que vai ser dona.
2. **Extensões → Apps Script**: cole os cinco arquivos como no passo 1 acima.
3. **Implantar → Nova implantação** → engrenagem → **App da Web**:
   - **Executar como:** Eu
   - **Quem pode acessar:** Qualquer pessoa
4. Autorize. Vai aparecer "O Google não verificou este app": é normal, o app
   é seu. Clique em **Avançado → Acessar (não seguro) → Permitir**.
5. Copie a **URL do app da Web** (termina em `/exec`) e troque em
   `js/nuvem/planilha.js` (`PLANILHA_URL`).

## Deixar a planilha fechada

Com o código publicado, a planilha **não precisa** do link "qualquer pessoa
pode editar". Em **Compartilhar → Acesso geral**, deixe **Restrito**. Para o
gerente acompanhar os downloads, compartilhe com ele como **Leitor**: ele pode
filtrar a aba Downloads por setor, peça ou data, sem risco de apagar nada.
A coluna "Quem" fica em branco até o sistema ter login.
