# Crítica MEM-19: todos os formulários, de ponta a ponta

30/11/2026, branch `tst-critica-formularios`, nascida da `homologa` em `5487038` (MEM-20, #185). O pedido citava a `homologa` em `332f12c`; ela já tinha um commit a mais, que só mexe na guarda de capítulos e em `docs/regras/relatos.md`, e a crítica foi feita sobre a de agora. Todas as seções citadas no pedido chegaram. A ficha (`docs/critica.md`) cita `docs/qa.md`, que não foi lido por não estar na lista desta sessão.

Sessão só de leitura do site: nada em `src/` mudou. Este relatório e o esboço em [`2026-11-30-formularios/padrao-de-acoes.html`](2026-11-30-formularios/padrao-de-acoes.html) são tudo o que a branch traz.

## Defeito para corrigir já

**O botão diz “Pular esta etapa” com o relato já escrito.** Gravidade média: a tarefa não se perde, mas o botão principal nega o que a pessoa acabou de fazer, na etapa em que ela mais escreveu.

- **Página e largura:** `/nova`, etapa 5 de 7 (“Relato”), em 390 × 844, como Gui.
- **Passos:** 1. Abrir `/nova`, escrever um título, marcar “Dia a dia”, “Continuar”. 2. “Foi hoje”, “Continuar”. 3. “Pular esta etapa” em “Quem estava” e em “Fotos”. 4. Em “Como foi?”, escrever uma frase: o botão passa a “Continuar”. 5. Tocar no botão redondo de enviar: a frase vira mensagem na janela, a caixa esvazia e o botão volta a “Pular esta etapa”. A frase do alto diz “Tem o seu relato”, ao mesmo tempo.
- **Também acontece** com um áudio enviado por “Áudio do celular” (conferido com `exemplos/audios/vo-bela-canja.m4a`) e ao reabrir o rascunho já salvo e ir à etapa do relato (`/nova?id=<rascunho>`): o relato está lá e o botão diz “Pular esta etapa”.
- **O que não acontece:** o relato não é perdido. Tocando em “Pular esta etapa”, a mensagem segue com a memória; conferido salvando o rascunho e reabrindo.
- **A linha do código:** `src/lib/cliente/etapas.ts`, linhas 78 a 86, a função `vazia`. Ela considera a etapa preenchida quando acha `.foto-enviada`, `[data-nova-pessoa]` ou `.audio` (linha 79), ou um campo com nome e valor. As mensagens da janela são itens de `[data-mensagens]` (`.msg`, com o áudio em `.msg__audio`), sem campo com nome, e a caixa de texto é esvaziada ao enviar (`src/lib/cliente/conversa.ts`, linha 382). Segunda causa, nas linhas 91 e 92: o texto do botão só é refeito nos eventos `input` e `change` do formulário, e enviar, apagar ou receber um áudio na janela não dispara nenhum dos dois.
- **Para a sessão que corrigir:** contar como preenchida a etapa que tem mensagem na janela, refazer o texto do botão quando a lista de mensagens muda, e prender com teste no navegador os três casos (texto, áudio, rascunho reaberto). Se o Gui escolher a opção A da pergunta 2, o defeito some junto com a troca de texto, e a correção vira só a retirada.

## Como foi olhado

Site local com o acervo de exemplo (`npm run dev` na porta 4400 e `npm run fotos-de-exemplo`), usado de verdade pelo “Ver como”, com roteiros no navegador que tocam, escrevem, enviam arquivo, salvam, publicam e voltam, e capturas de cada passo.

- **390 × 844, com toque:** todos os fluxos abaixo. É a largura que decide.
- **1280 × 720:** a nova memória (rascunho), a página do relato e a edição do capítulo, só a primeira tela de cada.
- **Sem JavaScript, 390:** a página do relato e a nova memória.
- **Perfis:** Elizete (o relato inteiro, do Início à mensagem depois de publicado), Giovanna (rascunho de relato, voltar a ele, pessoa nova, guiado de laços, editar página e laços), Lucas Magno (publicar com a janela vazia, sem script) e Gui (nova memória, rascunho, corrigir memória publicada, capítulo, acrescentar fotos).

**O que não deu para ver:** gravar áudio pelo microfone (o navegador de teste não tem), o teclado do iPhone por cima da página, um iPhone e uma TV de verdade, o login do Cloudflare Access, a homologação com a família de verdade e alguém mais velho usando. Também ficaram de fora desta passada: as larguras 320, 768, 1024, 1440, o celular deitado e 1920; teclado, zoom de 200% e movimento reduzido; a recusa para quem não vê a memória dentro dos formulários (na lista do Explorar, Gui e Elizete viam as mesmas 48 memórias, e não achei uma restrita para testar); e a correção “só dados” do administrador. Nada disso entrou na gravidade.

## O que mais pesa

1. **A mesma ação muda de sentido de um formulário para o outro.** O botão redondo da janela do relato grava na hora em “Contar como foi” e só põe na página na nova memória, onde quem grava é “Salvar rascunho”. “Continuar” guarda o texto da caixa em um lugar e, em outro, só anda. A pessoa não tem como formar uma regra sobre o que já está guardado.
2. **Há catorze nomes para gravar.** “Salvar rascunho”, “Salvar alterações”, “Salvar capítulo”, “Salvar memórias do capítulo”, “Salvar página”, “Salvar”, “Salvar o casal”, “Publicar memória”, “Publicar relato”, “Criar capítulo”, “Cadastrar e ir para os laços”, “Adicionar”, “Acrescentar fotos” e a seta redonda. Parte da variedade ajuda (publicar é diferente de salvar). Parte só existe porque cada tela foi resolvida sozinha.
3. **Em várias telas o botão cheio é o de andar, quando a tarefa termina em gravar.** Corrigindo uma memória publicada ou editando um capítulo, “Continuar” é o cheio e o “Salvar” fica em contorno, acima dele.
4. **O relato funciona e tem o melhor gesto do site** (escrever e tocar em um botão). O que atrapalha está em volta: “Publicar relato” à vista antes de haver o que publicar, a confirmação fora da tela e duas janelas iguais com regras diferentes.

---

## Fluxo 1: o relato (“Contar como foi”)

**Objetivo de uso** (ficha, cenário C): escrever ou gravar sem perder o que fez, saber se publicou, ver a foto da memória enquanto escreve. **Objetivo visual** (`docs/visual.md`): os relatos como conversa, cada pessoa uma voz; o nome à mão de quem conta.

**Contagem, Elizete, 390 px, do Início ao relato publicado em “Jantar de casamento”:** uma rolagem (o cartão com “Contar como foi” está a 1,6 tela do alto do Início) e quatro toques: “Contar como foi”, a caixa, enviar, “Publicar relato”. Três, se ela escrever e tocar direto em “Publicar relato”, porque o que ficou na caixa vai junto (conferido). Para o cenário A, o caminho é o mesmo depois da carta; o login não deu para ver.

**Primeira impressão** (390, janela vazia): o olho vai ao título “Meu relato” e desce para o botão escuro “Publicar relato”, a peça mais pesada da tela, antes de chegar à caixa e ao microfone. O objetivo da tela nessa hora é começar a contar. O peso está na ação do fim.

### 1.1 Três ações à vista para duas intenções

- **Elementos:** o botão redondo (microfone, que vira seta com texto), “Publicar relato” e “Voltar para a memória”, mais o recado “Rascunho salvo. Só você vê.” depois de cada envio.
- **Cumprem?** Em parte. O redondo é claro e perdoa: sem texto grava, com texto envia, e o que ficou na caixa vai com “Publicar relato”. O que não fecha é a soma. A janela usa o gesto de aplicativo de mensagem, em que enviar entrega. Aqui enviar guarda só para quem escreve, e a entrega é um segundo botão, de outra família visual. A C2 já tinha chamado isso de “o enviar que não entrega”.
- **Escada.** Por que dois gestos? Porque o relato nasce rascunho e entra na memória com “Publicar relato” (Gui, 18/11). Por que nasce rascunho? Para a pessoa poder mandar várias mensagens e só então mostrar. Por que mensagens? Porque escrever e falar têm o mesmo peso e a conversa é padrão conhecido. **A premissa:** o padrão conhecido foi emprestado com o sentido trocado. A decisão do rascunho fica; o que dá para mexer é em como a tela diz em que estado o relato está.
- **Gravidade:** média. Verificado em `/memorias/2026-jantar-de-casamento/relato`, 390, Elizete: enviar uma mensagem, ler o recado, sair, voltar.
- **Alternativas.** (a) “Publicar relato” só aparece quando há mensagem, colado numa linha de estado da própria janela (“Rascunho · só você vê”), como no esboço, quadro 2. Custo agora: pequeno, uma peça. Depois: o mesmo. (b) Publicar ao enviar a primeira mensagem, sem rascunho. Tira um gesto e reabre “primeiro publicar”; só sai como pergunta. (c) Não ter esta página: escrever na própria memória (já em “Em aberto” e na exploração E3). Resolve também a foto à vista. Custo agora: alto, a duas semanas do Natal.
- **Tipo:** escolha (pergunta 3).

### 1.2 “Publicar relato” funciona como botão antes de haver relato

- Com a janela vazia, o botão cheio está lá e responde “Nenhuma mensagem ainda.” (390, Lucas Magno, `/memorias/2025-natal/relato`, toque em “Publicar relato”). O recado é correto e o botão convida a um erro. Gravidade baixa. Entra na mesma escolha de 1.1.

### 1.3 A confirmação de publicar fica fora da tela

- **Objetivo:** saber se publicou.
- **O que acontece:** “Publicar relato” leva à memória, na voz de quem publicou, com “Relato publicado.” no alto da página. Em 390, a página chega rolada 3.322 px para baixo, na voz, e o recado fica quatro telas acima (Elizete, “Jantar de casamento”; a captura da tela de chegada não tem recado nenhum).
- **Cumpre?** A recompensa cumpre: ver a própria voz na conversa é o que o Gui pediu em 22/11, e deve ficar. A confirmação em palavras não chega a quem não rola para cima.
- **Gravidade:** média, pelo cenário C. **Tipo:** escolha, porque a regra escrita diz “no alto” e foi cumprida ao pé da letra (pergunta 7). Alternativa pequena: o recado junto da voz, acima do nome à mão.

### 1.4 Depois de publicado

- A dica muda para “Seu relato já está na memória. Cada mensagem nova entra na hora.”, o recado de cada envio vira “Salvo na memória.” e “Voltar para a memória” passa a ser o botão cheio. Funciona: o estado está dito, e a mensagem nova entrou (conferido).
- Dois acabamentos. A porta de volta chama “Editar meu relato”, e a tarefa mais comum ali é contar mais; o verbo promete mexer no que já foi dito. E a janela cresce com as mensagens: com quatro, a caixa de escrever estava a 1.138 px do alto, uma rolagem antes de poder escrever. Gravidade baixa. **Tipo:** escolha de texto e nota para o redesenho.

### 1.5 Foto, citação e rascunho

- **Foto pelo “+”:** dois toques e a foto entra como mensagem, com “Rascunho salvo. Só você vê.” Funciona (390, Elizete, `chico-2.jpg`).
- **Citar:** “Citar” na voz da Giovanna põe a citação sobre a caixa, leva o foco à caixa e rola até ela. Funciona e deve ser preservado: é o único ponto em que a página de escrever conversa com o que os outros contaram.
- **Voltar ao rascunho:** pela memória, “Continuar meu relato” no alto e no fim. Pelo Início, “Você tem 2 rascunhos.” leva a “Sua conta”, onde o relato aparece como “Relato em andamento”: uma rolagem e dois toques. Funciona. O rascunho de relato e o de memória aparecem na mesma lista, com rótulos diferentes, o que ajuda.
- **Áudio pelo microfone:** não deu para ver.

### 1.6 “Enter envia; Shift e Enter muda de linha.”

- A frase aparece no celular, onde não há Shift. Expõe bastidor de computador a quem está no iPhone: gravidade baixa, verificado em 390 com toque.
- **Hipótese, fora da gravidade:** se a tecla de retorno do teclado do iPhone também envia, a Elizete não consegue mudar de linha num relato longo. Só o Gui confere, no iPhone.

### O que funciona e deve ficar

- O botão redondo que grava sem texto e envia com texto: uma decisão a menos para quem tem pouca familiaridade.
- O texto que ficou na caixa indo junto ao publicar. É o que faz o fluxo perdoar.
- “Rascunho salvo. Só você vê.” logo depois do envio, e “Só você vê até publicar.” antes: a lente da permissão está respondida na própria tela, igual para os quatro perfis.
- Chegar na própria voz depois de publicar.
- O cartão “Para Elizete”, no fim da memória, com o nome à mão e “Cada pessoa conta o dia do jeito que lembra.”: é o tom da família.

---

## Fluxo 2: nova memória e a ficha

**Objetivo de uso** (inferido de `docs/regras/formularios.md`): registrar um momento com o mínimo que se sabe e publicar, ou guardar para depois. **Objetivo visual:** uma pergunta por tela, grande, em serifa, como quem conversa; a frase que cresce é a trilha.

**Contagem, Gui, 390 px, a memória mais curta com relato:** onze toques (título, tipo, “Continuar”, “Foi hoje”, “Continuar”, dois “Pular esta etapa”, enviar o relato, mais dois avanços, “Publicar memória”) e cinco rolagens, porque em cinco das sete etapas os botões ficam abaixo da primeira tela (de 885 a 1.428 px do alto). Quatro dos onze toques só passam por etapas que ficaram vazias.

**Primeira impressão:** o cartão da frase com o marca-texto, depois a pergunta grande. Bate com o objetivo: a tela parece uma conversa, e a frase diz onde a pessoa está.

### 2.1 A etapa do relato tem quatro ações para guardar uma frase

- **Elementos:** o botão redondo, “Salvar rascunho”, “Continuar” (ou “Pular esta etapa”) e “Voltar”.
- **Cumprem?** Não, pelo que o Gui já viu. Medido: o redondo põe a frase na janela e não grava nada; “Continuar” leva junto o que ficou na caixa (`enviarOQueFicou`, ao salvar); “Salvar rascunho” grava a memória inteira e recarrega na mesma etapa, com “Rascunho salvo. Só você vê, e dá para continuar de qualquer aparelho.” Três caminhos para o mesmo fim, cada um guardando numa profundidade diferente, e nenhum sinal na tela de qual é qual.
- **Escada.** Por que a janela está aqui? Para a memória nascer com a voz de quem a registra. Por que com a mesma janela de “Contar como foi”? Para ser uma peça só (Gui, 18/11). **A premissa:** a peça é a mesma, e o contrato dela mudou sem aviso. Em “Contar como foi” cada envio já está guardado. Aqui, a mesma seta não guarda.
- **Gravidade:** média. Verificado em `/nova`, 390, Gui.
- **Alternativas.** (a) “Continuar” grava o rascunho a cada etapa, e “Salvar rascunho” deixa de ser botão e vira estado; a seta redonda passa a significar o mesmo nas duas janelas. É a base do padrão proposto. (b) Tirar a etapa do relato da nova memória: publicada, a memória já convida a contar, com o cartão “Para Fulano”. Sete etapas viram seis, e some o caso de duas janelas iguais com regras diferentes. Custo agora: pequeno na tela; na rota, o relato no lote da memória continua valendo para os rascunhos que já o têm. Depois: o mesmo, com mais rascunhos no caminho. (c) Como hoje, só com o defeito corrigido.
- **Tipo:** escolha (perguntas 1 e 5).

### 2.2 “Pular esta etapa” e o custo das etapas opcionais

- Além do defeito, a troca de texto tem um custo de desenho: o botão principal muda de nome conforme o que há na etapa, e cada peça nova (mensagem, áudio, foto, pessoa cadastrada) precisa ser ensinada à função `vazia`. O defeito de hoje é o terceiro caso do mesmo tipo.
- No capítulo, a etapa “Onde ele se encaixa?” abre com “Tudo aqui é opcional.” e o botão diz “Continuar”. No guiado de laços, pular é um link de texto, “Pular esta pergunta”, ao lado de “Adicionar”. São três jeitos de dizer que pode ficar em branco. Inconsistência anotada de passagem, para o QA.
- **Alternativa:** o botão diz sempre “Continuar”, e quem avisa que pode ficar em branco é a própria pergunta. Custo: uma linha de texto por etapa opcional e a retirada da troca. A troca veio do QA de UX de 16/11, e desfazê-la é do Gui (pergunta 2).

### 2.3 A frase aparece duas vezes na última etapa

- Em “Quem vê”, 390 px: a frase completa no cartão do alto e de novo em “Confira antes de publicar”, 500 px abaixo, com “Publicar memória” a 1.179 px do alto. O resumo cumpre o objetivo de conferir. A repetição na mesma tela empurra o botão para a segunda rolagem. Gravidade baixa. Nota para o redesenho: na última etapa, um dos dois basta.

### 2.4 Corrigir uma memória publicada

- **Objetivo** (inferido): mudar um dado e sair.
- **O que funciona, e muito:** a frase nasce completa e cada parte leva à etapa dela. Corrigir o lugar de “Natal de 2025” é um toque na frase, o campo e “Salvar alterações”, que está em toda etapa. É o melhor argumento a favor da frase como trilha.
- **O que não fecha:** em cinco das seis etapas, o botão cheio é “Continuar”, e “Salvar alterações” fica em contorno, logo acima (390, Gui, `/nova?id=2025-natal`). A regra escrita pede isso (“o botão cheio é sempre o da ponta”). Para quem veio corrigir, o olho cai em “Continuar”, que leva para longe do fim. A premissa da regra é que todo formulário com etapas é um caminho. Na correção, as etapas são um índice, e a frase já faz esse papel.
- **Gravidade:** média. **Tipo:** escolha (pergunta 6).

### 2.5 Sem JavaScript

- As sete etapas vêm em sequência, com 5,4 telas de altura em 390 px, “Salvar rascunho” e “Publicar memória” no fim. Funciona como a regra descreve. Entra na proposta por causa da MEM-18, mais abaixo.

### O que funciona e deve ficar

- A frase como trilha e como resumo, com cada parte levando à sua etapa.
- “Foi hoje”: um toque para a data inteira.
- “Rascunho salvo. Só você vê, e dá para continuar de qualquer aparelho.”, voltando na etapa em que a pessoa estava.
- “Ficou sem:”, em “Confira antes de publicar”, com as idas diretas.
- “Todo mundo que entra no acervo vê esta memória. Dá para mudar depois.”, colado no seletor: a permissão dita na hora da escolha.

---

## Fluxo 3: capítulo

**Objetivo de uso** (inferido de `docs/regras/capitulos.md`): dar nome a um momento maior e pôr memórias nele. **Objetivo visual:** utilitário; a ideia forte fica na página de leitura do capítulo.

**Contagem, Gui, 390 px:** criar “Domingos na varanda” pede o título e quatro toques (“Continuar”, “Continuar”, “Criar capítulo”, com uma rolagem na primeira etapa, de 2 telas). Para pôr memórias, mais um toque em “Escolher memórias e editar”, uma rolagem de tela e meia por cima do formulário “Sobre o capítulo”, a busca, a marca e “Salvar memórias do capítulo”.

**Primeira impressão** (criar): a trilha 1, 2, 3 e a pergunta “Que capítulo é esse?”. Combina com o objetivo. Na edição, o olho vê primeiro o formulário de três etapas de algo que acabou de ser criado.

### 3.1 Três etapas para um campo obrigatório

- Só o título é obrigatório. “Onde ele se encaixa?” se anuncia inteira como opcional, e “Quem vê” vem com “Toda a família vê” marcado. Quem só quer criar o capítulo passa por duas telas sem decidir nada.
- **Escada.** Por que etapas? Porque “formulário longo vira etapas”. **A premissa:** o formulário é longo. No uso mais comum (reunido, solto, aberto a todos), ele tem um campo.
- **Gravidade:** baixa: atrasa e não impede. Verificado em `/capitulos/novo`, 390.
- **Alternativa:** uma tela com o título e “Como as memórias entram?”, e o resto recolhido com o valor de sempre à vista (“Solto · toda a família vê · Mudar”), no modelo de “Foto e história” da pessoa nova. Custo agora: médio (a tela muda, a rota fica). “Não ter esta etapa” vale aqui para a etapa 2.
- **Tipo:** escolha (pergunta 8).

### 3.2 Depois de criar, a tarefa que falta fica embaixo de outra

- O recado é bom: “Capítulo criado. Agora é só colocar as memórias nele.” A ação se chama “Escolher memórias e editar” e leva a uma página que abre com “Sobre o capítulo”, em três etapas; “Memórias do capítulo” vem depois de um fio, a tela e meia do alto.
- A página tem três botões cheios ou quase: “Continuar”, “Salvar capítulo” (contorno) e “Salvar memórias do capítulo”, de dois formulários que gravam em separado. Mexer no título e marcar uma memória pede dois salvamentos, e nada na tela diz que o primeiro não leva o segundo. Verificado em `/capitulos/<novo>/editar` e em `/capitulos/natais/editar`, 390, Gui.
- **Gravidade:** média: é o mesmo atrito do relato (várias ações para guardar), agora com risco de perder a metade que não foi salva. **Tipo:** escolha, dentro do padrão (perguntas 6 e 8). Alternativa pequena: a ordem trocada na edição de capítulo reunido, com as memórias primeiro.

### O que funciona e deve ficar

- Os três cartões de “Como as memórias entram?”, cada um com o exemplo dentro.
- O recado de criação, que diz o passo seguinte.
- A zona de perigo quieta, no fim, com a frase do que acontece.

---

## Fluxo 4: pessoa (cadastro, ficha e laços)

**Objetivo de uso** (inferido de `docs/regras/integrantes.md`): pôr alguém no acervo com o mínimo e ligá-lo à família. **Objetivo visual:** uma pergunta por tela, grande, em serifa.

**Contagem, Giovanna, 390 px, uma pessoa sem laços:** o nome e sete toques: “Cadastrar e ir para os laços” (com uma rolagem; o botão está a 1.415 px do alto), “Da família”, três vezes “Pular esta pergunta” e “Ver a página de Tia Zezé de Teste”.

**Primeira impressão** (nova pessoa): o título, a frase “Só o nome é obrigatório.” e o campo do nome. Bate com o objetivo. No guiado, a pergunta grande com o nome da pessoa (“Quem são os pais de Tia Zezé de Teste?”) é a tela do site que mais parece conversa.

### 4.1 A trilha promete duas etapas e entrega seis

- Em “Nova pessoa”, a trilha mostra “1 Quem é” e “2”. Depois de cadastrar, ela passa a quatro (“Quem é, Ligação, Perguntas, Pronto”) e, escolhido “Da família”, a seis. Verificado em `/pessoas/nova` e no guiado, 390, Giovanna.
- A trilha existe para a pessoa saber quanto falta. Mudando de tamanho duas vezes, ela desinforma. Gravidade baixa. **Tipo:** escolha de desenho (pergunta 11); a diferença entre a regra (“Quem é”, “Laços”) e a tela vai de passagem para o QA.

### 4.2 Editar página e laços

- O Gui já marcou que este fluxo “vai precisar de muita melhoria”, e a crítica concorda no que toca às ações. A página tem um salvar por cartão: “Salvar página” na ficha, “Salvar” em cada laço, “Salvar o casal”, “Adicionar” em cada grupo, e a proximidade, que guarda sozinha. Um cartão aberto por vez segura o risco, e o aviso de ficha mexida e não salva existe por causa dele.
- **O que funciona e deve ficar:** a página fechada é uma boa página de leitura. A ficha num resumo de uma linha, cada grupo com a conta, cada casal com as fases como linha do tempo, e “Adicionar pai ou mãe” no próprio grupo, já no tipo certo (390, Giovanna, `/pessoas/giovanna/editar`).
- **Nota, sem proposta nova:** a proximidade que guarda sozinha, ao lado de campos que pedem “Salvar”, é o mesmo par do relato (um gesto que grava na hora e outro que não) dentro de um cartão só. O padrão abaixo cobre.
- A posição de “Voltar” no guiado, em 390 px, é à direita; a regra diz à esquerda. De passagem, para o QA.

### O que funciona e deve ficar

- “Só o nome é obrigatório.”, dito antes do primeiro campo.
- “Foto e história” recolhido, com “(opcional, dá para preencher depois)”.
- A tela final do guiado, que diz o que ficou e oferece o que falta sem cobrar: “Nenhum laço por enquanto. Dá para adicionar depois”.

---

## Fluxo 5: acrescentar fotos

Uma tela, três ações: “Escolher fotos”, “Acrescentar fotos”, “Voltar para a memória” (390, Gui, `/memorias/2025-natal/fotos`). O objetivo, mandar fotos sem escrever, está cumprido e dito na abertura (“sem precisar escrever”). O verbo do botão é o do título. Fica como exemplo do padrão: uma tarefa, uma ação cheia, uma saída em texto.

---

## Proposta: um padrão de ações e etapas para todos os formulários

É direção, para o Gui escolher. O desenho vira conceito com duas propostas em outra sessão. O esboço [`padrao-de-acoes.html`](2026-11-30-formularios/padrao-de-acoes.html) mostra os quatro estados.

**A regra que a pessoa aprende uma vez:** o que você fez já está guardado, só você vê, e um botão só decide mostrar à família.

### 1. O que é rascunho e o que é publicar

- **Rascunho é um estado, sem botão.** Na memória nova e no relato, cada passo adiante grava: a seta redonda da janela e o “Continuar” da etapa. A tela diz o estado numa linha fixa junto das ações: “Rascunho · só você vê · guardado agora”.
- **Publicar é o único gesto de decisão,** e só aparece quando há o que publicar: no relato, com a primeira mensagem; na memória, na última etapa, como hoje.
- **O que não tem rascunho não finge ter.** Capítulo, pessoa e laço gravam uma vez, no botão do fim.

### 2. Quantas ações cada tela mostra

- **Uma ação cheia por tela,** a que termina o que a tela pede. “Voltar” em texto, sempre do mesmo lado. Nada mais na barra.
- **Caminho (coisa nova, com etapas):** a cheia é “Continuar” e, na última, o verbo do fim.
- **Edição (algo que já existe):** a cheia é “Salvar”, em toda etapa. Não há “Continuar”: a frase, na memória, e a trilha, no capítulo, já levam a qualquer parte. Dois formulários na mesma página viram um salvar só, ou duas páginas.
- **Conversa (a janela):** a seta redonda escreve. A linha de estado carrega “Publicar relato” enquanto é rascunho e “Ver na memória” depois.

### 3. Como se chamam

O verbo do botão é o do recado.

| O que a pessoa faz | Botão | Recado |
| --- | --- | --- |
| Avança numa etapa | Continuar (o único com seta) | sem recado; o estado diz “guardado agora” |
| Mostra à família | Publicar memória, Publicar relato | Memória publicada, Relato publicado |
| Cria o que não tem rascunho | Criar capítulo, Cadastrar pessoa, Adicionar laço, Acrescentar fotos | Capítulo criado, Pessoa cadastrada, Laço adicionado, Fotos acrescentadas |
| Muda o que já existe | Salvar | Salvo |
| Sai sem fazer | Voltar, Cancelar (só onde algo aberto se desfaz) | sem recado |

Hoje fogem disso: “Salvar alterações” com “Memória atualizada”; “Cadastrar e ir para os laços” com “entrou no acervo”; “Salvo na memória.” para a mensagem enviada depois de publicado; e a seta em botões de fim (“Publicar relato”, “Publicar memória”, “Salvar memórias do capítulo”, “Cadastrar e ir para os laços”, “Voltar para a memória”), que sugere mais uma etapa.

### 4. Como se volta

- “Voltar” anda uma etapa e não desfaz nada, porque o passo anterior já está guardado.
- Sair da página no meio não perde: o rascunho fica em “Sua conta” e na porta de onde a pessoa veio (“Continuar meu relato”, “Continuar rascunho”), como hoje.
- Etapa opcional não muda o nome do botão. A pergunta diz que pode ficar em branco.

### 5. Como o padrão acomoda a auditoria de simplificação (MEM-18)

- **Um caminho só de gravação.** Se “Continuar” e a seta gravam, toda gravação da ficha e da janela passa a ser o pedido que o script já manda hoje (o JSON de `/api/memorias` e de `/api/relatos`). O envio de formulário comum da ficha e da janela deixa de existir, e com ele os dois ramos que a MEM-18 mediu: 134 linhas da ficha sem script e 56 da janela sem script, cerca de 190.
- **O que a pessoa digitou fica porque a página não sai do lugar.** Recusa, falta de rede ou 409 respondem na linha de avisos, com os campos e a caixa como estavam. Some a necessidade de o servidor remontar a página com o texto devolvido (`formulario-devolvido.ts` e o `rewrite`). O que já guarda o digitado nesta aba continua valendo para o recarregar.
- **Envio repetido, uma chave só.** O navegador gera o código da intenção (um por toque em “Continuar”, na seta ou em “Publicar”) e o reusa quando tenta de novo depois de uma resposta perdida. A rota calcula a chave com `chaveDoEnvioUnico`, que já existe, nos dois lugares, e o cálculo duplicado de `relatos.ts` sai. Isso fecha o buraco que a MEM-18 apontou: hoje os dois pedidos com script vão sem `envio`, e a resposta perdida pode duplicar mensagens ou criar a memória duas vezes. Com a gravação a cada etapa, a primeira criação da memória também ganha chave.
- **A versão interna e o 409 ficam,** como o Gui decidiu. O 409 aparece na linha de avisos com o recado de hoje, sem reler nem fundir. Com a janela sem script fora, sai o desvio que recompõe o acréscimo, e a comparação passa a valer sempre.
- **Sem script, a tela diz o que fazer.** A leitura continua inteira (mensagens, tocador do aparelho, fotos). No lugar da caixa, um recado: “O site ainda não terminou de carregar. Toque para tentar de novo.” É a interface de falha que a MEM-18 deixou para esta crítica. O uso real é o Safari do iPhone, com script; o caso que existe é o script que falhou ao carregar, e ele pede recarregar.
- **O que continua com formulário comum:** os formulários do dia a dia de `no-lugar.ts` (reagir, liberar, “Entrar em Quem estava”), como a MEM-18 recomenda manter.

**O que a construção vai precisar que a revisão de outra família confira,** por tocar em permissão:

1. O rascunho que nasce na primeira etapa é visto só por quem escreve, em toda lista, conta e busca, e nenhuma contagem o denuncia.
2. “Quem pode ver” e as famílias só são gravados por quem criou, também nas gravações intermediárias; a gravação de uma etapa nunca amplia nem restringe por tabela.
3. A memória com alguém que “só eu vejo” continua presa ao rascunho, e os três caminhos da recusa ao publicar continuam.
4. A autoria do relato (`por` e “registrado por”), a citação só de mensagem publicada que quem escreve vê, e o público que a página mostrava ao abrir (o relato que nasce depois de uma ampliação espera o sim).
5. A recusa para quem não vê a memória responde igual à de uma memória que não existe, também no caminho único e no pedido repetido com a mesma chave.
6. O administrador que corrige só os dados: o caminho único não aceita título, fotos, legendas nem famílias vindos dele.
7. As fotos presas a um relato em rascunho continuam só de quem enviou.
8. O pedido recusado deixa o banco igual, com um caso em `testes/pedido-recusado.test.ts` para cada rota mexida, inclusive o repetido e o 409.

### 6. O custo de mudar agora e depois

- **Agora, antes do Natal:** o defeito, os verbos e as setas, “Publicar relato” só com mensagem e o recado junto da voz são pequenos e não tocam em rota. A gravação a cada etapa e o caminho único tocam em rota e em permissão, pedem a revisão acima e mexem em provas (a MEM-18 lista nove da ficha e quatro da janela).
- **Depois:** quem aprender no dia 25 com os botões de hoje reaprende. Os três administradores usam a nova memória antes disso; a família só encontra o relato, e é nele que mudar antes rende mais.

---

## Defeito, escolha e conteúdo

**Defeito (vai para sessão)**

- “Pular esta etapa” com relato escrito, no alto deste relatório.

**Escolha (perguntas ao Gui)**

- O que “Continuar” e a seta guardam; etapa opcional; quando “Publicar relato” aparece; um caminho só de gravação; a etapa do relato na nova memória; “Salvar” como o cheio nas edições; onde fica “Relato publicado.”; capítulo numa tela; setas; verbos; a trilha da pessoa nova; “Editar meu relato”.

**Conteúdo (depende do Gui ou de outra pessoa)**

- Conferir no iPhone: gravar áudio, se a tecla de retorno envia a mensagem, e se o teclado aberto cobre “Publicar relato”.
- A frase “Enter envia; Shift e Enter muda de linha.” no celular: texto do Gui.

**De passagem, para o QA**

- “Voltar” à direita no guiado de laços em 390 px, com a regra dizendo à esquerda.
- A trilha da pessoa nova com nomes diferentes dos da regra.
- Três jeitos de dizer que a etapa é opcional (nova memória, capítulo, guiado).
- “Continuar” cheio acima de “Salvar capítulo” em contorno: a regra pede o contorno antes de “Continuar”, e em 390 px o contorno vem depois.

---

## Perguntas ao Gui

### Rodada 1: o padrão

**1. O que “Continuar” e a seta redonda fazem com o que foi escrito?** Olhar: https://tst-critica-formularios.memorias.bayara.com.br/nova (etapa 5) e https://tst-critica-formularios.memorias.bayara.com.br/memorias/2026-jantar-de-casamento/relato
- A. Gravam sempre. “Salvar rascunho” deixa de ser botão e vira a linha de estado. (recomendada)
- B. Como hoje, com “Salvar rascunho” no mesmo lugar e com o mesmo nome em todo formulário.
- C. Como hoje, só com o defeito corrigido.

**2. Etapa opcional ainda vazia.** Olhar: https://tst-critica-formularios.memorias.bayara.com.br/nova (etapas 3 a 6)
- A. O botão diz sempre “Continuar”, e a pergunta avisa que pode ficar em branco. (recomendada)
- B. “Pular esta etapa” continua, corrigido para enxergar as mensagens.

**3. Quando “Publicar relato” aparece.** Olhar: https://tst-critica-formularios.memorias.bayara.com.br/memorias/2025-festa-junina/relato
- A. Com a primeira mensagem, colado na linha de estado da janela. (recomendada)
- B. Desde o começo, como hoje.
- C. Sem rascunho: a primeira mensagem já publica. Reabre a sua decisão de 18/11.

**4. Um caminho só de gravação para a ficha e a janela (MEM-18).** Olhar: a seção 5 da proposta, neste relatório.
- A. Um caminho, com script; sem script a tela lê tudo e pede para tentar de novo. (recomendada)
- B. Manter os dois caminhos e só juntar o cálculo da chave.

### Rodada 2: as telas

**5. A etapa do relato na nova memória.** Olhar: https://tst-critica-formularios.memorias.bayara.com.br/nova (etapa 5) e o cartão no fim de https://tst-critica-formularios.memorias.bayara.com.br/memorias/2026-jantar-de-casamento
- A. Fica, com a mesma janela valendo a mesma coisa (depende da 1A). (recomendada)
- B. Sai: publicada, a memória convida a contar.

**6. Corrigir memória e editar capítulo: qual é o botão cheio.** Olhar: https://tst-critica-formularios.memorias.bayara.com.br/nova?id=2025-natal e https://tst-critica-formularios.memorias.bayara.com.br/capitulos/natais/editar
- A. “Salvar”, em toda etapa, sem “Continuar”: a frase e a trilha navegam. (recomendada)
- B. Como hoje: “Continuar” cheio e o salvar em contorno.

**7. Onde fica “Relato publicado.”** Olhar: publicar um relato em https://tst-critica-formularios.memorias.bayara.com.br/memorias/2025-festa-junina/relato, no celular.
- A. Junto da voz de quem publicou, onde a página chega. (recomendada)
- B. No alto, como hoje.

**8. Criar capítulo.** Olhar: https://tst-critica-formularios.memorias.bayara.com.br/capitulos/novo
- A. Uma tela, com “onde se encaixa” e “quem vê” recolhidos no valor de sempre; na edição do reunido, as memórias antes de “Sobre o capítulo”. (recomendada)
- B. Três etapas, como hoje, só com as memórias antes na edição.
- C. Como hoje.

### Rodada 3: acabamento

**9. A seta nos botões.** Olhar: https://tst-critica-formularios.memorias.bayara.com.br/memorias/2025-festa-junina/relato
- A. Só em “Continuar”. (recomendada)
- B. Em todo botão cheio, como hoje.

**10. Os verbos da tabela da proposta** (“Salvar” e “Salvo”, “Cadastrar pessoa” e “Pessoa cadastrada”). Olhar: a tabela “Como se chamam”.
- A. Aceitar a tabela. (recomendada)
- B. Aceitar, mantendo “Salvar alterações” e “Memória atualizada” na memória.
- C. Você reescreve os pares.

**11. A trilha da pessoa nova.** Olhar: https://tst-critica-formularios.memorias.bayara.com.br/pessoas/nova
- A. Sempre duas marcas, “Quem é” e “Laços”, com as perguntas contadas dentro de “Laços” (“pergunta 2 de 3”). (recomendada)
- B. Como hoje, crescendo de duas para seis.

**12. A porta de volta ao relato publicado.** Olhar: https://tst-critica-formularios.memorias.bayara.com.br/memorias/2025-natal
- A. “Contar mais”. (recomendada)
- B. “Editar meu relato”, como hoje.

## O quê e onde ver

A prévia da branch foi publicada no primeiro push, com o código da `homologa` em `5487038` (marca verde do Cloudflare nesse commit). Os commits desta crítica só mudam `docs/`, que o build ignora desde 30/11, e por isso não têm marca própria. A prévia usa o banco de teste, com o acervo de exemplo; os registros que criei para testar ficaram só no banco do computador da sessão.

| O quê | Onde ver |
| --- | --- |
| Defeito: “Pular esta etapa” com relato escrito | https://tst-critica-formularios.memorias.bayara.com.br/nova |
| Relato: contar, rascunho, publicar | https://tst-critica-formularios.memorias.bayara.com.br/memorias/2025-festa-junina/relato |
| Relato: acrescentar depois de publicado | https://tst-critica-formularios.memorias.bayara.com.br/memorias/2025-natal/relato |
| Memória: nova | https://tst-critica-formularios.memorias.bayara.com.br/nova |
| Memória: a ficha (corrigir) | https://tst-critica-formularios.memorias.bayara.com.br/nova?id=2025-natal |
| Capítulo: criar | https://tst-critica-formularios.memorias.bayara.com.br/capitulos/novo |
| Capítulo: juntar memórias e editar | https://tst-critica-formularios.memorias.bayara.com.br/capitulos/natais/editar |
| Pessoa: cadastro e laços | https://tst-critica-formularios.memorias.bayara.com.br/pessoas/nova |
| Pessoa: ficha e laços | https://tst-critica-formularios.memorias.bayara.com.br/pessoas/giovanna/editar |
| Acrescentar fotos | https://tst-critica-formularios.memorias.bayara.com.br/memorias/2025-natal/fotos |
| O esboço do padrão | `docs/critica/2026-11-30-formularios/padrao-de-acoes.html`, aberto no computador |
