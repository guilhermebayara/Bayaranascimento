# Listas com “Como ver e filtrar”, Explorar e pessoa na tela grande (MEM-51)

Construído na branch `tst-linha-c` (4/12/2026). As regras em vigor estão em `docs/regras/explorar.md`, `docs/regras/capitulos.md`, `docs/regras/pessoa.md` e `docs/visual.md`.

Brief da sessão MEM-51 ([GUI-246](https://linear.app/gui-bayara/issue/GUI-246/mem-51-listas-com-como-ver-e-filtrar-explorar-e-pessoa-na-tela-grande)). Continua a MEM-50 ([`historico/briefs/navegacao.md`](navegacao.md)): o cartão “Como ver e filtrar” do Explorar no celular passa a valer em toda lista, o Explorar ganha o desenho da B4 na tela grande e a página da pessoa sai do cartão de dados. O Gui aprovou a linha C inteira (4/12), e a sessão constrói sem parada.

Canvas do conceito: https://claude.ai/artifact/CMVNstJMjbDXYW9U9tGZCm, linha C (quadros “C · Capítulo no celular”, “C · Como ver, dentro de capítulo, tema e pessoa”, “C · Pessoa no celular, dados sem cartão”, “C · Memórias no computador (B4 na tela grande)”, “C · Capítulo e tema no computador” e “C · Pessoa no computador, coluna presa”). B3 e B4 são a base. O canvas é um esboço: a construção usa as peças e os tokens do sistema e não copia o código dele.

## O conceito (Gui, 4/12)

O público é a família, com gente pouco acostumada a sites e muita gente de óculos. Nada precisa ser aprendido, e a mesma coisa tem a mesma peça e o mesmo comportamento em todo lugar.

### 1. Listas dentro de outras páginas

Vale para o capítulo, a época, o tema e “Sua vida em memórias” da pessoa.

- No celular, as linhas de texto de “Forma de ver” saem (Linha do tempo, Mural de fotos, Lista, Passar no modo TV). No lugar entra o mesmo botão “Como ver e filtrar” do Explorar, com o mesmo cartão que nasce da barra.
- O cartão mostra só o que serve para a lista: as formas de ver dela, a ordem e “Passar no modo TV” numa linha no fim. Não leva “De qual família” nem “Capítulos”.
- No computador, a lista sai da coluna estreita e ocupa a largura toda abaixo do cabeçalho, com uma fileira de controles igual à do Explorar, sem as famílias.
- “Quem aparece” e “Aconteceu neste período” encontram lugar no cabeçalho ou como link.

### 2. Explorar no computador (62rem ou mais)

- Título “Memórias” simples, com a contagem ao lado.
- Uma fileira só de controles: a forma de ver num segmento (Linha do tempo, Mural de fotos, Lista, Capítulos), as famílias em pílulas e, à direita, a ordem e o modo TV.
- As décadas ficam paradas embaixo, como no celular.
- Saem o título grande com o nome da família, as abas, as pílulas soltas e “Filtros”. O que mora hoje em “Filtros” e em “Me mostre uma memória” encontra lugar na fileira ou no cartão.
- No celular continua o botão “Como ver e filtrar”.

### 3. Capítulos vira uma forma de ver dentro do cartão

A fileira antiga de abas no alto de `/capitulos` no celular (cortada na borda) some. Capítulos fica só no cartão e no segmento do computador, e o endereço `/capitulos` continua funcionando.

### 4. Página da pessoa

- No celular, os dados saem do cartão que fecha com ×. Nasceu, família e “na árvore” ficam numa faixa entre fios, logo abaixo do nome e da frase. Os números (memórias, relatos, áudios) ficam numa linha, e as ações embaixo.
- No computador, retrato e dados numa coluna à esquerda, presa ao rolar, com “Nas suas palavras” e “Sua vida em memórias” ao lado.
- Continua um elemento proeminente na cor da família da pessoa, visível e forte no celular e no computador (Gui, 4/12). A sessão decide a forma.
- A coluna presa respeita “Cuidados que custaram tempo”: no celular nada fica preso, e `sticky` só dentro de `(hover: hover) and (pointer: fine)`.

### Defeitos a corrigir junto

- Tema a 1280 px: o título parte no meio da palavra (“Casament os”). Título nunca parte no meio da palavra, em nenhuma largura; se precisar, encolhe como o nome da conta.
- Pessoa a 1280 px: os números do cartão “Dados” encostam em “Na árvore”.
- A fileira antiga de abas em `/capitulos` no celular (item 3).

### Leveza

Nenhuma leitura nova no banco por página e nenhum script grande. Não se mexe em quem vê o quê, nas rotas que gravam nem no banco. A Administração fica fora.

## Decisões da sessão

1. **Uma peça só para o botão, o cartão e a fileira:** `comoVerHtml`, em `src/lib/explorar-html.ts`, onde já morava o cartão da MEM-50. A função recebe as formas da lista, as ordens, as famílias (só no Explorar) e as linhas do fim, e devolve três partes que andam juntas: o botão “Como ver e filtrar” com o resumo, o `<template data-como-ver>` que o cartão copia a cada troca e a fileira do computador. O Explorar e `/capitulos` chamam a função direto; o capítulo (e a época), o tema e a pessoa chamam `controlesDaListaHtml`, no mesmo arquivo, que monta as linhas do fim das listas (a ordem e “Passar no modo TV”) e chama `comoVerHtml`. Cada página põe o mesmo `CartaoDaNavegacao id="como-ver"` com a barra na base. O cartão continua sendo o da MEM-50, com o mesmo script (`ligarComoVer`, dentro de `ligarTroca`), que passa a achar o modelo também fora da região, para servir a `/capitulos`.

2. **A fileira do computador:** o segmento das formas à esquerda (as opções juntas num trilho de papel, a marcada em pastel com o contorno de tinta, como a forma marcada no cartão), as famílias em pílulas depois de um fio (só no Explorar) e, à direita, a ordem no seletor do sistema (`details.ordenar`, o de hoje) e “Modo TV”. Sem script, a fileira aparece em toda largura e cada opção é um link: no celular, ela dá lugar ao botão só quando o script liga (`html.com-troca`), como já é no Explorar.

3. **“Filtros” no computador vira “Filtrar”, na fileira, o último à direita, depois da ordem e do modo TV.** É o mesmo painel de hoje (`details.filtros`), que abre por cima da página, logo abaixo da fileira. Os filtros ligados continuam como pílulas com o × logo abaixo da fileira, porque são o resumo do que está valendo. Motivo: filtrar e ordenar mexem na mesma lista e ficam juntos; no fim da fileira, “Filtrar” não muda de lugar quando a conta de ligados aparece, e o painel por cima não empurra a lista.

4. **“Me mostre uma memória” no computador fica na linha do título, à direita da contagem.** Ela escolhe uma memória do acervo inteiro e sai da lista, então não é uma forma de ver nem um filtro. Na linha do título ela fica à vista sem disputar a fileira. Com as quatro opções de família do acervo, a fileira ainda passa de uma linha a 1280 px: ela quebra, e a ordem, o modo TV e “Filtrar” descem juntos para a direita da linha de baixo. No cartão do celular ela continua como linha no fim, como na MEM-50.

5. **A ordem nas listas de dentro:** “Mais recentes primeiro” e “Mais antigas primeiro”, as duas ordens do tempo, valem nas formas de ver do capítulo (inclusive nos marcos), do tema e da pessoa (inclusive “Pela idade”). O padrão continua o de hoje, das mais recentes para as mais antigas (Gui, 17/11), e a escolha vai no endereço (`ordem=antigas`), como no Explorar. “Entraram por último” e “Mais contadas” ficam só no Explorar, que é onde a família procura no acervo inteiro. A ordem é a mesma lista lida ao contrário: nenhuma leitura nova.

6. **Na pessoa, “Pela idade” é uma forma de ver, ao lado da linha do tempo e do mural.** O canvas põe “Pela idade” no segmento do computador e, numa nota do cartão, na ordem. A sessão segue o segmento nos dois tamanhos: “Pela idade” agrupa as memórias de dez em dez anos da vida, que é um jeito de ver, e a ordem (recentes ou antigas) vale também para ela. Assim a mesma coisa mora no mesmo lugar no celular e no computador. O endereço de hoje continua (`ver=linha`, `ver=mural`; pela idade, sem `ver`).

7. **Capítulo e época, cabeçalho e lista.** O cabeçalho é o alto da página, na largura toda: à esquerda, o selo, o título, o período, a abertura, as notas (“Aconteceu durante”, “Temas”) e as ações; à direita, no computador, “Capítulos dentro deste” e “Aconteceu neste período” como índices curtos. No celular os dois índices vêm logo depois das ações. Abaixo do cabeçalho, as memórias na largura toda, com a fileira. A capa deixa de ficar presa e de rolar por dentro, porque a lista já não divide a tela com ela.
   - **“Aconteceu neste período” fica no cabeçalho:** é curto (os capítulos que cruzam o período) e diz onde a época está na história da família, que é a pergunta do cabeçalho.
   - **“Quem aparece” vira link no cabeçalho, ao lado de “Editar”,** que desce até a parte “Quem aparece”, agora no fim da página, depois das memórias. A lista de rostos cresce com o capítulo e, no alto, empurraria as memórias para baixo da dobra; no fim, ela continua a um toque, sem script.

8. **Tema, o mesmo desenho do capítulo:** no cabeçalho, “Tema”, o título e o link para todos os capítulos e temas; à direita, no computador, os capítulos que usam o tema, como índice. Embaixo, as memórias na largura toda, com a fileira.

9. **Título nunca parte no meio da palavra.** Os títulos grandes do capítulo, do tema e da pessoa não quebram palavra (`overflow-wrap: normal`, `hyphens: manual`) e, como o nome em “Sua conta”, encolhem para a maior palavra caber na largura (`--letras`, com a medida da serifa de capa). Um teste confere a regra nas três páginas.

10. **Pessoa no celular:** no alto, a capa na cor da família, com o retrato e, ao lado, o selo, o parentesco e o nome. Depois a frase, a faixa entre fios (Nasceu; Família, com a pílula; Na árvore, com os rostos e a conta, levando a “Família e laços”; e “No seu círculo”, só seu, quando há), os números numa linha (cada um levando à parte dele) e as ações (“Nova memória com…”, “Editar página e laços”, “Ver na árvore”, “Ver o laço de vocês”, “Ver seu círculo”, “Ver o histórico da página”, “Sua conta”, “Como você chama”). A sanfona sai: a família de perto, que ela mostrava, está inteira em “Família e laços”, no fim da página, e o resto virou faixa e ações.

11. **Pessoa no computador:** duas colunas. A da esquerda (quatro das doze colunas) traz a capa na cor da família, o nome, a faixa, os números e as ações, e fica presa ao rolar só com mouse (`sticky` dentro de `(hover: hover) and (pointer: fine)`), com a altura da janela como teto e rolagem por dentro, como o quadro de hoje. A da direita traz a frase, “Nas suas palavras” e “Sua vida em memórias”, com a fileira. “Família e laços” continua no fim, na largura toda. No HTML, a frase vem depois da coluna; no celular a coluna se desfaz (`display: contents`) e a frase sobe para logo abaixo do nome. A frase não tem nada que receba foco, então a ordem do teclado é a mesma da tela.

12. **O elemento na cor da família é a capa:** um bloco cheio no pastel da família, com uma faixa no vivo dela em cima, atrás do retrato e do nome. No celular, ele abre a página, de margem a margem do miolo, com o retrato à esquerda e o nome ao lado; no computador, é o alto da coluna presa e acompanha a rolagem. É o mesmo bloco pastel de hoje, que cresce de fundo do retrato para fundo do nome também, e ganha o vivo para ficar forte.

13. **`/capitulos`:** a fila de abas do alto sai. No celular, o botão “Como ver e filtrar”, com “Capítulos” no resumo, abre o mesmo cartão, só com as quatro formas (as outras três levam ao Explorar); no computador, o segmento da fileira, com “Capítulos” marcada. Ordem e famílias não entram, porque o sumário não tem uma nem outra.

14. **O que fica da fila de decisões.** O item “Espaço igual entre os itens dos controles ‘Forma de ver’ e ‘Mural’”, parado em `docs/decisoes.md`, perde a parte da “Forma de ver” e a P2 de 20/11 (“Lista” descendo de linha no tema e no capítulo): os controles saem. Fica parado só o que é do controle “Mural” (“Quais fotos” e o tamanho). O item grande “Uma linha do tempo só” não é construído aqui: os marcos do capítulo continuam, com a ordem nova.

**Correções do Gui antes do merge (4/12).** A decisão 4 aceitava a fileira em duas linhas a 1280 px; o Gui pediu uma linha só, e as famílias viraram uma pílula com a escolhida, que abre “De qual família” no seletor da ordem. A decisão 13 mudou: `/capitulos` ganhou o alto do Explorar, e o cabeçalho próprio saiu. O registro está em [`decisoes-depois-de-2026-11-17.md`](../decisoes-depois-de-2026-11-17.md), “MEM-51”.
