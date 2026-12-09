# QA da 1.0.2, fluxos 1 a 4

Sessão de 9/12/2026. Branch `qa-2026-12-10-fluxos-a`, aberta de `origin/homologa` em `8a95ef8`. Servidor local em `localhost:4331`, com D1 e R2 novos e 36 mídias de exemplo. As pessoas e os capítulos criados durante o ensaio ficaram no banco local.

## 1. O que foi conferido

Chromium no ambiente Linux, com toque emulado em 390 × 844 px, mouse em 1280 × 900 e 1920 × 1080 px, além de passadas em 1280 px com teclado e movimento reduzido. As passadas principais rodaram com Elizete e Gui nas três larguras. Usei Elizete para o teclado e Gui para movimento reduzido. Na exclusão dos capítulos da Elizete, troquei para Gui na etapa em que a regra pede um administrador.

| Fluxo | Resultado | Prova |
| --- | --- | --- |
| 1. Editar a ficha e os laços | **Certo.** | As duas entradas documentadas abriram ficha e laços. Gravações da ficha, filiação e proximidade sobreviveram à reabertura. O novo pai apareceu no grupo com o recado de família. Na ficha de Lucas Magno, Elizete não recebeu ação de editar a ficha nem de salvar a ficha aberta pelo endereço. O Gui também alterou o ano de uma fase do casal da Elizete e releu o valor. A exceção da barra para os cartões de edição segue `docs/regras/formularios.md:43`. |
| 2. Cadastrar pessoa e laço | **Defeito.** | Elizete conseguiu seguir por “Da família”, pular os pais e registrar casamento com alguém da família dela. A pergunta manteve o casamento depois de “Voltar” e de recarregar. Os cadastros de Elizete e Gui apareceram em Pessoas, na árvore e na busca de “Quem estava”. Marquei uma pessoa nova por perfil e avancei, gravando no rascunho. A escolha do caminho e o fim do guiado ficaram sem a barra. Campos mudaram de posição durante a abertura das perguntas. |
| 3. Mover foto para outra memória | **Defeito.** | Origem e destino refletiram a gravação. A foto chegou no fim, com a legenda. Ao mover a principal da origem, a próxima assumiu e a principal do destino permaneceu. O Gui, com acesso só aos dados de “A Mel no portão”, ficou sem a ação. Os dois históricos continuaram afirmando que nunca houve alteração. |
| 4. Capítulos | **Defeito.** | A criação e o “Salvo.” apareceram. As duas memórias marcadas entraram pela linha do tempo compartilhada, com 2025 antes de 2016 por padrão e a ordem trocada ao escolher antigas primeiro. O público salvo voltou marcado e ficou travado para um administrador diferente do autor. Gui converteu o próprio capítulo em época e Elizete ficou sem essa opção. “Voltar” na confirmação preservou o capítulo, e a exclusão confirmada o levou à lixeira. A edição mudou de posição quando a busca carregou. |

**Conferências de partida.** O primeiro `npm ci` precisou de cache gravável em `/tmp`. A primeira suíte bateu no limite de cinco segundos no teste de cópias. Na repetição com dois processos de teste, `npm run build` passou pela guarda, pela suíte com **3.277 testes aprovados e 88 pulados**, e pela compilação. Usei a configuração local do Astro em `/tmp` para o build. A contagem de partida do TypeScript 7.0.2 foi de 270 diagnósticos, com o compilador executado fora das dependências do projeto.

**Barra.** Em cada formulário percorrido, medi posição, rótulos, peso dos botões e visibilidade da mensagem de repouso. Nas telas com barra, “Voltar” estava à esquerda e a ação principal à direita. Reabri as páginas de destino para conferir as gravações e, nos formulários de pessoa nova, capítulo e foto, medi o último controle de conteúdo com a página rolada até o fim. A diferença do guiado está em F2.1.

### Teclado em 1280 px

Cada contagem parte do foco anterior ou do início da página que acabou de abrir. Aproximei o foco pelo Tab, usei Enter para abrir e enviar, espaço para marcar, setas na busca ou nas opções e Esc para fechar o “Adicionar” no fluxo 1. Registrei o foco visível, o estilo do controle e a sua posição em relação à barra. No controle de proximidade a moldura fica no grupo.

| Fluxo | Tabs até as ações |
| --- | --- |
| 1 | 17 até “Editar a ficha”, mais 8 até o ano e 11 até salvar a própria ficha ou 12 na da Vó Bela. 18 até “Editar laços”, 1 até abrir a filiação e 1 até a proximidade. Depois de reabrir, 2 até a opção da filiação e 8 até “Salvar”. Na Vó Bela, 7 até “Adicionar pai ou mãe”, 1 até a busca, 2 até a filiação e 8 até “Adicionar”. Esc fechou a nova abertura e devolveu o foco ao botão. |
| 2 | 19 até “Cadastrar pessoa”, 11 até o nome, 14 até “Continuar” e 1 até “Da família”. 15 até pular Pais. Na tela do casal, 1 até a busca e mais 1 para cada grupo de opções. 9 até “Guardar e adicionar mais alguém”, 14 até continuar, 4 até voltar para o casal, 14 até seguir de novo, 5 até concluir Filhos e 2 até a página da pessoa. |
| 3 | 33 até “Editar memória”, 32 até “Mover para outra memória”, 11 até a busca, 1 até o resultado e 2 até “Mover foto”. |
| 4 | 17 até “Novo capítulo”, 11 até o título, 5 até “Criar capítulo”, 11 até “Escolher memórias”, 12 até a busca, 1 até marcar, 19 para voltar à busca, 1 até marcar a segunda e 4 até “Salvar”. 16 até reabrir a edição, 15 até “Sobre o capítulo”, 1 até o título, 3 até abrir o público, 3 até a opção de público, 1 até a família e 2 até “Salvar”. Na exclusão, 11 até “Voltar” na confirmação e 12 até “Excluir capítulo” ao reabrir a confirmação. |

Com movimento reduzido, as passadas registradas dos quatro fluxos ficaram sem eventos de início de animação ou de transição nas telas e ações medidas. Nos controles comparados com a preferência normal, houve transições na mudança de opção e no foco dos botões.

## 2. O que foi corrigido

Nenhuma correção nesta sessão. A branch contém o relatório e as capturas.

## 3. O que foi encontrado

### F2.1. Duas telas do cadastro guiado ficam sem “Voltar”

Com Elizete a 390 px, em [Pessoas → Cadastrar pessoa](http://localhost:4331/pessoas/nova), preencha o nome e toque em “Continuar”. Em “Como Fulano se liga a vocês?”, a página oferece as duas escolhas e o link para todos os tipos de laço. Depois de “Da família” → Pais → Casal → Filhos, a tela “Fulano está no acervo” oferece “Ver a página de Fulano” e links de saída. Nos dois pontos o próprio formulário deixa de oferecer “Voltar” e a linha de estado. Nas perguntas entre eles, “Voltar” continua disponível à esquerda. A regra da barra inclui o guiado e pede “Voltar” em toda tela e todo passo. [Regra, `docs/regras/formularios.md:38–43`](../../regras/formularios.md#interação-dos-formulários) · [Escolha, 390 px](capturas-2026-12-10-fluxos-a/2-guia-escolha-sem-barra-390.png) · [Fim, 390 px](capturas-2026-12-10-fluxos-a/2-guia-fim-sem-barra-390.png)

### F2.2. Os campos de laço mudam de posição quando a busca fica pronta

Com Elizete a 390 px, cadastre alguém pelo [formulário de pessoa nova](http://localhost:4331/pessoas/nova) e escolha “Da família”. Recarregue a pergunta “Quem são os pais de Fulano?”. Primeiro aparecem a lista e o campo separado para um nome novo. Quando o script troca esses campos pela busca, a filiação e a ação “Guardar e adicionar mais alguém” sobem dentro da mesma pergunta. A mudança apareceu também em aberturas comuns, sem segurar o script. As duas capturas foram feitas segurando o carregamento do script até o primeiro quadro, para mostrar a mesma janela antes e depois. A regra pede que o conteúdo conserve o lugar. [Regra, `docs/regras/telas.md:9`](../../regras/telas.md) · [Antes, 390 px](capturas-2026-12-10-fluxos-a/2-guia-pais-antes-script-390.png) · [Depois, 390 px](capturas-2026-12-10-fluxos-a/2-guia-pais-apos-script-390.png)

### F3.1. Os dois históricos dizem que a memória nunca mudou após mover uma foto

Com Elizete a 390 px, abra [Formatura do ensino médio → Editar memória](http://localhost:4331/memorias/2010-formatura-do-gui/editar). Na foto “Com a Giovanna de vestido de festa”, toque em “Mover para outra memória”, escolha “A chegada do Gui” e confirme. O destino confirma o movimento e a foto aparece no fim, com a legenda. Abra “Histórico de alterações” em cada memória. Os dois mostram “Esta memória nunca foi alterada desde que foi registrada.”. Repeti com o Gui ao mover a principal de “Almoço de aniversário da Vó Bela” para “A receita do pão de queijo da Vó Bela”, com o mesmo texto. A regra geral diz que toda mudança fica registrada e pode ser revertida. [Regra, `docs/regras/site.md:9`](../../regras/site.md#estrutura-e-princípios) · [Histórico da origem, 390 px](capturas-2026-12-10-fluxos-a/3-historico-origem-390.png) · [Histórico do destino, 390 px](capturas-2026-12-10-fluxos-a/3-historico-destino-390.png)

### F4.1. As memórias do capítulo mudam de posição durante a abertura da edição

Com Elizete a 390 px, abra [Natais → Escolher memórias](http://localhost:4331/capitulos/natais/editar). A lista de memórias aparece embaixo da instrução. Assim que a busca abre acima dela, as memórias marcadas descem e as demais deixam de aparecer. Em capítulo recém-criado, o bloco “Sobre o capítulo” também mudou de posição em aberturas comuns, em 390, 1280 e 1920 px. A regra pede que o conteúdo conserve o lugar durante a abertura. As capturas de Natais mostram os dois quadros da mesma abertura, com o script segurado até a primeira captura. [Regra, `docs/regras/telas.md:9`](../../regras/telas.md) · [Antes, 390 px](capturas-2026-12-10-fluxos-a/4-capitulo-editar-antes-script-390.png) · [Depois, 390 px](capturas-2026-12-10-fluxos-a/4-capitulo-editar-apos-script-390.png)

| Achado | Peso sugerido | Por quê |
| --- | --- | --- |
| F2.1. Sem “Voltar” na escolha e no fim | **Espera** | A pessoa pode seguir pelo fluxo e sair pela página da pessoa, mas perde o caminho de retorno que as perguntas oferecem. |
| F2.2. Campos do guiado sobem durante a abertura | **Espera** | O salto muda o ponto de leitura em conexão lenta, mas a busca e a gravação continuam funcionando. |
| F3.1. Históricos afirmam que nada mudou | **Ação imediata** | O texto contradiz uma alteração que acabou de ser gravada nas duas memórias. |
| F4.1. Lista do capítulo muda de posição ao carregar | **Trava o que vem depois** | Os alvos da seleção mudam na tela que os administradores usam para reunir as memórias para o Natal. |

**Teste permanente para F3.1.** O teste de mover foto pode conferir que a operação aparece no histórico da origem e do destino após a gravação.

### Para o Gui decidir

Nenhum ponto de aparência ou gosto entrou no relatório.

## 4. O que não deu para conferir e por quê

- As passagens da galeria no fluxo 3 e a faixa de décadas ligada à rolagem ficaram fora da passada de movimento reduzido. A movimentação da foto foi feita pela edição, conforme a versão construída em 7/12.
- Safari no iPhone e rolagem pelo teclado do aparelho ficaram para um iPhone real. A sessão emulou o toque no Chromium.
- Homologação e produção ficaram fora da sessão. Na homologação, cabe ao Gui repetir as combinações de famílias com o espelho e confirmar que as memórias podem ser reunidas com a seleção esperada. A conferência de produção fica com o Gui depois da aprovação.

## O quê | Onde ver

| O quê | Onde ver |
| --- | --- |
| Ficha, pai novo e proximidade | [Vó Bela](http://localhost:4331/pessoas/vo-bela) → “Editar a ficha” e “Editar laços”; para proximidade, [Editar laços de Elizete](http://localhost:4331/pessoas/elizete/editar#lacos) → Pais → “Editar”. |
| Cadastro guiado | [Pessoa nova](http://localhost:4331/pessoas/nova) → “Continuar” → “Da família” → pule Pais → registre o casal → “Continuar” até “Ver na árvore”. |
| Mover foto e conferir os históricos | [Formatura do ensino médio](http://localhost:4331/memorias/2010-formatura-do-gui/editar) → “Mover para outra memória” numa foto → “A chegada do Gui”. Depois, [histórico da origem](http://localhost:4331/memorias/2010-formatura-do-gui/historico) e [histórico do destino](http://localhost:4331/memorias/1992-chegada-do-gui/historico). |
| Administrador que só corrige dados | [A Mel no portão](http://localhost:4331/memorias/2008-mel-no-portao/editar) como Gui → “Fotos”. |
| Criação, busca e exclusão de capítulo | [Capítulos](http://localhost:4331/capitulos) → “Novo capítulo” → “Escolher memórias”. Para ver o salto use [Natais → Escolher memórias](http://localhost:4331/capitulos/natais/editar). Para excluir, abra a edição de um capítulo de teste como Gui → “Excluir capítulo” → “Voltar” ou confirme. |
