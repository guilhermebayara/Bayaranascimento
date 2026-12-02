# A memória como conversa de WhatsApp (MEM-35)

Situação: escrito em 2/12/2026 pela sessão MEM-35, junto com a prévia `tst-memoria-whatsapp`. **Espera a aprovação do Gui e as respostas às quatro perguntas do fim.** Nada daqui é regra ainda: as regras em vigor continuam as de `docs/regras/`. Este brief é para a sessão de construção, que não tem a conversa de onde ele saiu.

A prévia: `https://tst-memoria-whatsapp.memorias.bayara.com.br/memorias/2023-chico-chega`, entrando como Giovanna pelo "Ver como". O relatório dela, com o que é de verdade e o que é só aparência, está em [`docs/visual/memoria-whatsapp/leia-me.md`](../visual/memoria-whatsapp/leia-me.md), ao lado das capturas.

## De onde vem

O Gui recusou a MEM-34 (branch `tst-memoria-caixa-contar`, só capturas, na pasta memoria-caixa-contar de `docs/visual/` daquela branch): a caixa de contar com as coisas jogadas dentro, o recado de publicado com cara de erro e as peças com larguras diferentes. Em 2/12/2026 ele decidiu outro caminho:

1. **A conversa inteira, como um grupo.** As mensagens dos outros ficam em balões à esquerda, com o nome de quem mandou, como no grupo do WhatsApp. As de quem olha ficam à direita. Substitui a "conversa editada" sem balões de 1º/12 (a proposta B da E3, construída na MEM-30).
2. **Envio direto.** Cada mensagem entra na memória quando a pessoa envia, e quem vê a memória a vê. Não há rascunho de relato nem "Publicar relato". Apagar e editar depois funcionam como no WhatsApp.
3. **Uma proposta só, bem fiel.** Fidelidade ao WhatsApp vale mais que originalidade. Na dúvida, faz-se como o WhatsApp faz.

O motivo é reduzir o esforço de quem não é nativo digital, usando o que a pessoa já sabe usar. A Elizete manda áudio e foto no WhatsApp todo dia; "Publicar relato", rascunho e linha de estado são coisas que ela precisaria aprender.

Leia antes de construir: `CLAUDE.md`, `docs/regras/relatos.md`, `permissoes.md`, `ampliar.md`, `formularios.md`, `memoria.md` e `lixeira.md`, `docs/visual.md` ("Página da memória", "Movimento" e "Cuidados que custaram tempo") e o código da prévia, que serve de ponto de partida.

## O que continua como está

- A abertura da memória, a ficha, "Quem estava", a parede de fotos, a galeria, "Antes" e "Depois".
- O retrato, o nome na letra de mão, a paleta e o papel (`docs/visual.md`). Luz só, sem fundo escuro, também na prévia das fotos.
- Quem vê o quê. A mensagem segue o público da memória, e o relato que espera o sim (`ampliar.md`) continua valendo inteiro. Ninguém recebe no HTML o que não vê.
- Ninguém edita o que outra pessoa mandou. Os administradores também não.
- A memória nova (`/nova`) continua com rascunho: lá o rascunho é da memória inteira, que ainda não existe para ninguém. Só a aparência da caixa acompanha.

## O desenho

Capturas em `docs/visual/memoria-whatsapp/`. O código da prévia: `src/components/memoria/ConversaEmGrupo.astro` e `Balao.astro`, `src/visual/telas/papo.css`, `src/lib/cliente/grupo.ts` e `src/lib/conversa-em-grupo.ts` (a fila, testada em `testes/memoria-whatsapp.test.ts`).

**Onde fica.** A seção "Conversa" toma o lugar de "Relatos" e do lugar de contar, entre "Quem estava" e a parede. É um quadro recuado (`--papel-recuo`), de borda a borda no celular e na coluna de leitura no computador (até 48rem). O alto, a fila e a caixa têm a mesma largura.

**As bordas e os vãos** (pedido do Gui, 2/12, ao ver a prévia: a caixa tinha as laterais maiores que a borda de baixo). O quadro tem uma borda de dentro só (`--papo-borda`: 12 px no celular, 16 px no computador), igual no alto, na fila e na caixa, e igual dos lados e embaixo da caixa. As três peças da caixa (o "+" num círculo branco, o campo e o botão) têm a mesma altura, de 44 px, e 8 px entre elas. Entre balões da mesma pessoa, 4 px; quando muda quem fala, 12 px. Da última mensagem até a caixa, 20 px. O campo continua arredondado com o foco: o sistema põe o canto reto em todo foco do teclado (`base.css`), e as peças redondas da conversa repetem o próprio canto no foco, com um seletor mais específico, para valer em qualquer ordem do CSS (a prévia publicada mostrou o campo quadrado, e o servidor local não).

**O alto do quadro,** como o de um grupo: a foto da memória num círculo, o título e quem já está na conversa ("Você, Gui e Lucas Magno"). Só entram os nomes de quem quem olha vê.

**A fila.** Todas as mensagens que quem olha vê, na ordem em que foram mandadas, intercaladas (`conversaEmGrupo`). Dentro do que uma pessoa mandou, a ordem dela nunca se inverte. A mensagem de antes de a conversa guardar a hora fica no começo.

- Dos outros: à esquerda, balão branco. No primeiro balão de cada sequência, o retrato redondo ao lado e o nome à mão, na cor da família da pessoa. O canto de cima, do lado de quem fala, é reto: faz o papel da ponta do balão.
- De quem olha: à direita, no pastel da família dela, sem nome.
- No pé de cada balão, a hora no fuso de São Paulo. Nas de quem olha, o sinal: o relógio enquanto vai e um visto quando foi. Não há dois vistos nem visto azul: o site não sabe quem leu.
- Entre um dia e outro, a linha do dia no centro: "Hoje", "Ontem" ou "12 de março de 2023".
- "registrado por Elizete" ao lado do nome, nas mensagens de quem não acessa o site.
- Conversa vazia: "Conte como foi. Escreva, grave um áudio ou mande uma foto: a sua mensagem abre a conversa."

**A caixa de escrever,** no pé do quadro: o "+" dos anexos, o campo "Mensagem", que cresce com o texto, e o botão redondo na cor viva. Com o campo vazio, ele é o microfone; com texto, a seta de enviar. Sem a dica do Enter. No computador, Enter envia e Shift com Enter muda de linha, como no WhatsApp Web; no celular, o Enter do teclado muda de linha e quem envia é a seta.

**Onde a caixa mora.** No toque, ela fica no fim da conversa e anda com a página; com o teclado aberto, a rolagem do aparelho a deixa logo acima dele, com as últimas mensagens em cima (captura `390-11-teclado-aberto`). Com mouse, fica presa ao pé da janela enquanto a conversa está na tela. O motivo é a banda do Safari do iPhone (`docs/visual.md`, "Safari do iPhone e peças paradas"), e `testes/visual.test.ts` só aceita `sticky` com cursor. É a pergunta 1.

**Fotos.** "+", "Fotos" (uma ou várias) ou "Câmera". Abre a prévia, na tela inteira: a foto grande, a fila de miniaturas para passar de uma para outra, "+" para escolher mais, a lixeira para tirar a foto da vez, o campo "Adicione uma legenda…" e a seta. Cada foto tem a sua legenda. Enviadas, cada uma chega num balão com a legenda embaixo, na coluna `fotos.legenda` de sempre. Todas as fotos têm a mesma largura no balão. Tocar na foto abre a galeria da memória.

**Áudio.** Segurar o microfone grava: soltar envia, deslizar para o lado cancela, deslizar para cima trava. Um toque curto grava com trava, sem segurar: aparecem a lixeira, o relógio, a onda da voz e a seta de enviar. Pelo teclado, o botão grava travado. "+", "Áudio" manda um arquivo do celular. O balão tem o tocar, a onda, a duração e, tocando, a velocidade (1×, 1,5×, 2×). A transcrição aparece dentro do balão, embaixo da onda, como a transcrição de mensagem de voz do WhatsApp. Quem mandou escreve a transcrição pelas ações da mensagem ("Transcrição"); a automática (`relatos.md`, "Transcrição automática") continua desligada e, ligada, entra no mesmo lugar.

**As ações de uma mensagem.** No toque, segurar o balão. Com mouse, a seta que aparece no canto do balão, como no WhatsApp Web, ou o botão direito. Pelo teclado, a mesma seta, que recebe o foco. Abre uma folha (no celular, de baixo para cima):

- em cima, reagir: os quatro símbolos do site (Coração, Riso, Saudade, Eu estava lá), com o nome escrito, e quem marcou;
- "Responder", "Copiar" (texto);
- nas de quem olha: "Editar" (texto), "Legenda" (foto), "Transcrição" (áudio) e "Apagar";
- nas dos outros: "Responder em particular", que leva ao recado de hoje (`/memorias/<id>/recado?relato=<id>`, visto só por quem mandou e por quem recebe);
- "Compartilhar como imagem", o de hoje.

**Responder.** A faixa colada em cima da caixa, com o fio na cor viva, o nome e o começo da mensagem, e o X para cancelar. A mensagem enviada leva a citação em cima, dentro do balão. Tocar na citação leva à mensagem citada, que acende um instante.

**Editar.** Como no WhatsApp: o texto volta para o campo, com a faixa "Editar mensagem" em cima, e o botão vira um visto. Guardada, a mensagem ganha "Editada" ao lado da hora. A legenda e a transcrição usam a mesma faixa.

**Apagar.** A pergunta "Apagar esta mensagem? Ela some da conversa para todo mundo.", com "Cancelar" e "Apagar para todos". No lugar fica "Você apagou esta mensagem" (para os outros, "Esta mensagem foi apagada").

**Reagir.** A reação fica pendurada no pé do balão, com o símbolo e a conta. Tocar nela abre as ações, com quem marcou. Uma reação por pessoa em cada mensagem: escolher outra troca, e tocar na mesma tira.

**Por outra pessoa.** "+", "Por outra pessoa" abre a lista de quem não acessa o site (só quem quem olha vê). Escolhida a pessoa, uma faixa em cima da caixa diz "Escrevendo por Vó Bela. As mensagens entram com o nome de Vó Bela, registradas por você.", com o X para voltar. As mensagens entram à esquerda, com o retrato e o nome dela e "registrado por você".

**Sem script,** a leitura fica inteira (os áudios com o tocador do aparelho) e, no lugar da caixa, o recado de sempre (`SemScript.astro`).

**O que falta desenhar na construção:** deslizar o balão para o lado para responder (o gesto do WhatsApp; a prévia só tem o "Responder" das ações), a mensagem que falhou com "Tentar de novo" junto dela (hoje o recado fica embaixo da caixa), as dimensões da foto guardadas para a página não saltar quando a imagem chega, e a onda de verdade do áudio (a da prévia é desenhada a partir do número do áudio).

## O que muda em cada regra

Cada ponto diz o arquivo de `docs/regras/` que muda.

### Rascunho (`relatos.md`, "Primeiro publicar", "A linha de estado da janela", "O lugar de contar"; `formularios.md`, "Gravar a cada passo" no que toca à janela)

- **Numa memória publicada, relato nenhum nasce rascunho.** A primeira mensagem de uma pessoa cria o relato dela já publicado, e cada mensagem seguinte entra na hora.
- Saem: "Publicar relato", "Relato publicado.", a linha de estado da janela ("Só você vê até publicar", "Rascunho · só você vê", "Na memória · cada mensagem entra na hora"), "Continuar meu relato", "Mostrar aqui, para editar", o selo "Rascunho, só você vê" e o lugar de contar inteiro (`LugarDeContar.astro`).
- Fica o que a E4 pede para uma mensagem: enquanto vai, o relógio e o contorno tracejado; sem rede, "A mensagem não foi enviada. Sem conexão. Vai sozinha quando a internet voltar.", com "Tentar de novo", e ela vai sozinha quando a rede volta; com o servidor fora, "A mensagem não foi enviada. O site não respondeu agora.".
- O texto que a pessoa digitou e não enviou fica só no campo, naquele aparelho. Não é guardado no servidor. (No WhatsApp ele também fica só no aparelho.)
- A memória nova não muda: o relato da etapa "Relato" continua indo junto com a memória, rascunho enquanto ela for rascunho.
- "Subir" e "Descer" saem: a ordem é a do envio.

### Quem vê (`permissoes.md`, `ampliar.md`, `relatos.md`)

- **A mensagem não tem público próprio.** Ela segue o relato da pessoa (a parte dela na conversa), e o relato segue a memória, com a espera de `ampliar.md`. Nenhuma regra de `quem-ve.ts` muda.
- "Acrescentar relato a uma memória: qualquer pessoa que vê a memória, um relato por pessoa" passa a se ler "Mandar mensagem na conversa de uma memória: qualquer pessoa que vê a memória". O relato continua existindo no banco, um por pessoa, como o conjunto das mensagens dela.
- **O relato que espera continua esperando inteiro,** com as mensagens novas da mesma pessoa junto. Quem tem relato em espera vê, em cima da caixa, "As suas mensagens aqui aparecem só para quem via antes.", com a ação de sempre ("Liberar para toda a família") e "Liberar não tem volta.". É o mesmo formulário de `/api/avisos`, com o público conferido.
- **O relato que nasce depois de a memória abrir espera** (`relatoQueNasce`): a caixa manda o público que a página mostrava (`chaveDoPublico`), como hoje. A primeira mensagem de alguém numa página aberta antes da ampliação nasce só para o público que a página mostrava, e a pessoa recebe o pedido normal.
- Quem passou a ver não recebe nada do relato que espera: nem os balões, nem o nome no alto do quadro, nem a linha do dia de uma mensagem que não vê, nem a reação, nem a citação.
- A foto mandada pela conversa entra na memória (parede e galeria) na hora do envio. "Relato em rascunho segura as fotos" só vale para os rascunhos que já existem.

### Avisos de relato novo (`conta.md`, "Avisos"; `inicio.md`)

- O aviso de relato novo sai **uma vez por pessoa em cada memória,** na primeira mensagem dela (quando o relato nasce), para quem via o relato. As mensagens seguintes não geram aviso. É a regra de hoje ("uma vez só, ao publicar"), com o gatilho trocado.
- O texto do aviso continua sendo o começo do relato. Como agora ele sai na primeira mensagem, o aviso mostra o que havia naquele instante; a página que lista o aviso lê o texto de agora, como hoje.
- O cartão "Você estava lá e ainda não contou" continua, e leva à caixa (`#contar`). A linha de rascunho do Início e de "Sua conta" só aparece para os rascunhos que já existem.

### Citação (`relatos.md`, "Responder citando")

- **Qualquer mensagem pode responder a qualquer mensagem** que quem escreve vê na mesma memória: de outra pessoa ou dela mesma, com texto, foto ou áudio. Hoje só um texto cita, e só mensagem de outra pessoa.
- Continua: a citação fica na mensagem de quem cita; para quem não vê a mensagem citada, ou se ela for apagada, a citação some inteira (o nome e o trecho), e a mensagem fica.
- Saem "Citar um trecho no meu relato", no menu da voz, o "Citar" de cada mensagem e `?cita=`. `?cita=` passa a levar à conversa, sem citar.

### Reações (`memoria.md`, "Reações")

- **A reação passa a ser de cada mensagem,** e a do relato inteiro deixa de existir. A da memória inteira e a de cada foto, na galeria, continuam como estão.
- Uma reação por pessoa em cada mensagem, como no WhatsApp. Na memória e na foto, a regra de hoje (mais de um símbolo por pessoa) continua.
- Os quatro símbolos do site, desenhados, continuam (pergunta 3).
- Só reage quem vê a mensagem; quem não vê recebe o mesmo que para uma mensagem que não existe. Os nomes e a conta só contam quem a pessoa vê.
- "Eu estava lá" numa mensagem continua oferecendo "Entrar em Quem estava", como hoje.
- Sem script, a reação em mensagem não existe (a folha de ações é de script). A da memória continua funcionando sem script.

### Lixeira e histórico (`lixeira.md`; `relatos.md`, "Mudar uma mensagem é editar")

- **Editar** guarda a versão anterior do relato no histórico, como hoje, e marca a mensagem como editada. Só quem mandou vê o histórico e restaura.
- **Apagar** tira a mensagem da conversa para todos e deixa o lugar dela marcado ("Esta mensagem foi apagada"). Nada é apagado de vez: o texto fica na versão do histórico de quem mandou; a foto vai para a lixeira da memória, com o nome de quem tirou, como a foto removida de hoje; o áudio sai do relato e o arquivo continua no bucket.
- **Apagar a última mensagem pode.** O relato fica sem mensagem nenhuma, some da conversa e das contas (quem contou, "mais contadas", novidades) e continua no banco, para o histórico. Hoje a rota recusa ("Um relato publicado precisa de pelo menos uma mensagem").
- "Restaurar esta versão" continua trazendo os textos; o áudio e a foto que saíram voltam pela lixeira da memória (foto) ou não voltam (áudio, como hoje).
- Sem prazo para editar e apagar (pergunta 2).
- O rascunho de relato descartado continua na lixeira de quem escreveu, só para os rascunhos que já existem.

### Registrar por outra pessoa (`permissoes.md`; `relatos.md`, "A página do relato" e "O rascunho de quem não publicou primeiro"; `formularios.md`)

- **O caminho passa a ser a faixa "Escrevendo por Vó Bela",** na própria conversa, pelo "+". Para os 12 áudios da Vó Bela: "+", "Por outra pessoa", "Vó Bela"; depois "+", "Áudio", e escolher os arquivos.
- Quem pode: qualquer pessoa que vê a memória, por quem não acessa o site e ela vê. As mensagens ficam "registrado por" quem mandou.
- **Uma pessoa registra por cada pessoa em cada memória,** como hoje (pergunta 4). Quem mandou a primeira mensagem por Vó Bela é quem edita, apaga e responde ao pedido de liberar. Para os outros, Vó Bela não aparece em "Por outra pessoa" naquela memória, e eles podem "Responder em particular" a quem registrou.
- **Os rascunhos paralelos deixam de nascer.** Sem rascunho, não há dois rascunhos do mesmo relato. Dois envios ao mesmo tempo, por duas pessoas, pela mesma Vó Bela: o primeiro cria o relato e o segundo é recusado com "Esse relato já foi registrado por Fulano, e só quem registrou pode alterar." (o índice `relatos_um_publicado` já garante).
- Quem tem acesso e teve o relato registrado por outra pessoa (caso de antes do Natal) continua sem caixa naquela memória, com "O seu relato foi registrado por outra pessoa." e "Ver o meu relato".

### A página com `?por=` (`relatos.md`, "A página do relato")

- `/memorias/<id>/relato?por=<pessoa>` passa a levar a `/memorias/<id>?por=<pessoa>#contar`: a conversa, com a faixa "Escrevendo por" já posta. Antes, confere a memória, e quem não a vê recebe o mesmo que para uma memória que não existe. Um `por` que não pode (quem acessa o site, quem quem olha não vê, quem já foi registrado por outra pessoa) abre a conversa sem a faixa, sem dizer o motivo.
- A página do relato só continua existindo para o que sobrou de antes: o rascunho que quem olha registrava por outra pessoa e "o rascunho que ficou" (`obterRascunhoQueFicou`), com "Descartar este rascunho" e o texto para copiar. Quando não houver mais nenhum na produção, ela sai.

### O que mais lê o relato

Continuam lendo `relatos.texto`, que a gravação mantém igual às mensagens de texto que não foram apagadas: o trecho da abertura, as novidades do Início, "Nas palavras de Fulano" na página da pessoa, a busca, a imagem de compartilhar, o pedido de liberar ("o começo do relato") e o modo TV ("Ler tudo", `relatoNaTv`). Nenhum deles muda de regra. O modo TV com as mensagens chegando uma a uma continua em "Em aberto".

## Os rascunhos e relatos que já existem

Vale igual para a homologação e para a produção. Nenhuma migração publica, apaga ou muda quem vê o que já existe.

- **Relatos publicados.** Viram as mensagens da pessoa na conversa, sem mudar nada no que dizem nem em quem vê. Os que ainda não têm mensagens gravadas (lidos hoje pela derivação: os áudios, os parágrafos, as fotos) ganham as mensagens no banco, na mesma ordem, com a hora da publicação do relato (`publicado_em`, ou `criado_em` quando falta). Assim cada mensagem tem número e hora, e dá para reagir, responder e apagar uma por uma. A conversa de uma memória antiga mostra as pessoas na ordem em que publicaram.
- **Reações em relato.** Passam para a primeira mensagem do relato. Ninguém perde reação.
- **Rascunhos de relato de quem olha, em memória publicada.** Continuam rascunho, só de quem escreveu. Na conversa, só ela os vê, no fim da fila, tracejados, com "Só você vê" no pé, e um aviso em cima da caixa: "As 2 últimas mensagens estavam guardadas como rascunho, e só você vê.", com "Enviar agora" e "Descartar". Mandar uma mensagem nova leva as guardadas junto (o aviso diz isso). "Descartar" manda o rascunho para a lixeira dela, de onde volta por "Restaurar". Nada é publicado sem a pessoa tocar.
- **Rascunhos que quem olha registrava por outra pessoa** e **o rascunho que ficou.** Continuam na página do relato com `?por=`, como hoje, com a linha "O relato de Vó Bela que você está registrando está em rascunho." na conversa. Publicar por ali continua valendo até acabarem.
- **Rascunho de relato na lixeira.** Fica onde está; restaurado, volta como rascunho de antes.
- **Relatos em espera** (`so_para_nucleos`). Continuam em espera, com os pedidos abertos.
- **Homologação.** O espelho da produção traz a família e memórias de exemplo; os relatos de exemplo passam pela mesma migração. Não há nada a fazer à mão.
- **Produção.** A sessão não conta os rascunhos de lá (nunca toca a produção). A regra acima vale para quantos houver: cada pessoa encontra os seus na próxima visita.

## As rotas e o banco

### Banco (migrações novas, a partir da `117`; nenhuma existe na prévia)

1. **`117-mensagens-de-todos-os-relatos`:** grava em `relato_mensagens` as mensagens dos relatos que ainda não têm nenhuma (a mesma conta de `mensagensDerivadas`, em SQL, como `semearAudiosDeExemplo` já faz para os exemplos), com `enviada_em` igual a `COALESCE(publicado_em, criado_em)` do relato. Depois dela, a leitura derivada (`mensagensDoRelato` sem mensagens gravadas) só serve às cópias antigas restauradas.
2. **`118-mensagem-editada-e-apagada`:** três colunas novas em `relato_mensagens`, todas de texto e vazias de saída: quando foi editada, quando foi apagada e quem apagou (nomes sugeridos: editada_em, apagada_em e apagada_por). A mensagem apagada continua na tabela, sem o texto (`texto` vira `NULL`; o texto fica na versão do histórico), para o lugar dela aparecer. A citação (`cita_id`) já existe para todo tipo de mensagem.
3. **`119-reacoes-na-mensagem`:** refaz `reacoes` com `CHECK (alvo IN ('memoria', 'foto', 'mensagem'))`, pelo modelo da `081` (o SQLite não muda um `CHECK` no lugar). Na cópia, cada reação de `relato` vira uma de `mensagem`, apontando para a primeira mensagem do relato (por isso vem depois da `117`); a que sobrar sem mensagem fica de fora. As reações de teste da prévia, guardadas como `relato` de número negativo, não existem na produção nem na homologação; a migração as deixa de fora.
4. Nada muda em `relatos`: `situacao` continua aceitando `rascunho` (a memória nova e o que já existe), e a espera, o público conhecido e o registrado por continuam nele.

Cada coluna e tabela nova entra na cópia do acervo e fica fora da cópia para o espelho (é texto escrito por alguém): ver `docs/copia-no-drive.md` e `testes/esquema-da-copia.test.ts`. O espelho continua apagando reações e derivando as mensagens dos relatos de exemplo. A semente ganha uma conversa de exemplo com várias pessoas, horas diferentes, uma resposta, uma foto com legenda e um áudio, numa função própria protegida pela existência de um dos registros (`CLAUDE.md`, "Banco de dados").

### Rotas

- **`/api/relatos` continua sendo o único caminho de gravação da conversa,** em JSON, com a lista inteira das mensagens de quem conta, o código da intenção (`envio`), a marca da conversa (`marca`) e o público da página (`publico`). É o que a prévia usa, e é o que está coberto por `pedido-recusado`, `memoria-ler-e-contar`, `z-correcoes` e pelas revisões MEM-31 e MEM-32. Trocar por uma rota de uma mensagem por pedido simplificaria a marca e o 409, e fica como proposta para depois do Natal, sem construção agora. O que muda nela:
  - numa memória publicada, `situacao` é sempre `publicada` para o relato que nasce; o `rascunho` pedido é recusado com "Envio inválido." (o rascunho que já existe continua podendo ser gravado como rascunho pela página do relato, até acabar);
  - a lista vazia é aceita num relato publicado (apagar a última mensagem);
  - `citaId` vale em mensagem de qualquer tipo e pode apontar para mensagem do próprio relato; a conferência de quem vê a citada continua (`mensagensValidas`);
  - a mensagem que sai da lista é marcada como apagada (quando e por quem), em vez de a linha sumir; a que muda de texto ganha a marca de editada;
  - a resposta devolve, por mensagem, `enviadaEm` e as duas marcas novas (editada e apagada).
- **`/api/reacoes`:** o alvo `mensagem` de verdade (na prévia ele só existe onde há acervo de exemplo e fica guardado como relato negativo; isso sai). O alvo `relato` sai. Na mensagem, marcar um símbolo tira o outro da mesma pessoa no mesmo lote.
- **`/api/lixeira`:** "Descartar" o próprio rascunho de relato de antes (hoje `descartar-relato` só serve ao rascunho que ficou).
- **`/memorias/<id>/relato`:** o redirecionamento de `?por=` (acima).
- **`/api/fotos`, `/api/audios`, `/api/transcricao`, `/api/avisos`:** sem mudança.
- **Página:** `src/pages/memorias/[id].astro` deixa de ler `?conversa=antes`, `?cita=` e `?voz=`; `Vozes.astro`, `LugarDeContar.astro`, `Voz.astro`, `contar-na-memoria.ts` e `vozes.css` saem, com os testes que os leem reescritos para a conversa. `Janela.astro` e `cliente/conversa.ts` ficam só para a memória nova e para a página do relato do que sobrou.

Cada rota mexida ganha o caso em `testes/pedido-recusado.test.ts`. `src/lib/servidor/quem-ve.ts` não ganha regra nova: a mensagem usa `veORelato`.

## A lista fechada de pontos de permissão, para a revisão de outra família

A revisão confere cada ponto no código construído, com os quatro perfis do "Ver como" e os casos escondidos de `testes/apoio/casos-escondidos.ts`. O que não estiver nesta lista não muda de regra.

1. **Ler a fila.** Cada balão vem de um relato que `listarRelatos` devolveu para quem olha. Relato que espera não chega a quem passou a ver; rascunho de antes só chega a quem o registrou; relato de quem quem olha não vê não chega.
2. **O alto do quadro.** Os nomes de "quem está na conversa" e qualquer conta saem só dos balões que quem olha recebeu.
3. **A linha do dia e a hora.** Nenhuma linha do dia nasce de uma mensagem que quem olha não vê.
4. **A citação.** Para quem não vê a mensagem citada, o balão chega sem o bloco da citação: sem nome, sem trecho e sem o número da mensagem citada no HTML.
5. **A mensagem apagada.** O lugar dela chega sem o texto, sem o endereço do áudio e sem a foto. Quem não via o relato não recebe nem o lugar.
6. **As reações.** A rota confere a mensagem (publicada, desta memória, num relato que quem reage vê) e responde igual para a que não existe e para a que não se vê. Os nomes de quem marcou passam por `pessoasQueONaoVe`.
7. **Enviar.** Só quem vê a memória; a memória precisa estar publicada; `por` é a própria pessoa ou alguém que não acessa o site e que ela vê; ninguém manda por quem já tem relato registrado por outra pessoa.
8. **O público de quem envia.** O relato que nasce confere o público que a página mostrava (`relatoQueNasce`, `aPaginaPodeTerMostrado`); o que a tela não oferece é recusado.
9. **A mensagem nova num relato em espera** continua em espera, e o aviso em cima da caixa diz isso a quem escreve.
10. **Editar e apagar.** Só quem registrou. Administrador não edita nem apaga mensagem de outra pessoa (continua podendo tirar uma foto, pela regra de hoje, com o nome dele).
11. **A foto pela conversa.** Só prende foto solta que a própria pessoa enviou (`fotosQueEntram`). A foto entra na memória no envio; apagada, vai para a lixeira da memória. O endereço do arquivo continua conferindo quem vê (`sqlDoAcessoAFoto`).
12. **O áudio.** `/audios/<chave>` continua conferindo quem ouve; o áudio de uma mensagem apagada ou de um relato em espera não toca para quem não vê.
13. **Os moldes e as listas da página.** Os retratos e nomes de "Por outra pessoa" só trazem quem quem olha vê (`listarIntegrantesQueVe`), sem quem acessa o site.
14. **`?por=`.** O endereço não revela se existe relato, rascunho ou espera daquela pessoa: o `por` que não pode abre a conversa sem faixa e sem recado.
15. **O aviso de relato novo.** Sai uma vez, só para quem vê o relato naquele instante; nada sai para quem passou a ver enquanto ele espera.
16. **"Responder em particular".** O recado continua visto só por quem mandou e por quem registrou o relato; a página responde como inexistente para um relato que quem olha não vê.
17. **Os rascunhos de antes.** "Enviar agora" e "Descartar" só para quem registrou; para os outros, o rascunho responde como se não existisse.
18. **O que lê `relatos.texto`** (abertura, novidades, busca, TV da sala, compartilhar, pedido de liberar): o texto não leva mensagem apagada, e os filtros de quem vê são os de hoje.
19. **A cópia e o espelho.** As colunas novas entram na cópia do acervo e ficam fora da cópia para o espelho; a guarda (`scripts/copia-para-o-espelho.mjs`) continua passando.
20. **A prévia não vaza para a construção.** Saem `?conversa=antes`, o desvio por `import.meta.env.VITEST` na página e a reação guardada como relato negativo (`CHAVE_DA_REACAO_NA_MENSAGEM`).

## Perguntas ao Gui

Só o que não se resolveu fazendo como o WhatsApp. Cada uma com a recomendação.

1. **No celular, a caixa fica no fim da conversa ou presa embaixo da tela?** No WhatsApp ela fica presa. Aqui, uma peça presa na borda faz o Safari do iPhone desenhar a banda, e os testes proíbem. Na prévia, ela fica no fim da conversa: "Contar como foi" leva até ela, e com o teclado aberto ela fica logo acima dele, como no WhatsApp. **Recomendo deixar assim** e conferir no seu iPhone. A alternativa que repensa a tela: a conversa abre na tela inteira, por cima da memória, com o alto, a fila rolando por dentro e a caixa embaixo (igual ao WhatsApp, mas com uma tela a mais para entrar e sair).
2. **Editar e apagar têm prazo?** No WhatsApp, editar vale por 15 minutos e apagar para todos, por cerca de dois dias. **Recomendo sem prazo:** o acervo é para a vida toda, e corrigir um nome daqui a um mês é uso normal. "Editada" e "Esta mensagem foi apagada" continuam aparecendo, como lá.
3. **As reações são os quatro desenhos do site ou os emojis do WhatsApp?** A regra de hoje é "nunca emoji do aparelho" (17/11). **Recomendo manter os quatro desenhos,** na barra de cima das ações, como a barra de reações de lá, com uma reação por pessoa em cada mensagem.
4. **Por quem não acessa o site, uma pessoa registra em cada memória, ou várias?** No WhatsApp cada um só fala por si, então não há resposta de lá. **Recomendo uma, como hoje:** quem mandou primeiro por Vó Bela cuida das mensagens dela naquela memória, e os outros falam com essa pessoa por "Responder em particular". Várias pessoas registrando pela mesma pessoa pede guardar quem registrou em cada mensagem e decidir quem responde ao pedido de liberar.

Textos novos de interface, que são decisão do Gui e estão na prévia como proposta: o título "Conversa" no lugar de "Relatos"; "Responder em particular" no lugar de "Deixar um recado para Fulano"; "Apagar para todos"; "Escrevendo por Vó Bela"; "Você apagou esta mensagem".

## Ordem de construção e conferências

1. As migrações `117` a `119`, com `scripts/migracoes.mjs` e os testes de esquema passando, e a semente da conversa de exemplo.
2. A rota (`/api/relatos`, `/api/reacoes`, `/api/lixeira`), com os casos de `pedido-recusado`.
3. A página, a partir dos arquivos da prévia; saem os de antes e o desvio da prévia.
4. O redirecionamento de `?por=` e o que sobrou da página do relato.
5. Os documentos: as regras deste brief entram em `docs/regras/` (os arquivos citados em cada ponto) e em `docs/visual.md`, "Página da memória"; o brief vai para `docs/historico/briefs/`.

Antes do PR para a `homologa`: `npm run build`; `npm run gestalt`; a conversa em 390, 1280 e 1920 px, por teclado e com movimento reduzido; os quatro perfis do "Ver como"; e a lista para o Gui conferir no iPhone (a caixa com o teclado aberto, segurar para gravar, a prévia das fotos, a banda do Safari).
