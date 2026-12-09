# QA da 1.0.2: quem vê o quê e as rotas que gravam, a matriz inteira (Codex)

Codex · GPT-6.2 Sol · High · QA de permissão e dado pessoal contra lista fechada; o High fica aqui porque um erro mostra a alguém da família o que outra pessoa escreveu só para alguns.

Prompt para colar no Codex, no Mac, na pasta do repositório. É uma de quatro sessões que completam o QA da 1.0.2 (as quatro: `qa-1-0-2-fluxos-a.md`, `qa-1-0-2-fluxos-b.md`, `qa-1-0-2-visual-tv.md` e `qa-1-0-2-permissoes.md`); dá para rodar em paralelo, cada uma na sua pasta e na sua porta. A ordem dos itens é a de importância: se a cota acabar, o relatório sai com o que deu. Escrito em 9/12.

---

Você continua o QA do site de memórias de uma família (Astro 7, Cloudflare Workers com D1 e R2, TypeScript), na versão 1.0.2, que está na produção. O site é privado, em português, e vai ser dado de presente no Natal; a família inclui gente com pouca familiaridade com sites, e a maioria entra pelo celular. A primeira rodada (`docs/historico/qa/2026-12-10-qa-codex.md`) deixou de fora o que esta sessão cobre.

## Antes de começar

1. Leia, nesta ordem: `CLAUDE.md`, `docs/qa.md` (as regras de uma sessão de QA valem para você inteiras), `docs/decisoes.md` (o índice, "Decidido, a construir" e "Em aberto"), `docs/sessoes.md` e o relatório da rodada anterior, `docs/historico/qa/2026-12-10-qa-codex.md`, com o "Peso do coordenador" no fim. Leia também `docs/regras/permissoes.md`, `docs/regras/ampliar.md`, `docs/regras/integrantes.md` ("Ex-casal" e "Quem só existe num laço privado"), `docs/regras/circulo.md`, `docs/regras/lixeira.md`, `docs/regras/explorar.md` ("A lista leve", "A busca" e "Modo TV") e `src/lib/servidor/quem-ve.ts`.
2. Traga a `homologa` (`git fetch origin homologa`) e crie a branch `qa-2026-12-10-permissoes` a partir dela. Todo o seu trabalho fica nela. Se outras sessões do Codex rodam ao mesmo tempo, cada uma fica na sua pasta (worktree) e na sua porta: a sua é a **4334**.
3. `npm ci` e `npm test`, para saber o estado de partida.
4. Servidor local: apague a pasta `.wrangler` da sua pasta (banco novo, com o acervo de exemplo), rode `npx astro preferences disable devToolbar`, suba `npm run dev -- --port 4334` e, com o servidor no ar, `node scripts/enviar-fotos-de-exemplo.mjs http://localhost:4334`. A troca de pessoa é pelo "Ver como" do topo ou por `http://localhost:4334/como/<id>`. O "Ver como" aceita só `gui`, `giovanna` e `lucas-magno` (administradores) e `elizete` (sem administração); o Lucas Magno cobre a família Bracarense.

## O que você não faz

- Nada na `main`, na `homologa` ou na produção: nem push, nem merge, nem `wrangler` com `--remote`, nem abrir `memorias.bayara.com.br` ou a homologação.
- **Decisão de interface ou layout novo não é sua.** Se um achado pede mudar a aparência, o texto, a ordem das peças, uma tela ou uma regra de quem vê o quê, você para nesse ponto e descreve no relatório, com o que viu, onde e a captura. Não proponha desenho.
- Não corrija nada em `src/`. Este QA só relata: cada achado com a reprodução (a pessoa, a largura, o endereço, o que fez, o que viu, o que a regra diz, com o arquivo e a linha da regra).
- Não relate como defeito o que já está em "Decidido, a construir" ou "Em aberto", em `docs/decisoes.md`, nem os quatro achados do relatório anterior.
- O que é gosto ou aparência e não fere uma regra escrita vai para a seção "Para o Gui decidir", sem proposta.

## Os itens

Para cada item, responda "certo", "defeito" ou "não deu para conferir", com a pessoa, o endereço ou o pedido, e o arquivo e a linha. "Não aparece" quer dizer em lugar nenhum: nem no texto, nem num atributo, nem num JSON da página, nem na resposta de uma rota. Prepare os casos no banco local pelas telas, como a família faria; só onde a tela não permite montar o caso, grave direto no SQLite local (`.wrangler`) e diga no relatório o que gravou.

### 1. A matriz de quem vê o quê, completa

Para cada uma das quatro pessoas do "Ver como", e para cada caso abaixo, confira nos dois sentidos todos estes lugares: o Início, o Explorar (lista, mural, sorteio, "Mais contadas", cada filtro e a contagem dele), a busca (a lupa, a folha e `/busca?q=` com o título, um nome, um lugar e um trecho de relato), a página da pessoa, o capítulo, o tema, o laço, a TV, a linha do tempo, o histórico e a lixeira.

1. Memória restrita a uma família de que a pessoa não é membro. Compare as contagens dos filtros com a lista que aparece: o número bate para cada pessoa.
2. Rascunho de outra pessoa.
3. Memória na lixeira, mandada por outra pessoa.
4. Relato que espera o sim de quem o registrou, depois de ampliar quem vê uma memória com relatos (`docs/regras/ampliar.md`): monte o caso pela tela.
5. Laço do coração "só eu vejo" e casal privado: crie os dois pela tela com a `giovanna`.
6. Ex discreto e ex fora (`docs/regras/integrantes.md`, "Ex-casal"): crie um casal, desfaça, e escolha "Discreto" com uma pessoa e "Fora" com outra. O efeito vale só para quem escolheu: confira a árvore, Pessoas, "Quem estava", a busca e o círculo de quem escolheu e de uma terceira pessoa.
7. A proximidade do círculo e "Como você chama" (`docs/regras/pessoa.md`): o que uma pessoa grava não chega a nenhuma outra, por nenhuma rota de leitura.

### 2. Foto, áudio e retrato por endereço direto

Envie pela tela uma foto e um áudio numa memória restrita, com uma chave que só ela usa, e um retrato. Peça cada um (o original e cada cópia menor) por endereço direto como quem não vê a memória: recusa, sem o arquivo. Depois mude a memória para aberta e de volta para restrita, e peça de novo. A foto guardada no aparelho por sete dias já é conhecida: confira só a resposta do servidor.

### 3. As rotas que gravam, pedido proibido válido

Para cada rota de `src/pages/api/` que grava, monte um pedido bem formado, como a tela mandaria, de alguém que a regra de `docs/regras/permissoes.md` não deixa fazer aquilo (a `elizete` contra o que só administradores fazem; um administrador contra o que só quem criou faz; qualquer pessoa contra algo que ela não vê). Confira que volta recusa em português e que o banco inteiro fica igual antes e depois (`testes/pedido-recusado.test.ts` mostra como imprimir e comparar). A primeira rodada fez isso em sete rotas e deixou 21 pendentes: a tabela do bloco 2 do relatório anterior diz quais. O 500 com corpo malformado já é conhecido e fica fora.

### 4. Administrador

Linha a linha a tabela "Quem pode o quê" e a lista "Administradores" de `docs/regras/permissoes.md`, pela tela e por pedido direto, com o `gui` numa memória em que ele não está: o que a tela trava, a rota também recusa; nada que ele não via passa a aparecer.

### 5. Dado pessoal

Nenhum e-mail aparece para outra pessoa em página, atributo, JSON, log do servidor ou mensagem de erro (o próprio e-mail em "Sua conta" é regra, `docs/regras/conta.md`). Nada mostra quando ou quanto alguém usa o acervo.

Compare o que achou com `testes/quem-ve-equivalencia.test.ts`, `testes/quem-ve-casos.test.ts`, `testes/lista-leve.test.ts` e `testes/pedido-recusado.test.ts`: diga qual caso não está coberto por eles.

## Relatório

Escreva em `docs/historico/qa/2026-12-10-qa-codex-permissoes.md`, no formato de `docs/qa.md` ("Relatório no fim"): o que foi conferido, o que foi encontrado, o que ficou para decidir, o que não deu para conferir e por quê. Junte uma tabela com cada achado e o peso que você daria pela regra do `CLAUDE.md` ("A gestão dos achados": ação imediata, trava o que vem depois, espera), com o porquê em uma linha; o coordenador confere esse peso. As capturas que provam um achado vão em `docs/historico/qa/capturas-2026-12-10-permissoes/`, só do acervo de exemplo, em PNG, no máximo umas 30, com nome que diga o item e a largura. No fim, a tabela "O quê | Onde ver" do `CLAUDE.md`, com endereços `http://localhost:4334/...` e o caminho para chegar.

Faça push da `qa-2026-12-10-permissoes` e abra um PR para a `homologa` com o relatório no corpo, sem merge.

Escreva tudo em português, sem travessão e sem a construção "não é x, é y". Termine o corpo do PR com:

```
---
_QA de outra família (Codex), pedido pelo coordenador do Memórias_
```
