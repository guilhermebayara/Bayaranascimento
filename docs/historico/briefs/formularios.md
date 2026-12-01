# Formulários: gravar a cada passo e um caminho só de gravação

> Construído: a MEM-24 (1º/12/2026) fez a memória e o relato, e a MEM-23 (1º/12/2026) fez o capítulo e a linha no cartão do laço. As regras estão em [`regras/formularios.md`](../../regras/formularios.md), [`regras/relatos.md`](../../regras/relatos.md), [`regras/capitulos.md`](../../regras/capitulos.md) e [`regras/integrantes.md`](../../regras/integrantes.md); este brief fica no histórico, com os casos de borda de "A construir, sem sessão".

O brief da parte grande das respostas do Gui à crítica dos formulários (MEM-19, 30/11/2026). Vale para duas sessões: o conceito, com duas propostas e parada ([GUI-128](https://linear.app/gui-bayara/issue/GUI-128/formularios-conceito-do-padrao-que-grava-a-cada-passo-duas-propostas)), e a construção ([GUI-129](https://linear.app/gui-bayara/issue/GUI-129/formularios-gravar-a-cada-passo-e-caminho-unico-de-gravacao-ficha-e)). Escrito para uma sessão construir sem a conversa em que as respostas foram dadas.

Leia antes: o [relatório da crítica](../../critica/2026-11-30-formularios.md), inteiro, com o [esboço](../../critica/2026-11-30-formularios/padrao-de-acoes.html) aberto no navegador; a [auditoria de simplificação](../../auditoria/2026-11-29-simplificacao.md) (MEM-18), seções 1 a 5; e as regras de [`formularios.md`](../../regras/formularios.md), [`relatos.md`](../../regras/relatos.md), [`capitulos.md`](../../regras/capitulos.md), [`integrantes.md`](../../regras/integrantes.md) e [`permissoes.md`](../../regras/permissoes.md).

## O padrão escolhido

As doze respostas foram a opção A, a recomendada. O padrão que a pessoa aprende uma vez:

> O que você fez já está guardado, só você vê, e um botão só decide mostrar à família.

- **Rascunho é um estado, sem botão.** Na memória nova e no relato, cada passo adiante grava: a seta redonda da janela e o "Continuar" da etapa. A tela diz o estado numa linha fixa junto das ações: "Rascunho · só você vê · guardado agora".
- **Publicar é o único gesto de decisão,** e só aparece quando há o que publicar: no relato, com a primeira mensagem; na memória, na última etapa.
- **O que não tem rascunho não finge ter.** Capítulo, pessoa e laço gravam uma vez, no botão do fim.
- **Uma ação cheia por tela,** a que termina o que a tela pede, e "Voltar" em texto, sempre do mesmo lado. No caminho (coisa nova, com etapas), a cheia é "Continuar" e, na última, o verbo do fim. Na edição (algo que já existe), a cheia é "Salvar", em toda etapa, sem "Continuar". Na conversa, a seta redonda escreve, e a linha de estado carrega "Publicar relato" enquanto é rascunho e "Ver na memória" depois.
- **Voltar anda uma etapa e não desfaz nada,** porque o passo anterior já está guardado. Sair no meio não perde: o rascunho fica em "Sua conta" e na porta de onde a pessoa veio ("Continuar meu relato", "Continuar rascunho").

## O que já está no site (MEM-21, 30/11/2026)

A parte que não muda rota, permissão nem a forma de gravar foi construída na branch `tst-formularios-pacote` e virou regra (marca "(Gui, 30/11)"): a etapa opcional com "Continuar" sempre e a linha "…, é só continuar." na pergunta (2A); "Publicar relato" só com mensagem ou com texto na caixa, colado ao recado de estado que a janela já tinha (3A); "Relato publicado." junto da voz (7A); a seta só em "Continuar" (9A); os verbos da tabela "Como se chamam" onde a troca era só de texto (10A); a trilha da pessoa nova com duas marcas (11A); "Contar mais" (12A). O registro está no [histórico](../../historico/decisoes-depois-de-2026-11-17.md#crítica-dos-formulários).

## As respostas que ficam para cá, e o porquê

Os porquês vêm do relatório; as seções citadas são dele.

- **1A. "Continuar" e a seta redonda gravam sempre; "Salvar rascunho" deixa de ser botão e vira a linha de estado.** Hoje a mesma ação muda de sentido de um formulário para o outro: o botão redondo grava na hora em "Contar como foi" e só põe na página na nova memória, onde quem grava é "Salvar rascunho"; "Continuar" leva o texto da caixa num lugar e, no outro, só anda. Na etapa do relato da nova memória há quatro ações para guardar uma frase, cada uma numa profundidade diferente, sem sinal na tela de qual é qual (2.1). A pessoa não tem como formar uma regra sobre o que já está guardado ("O que mais pesa", 1).
- **4A. Um caminho só de gravação para a ficha e a janela, com script; sem script, a tela lê tudo e pede para tentar de novo.** Se "Continuar" e a seta gravam, toda gravação da ficha e da janela passa a ser o pedido que o script já manda hoje (o JSON de `/api/memorias` e de `/api/relatos`), e o envio de formulário comum das duas deixa de existir, com os ramos que a MEM-18 mediu: 134 linhas da ficha sem script e 56 da janela sem script. O que a pessoa digitou fica porque a página não sai do lugar, e some a remontagem da página pelo servidor (o módulo formulario-devolvido.ts, que saiu na construção, e o `rewrite`). Fecha também o buraco do envio repetido: hoje os dois pedidos com script vão sem `envio`, e a resposta perdida pode duplicar mensagens ou criar a memória duas vezes (seção 5 da proposta).
- **5A. A etapa do relato fica na nova memória, com a mesma janela valendo a mesma coisa (depende da 1A).** A memória nasce com a voz de quem a registra; o que atrapalhava era o contrato da janela mudar sem aviso entre as duas telas. Com a 1A, a seta passa a significar o mesmo nas duas.
- **6A. Corrigir memória e editar capítulo: "Salvar" é o cheio, em toda etapa, sem "Continuar".** Para quem veio corrigir, o olho cai em "Continuar", que leva para longe do fim. A premissa da regra de hoje ("o botão cheio é sempre o da ponta") é que todo formulário com etapas é um caminho; na correção, as etapas são um índice, e a frase (na memória) e a trilha (no capítulo) já levam a qualquer parte (2.4). Na edição do capítulo, dois formulários que gravam em separado viram um salvar só ou duas páginas (3.2).
- **8A. Criar capítulo numa tela, com "onde se encaixa" e "quem vê" recolhidos no valor de sempre ("Solto · toda a família vê · Mudar"); na edição do capítulo reunido, as memórias antes de "Sobre o capítulo".** No uso mais comum o formulário tem um campo, e quem só quer criar passa por duas telas sem decidir nada (3.1). Depois de criar, a tarefa que falta fica embaixo de outra (3.2). O modelo é "Foto e história", da pessoa nova.

## O que o conceito precisa decidir (GUI-128)

Conceito primeiro, com parada ([`regras/telas.md`](../../regras/telas.md)): duas propostas numa prévia `tst-`, e a sessão para até o Gui escolher. Nada de rota antes da escolha.

1. **A linha de estado.** Onde fica (junto das ações, no esboço; ou presa ao alto da janela), o que diz em cada estado (rascunho guardado, guardando, falhou, publicado, sem rede) e como conversa com a [peça de feedback de estado](../../briefs/feedback-de-estado.md), que já tem a escolha do Gui e ainda não foi aplicada. As duas devem ser uma peça só, ou a linha de estado é um uso dela.
2. **"Publicar relato" dentro da linha de estado** (quadro 2 do esboço) e "Ver na memória" depois de publicado. O recado de cada mensagem depois de publicado ("Salvo na memória.", hoje) vira o estado "Na memória · cada mensagem entra na hora".
3. **A nova memória sem "Salvar rascunho"**: a barra de ações de cada etapa ("Voltar" e "Continuar") e a última etapa ("Publicar memória"). Como dizer, na primeira etapa, que a memória já existe como rascunho depois do primeiro "Continuar".
4. **A edição sem "Continuar"** (6A): a correção da memória com "Salvar" em toda etapa e a frase como índice; a edição do capítulo com um salvar só ou duas páginas. Na edição da pessoa, onde cada cartão tem o seu salvar, o conceito diz se o padrão alcança ou fica como está.
5. **O capítulo numa tela** (8A): o recolhido com o valor de sempre e o "Mudar".
6. **Sem script** (4A): a tela de leitura com o recado "O site ainda não terminou de carregar. Toque para tentar de novo." no lugar da caixa e dos botões que gravam. É a interface de falha que a MEM-18 deixou para a GUI-108; o uso real é o Safari do iPhone, com script, e o caso que existe é o script que falhou ao carregar.
7. **Os recados que ainda dependem da linha de estado** e ficaram de fora da MEM-21: "Salvo na memória.", da mensagem depois de publicado; e os dois "Salvar" da edição do capítulo ("Salvar capítulo" e "Salvar memórias do capítulo"), que só viram "Salvar" quando a página tiver um salvar só.

Fica de fora do conceito, como já decidido: a decisão do rascunho no relato (18/11) não muda; a versão interna e o 409 ficam (Gui, 29/11); os formulários do dia a dia de `no-lugar.ts` (reagir, liberar, "Entrar em Quem estava") continuam com formulário comum.

## O que a construção faz (GUI-129)

Depois da escolha do Gui no conceito:

- **Gravar a cada passo.** O primeiro "Continuar" da nova memória cria o rascunho; os outros gravam a etapa. A seta redonda grava nas duas janelas. "Salvar rascunho" sai.
- **Um caminho só de gravação.** A ficha e a janela gravam só pelo pedido em JSON. Saem os ramos sem script de `api/memorias.ts` e `api/relatos.ts`, o módulo formulario-devolvido.ts, o `rewrite` e, com a janela sem script fora, o desvio que recompõe o acréscimo na conversa atual (a comparação passa a valer sempre). Recusa, falta de rede e 409 respondem na linha de estado, com os campos e a caixa como estavam.
- **Envio repetido, uma chave só.** O navegador gera o código da intenção (um por toque em "Continuar", na seta ou em "Publicar") e o reusa ao tentar de novo depois de uma resposta perdida. A rota calcula a chave com `chaveDoEnvioUnico` (já existe, em `repositorio.ts`) nos dois lugares, e o cálculo duplicado de `relatos.ts` sai. A primeira criação da memória também ganha chave.
- **A versão interna e o 409 ficam,** com o recado de hoje na linha de estado, sem reler nem fundir.
- **As telas da escolha** (6A e 8A) e a linha de estado do conceito.

### A lista fechada da revisão de outra família

A construção toca em permissão. Antes de ir para a `homologa`, uma revisão de outra família confere estes oito pontos, e só eles (seção 5 da proposta):

1. O rascunho que nasce na primeira etapa é visto só por quem escreve, em toda lista, conta e busca, e nenhuma contagem o denuncia.
2. "Quem pode ver" e as famílias só são gravados por quem criou, também nas gravações intermediárias; a gravação de uma etapa nunca amplia nem restringe por tabela.
3. A memória com alguém que "só eu vejo" continua presa ao rascunho, e os três caminhos da recusa ao publicar continuam.
4. A autoria do relato (`por` e "registrado por"), a citação só de mensagem publicada que quem escreve vê, e o público que a página mostrava ao abrir (o relato que nasce depois de uma ampliação espera o sim).
5. A recusa para quem não vê a memória responde igual à de uma memória que não existe, também no caminho único e no pedido repetido com a mesma chave.
6. O administrador que corrige só os dados: o caminho único não aceita título, fotos, legendas nem famílias vindos dele.
7. As fotos presas a um relato em rascunho continuam só de quem enviou.
8. O pedido recusado deixa o banco igual, com um caso em `testes/pedido-recusado.test.ts` para cada rota mexida, inclusive o repetido e o 409.

### As provas que mudam (MEM-18)

Da [auditoria](../../auditoria/2026-11-29-simplificacao.md), para reescrever ou retirar conforme o caminho, sem perder o que cada uma protege:

- **Ficha sem script (seção 3), nove:** 4 em `testes/revisao-z2.test.ts` (linhas 1082, 1097, 1115 e 1136), 3 em `testes/revisao-aa2.test.ts` (708, 743 e 794), 1 em `testes/pedido-recusado.test.ts` (280) e 1 de navegador em `testes/revisao-z2-navegador.test.ts` (525). As provas gerais de recusa, limites, fotos e lote continuam. Rever `regras/formularios.md`, "Quando o servidor recusa" e "Limites", e `docs/critica.md:109`.
- **Janela sem script (seção 4), quatro:** 2 de navegador em `testes/revisao-z2-navegador.test.ts` (555 e 576) e 2 de acréscimo com script desligado em `testes/mem8-gravacao.test.ts` (265 e 293), mais 1 mista em `194`. A publicação, a citação e a gravação que falha têm provas em `testes/revisao-z2.test.ts` (595, 698 e 725) que acompanham o comportamento. Rever `regras/relatos.md` ("Sem script" e "No banco") e `regras/formularios.md`.
- **Envio repetido (seção 1):** 10 casos no ponto 7 de `testes/revisao-z2.test.ts` (555 a 737), 4 no ponto da tabela de envios (740 a 805), 3 em `testes/z-correcoes.test.ts` (209 a 250) e 1 do limite em `testes/pedido-recusado.test.ts` (355). Nenhuma a descartar em bloco: elas passam a valer para o pedido em JSON.
- **Versão interna e 409 (seção 2):** ficam, com as provas de hoje.
- Os números de linha são os de 29/11/2026; confira antes de mexer.

Os testes de 30/11 que prendem o pacote pequeno (`testes/formularios-pacote.test.ts` e `testes/formularios-navegador.test.ts`) mudam junto quando a linha de estado entrar: o "Publicar relato" que aparece com a primeira mensagem e "Relato publicado." junto da voz continuam valendo.

## O que a MEM-21 deixou para cá

Pelo item 5 do pedido da MEM-21 (os verbos), estes pontos ficaram como estavam, porque só fecham com a linha de estado ou com a escolha do conceito:

- **A edição do capítulo** (`/capitulos/<id>/editar`) tem dois formulários, cada um com o seu salvar. Trocar os dois por "Salvar" deixaria dois botões iguais na mesma página. Ficaram "Salvar capítulo" e "Salvar memórias do capítulo"; só os recados passaram ao mesmo verbo ("Capítulo salvo.", "Memórias do capítulo salvas.").
- **A edição da pessoa** (`/pessoas/<id>/editar`) tem a ficha e os cartões dos laços, cada um com o seu salvar. Ficou "Salvar página", com o recado "Página salva."; os cartões dos laços continuam com "Salvar".
- **"Salvo na memória."**, o recado de cada mensagem depois de publicado, depende da linha de estado (item 2 do conceito).

## A escolha do Gui no conceito

O conceito (GUI-128, MEM-22) ficou na branch `tst-formularios-conceito`, commit `d6d8e80`, com o relatório em docs/visual/formularios-conceito/leia-me.md, naquela branch. Em 30/11/2026 o Gui respondeu às oito perguntas, todas na opção recomendada:

1. Janela do relato: a linha de estado abaixo da caixa (proposta A).
2. Nova memória e correção: a linha no alto, com a frase (proposta B).
3. Edição do capítulo: uma página e um "Salvar", com as memórias e "Sobre o capítulo" num pedido só. É da MEM-23.
4. Edição da pessoa: como está, com a linha "Você mudou este laço · falta salvar" no cartão aberto. É da MEM-23.
5. Sem rede no meio das etapas: a etapa anda, e o que ficou vai sozinho quando a internet voltar. "Publicar memória" e "Publicar relato" continuam pedindo a pessoa, pela regra da E4.
6. Antes do primeiro "Continuar": a linha diz "Ainda não guardada · “Continuar” guarda como rascunho, e só você vê". Depois, uma vez, "Guardada como rascunho. Só você vê, e dá para continuar de qualquer aparelho.", e fica em "Rascunho · só você vê · guardado agora".
7. Relato publicado: "Voltar para a memória" some; a saída é "Ver na memória", na linha.
8. Capítulo novo: "Texto de abertura" recolhido enquanto está vazio. É da MEM-23.

### O que a construção fez (GUI-129, MEM-24, branch `tst-formularios-gravar`)

As regras estão em [`regras/formularios.md`](../../regras/formularios.md#interação-dos-formulários) e [`regras/relatos.md`](../../regras/relatos.md#relato-como-conversa), com a marca "(Gui, 30/11)", e a origem no [histórico](../../historico/decisoes-depois-de-2026-11-17.md#a-escolha-do-gui-no-conceito-dos-formulários).

- **A peça.** A linha de estado veio do conceito sem a faixa de troca de proposta, sem o simulador e sem o que era de capítulo e de pessoa: `src/components/visual/LinhaDeEstado.astro`, `src/lib/linha-de-estado.ts`, `src/lib/cliente/estado.ts` (o recorte da E4), `src/visual/estado.css`, `src/components/formularios/SemScript.astro`, as partes de `conversa.css` e `formulario.css` da memória e do relato, a voz da página (`data-voz`) no `Visual.astro` e a peça na página do sistema. A guarda da produção (regra 16, `scripts/formularios-gravar.mjs`) e `testes/guarda-formularios.test.ts` provam que o resto não chegou.
- **Gravar a cada passo (1A e 5A).** Cada passo adiante da nova memória grava o rascunho; a seta da janela também. A resposta devolve os ids criados (a memória, as pessoas cadastradas pelo nome, as mensagens, as fotos), e a página os guarda sem recarregar: a pessoa cadastrada pelo nome vai como a pessoa na etapa seguinte, a mensagem leva o id e é atualizada no lugar, e `fotosMostradas` passa a ser o que a página mandou e a memória tem. "Salvar rascunho" saiu.
- **Um caminho só (4A).** As rotas só aceitam JSON; saíram o envio comum, a página devolvida e o desvio do acréscimo. Sem script, a página traz o recado de saída, e o script o troca pela caixa.
- **Envio repetido.** O código da intenção vai em toda gravação da ficha e da janela, também na primeira criação da memória, cujo código sai da própria chave. A etapa que ficou sem rede reusa o código e vai sozinha quando a internet volta. O 409 aparece na linha com o recado de hoje.
- **A correção (6A).** "Salvar" cheio em toda etapa, "Voltar para a memória" em texto, sem "Continuar", e a frase como índice.
- **Os textos** das respostas 6 e 7, e "Na memória · cada mensagem entra na hora" no lugar de "Salvo na memória.".

### A fazer (MEM-23)

- A edição do capítulo numa página e um "Salvar" (resposta 3), com as memórias antes de "Sobre o capítulo" e um pedido só no mesmo lote, com o caso em `testes/pedido-recusado.test.ts`; o recado único "Salvo.".
- O capítulo novo numa tela (8A), com "onde se encaixa" e "quem vê" recolhidos no valor de sempre ("Solto · toda a família vê · Mudar") e o "Texto de abertura" recolhido enquanto está vazio (resposta 8).
- Na edição da pessoa, a linha "Você mudou este laço · falta salvar" no cartão aberto (resposta 4), com a peça desta construção.

**Feito na MEM-23** (1º/12/2026, branch `tst-capitulo-numa-tela`, [GUI-145](https://linear.app/gui-bayara/issue/GUI-145/mem-23-capitulo-numa-tela-edicao-com-um-salvar-e-o-primeiro-clique-da)): os três itens acima, com o pedido único em `src/pages/api/capitulos.ts` e as provas da lista fechada em `testes/capitulo-pedido-unico.test.ts`. Junto, o defeito do primeiro clique numa memória achada pela busca da edição do capítulo. O registro está no [histórico](../decisoes-depois-de-2026-11-17.md#mem-23-o-capítulo-numa-tela-e-a-edição-com-um-salvar).

### A construir, sem sessão (casos de borda da revisão MEM-25)

O Gui deixou de fora em 1º/12/2026 porque o uso real não passa por eles. Ficam anotados, sem sessão marcada:

- O público forjado por um cliente alterado: `aPaginaPodeTerMostrado` aceita "todos" sem saber o que aquela abertura mostrou, e a espera do relato pode ser dispensada (ponto 4 da revisão).
- A ocupação de um código de memória revelada por colisão na criação com chave, e a criação repetida ambígua quando duas candidatas são da mesma autora (ponto 5).
- A criação repetida depois de dois dias, quando a limpeza já tirou a chave: ela volta como nova e cria outra memória (ponto 8).
- A perda de acesso no meio de uma correção, entre a leitura e o lote: a gravação pode acontecer e a resposta dizer 404 (ponto 8).
- A marca de foto principal que muda quando o administrador salva só o lugar depois de quem criou restaurar a única foto da memória: a correção só dos dados ainda escolhe a principal no fim do lote (segunda revisão, MEM-26).
- A foto que já tenha os dois vínculos (um relato em rascunho e uma memória): a ficha da memória ainda a mostra com a legenda. A correção da MEM-25 impede esse estado de nascer (MEM-26).
- A perda de acesso no meio do pedido da escolha do público: a ida à lixeira não muda a versão nem a situação, e a escolha pode gravar e responder 404 (MEM-26).
