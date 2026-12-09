# Testes que faltam: as rotas que gravam sem caso de recusa e as lacunas da MEM-47 (Codex)

Codex · GPT-6.2 Sol · High · construção bem especificada, só de testes, sobre permissão: o padrão já existe no arquivo, mas um teste que falha pode revelar defeito de permissão, e é aí que o High vale.

Prompt para colar no Codex, no Mac, na pasta do repositório, numa sessão separada da do QA (`qa-1-0-2.md`). O motivo é a cota do Codex, que reseta em 10/12 com sobra; o Claude não está apertado, então a exceção de cota do `ferramentas.md` não se aplica, e por isso a tarefa fica só em testes, sem mexer em `src/`. Escrito em 9/12.

---

Você escreve testes num site de memórias de uma família (Astro 7, Cloudflare Workers com D1, TypeScript, Vitest). Não muda nada em `src/`: a tarefa é só de testes.

## Antes de começar

1. Leia `CLAUDE.md` (em especial "Conferências" e "O que nunca fazer"), `docs/regras/conferencias.md` ("Os testes"), `docs/regras/permissoes.md` e `docs/sessoes.md`.
2. Traga a `homologa` (`git fetch origin homologa`) e crie a branch `tst-testes-rotas` a partir dela.
3. `npm ci` e `npm test`, para saber o estado de partida.
4. Leia `testes/pedido-recusado.test.ts` inteiro antes de escrever: ele mostra como montar o banco de teste (`testes/apoio/d1.ts`), como chamar a rota de verdade, como imprimir o banco inteiro antes e depois e comparar, e como escolher a pessoa.

## O que você não faz

- Nada em `src/`, em `scripts/`, em migração ou na semente (`src/lib/servidor/semente.ts`). Nenhum push na `main` ou na `homologa`, nenhum merge.
- **Decisão de interface ou layout novo não é sua**: se um teste só passa mudando tela, texto ou regra, você para nesse teste e escreve no relatório.
- Se um teste novo falha porque o site faz algo diferente da regra escrita em `docs/regras/`, não corrija o site e não ajuste o teste para passar: marque o teste com `it.fails` e um comentário de uma linha com o achado, e descreva no relatório (a pessoa, o pedido, o que voltou, o que a regra diz, o arquivo e a linha). A correção é feita por outra sessão.

## A lista fechada

### Parte 1. As rotas que gravam sem caso em `testes/pedido-recusado.test.ts`

A regra do `CLAUDE.md`: toda rota que grava tem um caso ali, com o pedido recusado e a impressão do banco inteiro antes e depois, que precisa sair igual. Hoje faltam estas sete. Para cada uma, escreva no mínimo os casos listados, num bloco `describe` próprio com o nome da rota, no mesmo arquivo:

1. `POST /api/ajustes` (`src/pages/api/ajustes.ts`; os centros da árvore e o ajuste da transcrição): quem não é administrador; uma ação que não existe; um centro que não existe ou que quem pede não vê.
2. `POST /api/apelidos` (`src/pages/api/apelidos.ts`, regras em `src/lib/apelidos.ts`): apelido para alguém que quem pede não vê (precisa voltar igual a alguém que não existe); apelido longo demais ou inválido; ninguém grava o apelido de outra pessoa.
3. `POST /api/circulo` (`src/pages/api/circulo.ts`, regras em `docs/regras/circulo.md`): pela forma JSON e pela de formulário, alguém que não está no círculo de quem pede; valor e ângulo fora da faixa ou sem número.
4. `POST /api/fotos-de-exemplo` (`src/pages/api/fotos-de-exemplo.ts`): com o ambiente de produção e com o de homologação, recusa sem gravar nada no bucket; um arquivo cujo SHA-256 não é de exemplo. O bucket aqui é o falso do topo do arquivo: confira que `put` não foi chamado.
5. `POST /api/nucleos` (`src/pages/api/nucleos.ts`): quem não é administrador; uma família com erro no meio de várias (nenhuma muda).
6. `POST /api/pessoas-excluidas` (`src/pages/api/pessoas-excluidas.ts`, regras em `docs/regras/lixeira.md`, "excluir pessoa"): cada ação (excluir, restaurar, pedir a exclusão, recusar o pedido) por quem não pode; uma pessoa que quem pede não vê; restaurar quem não está na lixeira.
7. `POST /api/transcricao` (`src/pages/api/transcricao.ts`): com a transcrição desligada (o estado de hoje) volta 404 sem gravar; se der para ligar no teste sem tocar em `src/`, um áudio que quem pede não enviou nem registrou. Se não der para ligar, diga no relatório e pare nesse item.

### Parte 2. As lacunas de teste da revisão MEM-47 (`docs/historico/qa/2026-12-03-revisao-d2.md`, fim do arquivo; listadas em `docs/decisoes.md`, "Em aberto")

8. A troca de pessoa por `/como/<id>` percorrida de ponta a ponta (o cookie, o middleware, a lista leve do Explorar da pessoa escolhida), e a resolução do segredo `ACESSOS` até a chave do pacote da lista leve, com um `ACESSOS` falso no teste (nunca um e-mail de verdade: use `@exemplo.invalid`). Na produção, `/como/` responde como endereço que não existe e o cookie de antes não vale: confira os dois.
9. A posição exata em "Mais contadas" quando um único relato de uma memória fica escondido de quem olha (relato que espera o sim, `docs/regras/ampliar.md`): a memória cai para a posição que a conta sem o relato dá, para essa pessoa, e não muda para quem registrou o relato.
10. A redução de acesso com a lista leve já guardada para a mesma pessoa, com as mesmas famílias e o mesmo papel: restringir uma memória e fechar um laço; no primeiro pedido depois, o que saiu não aparece.

Os testes de 8 a 10 vão num arquivo novo, `testes/lacunas-mem47.test.ts`, ou ao lado dos que já existem em `testes/lista-leve.test.ts`, como ficar mais claro.

## Antes do push

`npm run build` sem erro (ele roda a guarda da produção e todos os testes). Um commit por parte, com mensagem em português. Push da `tst-testes-rotas` e PR para a `homologa`, sem merge.

## Relatório, no corpo do PR

Uma linha por item de 1 a 10: "coberto", "coberto, com achado" (o `it.fails` e o achado) ou "não deu" (por quê). Depois, os achados, cada um com a reprodução e o peso que você daria pela regra do `CLAUDE.md` ("A gestão dos achados"), com o porquê em uma linha. No fim, a tabela "O quê | Onde ver" do `CLAUDE.md`, com o arquivo e a linha de cada bloco novo no GitHub.

Escreva tudo em português, sem travessão e sem a construção "não é x, é y". Termine o corpo do PR com:

```
---
_Testes escritos por outra família (Codex), pedidos pelo coordenador do Memórias_
```
