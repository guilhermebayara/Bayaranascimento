# Uma linha do tempo só, a do Explorar

Brief escrito em 8/12/2026, a partir da fila ("Decidido, a construir"), de `docs/regras/capitulos.md`, `docs/regras/pessoa.md`, `docs/regras/integrantes.md`, `docs/visual.md` ("A linha do tempo") e do código na `homologa`. Construção autorizada pelo Gui em 8/12 ("Escrever o brief e construir"), com parada para ele aprovar este brief antes de construir (regra do CLAUDE.md para item grande sem brief). Não precisa de conceito novo dos chats: o desenho é o que já existe no Explorar.

## A decisão (Gui, 19/11/2026)

Uma linha do tempo só, a do Explorar, que se ajusta à largura disponível. Vale para a página da pessoa, a do tema, a do capítulo e a do laço. Os marcos numerados saem do capítulo e do laço, e a versão simples da coluna também sai.

## Onde estamos

| Página | Hoje | Falta |
|---|---|---|
| Explorar | A linha completa (`linhaHtml`, em `src/lib/explorar-html.ts`): ano grande, faixa de décadas, trilhos e épocas, polaroids | Nada |
| Tema (`temas/[id].astro`) | A linha do Explorar, na largura toda, sem trilhos (linha C, MEM-51) | Conferir se já é a completa |
| Pessoa (`pessoas/[id]/index.astro`) | Pela idade é o padrão; a linha do tempo é opção e vem "mais simples, sem o ano parado" | A linha completa, sem a versão simples |
| Capítulo e época (`capitulos/[id]/index.astro`) | Os marcos numerados são o padrão (`forma === 'marcos'`); mural e lista são opção | Trocar os marcos pela linha do Explorar |
| Laço (`lacos/[a]/[b].astro`) | Os marcos numerados (`<ol class="marcos">`), sem forma de ver | Trocar pela linha do Explorar |

## O que muda

1. **Capítulo e época:** a forma "marcos" vira "linha do tempo" (`FORMAS_DO_CAPITULO`, `lerFormaDoCapitulo` e `enderecoDoCapitulo`, em `src/lib/capitulos.ts`). O endereço antigo `?ver=marcos` continua valendo e cai na linha do tempo, para o que a família já guardou. A página usa `explorar/Linha.astro` com as memórias que `memoriasDoCapitulo` já devolve (a mesma regra de quem vê o quê). O número do marco e o texto "uma por uma, numeradas" saem; a ordem (`ordem=antigas`), o mural, a lista e o modo TV ficam como estão.
2. **Laço:** as memórias dos dois passam a ser a mesma linha, com os mesmos controles da pessoa (linha, mural, lista, ordem). O filtro `pessoas` do Explorar ("pessoas juntas: a memória precisa ter todas", `src/lib/explorar.ts`) já é a regra do laço, então o modo TV do laço pode abrir em `/explorar?pessoa=a&pessoa=b&ver=tv`.
3. **Pessoa:** a linha do tempo deixa de ser a versão simples. Ganha o ano parado no alto e a faixa de décadas quando a largura permite; "Pela idade" continua sendo o padrão (decisão de 18/11).
4. **Tema:** conferir e corrigir o que faltar para ser a mesma linha.
5. **O que sai do código:** `.marcos` e `.marco*` (`src/visual/telas/capitulo.css`), `memoriasDosMarcos` e o texto de "marcos" nas regras e nos testes. Regra nova entra em `docs/regras/capitulos.md`, `pessoa.md` e `integrantes.md`, e o histórico guarda o porquê.

## O que não muda

- Quem vê o quê. Nenhuma consulta nova: a página continua lendo as memórias pelas funções de hoje (`memoriasDoCapitulo`, `listarMemorias`) e só muda o desenho. Por isso não há revisão de outra família, mas o teste de permissão da página do capítulo e do laço continua valendo, e `testes/pedido-recusado.test.ts` não é tocado (nenhuma rota que grava muda).
- A árvore, o Explorar e a ordem das memórias (`maisRecentesPrimeiro`).
- Desempenho: a linha completa vem da lista leve em partes (D2). Capítulo e laço com muita memória precisam usar o mesmo caminho, e a conferência de consultas (`scripts/desempenho/conferir-consultas.mjs`) roda antes e depois.

## Perguntas ao Gui

1. **Trilhos e épocas na página do capítulo.** (a) Sem trilhos e sem época, como o tema (recomendada: o cabeçalho do capítulo já traz o título, o período e a cor, e o trilho de um capítulo só repetiria isso). (b) Com o trilho do próprio capítulo e o chão da época, como no Explorar.
2. **A numeração dos marcos.** (a) Some de vez (recomendada, é o que a decisão de 19/11 diz). (b) Fica como pequeno número "memória 12 de 40" na ficha, só no capítulo e no laço.
3. **A pessoa em "Pela idade".** (a) Continua o padrão; a linha completa é a opção (recomendada). (b) A linha completa vira o padrão.

## Peso e modelo

- Interface e várias telas: Opus, esforço médio. Sem mudança de permissão, de banco ou de rota que grava.
- Ordem: capítulo e época, laço, pessoa, tema. Um PR só, com a tabela "O quê | Onde ver" (capítulo com muitas memórias, época, laço com poucas memórias e laço sem nenhuma, pessoa em 390, 1280 e 1920 px).

## Conferência de pronto

- 390, 1280 e 1920 px, por teclado, com movimento reduzido e sem script (a linha continua inteira, como no Explorar).
- `npm run gestalt`, `npm test`, `npm run build`, os testes de navegador de capítulo, laço e pessoa e `npm run capturas -- comparar` das telas mexidas.
- `testes/sistema.test.ts` e `testes/visual.test.ts` sem valor solto; testes dos marcos trocados pelos da linha.
- O endereço `?ver=marcos` do capítulo leva à linha, e `#marcos` ainda rola até a lista.

## Risco

É a mudança que mais telas toca antes do dia 25. O que a faz segura: o desenho não é novo, e sai tudo no mesmo PR para a `homologa`, com o Gui olhando as quatro telas na prévia antes da rodada para a `main`. Se a prévia mostrar defeito que não fecha em poucos dias, o plano de recuo é não subir o PR para a `main`; a `homologa` pode ficar à frente da produção sem custo.
