# Editar memória numa tela só: as duas propostas (MEM-43, parte 1)

Conceito pedido pelo Gui em 2/12/2026 (Linear GUI-205). As duas propostas cumprem as decisões 1 a 4: a ficha toda numa página com um "Salvar", as fotos na mesma tela (escolher a da linha do tempo, mudar a ordem, tirar, acrescentar, escrever a legenda), o nome "Editar memória" e as permissões de hoje. A decisão 6 (o espaço de "Quem pode ver?") já vale nas duas e na nova memória.

## O que o Gui escolheu (2/12) e o que foi construído

A proposta A, com o bloco do título e do tipo na cor do tipo, que vem da B. A foto da linha do tempo continua escolhida à parte, em "Usar na linha do tempo". No computador, "Salvar" fica preso embaixo da tela, só com o mouse, sem cobrir o campo com foco nem o fim da página, e a lista das partes fica à esquerda. A tela construída está em `/memorias/<id>/editar`, e os endereços do conceito (`/editar/a` e `/editar/b`) saíram. As regras estão em [`docs/regras/formularios.md`](../../regras/formularios.md), "Editar memória", e o desenho em [`docs/visual.md`](../../visual.md).

Uma diferença da proposta A: a foto da linha do tempo abre a memória e a galeria (o site já lia as fotos com ela primeiro), então na tela construída ela fica no alto da fila, sem "Subir" nem "Descer", e a ordem escolhida é a das outras.

Capturas da tela construída: [390](final-390.jpg), [administrador, 390](final-admin-390.jpg), [1280, com o foco num campo e "Salvar" preso embaixo](final-1280-salvar-preso.jpg), [1920](final-1920.jpg).

As seções abaixo são o conceito da parte 1, como foi apresentado.

## Onde ver

Na prévia `tst-editar-memoria`, com a memória de exemplo "De carro até Porto Seguro" (criada pela Giovanna; Gui e Elizete estavam nela; o Lucas Magno é administrador e não estava):

- Proposta A: `/memorias/2013-estrada-ate-porto-seguro/editar/a`
- Proposta B: `/memorias/2013-estrada-ate-porto-seguro/editar/b`

O pedido sugeria `?proposta=a`. A regra 16 da guarda da produção (`scripts/formularios-gravar.mjs`) recusa `?proposta=` em `src/`, e o build parava, então cada proposta é um caminho. A página só existe onde há acervo de exemplo (prévias de teste e computador); na homologação e na produção ela responde 404.

## Proposta A: a ficha e as fotos em fila

![Proposta A, 390 px](a-390.jpg)

- **Celular:** uma coluna, as partes na ordem da memória: o que aconteceu (título e tipo), fotos, quando e onde, quem estava, capítulos e temas, quem pode ver, e no fim "Voltar para a memória" e "Salvar".
- **Fotos:** uma por linha, como a lista da nova memória: a foto revelada à esquerda, a posição ("2 de 5"), a legenda, o rádio "Usar na linha do tempo" e, embaixo, "Subir", "Descer" e "Tirar foto". A alça de três traços, à direita, arrasta a foto com o dedo ou o mouse; "Subir" e "Descer" servem ao toque, ao mouse e ao teclado. O botão que não leva a lugar nenhum fica apagado e o foco passa para o outro. Foto tirada fica no lugar, apagada, com "Desfazer", até salvar ([captura](a-foto-tirada-390.jpg)).
- **Computador:** o alto e a lista das partes à esquerda (com o mouse, a lista acompanha a rolagem), a ficha inteira na coluna de leitura à direita ([1280](a-1280.jpg), [1920](a-1920.jpg)).

**O que resolve.** Tudo à vista e tocável sem descobrir nada: cada foto traz os próprios controles, com nomes de botão conhecidos. A foto da linha do tempo é uma escolha à parte da ordem, como hoje (a principal não precisa ser a primeira da galeria).

**O que custa.** A página é longa no celular (cinco fotos ocupam quase duas telas). As fotos ficam pequenas, mais lista do que álbum. Com muitas fotos, "Subir" e "Descer" levam muitos toques para ir do fim ao começo; a alça resolve para quem arrasta.

## Proposta B: as fotos na mesa, a ficha ao lado

![Proposta B, 390 px](b-390.jpg)

- **Celular:** o título e o tipo num bloco na cor do tipo, como a abertura da página da memória (a cor muda junto quando o tipo muda). Embaixo, as fotos na mesa: três por linha no celular, com a legenda curta e o selo "Na linha do tempo" na primeira. Tocar numa foto a escolhe e abre o painel "Foto 3 de 5", com a legenda, "Mover para antes", "Mover para depois", "Usar na linha do tempo" e "Tirar foto" ([captura](b-foto-escolhida-390.jpg)). Com o mouse, a foto também se arrasta na mesa.
- **Computador:** a mesa à esquerda e a ficha à direita, lado a lado ([1280](b-1280.jpg), [1920](b-1920.jpg)); em 1920 a mesa ganha mais fotos por linha.

**O que resolve.** As fotos são o centro da tela e a ordem se vê de uma vez, como numa mesa. A tela fica mais curta e mais parecida com a memória publicada. No computador, a largura é bem usada.

**O que custa.** Um passo a mais: escolher a foto antes de agir sobre ela, e o painel fica longe da foto quando a mesa é grande. A foto da linha do tempo passa a ser sempre a primeira da ordem: "Usar na linha do tempo" leva a foto para o começo da galeria. É uma mudança de regra (hoje as duas coisas são separadas), e cabe ao Gui. No celular, o arrasto fica só com o mouse, para não brigar com a rolagem; o dedo usa os botões do painel.

## Para o administrador que não estava na memória

Nas duas, o Lucas Magno vê tudo, com a nota no alto ("Como administrador, você corrige os dados desta memória…"). O título fica travado, as fotos sem ordem nem legenda para mexer (só "Tirar foto", que segue `podeRemoverFoto`), "Quem pode ver?" e as famílias travados ([A](a-admin-390.jpg), [B](b-admin-390.jpg)). A data, o lugar, o tipo, quem estava, os capítulos e os temas ficam abertos.

## Ficha de crítica (`docs/critica.md`)

- **Produto e fluxo.** Corrigir uma memória publicada era o passo a passo da nova memória com outro nome. As duas propostas trocam isso por uma página que se lê de cima a baixo, no padrão do capítulo desde a MEM-23 (uma tela, um "Salvar").
- **Objetivos visuais.** Uma ideia forte por tela: em A, a ficha; em B, as fotos. As duas usam a foto revelada (polaroid) dos formulários, as peças de campo, opção, segmentado, linha de estado e zona de perigo, e só tokens. B traz a cor do tipo para o alto, como a página da memória.
- **Gestalt.** `npm run gestalt` passa nas seis telas novas (A e B, por quem criou, pelo administrador e com a foto escolhida), em 390 e 1280 px. Entre as partes, `--e-7`; dentro de cada parte, o espaço de sempre dos formulários.
- **Permissão (as quatro pessoas do "Ver como").** Giovanna (criou) muda tudo; Gui e Elizete (estavam nela) também, menos quem pode ver; Lucas Magno (administrador de fora) só os dados. Quem não pode editar é levado de volta à memória. A recusa no servidor fica para a parte 2, com a rota.
- **Tom e escrita.** Botões dizem o que acontece ("Subir", "Tirar foto", "Usar na linha do tempo"). Aspas curvas, sem travessão.
- **Larguras.** 320, 390, 640 (o 1280 com zoom de 200%), 844 × 390, 1280 e 1920 sem rolagem para o lado. Todo controle com 44 px de toque.
- **Teclado.** Em A, "Subir" e "Descer" mudam a ordem com o foco no botão, que anda junto com a foto; cada mudança é dita ao leitor de tela ("Foto 1 de 5, “Primeiro mergulho”."). Em B, Tab chega a cada foto da mesa, Enter a escolhe, e os botões do painel movem.
- **Movimento reduzido.** O único movimento é a sombra de quem é arrastado, e só sem a preferência de movimento reduzido.
- **Sem script.** A página lê tudo; no lugar da barra do "Salvar" fica o recado de sempre ("O site ainda não terminou de carregar.").
- **Não deu para ver.** Um iPhone de verdade (o arrasto pela alça foi testado com toque simulado) e uma pessoa mais velha usando.

## Recomendação

**A**, com duas coisas de B, se o Gui quiser: o bloco do título na cor do tipo e as fotos um pouco maiores no computador. A deixa cada ação ao lado da foto, com nomes conhecidos, e mantém a foto da linha do tempo separada da ordem, como é hoje. B é mais bonita no computador, mas pede um passo a mais no celular e muda uma regra.

## Capturas

`a-390.jpg`, `a-1280.jpg`, `a-1920.jpg`, `a-admin-390.jpg`, `a-foto-tirada-390.jpg`, `b-390.jpg`, `b-1280.jpg`, `b-1920.jpg`, `b-admin-390.jpg`, `b-foto-escolhida-390.jpg`. Todas com movimento reduzido, como a Giovanna (ou o Lucas Magno, nas do administrador).
