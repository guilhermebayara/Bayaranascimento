# Revisão: o ex discreto ou fora fora do seletor de "Quem estava?"

Codex · GPT-6.2 Sol · High · revisão de permissão contra lista fechada, mudança pequena: o erro (o nome do ex na tela de quem escolheu, ou uma marca que some da memória sem ninguém ver) não aparece numa olhada.

Prompt para colar no Codex (ou no Antigravity com um modelo que não seja Claude). A revisão lê o código da branch `tst-quem-estava-ex` do repositório `guilhermebayara/Bayaranascimento` e comenta no PR dessa branch para a `homologa`. Não faz push, merge nem mudança em código.

---

Você revisa uma correção pequena no site de memórias de uma família (Astro, Cloudflare D1, TypeScript). Leia `CLAUDE.md` e, em `docs/regras/integrantes.md`, os itens "Como Fulano aparece para você", "Em Pessoas e em “Quem estava”" (com o parágrafo novo "O seletor de “Quem estava?”") e "“Fora” de quem é pai ou mãe vale como “Discreto”" antes do código.

**O contexto.** Quem foi de um casal desfeito escolhe como o ex aparece só para si (`ex_para_mim`, lido por `comoOsExesAparecem` em `src/lib/servidor/repositorio.ts`): presente, discreto ou fora. Na lista publicada de "Quem estava" de uma memória, o discreto fica com a tarja e o fora some. O achado A2 do QA de permissões (PR 289): o seletor "Quem estava?" da nova memória e de "Editar memória" (`src/components/QuemEstava.astro`) ainda oferecia o ex pelo nome, marcável, e o HTML levava o id.

**A correção.** `listarIntegrantesParaMarcar` (em `repositorio.ts`) tira de `listarIntegrantesQueVe` os exes de `exesForaDoSeletor` (as chaves de `comoOsExesAparecem`). `src/pages/nova.astro` e `src/lib/servidor/edicao-da-memoria.ts` passam essa lista ao seletor e filtram por ela os marcados, os grupos, os próximos (as sugestões) e o `?com=`. Em `POST /api/memorias` (`src/pages/api/memorias.ts`, perto de "Numa edição, quem já estava marcado"), a marca que já estava na memória e é de um desses exes continua depois de salvar, como já acontecia com quem a pessoa não vê. Testes em `testes/quem-estava-ex.test.ts` e um caso novo em `testes/pedido-recusado.test.ts`.

**Responda só a estes pontos, um por um, com "certo" ou "defeito", o porquê em poucas linhas e o arquivo e a linha.**

1. No HTML de `/nova` (inclusive um rascunho aberto por `?id=`, e com `?com=<id do ex>`) e de `/memorias/<id>/editar`, para quem escolheu discreto ou fora, sobra o nome, o apelido ou o id do ex em algum lugar que o seletor ou o script da página leem? Confira o JSON `data-dados-pessoas`, as caixas `name="pessoas"`, os próximos, as famílias por pessoa (`familiasPorPessoa`) e o resto da página que usa a mesma lista. Diga também se algo ali fora do seletor ainda mostra o ex de um jeito que a regra não prevê.
2. Para uma terceira pessoa, e para o próprio ex, o seletor continua igual a antes? E o "Fora" que vira "Discreto" por ser pai ou mãe de alguém que a pessoa vê também some do seletor (a regra trata os dois do mesmo jeito)?
3. Ao salvar a memória, a marca do ex que já estava nela continua em todos os caminhos: edição de memória publicada, cada etapa e a publicação de um rascunho, o administrador que só corrige os dados (`alcanceDaCorrecao` igual a `dados`) e o pedido sem a lista `pessoas`? Existe caminho em que a marca some sem a pessoa ter visto, ou em que outra pessoa (que vê o ex e o desmarcou) não consegue mais desmarcar?
4. A API ainda aceita marcar o ex quando o id chega no pedido (por exemplo, por "Adicionar alguém que não está no acervo" com o nome dele, que reaproveita a pessoa pelo nome). Isso deixa a tela de quem escolheu afirmar algo falso, ou grava algo que a regra proíbe? Responda só com o que a regra escrita diz.
5. Os avisos de "Quem estava" (`avisosDeQuemEstava`, com `marcadosAntes`) e o histórico da memória mudam por causa da marca mantida? Uma edição que só mantém o ex marcado gera aviso novo ou linha no histórico como se ele tivesse sido marcado de novo?
6. Os testes provam o caso? Diga qual dos pontos 1 a 5 fica sem teste e o caso que viraria teste.

Fora da lista: não proponha mudança de regra de quem vê, de interface ou de texto, nem no "De quem é" do capítulo, que ficou fora de propósito. Se achar algo grave fora destes pontos, diga numa linha no fim, marcado "fora da lista".

Escreva em português, sem travessão. Termine o comentário no PR com:

```
---
_Revisão de outra família (Codex), pedida pelo coordenador do Memórias_
```
