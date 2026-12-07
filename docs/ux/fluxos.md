# Fluxos (QA de UX, 6/12/2026)

Rodada MEM-66, aberta pelo Gui com o foco nos fluxos e na reta do Natal (o site vai ao ar para a família em 25/12). Segue `docs/qa-ux.md`, com duas diferenças pedidas para esta rodada: o inventário de tokens (`inventario.md` e `padroes.md`) e a arrumação da etapa 6 ficaram de fora, e nada mudou no código. O que achei no caminho sobre padrões está numa seção curta no fim.

A rodada anterior, de 16/11/2026, está em [`../historico/ux/fluxos.md`](../historico/ux/fluxos.md).

## Como foi feito

- Branch `qa-ux-2026-12-06`, nascida da `homologa` em d7928c3. No começo: `npm test` passou (181 arquivos, 3118 testes, 84 pulados) e `npm run build` terminou sem erro.
- Servidor local (`npm run dev`) com a barra do Astro desligada e o acervo de exemplo. Perfis pelo "Ver como": a Elizete (quem recebe o presente, sem administrar) em todos os fluxos, e o Gui (administrador) no cadastro guiado, nas fotos da memória e na Administração. A Giovanna, só para comparar o cadastro de pessoa.
- Larguras de 390 px e 1280 px. Capturas com o Playwright em [`capturas/`](capturas/), só do acervo de exemplo. As pessoas "Marta Souza", "Helena Prado" e o capítulo "Viagens com a Vó Bela" que aparecem nelas foram criados nesta rodada, no banco local.
- Um caminho de cada fluxo só pelo teclado, em 1280 px, contando os Tabs até cada ação e conferindo o anel de foco.
- As telas e as interações dos fluxos com movimento reduzido (`prefers-reduced-motion: reduce`), contando as animações que ainda rodam, e a mesma passada sem a preferência, para comparar.

**O que não deu para conferir.** As fotos e os retratos de exemplo não carregam no servidor local (o bucket local está vazio; as fotos de exemplo moram no bucket de teste), então as capturas mostram a moldura vazia. Não testei com leitor de tela de verdade (VoiceOver ou TalkBack), nem num celular de verdade: o toque foi emulado no Chromium. O login do Cloudflare Access (o e-mail com o código) fica fora do site e não roda no computador.

## Peso de cada achado

Pela regra "A gestão dos achados" do `CLAUDE.md`, lida para o dia 25: quase tudo aberto a todos, o uso alto no começo e a maioria entrando pelo celular.

- **Ação imediata:** quebra um uso que acontece de verdade no dia 25, ou um texto afirma algo falso.
- **Trava o que vem depois:** entra antes da próxima feature.
- **Espera:** o resto, inclusive o caso de borda que não corresponde ao uso real da família.

Os achados de cada fluxo levam um código (A para ação imediata, T para trava, E para espera), e a lista completa está em "Achados por peso".

## 1. Editar a ficha e os laços

Capturas: [`1-editar-pessoa-390`](capturas/1-editar-pessoa-390.png), [`1-ficha-aberta-390`](capturas/1-ficha-aberta-390.png), [`1-ficha-salva-390`](capturas/1-ficha-salva-390.png), [`1-adicionar-pai-390`](capturas/1-adicionar-pai-390.png), [`1-pai-adicionado-390`](capturas/1-pai-adicionado-390.png), [`1-editar-elizete-390`](capturas/1-editar-elizete-390.png), [`1-editar-casal-390`](capturas/1-editar-casal-390.png), [`1-editar-elizete-1280`](capturas/1-editar-elizete-1280.png), [`1-ficha-aberta-1280`](capturas/1-ficha-aberta-1280.png).

**Hoje** (a Elizete corrige o nascimento da Vó Bela e acrescenta o pai dela)

1. Na página da Vó Bela, "Editar página e laços".
2. No celular, a primeira tela é o título e o índice: "Ficha", "Laços · 2", "Pais · ninguém", "Casal · ninguém", "Filhos · 2", "Seu laço do coração com Vó Bela · ninguém". A ficha começa abaixo da dobra, fechada num resumo.
3. Rola, toca em "Editar a ficha". Abre a ficha inteira: "Quem é", "Datas", a foto, "Sobre" e "Família", com "Salvar página" no fim do cartão.
4. Muda o ano e toca em "Salvar página". A página volta para a da Vó Bela, com "Página salva.".
5. Para o pai, volta em "Editar página e laços", toca em "Adicionar" no grupo "Pais", escreve "Vô Arlindo", escolhe "Cadastrar Vô Arlindo" e "Adicionar". A página recarrega e para no grupo dos laços.
6. Para mexer num casal: "Editar o casal" abre o cartão com a proximidade no alto e as fases numa lista ("1. Casamento · Mudar", "2. Separação · Mudar"). O ano de cada fase só aparece depois de "Mudar".

**Onde a pessoa hesita ou volta**

- **A porta é uma só para duas tarefas.** Quem veio corrigir uma data passa pelo índice dos laços e precisa abrir a ficha; quem veio pôr um laço vê primeiro a ficha. No computador o índice fica numa coluna à parte e funciona bem; no celular ele ocupa o primeiro terço da tela e repete os grupos que vêm logo abaixo (E1).
- **Salvar a ficha tira a pessoa da edição.** Quem queria corrigir a data e depois o pai faz o caminho duas vezes (passos 4 e 5). Os laços, ao contrário, ficam na edição depois de salvar (E2).
- **O recado do laço fica fora da tela.** Depois de "Adicionar", a página recarrega e rola até `#lacos`; o recado "Laço adicionado. Vô Arlindo entrou na família Bayara. Para trocar, edite a página da pessoa." fica acima, fora da tela. A pessoa vê o nome na lista e não lê que ele entrou numa família (T2). O recado também não diz de quem é "a página da pessoa": na página da Vó Bela, "a pessoa" pode ser ela.
- **Quem entra pelo nome sem "Ela" ou "Ele"** aparece como "pai ou mãe de Vó Bela" (E7).
- **As fases do casal** escondem o ano atrás de "Mudar", e a proximidade com o ex vem antes delas no cartão (E3).
- No mesmo cartão, "Pais · ninguém" no índice e "Pais · nenhum ainda." no grupo (E11). No casal, "Ver o laço" fica solto embaixo do retrato, fora da coluna do nome, em 390 px (E12).

**Recomendação**

Duas portas na página da pessoa, cada uma levando à mesma página de edição no lugar certo: "Editar a ficha" abre com a ficha aberta (o `#ficha` já faz isso) e "Editar laços" abre em `#lacos`. No celular, o índice some ou vira uma linha curta de saltos, porque a página já mostra os grupos logo abaixo. O recado de cada laço aparece dentro do grupo em que o laço entrou, onde a página para (decisão D3, achados E1, E2 e T2).

**Descartada:** separar ficha e laços em duas páginas. A página única foi decisão do Gui (18/11) e funciona no computador; o atrito é só a entrada e o índice no celular.

## 2. Cadastrar pessoa e laço

Capturas: [`2-pessoa-nova-390`](capturas/2-pessoa-nova-390.png), [`2-pessoa-nova-1280`](capturas/2-pessoa-nova-1280.png), [`2-depois-de-cadastrar-elizete-390`](capturas/2-depois-de-cadastrar-elizete-390.png), [`2-depois-de-cadastrar-elizete-1280`](capturas/2-depois-de-cadastrar-elizete-1280.png), [`2-como-se-liga-390`](capturas/2-como-se-liga-390.png), [`2-guiado-pergunta1-390`](capturas/2-guiado-pergunta1-390.png), [`2-guiado-casal-390`](capturas/2-guiado-casal-390.png), [`2-guiado-casal-preenchido-390`](capturas/2-guiado-casal-preenchido-390.png), [`2-guiado-casal-adicionado-390`](capturas/2-guiado-casal-adicionado-390.png), [`2-guiado-casal-1280`](capturas/2-guiado-casal-1280.png), [`2-guiado-fim-390`](capturas/2-guiado-fim-390.png), [`2-laco-do-coracao-390`](capturas/2-laco-do-coracao-390.png).

**Hoje, como administrador** (o Gui cadastra a Helena Prado, casada com o Tio Paulo)

1. Pessoas → "Cadastrar pessoa". "Quem é" e "Datas" à vista, "Foto e história" recolhido, a barra com "Voltar" e "Cadastrar pessoa".
2. "Pessoa cadastrada. Agora, os laços." e a pergunta "Como Helena Prado se liga a vocês?", com "Da família" e "Do coração".
3. "Da família": três perguntas, uma por tela ("Quem são os pais", "tem ou teve um casal?", filhos), cada uma com a busca, "Adicionar" e "Continuar".
4. No casal, "Estão juntos hoje?" já vem em "Sim" e "Como estão hoje?" já vem em "Casamento".
5. "Adicionar" recarrega na mesma pergunta, com "Tio Paulo · casamento" e "Adicionar mais alguém" aberto.
6. A tela final: "Helena Prado está no acervo", o que foi cadastrado, "Ver a página de Helena Prado" e as ações de texto.

**Hoje, sem administrar** (a Elizete cadastra a Marta Souza)

1. Os mesmos passos 1 e 2 até "Pessoa cadastrada. Agora, os laços.".
2. Em vez da pergunta, a página mostra só "Seu laço do coração com Marta Souza" e "Parentes de fora das famílias", com "Concluir". Não há "Da família", nem Pais, Casal ou Filhos. A Elizete não consegue dizer que a Marta é, por exemplo, nora da irmã dela.

**Onde a pessoa hesita ou volta**

- **Quem não administra cadastra e fica sem saída para a família** (T1). A página de edição decide se mostra os laços de árvore olhando só a pessoa nova (`podeMexerEmLaco(usuario, [pessoa])`, em `src/pages/pessoas/[id]/editar.astro`), e a pessoa nova ainda não tem família. A regra de `docs/regras/permissoes.md` deixa criar o laço quando algum dos envolvidos divide família com quem cadastra, e a rota de laços confere os dois envolvidos; quem fica mais estrito é a página. O mesmo vale para quem foi cadastrado pelo nome em "Quem estava?" numa memória: a pessoa entra sem família, e a Elizete não consegue pô-la na árvore depois. Na mesma tela, o grupo "Parentes de fora das famílias" sugere que a Marta é de fora, quando ela só ainda não tem laço.
- **O recado do laço fica acima da tela** também no guiado: depois de "Adicionar", a página para em `#guia`, e "Laço adicionado. Helena Prado entrou na família Bayara. Para trocar, edite a página dela." fica fora de vista (T2). A linha "Tio Paulo · casamento" aparece, mas a família escolhida para a Helena não.
- **O casal nasce casado** (E4). Com "Sim" e "Casamento" marcados de saída, quem cadastra um namoro e não olha as pílulas grava um casamento. A regra de 2/12 não diz qual opção vem marcada.
- **Dois "Adicionar" na mesma tela do casal**: "Adicionar o que aconteceu depois", no meio do formulário, e o "Adicionar" da barra. Com "Continuar" do lado, a pessoa tem três botões que parecem levar adiante (E15).
- **O laço do coração na página de outra pessoa**, em 390 px, fica numa caixa dentro de outra dentro do cartão do grupo, e o exemplo do campo "Nome do laço" é cortado ("Ex.: amigo-irmão, afilhada") (E5).
- **A tela final não leva à árvore.** "Como a pessoa nova chega à árvore" é uma das perguntas de `docs/qa-ux.md`: hoje é "Ver a página de Helena Prado" e, lá, "Ver na árvore" (E14).

**Recomendação**

A página de edição segue a regra dos envolvidos para quem acabou de cadastrar: o guiado "Da família" aparece também para quem não administra, e o laço só é recusado, com o recado de sempre, quando a outra pessoa escolhida não divide família com quem cadastra. "Parentes de fora das famílias" só aparece quando a pessoa já tem algum laço que a deixa de fora (decisão D2). No casal, nenhuma fase marcada de saída (decisão D4). A tela final ganha "Ver na árvore", partindo da pessoa nova.

"Adicionar parente direto pela árvore" (em "Em aberto" de `docs/decisoes.md`): a versão simples, "Adicionar parente" na ficha da pessoa na árvore, levando ao cadastro com a pessoa de partida e o laço preenchidos, encaixa neste fluxo sem mexer no desenho. Ela depende de D2: sem ela, quem não administra cairia na mesma saída fechada. Fica para depois do Natal.

**Descartada:** abrir os laços de árvore da pessoa nova para qualquer um que a cadastrou, sem olhar a outra pessoa. Mudaria quem pode o quê, que é decisão do Gui, e a recomendação acima já cabe na regra que existe.

## 3. Mover uma foto para outra memória

Capturas: [`3-menu-da-memoria-390`](capturas/3-menu-da-memoria-390.png), [`3-foto-aberta-390`](capturas/3-foto-aberta-390.png), [`3-editar-fotos-390`](capturas/3-editar-fotos-390.png), [`3-editar-fotos-1280`](capturas/3-editar-fotos-1280.png).

Não existe. Como pedido, aqui ficam só o lugar onde a pessoa procuraria e o atrito, sem tela nova.

**Onde a pessoa procuraria, na ordem do mais provável**

1. **Em "Editar memória", na linha da foto**, ao lado de "Subir", "Descer" e "Tirar foto". É onde mora tudo o que se faz com uma foto da memória desde a MEM-43, e "Tirar foto" é o gesto mais parecido.
2. **Na foto aberta (a galeria)**, ao lado de "Baixar a foto": quem está vendo a foto e percebe que ela é de outro dia.
3. **No menu da memória** (os três pontos), que hoje tem "Compartilhar como imagem", "Editar memória" e "Histórico de alterações". Menos provável, porque o menu é da memória e não de uma foto.

**O que ela faz em vez disso, hoje**

1. Abre a foto e toca em "Baixar a foto".
2. Vai à outra memória e toca em "Acrescentar fotos", escolhendo o arquivo baixado. A foto entra de novo no bucket, sem a legenda.
3. Volta à primeira memória, "Editar memória", "Tirar foto" e "Salvar". A foto vai para a lixeira daquela memória.

São três telas, uma cópia a mais do arquivo e a legenda reescrita à mão. Só faz o passo 3 quem pode editar a memória (quem criou, quem estava, e os administradores com as travas de sempre); a foto mandada pela conversa só sai pelas mãos de quem a mandou.

**Peso:** espera (E9). No dia 25 o uso alto é ver e contar; foto no lugar errado acontece mais quando muita gente manda fotos pela conversa, nos dias seguintes. Quando entrar, o lugar recomendado é o 1, ao lado de "Tirar foto", com a foto da conversa fora da primeira versão.

**Construído em 7/12 (Gui):** "Mover para outra memória" ao lado de "Tirar foto", como recomendado, com a foto da conversa fora. A regra está em `regras/formularios.md` e `regras/permissoes.md`.

## 4. Capítulos: criar, juntar memórias e editar

Capturas: [`4-capitulos-390`](capturas/4-capitulos-390.png), [`4-capitulo-novo-390`](capturas/4-capitulo-novo-390.png), [`4-capitulo-criado-390`](capturas/4-capitulo-criado-390.png), [`4-capitulo-1280`](capturas/4-capitulo-1280.png), [`4-capitulo-editar-390`](capturas/4-capitulo-editar-390.png), [`4-capitulo-editar-1280`](capturas/4-capitulo-editar-1280.png), [`4-capitulo-marcadas-390`](capturas/4-capitulo-marcadas-390.png).

**Hoje** (a Elizete cria "Viagens com a Vó Bela" e junta duas memórias)

1. Memórias → Capítulos → "Novo capítulo". Título, "Reunido" ou "Por período", "Texto de abertura" recolhido e "Solto · toda a família vê · Mudar". "Criar capítulo".
2. A página do capítulo abre vazia: "0 memórias", o botão cheio "Nova memória neste capítulo", o link "Escolher memórias e editar" e, embaixo, "Este capítulo ainda não tem memórias. Use “Escolher memórias e editar”, no alto, para escolher.".
3. "Escolher memórias e editar": a busca "Título ou ano" e "Sobre o capítulo" recolhido. A lista só aparece depois de escrever.
4. Busca "Natal", marca duas, "Salvar". Volta para o capítulo, com as duas memórias.

**Onde a pessoa hesita ou volta**

- **Os recados do capítulo se perdem** (T3). A rota manda "Capítulo criado. Agora é só colocar as memórias nele." e, ao salvar, "Salvo." no endereço (`?ok=`), mas a página do capítulo não lê o `ok`: nenhum dos dois aparece. A regra de `docs/regras/capitulos.md` diz que depois de salvar o recado é "Salvo.".
- **A ação cheia é a outra** (T3). No capítulo reunido recém-criado, o próximo passo é escolher memórias que já existem, e a frase do estado vazio diz isso; mesmo assim, o botão cheio é "Nova memória neste capítulo", e "Escolher memórias e editar" é texto.
- **A busca só acha por título ou ano** (T4). "Vó Bela" acha uma memória (a que tem o nome dela no título), e "Belo Horizonte", uma. Para juntar "as viagens com a Vó Bela", a pessoa precisa lembrar o título de cada uma. Os capítulos estão sendo montados agora, pelos administradores, para o Natal.
- No celular, a página do capítulo vazio termina com dois botões cheios na mesma tela: "Nova memória neste capítulo" e, no rodapé, "Contar uma memória" (ver E10).

**Recomendação**

A página do capítulo mostra o recado do `?ok=` como a da pessoa e a da memória já fazem. No capítulo reunido sem memórias, "Escolher memórias" vira o botão cheio e "Nova memória neste capítulo", texto (decisão D6). A busca da edição passa a achar também por quem estava e pelo lugar, com a mesma lista de resultados.

**Descartada:** mostrar a lista inteira das memórias aberta na edição, para marcar sem buscar. São 91 no acervo de exemplo e serão centenas na produção: no celular, a lista empurraria "Salvar" e "Sobre o capítulo" para longe.

## 5. A chegada no Natal

Capturas: [`5-carta-390`](capturas/5-carta-390.png), [`5-carta-1280`](capturas/5-carta-1280.png), [`5-inicio-depois-da-carta-390`](capturas/5-inicio-depois-da-carta-390.png), [`5-inicio-depois-da-carta-1280`](capturas/5-inicio-depois-da-carta-1280.png), [`7-ja-entraram-390`](capturas/7-ja-entraram-390.png).

**Hoje: como cada pessoa ganha o acesso**

1. Um administrador põe o e-mail da pessoa na política do Cloudflare Access da produção.
2. No mesmo painel, edita o segredo `ACESSOS`, um JSON numa linha só, ligando o e-mail ao id da pessoa no banco (`docs/publicar.md`).
3. No dia 25, na festa, o Gui, a Giovanna ou o Magno fazem o primeiro login no celular de cada pessoa (o código chega por e-mail) e põem o ícone na tela inicial (item "Login no dia 25", em `docs/decisoes.md`).
4. Dentro do site, "Já entraram", em "Cuidar do acervo", mostra quem já entrou alguma vez.

**Hoje: a primeira visita**

1. A tela é só a carta: "Natal de 2026", "Oi, Elizete,", o texto, as assinaturas à mão, "Abrir o acervo" e "Ver na TV", e três polaroids.
2. "Abrir o acervo" leva ao Início. De 24 a 26, o cartão "Na TV da sala" vem antes de tudo; depois "Oi, Elizete. Que bom que você chegou.", "Você no acervo", "Você estava lá e ainda não contou", "No Natal, em outros anos" e os aniversários.

**Onde a pessoa hesita ou volta**

- **Os dois toques da carta estão colados** (A1). Em 390 px, "Abrir o acervo" e "Ver na TV" ficam na mesma linha sem espaço entre eles (o fim do botão encosta no começo do link). É o primeiro toque de cada pessoa da família no presente, quase todas no celular; um toque um pouco à direita abre o modo TV.
- **Uma vírgula tranca a família inteira** (A2). `lerAcessos` (`src/lib/servidor/acesso.ts`) devolve um mapa vazio quando o JSON do segredo não lê. Com uma vírgula a mais ao acrescentar o vigésimo e-mail, todo mundo, os três administradores inclusive, cai em "Não consegui identificar você". Um id escrito errado leva a pessoa à mesma tela, sem sinal nenhum no site. O id de cada pessoa só aparece no endereço da página dela, então o administrador copia de lá. Nada no site confere o segredo: "Já entraram" conta só quem tem id válido e entrou, e a pessoa com o id errado simplesmente não aparece na conta.
- **O nome do ícone** (T5). O site não tem `apple-mobile-web-app-title` nem manifesto; o iPhone e o Android dão ao atalho o título da página aberta ("Início | Memórias Bayara e Bracarense", cortado embaixo do ícone). Dá para mudar o nome ao adicionar, mas são uns vinte celulares na festa.
- **O teste da primeira visita perde o `?hoje=`.** "Voltar Elizete à primeira visita" volta para `/` sem o simulador de data, e o Início seguinte não mostra o cartão do Natal. Só afeta a conferência nas prévias e na homologação (E13).

**Recomendação**

Espaço entre "Abrir o acervo" e "Ver na TV" no celular, com "Ver na TV" na linha de baixo quando não couber com folga. Em "Cuidar do acervo", uma linha "Acessos", ao lado de "Já entraram", que diz quantos e-mails o segredo tem, quantos estão ligados a alguém do acervo e quais ids não existem (só o id, nunca o e-mail), e vira pendência quando o segredo não lê; junto, o id de cada pessoa visível para os administradores, para copiar sem abrir o endereço (decisão D1). Ela confere a configuração, e não mostra uso: ninguém fica sabendo quando ou quanto alguém entrou além do "Já entraram" de hoje. Com ela, o segredo pode ser montado inteiro antes do dia 25 e conferido na homologação, sem a festa depender de um JSON digitado na hora. O nome curto do ícone ("Memórias") entra antes do dia 25.

**Descartada:** um formulário no site para cadastrar e-mails de acesso. Levaria os e-mails ao banco (hoje eles só existem no segredo e na política do Access, por regra) e mudaria quem dá acesso a quem.

## 6. O formulário de memória nova

Capturas: [`6-etapa1-390`](capturas/6-etapa1-390.png), [`6-etapa2-390`](capturas/6-etapa2-390.png), [`6-etapa2-1280`](capturas/6-etapa2-1280.png), [`6-etapa3-390`](capturas/6-etapa3-390.png), [`6-etapa4-390`](capturas/6-etapa4-390.png), [`6-etapa5-390`](capturas/6-etapa5-390.png), [`6-etapa6-390`](capturas/6-etapa6-390.png), [`6-etapa7-390`](capturas/6-etapa7-390.png), [`6-publicada-390`](capturas/6-publicada-390.png).

**Hoje** (a Elizete conta "Bolo de fubá da Vó Vivica", de 1975)

1. Etapa 1: título e tipo. "Continuar" guarda o rascunho ("Guardada como rascunho. Só você vê, e dá para continuar de qualquer aparelho.").
2. Etapa 2: "Quando foi?" com a fileira de décadas, a grade de anos, "Foi hoje" e "Não tenho certeza da data"; "Onde foi?".
3. Etapas 3 a 6: quem estava (sugestões dos laços, a busca e "Ver todos os nomes (43)"), fotos, relato, capítulo e temas.
4. Etapa 7: "Quem pode ver?", as famílias e "Confira antes de publicar", com "Ficou sem" e os atalhos para cada etapa.
5. "Publicar memória" mostra "Memória publicada · Ela já está na linha do tempo.", com "Ver a memória" e "Registrar outra memória".

O fluxo está firme: a frase como trilha, o foco que vai para a pergunta de cada etapa e a gravação a cada passo funcionam no celular e no teclado.

**Onde a pessoa hesita ou volta**

- **Rótulo falso depois de publicar um rascunho** (A3). Quem retoma um rascunho (pelo Início ou por "Sua conta") abre "Continuar rascunho"; ao publicar, a confirmação "Memória publicada" aparece embaixo do rótulo "CONTINUAR RASCUNHO", que fica. A memória já não é rascunho.
- **As décadas antigas correm de lado** (E8). Em 390 px a fileira de décadas tem 1003 px e rola para o lado: à vista ficam 2020 a 1970 (cortado). Uma memória de 1968, como "A foto mais antiga da família", pede arrastar a fileira de lado, um gesto que a página não usa em mais lugar nenhum. O desenho está em `docs/visual.md` ("rola para o lado no celular"); o atrito é do fluxo, para quem conta as memórias antigas, que são o coração do presente.
- **"Onde foi?" debaixo da barra.** Ao chegar na etapa 2, o campo do lugar fica coberto pela barra de ações até a pessoa rolar (a barra fica sobre os últimos 130 px da tela). Ao tocar no campo, o teclado do aparelho rola a página; o atrito é pequeno (E16).
- **A confirmação pede um toque a mais.** `docs/regras/formularios.md` diz, em "Sem recarregar", que "Publicar leva à memória"; a tela de hoje mostra a confirmação e "Ver a memória". As duas regras do documento não batem (E17).

**Recomendação**

Na confirmação, o rótulo do alto acompanha o estado (some, ou diz "Nova memória"). As décadas em grade que quebra linha também no celular, como os anos logo abaixo (decisão D5). Acertar no documento qual das duas vale depois de publicar.

**Descartada:** voltar ao calendário do aparelho na data. A data por toque foi decisão do Gui (18/11) e funciona.

## 7. A Administração ("Cuidar do acervo")

Capturas: [`7-cuidar-do-acervo-390`](capturas/7-cuidar-do-acervo-390.png), [`7-cuidar-do-acervo-1280`](capturas/7-cuidar-do-acervo-1280.png), [`7-ja-entraram-390`](capturas/7-ja-entraram-390.png), [`7-carta-admin-390`](capturas/7-carta-admin-390.png).

**Hoje**

1. Pelo cartão Você ou pelo sino, "Cuidar do acervo".
2. A fileira de números ("Pede sua atenção", "Banco", "Cópia mensal", "Já entraram"), cada um levando ao que resume; "Pede sua atenção" com os cartões das pendências; os quatro cartões de atalhos ("Do acervo", "Para arrumar", "Ferramentas", "Espaço e cópias").
3. "Já entraram" abre o cartão com quem ainda não entrou e quem já entrou; Esc fecha e devolve o foco ao número.
4. A carta: texto, quem assina, "Salvar carta" e "Ver a carta salva".

A página é clara nas duas larguras, e o teclado anda nela sem tropeço. O atrito do dia 25 está fora dela: a página não diz nada sobre o segredo `ACESSOS` (A2, no fluxo 5).

**Onde a pessoa hesita ou volta**

- **A carta não tem prévia antes de salvar.** "Ver a carta salva" mostra só a versão salva; para ver como ela chega a alguém (a saudação com o nome, as assinaturas à mão, as polaroids), o administrador salva e depois usa "Voltar Fulano à primeira visita" na homologação (E18). A carta já está escrita, então espera.

**Recomendação:** a linha "Acessos" de D1, ao lado de "Já entraram". O resto fica como está.

## Teclado

Um caminho de cada fluxo, em 1280 px, só com Tab, Enter, espaço, setas e Esc. Todos chegam ao fim; o anel de foco aparece em todas as paradas, e a proximidade mostra o foco numa moldura em volta do controle ([`k1-foco-proximidade-1280`](capturas/k1-foco-proximidade-1280.png)).

| Fluxo | Caminho | O que vi |
| --- | --- | --- |
| 1 | Editar a ficha e salvar; adicionar pai pela busca | A ficha está a 18 Tabs (o resumo inteiro é o botão). A busca escolhe com seta e Enter, sem enviar. Esc não fecha o "Adicionar" aberto (E6). Depois de salvar, o foco volta ao começo da página nova. |
| 2 | Cadastrar, "Da família", pular os pais, adicionar o casal | Cada pergunta é uma página nova e o foco recomeça no alto: 10 Tabs pelo topo até o campo, a cada pergunta, e o recado de cima não é lido (E19). Na memória nova, o foco já vai para a pergunta. |
| 3 | Abrir uma foto, passar, fechar | O foco vai para "Fechar"; Tab passa de foto em foto e o "Foto 2 de 7" acompanha; as setas também; Esc fecha e devolve o foco à foto. |
| 4 | Criar capítulo, buscar, marcar, salvar | Funciona. Depois de marcar, a memória sobe para a lista das escolhidas e o próximo Tab volta a ela; a ordem confunde um pouco, sem perder nada. |
| 5 | Carta → "Abrir o acervo" | 11 Tabs pelo topo até "Abrir o acervo"; "Pular para o conteúdo" encurta. |
| 6 | As sete etapas | O foco vai para a pergunta de cada etapa; o tipo anda com as setas; cada década e cada ano é uma parada (14 Tabs de 1970 a 1975). |
| 7 | "Já entraram" | Abre com o foco no primeiro nome; Esc fecha e devolve o foco ao número. |

## Movimento reduzido

Com `prefers-reduced-motion: reduce`, nenhuma animação nem transição roda nas telas e nas interações dos fluxos: a carta, o Início, a edição da pessoa (abrir a ficha e o "Adicionar"), o cadastro, as etapas da memória nova e a escolha da década, a galeria (abrir e passar) e o cartão "Já entraram". Sem a preferência, as mesmas interações têm as transições de sempre (o botão que desliza na troca de etapa, a galeria que abre, o cartão que cresce), o que mostra que a conferência pegaria uma que escapasse.

A única coisa que segue a rolagem com movimento reduzido é a faixa das décadas do Explorar (`barra-presa` e `barra-cobre`, em `src/visual/telas/linha.css`). É a peça parada no alto feita por animação ligada à rolagem, no lugar do `sticky`, como `docs/visual.md` manda no toque. Ela não se mexe sozinha e está certa assim.

## Achados por peso

### Ação imediata

| | Fluxo | Tela | Por que esse peso | O que muda na tela |
| --- | --- | --- | --- | --- |
| A1 | 5 | Carta, 390 px | É o primeiro toque de cada pessoa no dia 25, quase todas no celular, e o alvo vizinho abre o modo TV | Espaço entre "Abrir o acervo" e "Ver na TV"; "Ver na TV" desce de linha quando não couber com folga |
| A2 | 5 e 7 | Segredo `ACESSOS` e "Cuidar do acervo" | Uma vírgula a mais tranca a família inteira, administradores inclusive, e um id errado tranca a pessoa, sem aviso, no meio da festa | A linha "Acessos" em "Cuidar do acervo" (contas, ids que não existem, pendência quando o segredo não lê) e o id de cada pessoa visível para os administradores (D1) |
| A3 | 6 | Confirmação de "Publicar memória" vindo de um rascunho | O rótulo diz "Continuar rascunho" sobre uma memória publicada | O rótulo acompanha o estado ou some na confirmação |

### Trava o que vem depois

| | Fluxo | Tela | Por que esse peso | O que muda na tela |
| --- | --- | --- | --- | --- |
| T1 | 2 | Laços depois de "Cadastrar pessoa", sem administrar | Quem não administra cadastra um parente e não consegue pô-lo na família; vale também para quem entrou pelo nome numa memória. O uso cresce depois do dia 25 | O guiado "Da família" aparece também para quem cadastrou, seguindo a regra dos envolvidos; "Parentes de fora das famílias" só para quem já é de fora (D2) |
| T2 | 1 e 2 | Editar pessoa e cadastro guiado, depois de adicionar um laço | O recado fica acima da tela e a pessoa não lê em que família o parente entrou | O recado aparece dentro do grupo ou da pergunta onde a página para |
| T3 | 4 | Página do capítulo | "Capítulo criado" e "Salvo." nunca aparecem, contra a regra; e o botão cheio aponta para o passo errado no capítulo vazio | A página do capítulo mostra o recado do `?ok=`; no reunido vazio, "Escolher memórias" é a ação cheia (D6) |
| T4 | 4 | Edição do capítulo, a busca | Os administradores montam os capítulos agora, e a busca só acha por título ou ano | A busca acha também por quem estava e pelo lugar |
| T5 | 5 | O ícone na tela inicial | O plano do dia 25 é pôr o ícone em cada celular, e ele nasce com o título da página | Nome curto "Memórias" para o atalho (`apple-mobile-web-app-title` e um manifesto com `short_name`) |

### Espera

| | Fluxo | Tela | Por que esse peso | O que muda na tela |
| --- | --- | --- | --- | --- |
| E1 | 1 | Editar pessoa, 390 px | O índice repete os grupos e empurra a ficha para baixo; atrasa, sem quebrar | Duas portas na página da pessoa e o índice fora do celular (D3) |
| E2 | 1 | Salvar a ficha | Leva à página da pessoa; quem ia mexer nos laços volta | Entra com D3: quem entrou por "Editar a ficha" volta à página; quem entrou por "Editar laços" não passa pela ficha |
| E3 | 1 | "Editar o casal" | O ano das fases só aparece em "Mudar"; a proximidade vem antes das fases | O ano ao lado de cada fase na lista ("1. Casamento, 1990") |
| E4 | 2 | Casal no cadastro | "Sim" e "Casamento" marcados de saída gravam casamento para um namoro sem querer | Nenhuma fase marcada de saída (D4) |
| E5 | 2 | Laço do coração na página de outra pessoa, 390 px | Três caixas aninhadas espremem o campo e cortam o exemplo | Uma caixa a menos no celular |
| E6 | 1 | "Adicionar" aberto nos laços | Esc não fecha, só a pergunta de remover | Esc fecha como "Cancelar" e devolve o foco a "Adicionar" |
| E7 | 1 e 2 | Laço com pessoa nova sem "Ela" ou "Ele" | "pai ou mãe de Vó Bela" | O papel no laço diz o gênero quando a pessoa escolhe; sem escolha, a pergunta "Ela, Ele" fica mais à vista |
| E8 | 6 | "Quando foi?", 390 px | As décadas de 1960 para trás pedem arrastar de lado | Décadas em grade que quebra linha (D5) |
| E9 | 3 | Mover foto | Não existe; o caminho de hoje tem três telas e copia o arquivo | Quando entrar, ao lado de "Tirar foto", em "Editar memória" |
| E10 | todos | O nome da ação de contar | "Contar uma memória" (topo e rodapé), "Contar" (barra), "Nova memória" (título, "Nova memória com Vó Bela", "Nova memória neste capítulo") e "Registrar outra memória" (confirmação) | Um nome só para a mesma ação (D7) |
| E11 | 1 | Editar pessoa | "ninguém" no índice e "nenhum ainda." no grupo, para a mesma coisa | Uma forma só |
| E12 | 1 | Cartão do casal, 390 px | "Ver o laço" fica embaixo do retrato, fora da coluna do nome | "Ver o laço" na coluna do nome, junto de "Editar o casal" |
| E13 | 5 | "Voltar Fulano à primeira visita" | Perde o `?hoje=`; só afeta a conferência | Manter o `?hoje=` ao voltar |
| E14 | 2 | Fim do cadastro guiado | Não leva à árvore | "Ver na árvore", partindo da pessoa nova, como ação de texto |
| E15 | 2 | Pergunta do casal | Dois "Adicionar" e um "Continuar" na mesma tela | "Adicionar o que aconteceu depois" vira "Contar o que aconteceu depois", ou similar |
| E16 | 6 | Etapa 2, 390 px | "Onde foi?" chega debaixo da barra | Espaço de fim de página igual à altura da barra |
| E17 | 6 | Depois de publicar | O documento diz duas coisas ("leva à memória" e a confirmação) | Acertar `docs/regras/formularios.md` |
| E18 | 7 | Carta de Natal, administração | Sem prévia antes de salvar | "Ver como fica" antes de salvar |
| E19 | 2 | Cadastro guiado, teclado | O foco recomeça no topo a cada pergunta, e o recado não é lido | O foco vai para a pergunta (ou para o recado) ao abrir, como na memória nova |

## Decisões para o Gui

Cada uma com as opções em letras, a recomendada primeiro.

- **D1. Conferir o acesso antes do dia 25** (A2). Captura: [`7-cuidar-do-acervo-390`](capturas/7-cuidar-do-acervo-390.png).
  - (a) Linha "Acessos" em "Cuidar do acervo", com as contas e os ids que não existem, pendência quando o segredo não lê, e o id de cada pessoa à vista para os administradores. O segredo é montado antes do dia 25 e conferido na homologação.
  - (b) Sem mudar o site: um roteiro em `docs/publicar.md` para montar o segredo e testá-lo num validador de JSON antes de colar, e conferir no dia pelo "Já entraram".
  - (c) Como está.
- **D2. Quem não administra cadastra um parente** (T1). Captura: [`2-depois-de-cadastrar-elizete-390`](capturas/2-depois-de-cadastrar-elizete-390.png).
  - (a) A página segue a regra dos envolvidos: o guiado "Da família" aparece para quem cadastrou, e o laço só é recusado quando a outra pessoa não divide família com quem cadastra.
  - (b) Como está, com um texto que diga que um administrador põe a pessoa na família.
  - (c) Só os administradores cadastram parentes; para os outros, "Cadastrar pessoa" fica só para pessoas do coração.
- **D3. A entrada da edição da pessoa no celular** (E1, E2). Captura: [`1-editar-pessoa-390`](capturas/1-editar-pessoa-390.png).
  - (a) Duas portas na página da pessoa, "Editar a ficha" (abre com a ficha aberta) e "Editar laços", e o índice fora do celular.
  - (b) Uma porta só, abrindo com a ficha aberta e o índice recolhido numa linha.
  - (c) Como está.
- **D4. A fase do casal no cadastro** (E4). Captura: [`2-guiado-casal-preenchido-390`](capturas/2-guiado-casal-preenchido-390.png).
  - (a) Nada marcado: a pessoa escolhe "Sim" ou "Não" e a fase.
  - (b) "Sim" marcado e a fase em branco.
  - (c) Como está ("Sim" e "Casamento").
- **D5. As décadas da data no celular** (E8). Captura: [`6-etapa2-390`](capturas/6-etapa2-390.png).
  - (a) Grade que quebra linha, todas à vista, como no computador.
  - (b) A fileira de lado, com as setas "‹" e "›" nas pontas.
  - (c) Como está.
- **D6. O capítulo reunido recém-criado** (T3). Captura: [`4-capitulo-criado-390`](capturas/4-capitulo-criado-390.png).
  - (a) Sem memórias, "Escolher memórias" é o botão cheio e "Nova memória neste capítulo" é texto; com memórias, volta a ser como hoje.
  - (b) Como está.
- **D7. O nome da ação de contar uma memória** (E10). Captura: [`6-publicada-390`](capturas/6-publicada-390.png).
  - (a) "Contar uma memória" em toda entrada (topo, rodapé, página da pessoa, capítulo, confirmação), "Contar" na barra do celular por falta de espaço, e "Nova memória" só como título do formulário.
  - (b) "Nova memória" em toda entrada.
  - (c) Como está.

## No caminho: padrões

Fora desta rodada, por ser a reta do Natal: o inventário completo e a arrumação. Só o que apareceu nos fluxos.

- **O recado depois de recarregar** mora em três lugares diferentes: no alto da página (pessoa, memória, Início), dentro de `Pagina.astro` (formulários) e em lugar nenhum (capítulo, T3). Um componente só para o recado de `?ok=`, que a página põe onde ela para (a âncora), resolveria T2 e T3 juntos.
- **Os vazios dos grupos**: "ninguém", "nenhum ainda.", "nenhuma", "nenhum à vista" (E11 e a Administração). Uma lista curta de formas, por gênero do que falta.
- **A barra de ações** cobre o fim da área de conteúdo nos formulários em etapas (E16): um token com a altura dela, usado no espaço de fim de página.
- **Caixa dentro de caixa** no "Adicionar laço do coração" (E5): a região comum aparece três vezes seguidas, contra a regra de gestalt de `docs/visual.md`.
- **O mesmo verbo para coisas diferentes**: três "Adicionar" na pergunta do casal (E15).
