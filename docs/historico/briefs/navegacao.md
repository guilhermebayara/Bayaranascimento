# Navegação nova e formulários iguais (MEM-50)

Brief da sessão MEM-50 ([GUI-235](https://linear.app/gui-bayara/issue/GUI-235/mem-50-navegacao-barra-flutuante-familia-sino-e-rodape)). Junta quatro itens que estavam em "Decidido, a construir": o menu com nomes que dizem o que há dentro, o rodapé com um acesso rápido ao painel pessoal, as notificações na navegação do alto e a navegação do celular com cara de aplicativo. Junta também o pedido do Gui de 3/12 de equalizar os formulários. O conceito foi aprovado pelo Gui (3/12), e a sessão constrói sem parada.

Canvas do conceito: https://claude.ai/artifact/CMVNstJMjbDXYW9U9tGZCm. A proposta escolhida é a linha B3 (quadros "B3 · Início", "B3 · Memórias, linha do tempo", "B3 · Memórias, capítulos", "B3 · Família nasce da barra" e "B3 · Você nasce do retrato"). As linhas A, B e B2 são o caminho até lá. O canvas é um esboço feito no chat, com cores e fontes copiadas do site: a construção usa as peças e os tokens do sistema e não copia o código dele.

## O conceito escolhido (Gui, 3/12)

O público é a família, com gente que tem pouca familiaridade com sites e muita gente de óculos. A regra que guia tudo: nada precisa ser aprendido para ser usado. Todo botão de navegação tem ícone e palavra juntos, e todo item de cartão diz em uma linha o que há dentro.

### Celular (até a largura em que o topo do computador couber)

- **A barra flutuante embaixo,** em papel opaco (o branco do bilhete, o fio e a sombra do bilhete). Ela não encosta nas bordas da tela: uns 12 px dos lados e uns 22 px acima do fim, somados à área segura do aparelho. A hipótese é que, sem encostar na borda, ela não provoca a banda sólida do Safari.
- **Os cinco itens, nesta ordem:** Início · Memórias · Contar · Procurar · Família.
  - "Memórias" leva a `/explorar`, e o endereço não muda.
  - "Contar" é o antigo "Nova memória", em destaque escuro.
  - "Procurar" abre a folha da busca que já existe.
  - "Família" abre o cartão Família.
- **O marcador do item ativo** é bem visível (Gui: "a maioria usa óculos"; no conceito ficou levinho demais): contraste forte, uma pílula cheia atrás do ícone e a palavra em peso maior. Não depende só da cor e tem pelo menos 3:1 contra a barra. Nenhum texto encosta nas bordas da pílula nem da barra.
- **O cartão Família nasce da barra:** a barra cresce para cima e vira um cartão, que continua flutuando, com as mesmas margens e os cantos arredondados, e a própria barra fica na base dele, com Família marcada. Os itens, nesta ordem:
  - "Árvore da família": quem é filho, neto e primo de quem.
  - "Pessoas": cada pessoa com a página e as memórias dela.
  - "Seu círculo social": as pessoas mais perto de você, em volta do seu retrato. É o antigo "Seu círculo", que sai do menu da conta.
- **No alto:** o monograma e o nome à esquerda. À direita, o sino dos avisos com o número e o retrato. Não há mais o "Menu" em sanfona nem o "Nova memória" no alto.
- **O sino** é um lugar só para os avisos: os seis tipos que hoje ficam em Sua conta (marcaram você, relato novo, sugestão, resposta à sugestão, pedido para liberar relato, mensagem) e, para quem administra, as pendências da administração. O número no retrato sai e vai para o sino. Os rascunhos ficam no rodapé, e os aniversários continuam no Início. O sino abre como cartão, pela mesma lógica dos outros.
- **O cartão Você** nasce do retrato e desce do alto. Os itens: "Sua página"; "Seus rascunhos e dados" (Sua conta); "Cuidar do acervo", só para quem administra, com as pendências ao lado (a página de hoje continua; repensar a Administração é outra sessão); "Sair".
- **Capítulos mora dentro de Memórias.** Some como item do menu, e `/capitulos` continua existindo. O Gui deixou com a sessão decidir como juntar as formas de ver e os capítulos (decisão abaixo). As regras de "Movimento que mostra o que mudou" do Explorar continuam valendo.
- **Os cartões** (Família, Você, sino) seguem o modelo da folha da busca: `<dialog>` do navegador, sem nada preso na borda, a página embaixo sem rolar, o fechar à vista e o Esc, o voltar do navegador fechando o cartão e o foco voltando a quem abriu. O cartão cresce a partir de onde nasceu, e com movimento reduzido aparece pronto. Nenhum gesto novo de arrastar: o voltar é o do aparelho.

### O rodapé, em todo aparelho

Um mini painel "Para você continuar", com o que é da pessoa agora: o rascunho aberto, quando há um; os avisos, quando há; "Sua página" e "Contar uma memória". Embaixo, a assinatura continua. A lista de seções e o "Voltar ao alto" saem, porque a barra resolve. No celular, o rodapé deixa espaço para a barra flutuante. Sem script, tudo continua funcionando.

### Computador e TV (até 1920 px)

Sem barra embaixo. O topo traz Início, Memórias e Família (Família abre o mesmo cartão, que desce do item), a pílula "Procurar", o botão "Contar uma memória", o sino e o retrato com o cartão Você. Composição própria, pensada para a TV.

### A regra que muda

Hoje `docs/visual.md` e um teste recusam `position: fixed` e `sticky` no toque, fora do modelo `pino-novo`. A barra flutuante é a exceção decidida pelo Gui, com a hipótese de que só a peça encostada na borda faz o Safari desenhar a banda. A exceção entra na regra e no teste do jeito mais estreito possível: só a barra, só sem encostar na borda, com o motivo. A conferência final é do Gui no iPhone.

### Leveza

Nada de script grande para a barra, nem leitura a mais no banco por página. O número do sino reaproveita a contagem que o topo já faz. Leitura nova é medida e dita no relatório. Não se mexe em quem vê o quê, nas rotas que gravam nem no banco.

## Decisões da sessão

1. **Onde a barra aparece.** Abaixo de 62rem, a largura em que o topo do computador passa a caber com os seis controles (Início, Memórias, Família, Procurar, Contar uma memória, sino e retrato). A troca é pela largura, como o resto do site, e não pelo tipo de ponteiro: um tablet deitado com 62rem ou mais tem o topo do computador. A barra existe só no esqueleto; o modo TV e as telas de formulário não a mostram.

2. **Capítulos dentro de Memórias: uma quarta aba, "Capítulos", na mesma fila das formas de ver** ("Linha do tempo", "Mural de fotos", "Lista", "Capítulos"). No Explorar ela é a última aba da fila; em `/capitulos`, a mesma fila aparece no alto da página, com "Capítulos" marcada e as outras três levando de volta ao Explorar. O motivo, pela regra de nada para aprender: a família já conhece aquela fila como "o jeito de ver as memórias", e os capítulos são mais um jeito de ver as mesmas memórias, agrupadas. Uma troca de dois lados no alto (como no canvas) criaria um segundo controle acima do que já existe, com duas perguntas parecidas ("como ver" e "o quê ver") em dois lugares; um cartão que nasce da barra esconderia os capítulos atrás de um toque a mais. A troca no lugar (o movimento que mostra o que mudou) continua valendo entre as três primeiras abas; "Capítulos" é uma página própria, e ir até ela é navegação comum. Na barra, "Memórias" fica marcada no Explorar, em `/capitulos`, no capítulo, no tema e na memória.

3. **Sem script, cada cartão é um link para uma página com o mesmo conteúdo:**
   - Família leva a `/familia`, uma página curta com os três itens do cartão (não lê nada além do que o esqueleto já lê);
   - o retrato leva a `/conta`, que ganha "Sair" no alto, onde há login (hoje "Sair" só mora no menu do retrato);
   - o sino leva a `/avisos`, a página dos avisos (a lista, o pedido para liberar com a resposta e o histórico), que sai de Sua conta.
   Com script, o link abre o cartão por cima da página, como a lupa abre a folha da busca.

4. **Os avisos saem do Início e de Sua conta e vão para o sino.** O cartão do sino mostra a mesma lista de hoje, com o pedido para liberar e a resposta no lugar, e o link para o histórico (`/avisos`). Para quem administra, embaixo, "Cuidar do acervo" com as pendências. O pedido para liberar continua na lista até ser respondido; ele só muda de lugar. O esqueleto já lia a lista inteira dos avisos para contar (`contarAvisosPendentes` chamava `listarAvisos`): agora lê a mesma lista uma vez e usa para o número, o cartão e o rodapé, sem leitura nova. A única leitura que pode somar é a do começo do relato do pedido para liberar (`pedidosDosRelatos`), e só para quem tem um pedido aberto, que é raro.

5. **O rascunho no rodapé aparece onde a página já leu os rascunhos** (o Início e Sua conta). Ler o rascunho em toda página custaria uma passada pela tabela inteira das memórias a cada página aberta, porque o banco não tem índice por quem criou (e índice novo é mudança no banco, fora desta sessão). Nas outras páginas, o rodapé traz os avisos, "Sua página" e "Contar uma memória". A conta e a alternativa estão no relatório, para o Gui decidir.

6. **O número do sino** diz os avisos e, para quem administra, soma as pendências, como o retrato fazia ("9+" a partir de dez). O nome do sino para o leitor de tela diz os dois ("Avisos, 2 novos, 1 pendência da administração"; sem nada, "Avisos, nenhum novo").

7. **A barra e o topo são `nav` com nome:** "Navegação principal" na barra e no topo do computador (só um deles aparece por largura). O item ativo tem `aria-current="page"`. Família, o sino e o retrato são links com `aria-haspopup="dialog"` quando o script liga o cartão.

8. **O cartão Família no computador** desce do item "Família" do topo, alinhado a ele, com a largura de um cartão (24rem). O sino e o Você descem do canto direito, embaixo do sino e do retrato.

9. **As telas de mapa** (a árvore e o círculo) ocupam a janela abaixo do topo; no celular, o mapa termina acima da barra, para a barra não cobrir o painel e os controles do mapa. O desenho do mapa não muda.

10. **Uma peça só para as duas barras.** A barra de navegação e a barra de ações dos formulários (parte 2) são a mesma peça, `.barra` (`src/components/visual/Barra.astro`), com o mesmo papel, as mesmas margens e a mesma sombra.

## Acréscimo: Memórias no celular (Gui, 3/12, 19h20)

O conceito B4 do Gui (quadros "B4 · Memórias no celular" e "B4 · Como ver e filtrar"): no celular, o alto do Explorar é só “Memórias” com a conta colada, e os controles viram um botão só, “Como ver e filtrar”, que abre um cartão nascido da barra. A regra ficou em `docs/regras/explorar.md`; o Gui liberou rever o visual de um elemento do conceito quando preciso (o botão e o cartão falam a língua da barra). No fim, o levantamento do celular e do computador, com as capturas em `docs/visual/levantamento-celular/`.

## Parte 2: formulários iguais (Gui, 3/12)

O "Editar memória" (MEM-43) é a referência. O mesmo campo fica igual em todo lugar, com a mesma peça, o mesmo nome, o mesmo lugar e o mesmo comportamento. Os formulários com etapas continuam com etapas. Vale para memória nova e rascunho, editar memória, relato, capítulo (novo e editar), pessoa nova, ficha, editar página e laços, e os da Administração no que couber.

1. **Barra de ações fixa, padrão de todo formulário.** Na tela de formulário (`Pagina.astro`), em todo aparelho, a barra de navegação some. No lugar dela fica a mesma peça da barra, com "Voltar" e a ação principal da etapa ou da tela ("Continuar", "Salvar", "Publicar"), e a linha de estado colada nela. O campo com foco nunca fica atrás da barra (`scroll-padding-bottom`), e sem script as ações continuam no fim do formulário.
2. **O bloco na cor do tipo de momento,** a mesma peça do "Editar memória" (`.editar__abertura`), onde o título e o tipo aparecem.
3. **Mesma peça para a mesma coisa,** com o inventário abaixo.
4. **Dois caminhos para a mesma coisa:** listados no relatório; juntos numa só quando isso não muda regra, rota que grava nem quem vê o quê.

### Inventário (3/12)

| Coisa | Antes | Agora |
| --- | --- | --- |
| Onde ficam as ações | No fim do formulário; em "Editar memória", presas embaixo só com o mouse | A barra de ações (`BarraDeAcoes.astro`), presa embaixo em todo aparelho, nos formulários listados em `testes/formularios-iguais.test.ts` |
| A ordem das ações | Variava: a principal primeiro em "Acrescentar fotos" e no recado, "Voltar" primeiro nas etapas | "Voltar" à esquerda, a principal à direita, cheia |
| O nome da saída | "Voltar", "Voltar para a memória", "Voltar para o capítulo", "Voltar para a Administração" e "Cancelar" | "Voltar", em toda barra |
| A linha de estado | No alto, com a frase, na memória nova; embaixo das ações em "Editar memória" e no capítulo | Colada em cima da barra |
| O título e o tipo | Bloco na cor do tipo só em "Editar memória" | Também na memória nova e no rascunho, com a cor acompanhando o tipo escolhido |
| A lista de fotos | Três desenhos: a fila de "Editar memória", a lista da memória nova e a de "Acrescentar fotos" | A fila de "Editar memória" nos três; mudar a ordem (Subir, Descer, a alça) continua só em "Editar memória" |
| O verbo da foto | "Tirar foto" em "Editar memória"; "Remover foto" na memória nova e em "Acrescentar fotos" | "Tirar foto" na foto da memória. O retrato da pessoa continua "Remover foto" (resposta do Gui à P118) |

Ficaram fora da barra, de propósito: as edições no lugar de "Editar página e laços" (cada laço abre o próprio "Editar", com "Salvar" e "Cancelar", e uma barra presa por laço confundiria), a ficha da pessoa dentro de "Editar página e laços" (um cartão que abre e fecha entre outros), as páginas de confirmação de excluir ("Excluir" e "Cancelar"), o relato (a janela da conversa tem a caixa de mensagem e a linha de estado dela) e as telas da Administração que são listas ou relatórios, sem um "Salvar" da tela (cópias das fotos, duplicados, espelho, exclusões, fotos soltas, transcrição, tipos).
