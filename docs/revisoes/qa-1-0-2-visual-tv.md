# QA da 1.0.2: as telas nas três larguras e a TV nas oito janelas (Codex)

Codex · GPT-6.2 Sol · Medium · QA com gabarito (as regras escritas de `docs/visual.md` e de cada tela), sem julgar a aparência; a TV é um script que já diz o que falhou.

Prompt para colar no Codex, no Mac, na pasta do repositório. É uma de quatro sessões que completam o QA da 1.0.2 (as quatro: `qa-1-0-2-fluxos-a.md`, `qa-1-0-2-fluxos-b.md`, `qa-1-0-2-visual-tv.md` e `qa-1-0-2-permissoes.md`); dá para rodar em paralelo, cada uma na sua pasta e na sua porta. A ordem dos itens é a de importância: se a cota acabar, o relatório sai com o que deu. Escrito em 9/12.

---

Você continua o QA do site de memórias de uma família (Astro 7, Cloudflare Workers com D1 e R2, TypeScript), na versão 1.0.2, que está na produção. O site é privado, em português, e vai ser dado de presente no Natal; a família inclui gente com pouca familiaridade com sites, e a maioria entra pelo celular. A primeira rodada (`docs/historico/qa/2026-12-10-qa-codex.md`) deixou de fora o que esta sessão cobre.

## Antes de começar

1. Leia, nesta ordem: `CLAUDE.md`, `docs/qa.md` (as regras de uma sessão de QA valem para você inteiras), `docs/decisoes.md` (o índice, "Decidido, a construir" e "Em aberto"), `docs/sessoes.md` e o relatório da rodada anterior, `docs/historico/qa/2026-12-10-qa-codex.md`, com o "Peso do coordenador" no fim. Leia também `docs/visual.md` inteiro, `docs/regras/telas.md`, `docs/regras/site.md` ("A navegação" e "Versão e nomes") e `docs/regras/explorar.md` ("Modo TV").
2. Traga a `homologa` (`git fetch origin homologa`) e crie a branch `qa-2026-12-10-visual-tv` a partir dela. Todo o seu trabalho fica nela. Se outras sessões do Codex rodam ao mesmo tempo, cada uma fica na sua pasta (worktree) e na sua porta: a sua é a **4333**.
3. `npm ci` e `npm test`, para saber o estado de partida.
4. Servidor local: apague a pasta `.wrangler` da sua pasta (banco novo, com o acervo de exemplo), rode `npx astro preferences disable devToolbar`, suba `npm run dev -- --port 4333` e, com o servidor no ar, `node scripts/enviar-fotos-de-exemplo.mjs http://localhost:4333`. A troca de pessoa é pelo "Ver como" do topo ou por `http://localhost:4333/como/<id>`. O "Ver como" aceita só `gui`, `giovanna` e `lucas-magno` (administradores) e `elizete` (sem administração); o Lucas Magno cobre a família Bracarense.

## O que você não faz

- Nada na `main`, na `homologa` ou na produção: nem push, nem merge, nem `wrangler` com `--remote`, nem abrir `memorias.bayara.com.br` ou a homologação.
- **Decisão de interface ou layout novo não é sua.** Se um achado pede mudar a aparência, o texto, a ordem das peças, uma tela ou uma regra de quem vê o quê, você para nesse ponto e descreve no relatório, com o que viu, onde e a captura. Não proponha desenho.
- Não corrija nada em `src/`. Este QA só relata: cada achado com a reprodução (a pessoa, a largura, o endereço, o que fez, o que viu, o que a regra diz, com o arquivo e a linha da regra).
- Não relate como defeito o que já está em "Decidido, a construir" ou "Em aberto", em `docs/decisoes.md`, nem os quatro achados do relatório anterior.
- O que é gosto ou aparência e não fere uma regra escrita vai para a seção "Para o Gui decidir", sem proposta.

## Os itens

Este QA compara com regra escrita e não julga gosto. Para cada item, responda "certo", "defeito" ou "não deu para conferir", com a regra (arquivo e linha) e a captura.

### 1. A TV nas oito janelas

Rode `npm run tv -- http://localhost:4333` com as oito janelas do script (leva uns 40 minutos; deixe rodando enquanto faz o item 2 numa segunda aba, sem gravar nada no banco). Para cada falha listada no fim, diga se é do site ou do teste, com a memória e a janela. Depois, abra à mão o modo TV em 1920 × 1080 e em 844 × 390 e confira a barra, as teclas e "Ler tudo" contra `docs/regras/explorar.md`, "Modo TV".

### 2. As capturas nas três larguras

Tire as capturas de todas as telas com `CAPTURAS_BASE=http://localhost:4333 npm run capturas -- tirar /tmp/capturas-1-0-2` (fora do repositório; cada grupo leva uns 15 minutos; use `CAPTURAS_SO` para tirar em partes). Confira cada tela em 390, 1280 e 1920 px contra:

1. **O que mudou na 1.0.2** (`docs/changelog.md`): a barra de ações em toda tela da lista de `docs/regras/formularios.md`, "A barra de ações"; as confirmações de excluir com "Voltar"; o Sobre (o cartão e a `/sobre` com as abas Memórias e Verso, o link "Ver o que mudou em cada versão", o "Fechar" do tamanho dos outros botões em 1920 px); as artes do Ipê no selo do rodapé, no Sobre e no cartão do retrato, sem o círculo atrás; a linha do tempo única em capítulo, laço, pessoa e tema; o menu do computador no trilho, com o M separado (1280 e 1920 px).
2. **Celular primeiro, desktop de destaque** (`CLAUDE.md`, "Visual"): nenhuma tela com rolagem lateral, texto cortado, botão fora da tela ou peça por cima de outra em nenhuma das três larguras; a tela grande tem composição própria onde `docs/visual.md` desenha uma.
3. **Gestalt** (`docs/visual.md`, "Gestalt em toda tela"): rode `npm run gestalt -- http://localhost:4333`, e olhe também o que ele deixa de fora pela regra.
4. **O que `docs/visual.md` lista em "O que falta"**: diga, para cada linha, se a tela ainda está como a linha descreve. As da fase 5 pedem o celular de verdade: só marque "não deu para conferir".
5. **Movimento reduzido**: as capturas já saem com ele; confira à mão, sem ele, que nada salta de lugar quando a página termina de carregar nas telas do item 1.

Relate em "Para o Gui decidir" o que não fere regra escrita e parece estranho, com a captura, sem proposta.

## Relatório

Escreva em `docs/historico/qa/2026-12-10-qa-codex-visual-tv.md`, no formato de `docs/qa.md` ("Relatório no fim"): o que foi conferido, o que foi encontrado, o que ficou para decidir, o que não deu para conferir e por quê. Junte uma tabela com cada achado e o peso que você daria pela regra do `CLAUDE.md` ("A gestão dos achados": ação imediata, trava o que vem depois, espera), com o porquê em uma linha; o coordenador confere esse peso. As capturas que provam um achado vão em `docs/historico/qa/capturas-2026-12-10-visual-tv/`, só do acervo de exemplo, em PNG, no máximo umas 30, com nome que diga o item e a largura. No fim, a tabela "O quê | Onde ver" do `CLAUDE.md`, com endereços `http://localhost:4333/...` e o caminho para chegar.

Faça push da `qa-2026-12-10-visual-tv` e abra um PR para a `homologa` com o relatório no corpo, sem merge.

Escreva tudo em português, sem travessão e sem a construção "não é x, é y". Termine o corpo do PR com:

```
---
_QA de outra família (Codex), pedido pelo coordenador do Memórias_
```
