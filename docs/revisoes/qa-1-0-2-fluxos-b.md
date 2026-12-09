# QA da 1.0.2: fluxos 5 a 7 e a conversa (Codex)

Codex · GPT-6.2 Sol · Medium · QA com gabarito (os fluxos de `docs/ux/fluxos.md` e as regras escritas), sem permissão no centro.

Prompt para colar no Codex, no Mac, na pasta do repositório. É uma de quatro sessões que completam o QA da 1.0.2 (as quatro: `qa-1-0-2-fluxos-a.md`, `qa-1-0-2-fluxos-b.md`, `qa-1-0-2-visual-tv.md` e `qa-1-0-2-permissoes.md`); dá para rodar em paralelo, cada uma na sua pasta e na sua porta. A ordem dos itens é a de importância: se a cota acabar, o relatório sai com o que deu. Escrito em 9/12.

---

Você continua o QA do site de memórias de uma família (Astro 7, Cloudflare Workers com D1 e R2, TypeScript), na versão 1.0.2, que está na produção. O site é privado, em português, e vai ser dado de presente no Natal; a família inclui gente com pouca familiaridade com sites, e a maioria entra pelo celular. A primeira rodada (`docs/historico/qa/2026-12-10-qa-codex.md`) deixou de fora o que esta sessão cobre.

## Antes de começar

1. Leia, nesta ordem: `CLAUDE.md`, `docs/qa.md` (as regras de uma sessão de QA valem para você inteiras), `docs/decisoes.md` (o índice, "Decidido, a construir" e "Em aberto"), `docs/sessoes.md` e o relatório da rodada anterior, `docs/historico/qa/2026-12-10-qa-codex.md`, com o "Peso do coordenador" no fim. Leia também `docs/ux/fluxos.md` inteiro, `docs/regras/formularios.md`, `docs/regras/inicio.md`, `docs/regras/conta.md`, `docs/regras/relatos.md` e `docs/regras/memoria.md`.
2. Traga a `homologa` (`git fetch origin homologa`) e crie a branch `qa-2026-12-10-fluxos-b` a partir dela. Todo o seu trabalho fica nela. Se outras sessões do Codex rodam ao mesmo tempo, cada uma fica na sua pasta (worktree) e na sua porta: a sua é a **4332**.
3. `npm ci` e `npm test`, para saber o estado de partida.
4. Servidor local: apague a pasta `.wrangler` da sua pasta (banco novo, com o acervo de exemplo), rode `npx astro preferences disable devToolbar`, suba `npm run dev -- --port 4332` e, com o servidor no ar, `node scripts/enviar-fotos-de-exemplo.mjs http://localhost:4332`. A troca de pessoa é pelo "Ver como" do topo ou por `http://localhost:4332/como/<id>`. O "Ver como" aceita só `gui`, `giovanna` e `lucas-magno` (administradores) e `elizete` (sem administração); o Lucas Magno cobre a família Bracarense.

## O que você não faz

- Nada na `main`, na `homologa` ou na produção: nem push, nem merge, nem `wrangler` com `--remote`, nem abrir `memorias.bayara.com.br` ou a homologação.
- **Decisão de interface ou layout novo não é sua.** Se um achado pede mudar a aparência, o texto, a ordem das peças, uma tela ou uma regra de quem vê o quê, você para nesse ponto e descreve no relatório, com o que viu, onde e a captura. Não proponha desenho.
- Não corrija nada em `src/`. Este QA só relata: cada achado com a reprodução (a pessoa, a largura, o endereço, o que fez, o que viu, o que a regra diz, com o arquivo e a linha da regra).
- Não relate como defeito o que já está em "Decidido, a construir" ou "Em aberto", em `docs/decisoes.md`, nem os quatro achados do relatório anterior.
- O que é gosto ou aparência e não fere uma regra escrita vai para a seção "Para o Gui decidir", sem proposta.

## Os fluxos

Para cada fluxo, percorra o caminho inteiro de `docs/ux/fluxos.md` (a seção do fluxo diz o caminho, os achados de 6/12 e como cada um foi resolvido), do começo ao fim, gravando de verdade no banco local:

- com a `elizete` e com um administrador (o `gui`, salvo onde o fluxo pede outro);
- em 390, 1280 e 1920 px;
- uma vez só pelo teclado, em 1280 px (Tab, Enter, espaço, setas e Esc), contando os Tabs até cada ação e conferindo o anel de foco em toda parada, como a tabela "Teclado" de `docs/ux/fluxos.md`;
- uma vez com movimento reduzido (`prefers-reduced-motion: reduce`), conferindo que nenhuma animação nem transição roda, fora a exceção registrada na seção "Movimento reduzido" de `docs/ux/fluxos.md`.

Em cada passo, confira contra a regra: a barra de ações (`docs/regras/formularios.md`, "A barra de ações": "Voltar" à esquerda e para onde a regra diz, a principal cheia à direita com o rótulo certo, no máximo uma secundária em contorno, a linha de estado sempre à vista com o texto de repouso e o de depois de gravar, o campo com foco e o fim da página nunca atrás da barra); o que a tela diz bate com o que ficou gravado (abra a página de destino e confira); "Voltar" no meio do caminho não perde o que já foi guardado; recarregar no meio do caminho volta ao mesmo ponto; nada salta de lugar quando a página termina de carregar.

Para cada fluxo, responda "certo", "defeito" ou "não deu para conferir", com o porquê em poucas linhas. Relate só o que quebra o uso, faz a tela dizer algo falso ou foge de uma regra escrita.

5. **A chegada no Natal** (`docs/ux/fluxos.md`, seção 5): a carta de Natal, "Abrir o acervo", o Início (`docs/regras/inicio.md`), com cada uma das pessoas do "Ver como". Para ver a carta de novo, use "Voltar Fulano à primeira visita" e o simulador de data `?hoje=` (`docs/regras/inicio.md`), só no servidor local. A carta precisa existir: escreva uma em `/admin/carta` com o `gui` antes.
6. **O formulário de memória nova** (seção 6): as etapas inteiras, do tipo ao "Publicar memória", com fotos (as de exemplo, de `exemplos/fotos/`), datas parciais, "Quem estava?" com uma pessoa nova, famílias e quem vê; sair no meio e voltar pelo rascunho, em outra largura, como se fosse outro aparelho; o rascunho que só quem escreve vê; descartar um rascunho. Depois de publicar: a memória aparece no Explorar, na linha do tempo da pessoa e no capítulo marcado.
7. **A Administração ("Cuidar do acervo")** (seção 7), só com administrador: a fileira de números, "Pede sua atenção", "Já entraram" (só quem já fez a conta, sem data nem contagem), a carta, as famílias e a árvore, cada uma com a barra de ações. A `elizete` não chega a nenhuma dessas telas, nem pelo endereço.
8. **A conversa de uma memória** (`docs/regras/relatos.md`, "A conversa"; não está em `docs/ux/fluxos.md`): mandar texto e foto, editar e apagar a própria mensagem, registrar por outra pessoa pela faixa "Escrevendo por", reagir (`docs/regras/memoria.md`). Áudio: grave só se o navegador do Playwright permitir microfone falso; se não, diga no relatório.

## Relatório

Escreva em `docs/historico/qa/2026-12-10-qa-codex-fluxos-b.md`, no formato de `docs/qa.md` ("Relatório no fim"): o que foi conferido, o que foi encontrado, o que ficou para decidir, o que não deu para conferir e por quê. Junte uma tabela com cada achado e o peso que você daria pela regra do `CLAUDE.md` ("A gestão dos achados": ação imediata, trava o que vem depois, espera), com o porquê em uma linha; o coordenador confere esse peso. As capturas que provam um achado vão em `docs/historico/qa/capturas-2026-12-10-fluxos-b/`, só do acervo de exemplo, em PNG, no máximo umas 30, com nome que diga o item e a largura. No fim, a tabela "O quê | Onde ver" do `CLAUDE.md`, com endereços `http://localhost:4332/...` e o caminho para chegar.

Faça push da `qa-2026-12-10-fluxos-b` e abra um PR para a `homologa` com o relatório no corpo, sem merge.

Escreva tudo em português, sem travessão e sem a construção "não é x, é y". Termine o corpo do PR com:

```
---
_QA de outra família (Codex), pedido pelo coordenador do Memórias_
```
