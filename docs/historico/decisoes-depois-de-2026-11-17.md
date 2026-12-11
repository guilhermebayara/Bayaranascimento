# Decisões depois de 17/11/2026: o processo

O processo que entrou nas regras depois do enxugamento de 17/11/2026 e saiu delas na sessão AC2, em 26/11/2026: os parênteses de origem (decisão, sessão, revisão, PR, pergunta de QA), as frases "antes…", "caiu de…", "foi assim com…" e as medidas de uma vez. Cada seção tem o título da seção da regra, em `docs/regras/`, e cada item diz a regra, a linha dela no `docs/decisoes.md` antigo (commit `1c7a642`) e o que saiu, com as palavras de antes. Onde a regra foi decisão do Gui, ficou nela a marca curta "(Gui, 23/11)".

As regras de `docs/visual.md` vêm no fim, com o título "visual.md, ...", e depois as mudanças no `CLAUDE.md` e nos outros documentos. Para onde foi cada regra está em `mapa-da-reducao-2.md`, nesta pasta.

## Como o site funciona

- **Desempenho do servidor** (linha 122): "(sessão D1a, 23/11/2026; ...)".
- **Guarda por pedido** (linha 123): "(revisão R-D1, D1d)".
- **O modo TV lê uma memória só por passagem** (linha 128): "(aplicação da E1, ver "Explorar")"; a medida "uma passagem lê umas 580 linhas no acervo cheio, e não 28 mil". A regra inteira está em `docs/regras/explorar.md`, "Modo TV".
- **Duas conferências à mão** (linha 129): a frase "A fila se mede com `scripts/desempenho/atraso-no-d1-guarda.patch`, que nunca vai para o repositório aplicado." saiu: os dois patches de `scripts/desempenho/` não aplicam mais no `ambiente.ts` de hoje (`git apply --check`: "patch does not apply", auditoria AC, C-7) e foram para `scripts/historico/` na sessão AC1.

## Quem pode o quê

- **Na memória, só os dados** (linha 46): "(`fotosMostradas` com só uma parte das fotos, por pedido forjado ou pela página aberta antes de quem criou trocar a principal; D4 da sessão Z, teste em `testes/z-correcoes.test.ts`)".

## Infraestrutura

As regras das linhas 65 a 77 (o espelho, a cópia do acervo por dentro e a cópia para o espelho) foram para `docs/copia-no-drive.md`, nas seções "O espelho da produção" e "Por dentro: as regras da cópia", uma regra por título `###`, e o texto do `CLAUDE.md`, "O espelho da produção", foi junto. Em `docs/regras/infraestrutura.md` ficaram duas linhas com o link.

- **Espaço das fotos e áudios** (linha 60): "decisão do Gui de 18/11/2026" (virou a marca); "(sessão D1a, 23/11/2026)".
- **Duas cópias menores de cada foto** (linha 61): "(decisão 4 do Gui no brief de desempenho, 23/11/2026; sessão D1b; ...)"; "(sessão D1d, item 14 da revisão R-D1)".
- **Cópias das fotos de antes** (linha 62): "(sessão D1d, item 13b da revisão R-D1)"; "(item 2 da revisão D1f, 24/11/2026)"; "Antes, a segunda conferência reaproveitava a leitura guardada no começo do pedido: com o primeiro pedido parado na leitura da original e o segundo terminando e soltando a reserva, o primeiro pegava a reserva, gravava no bucket e só depois recebia 409. Agora ele recebe 409 ("Esta foto já tem as cópias.") sem gravar;" (ficou "Com o primeiro pedido parado na leitura da original e o segundo terminando e soltando a reserva, o primeiro recebe 409 ... sem gravar;"); "(sessão D1c)".
- **Cópia pequena de cada retrato** (linha 63): "(decisão do Gui de 23/11/2026; sessão D1c; ...)".
- **Fotos, retratos e áudios guardados no aparelho por 7 dias** (linha 64): "(decisão 3 do Gui no brief de desempenho, 23/11/2026, para fotos e retratos; os áudios entraram na sessão D1c, por outra decisão do Gui do mesmo dia)"; "(decisão do chat, sessão D1d, item 16 da revisão R-D1; ...)" (virou "(chat, 24/11; ...)", pela data do PR #167 da D1d); "(sessão D1d, item 15 da revisão R-D1; ...)".
- **Espelho da produção** (linha 65): "(decisão do Gui, 18/11/2026; ...)"; "(observação do Gui, 18/11/2026)". Foi para `docs/copia-no-drive.md`, "Espelho da produção".
- **Cópia do acervo em partes** (linha 66): "(decisão do Gui, 23/11/2026, nas respostas à medição M2; sessão D1e; ...)"; "A cópia inteira num pedido só gastava ... Agora `/api/copia`" (ficou "gastaria"); "agora sem recuo"; "a restauração e o espelho leem esse formato como antes". Foi para "Por dentro".
- **A cópia é de um instante só** (linha 67): "(item 1 da revisão D1f, 24/11/2026; ...)"; "deixavam no arquivo o relato sem a memória, e a restauração falhava na chave estrangeira. Agora o banco tem" (ficou "deixariam", "falharia", "Por isso o banco tem"); "o mesmo formato de antes, e a restauração e o espelho o leem como antes". Foi para "Por dentro".
- **As tabelas de registro não sobem a marca** (linha 68): "(D1f2, 24/11/2026; ...)"; "encontrava uma visita no meio em todas as passadas e falhava. Hoje são" (ficou "encontraria", "falharia", "São"). Foi para "Por dentro".
- **A rede no fim da cópia** (linha 69): "(D1f3, 24/11/2026, decisão do chat, reversível: ...)" (virou "(chat, 24/11, reversível: ...)"); "com a falha de hoje" (ficou "com a mesma falha da marca"). Foi para "Por dentro".
- **A marca do esquema** (linha 70): "(D1f4, 24/11/2026; ...)". Foi para "Por dentro".
- **O esquema que a cópia sustenta** (linha 71): "(D1f4; ...)". Foi para "Por dentro".
- **Duas tabelas não vão na cópia** (linha 72): "(D1f3; ...)". Foi para "Por dentro".
- **A cópia mensal só conta no Drive** (linha 73): "(D1f3)"; "O middleware não anota mais a cópia ao entregar a última parte, o que contava como feita uma passada que depois era descartada." (ficou "não anota", "contaria", "fosse descartada"); "(D1f4, migração ...)"; "Risco aceito (decisão do chat, 24/11/2026)". Foi para "Por dentro".
- **Cópia mensal no Drive em partes** (linha 74): "(..., sessão D1e)". Foi para "Por dentro".
- **"Baixar cópia do acervo" em partes** (linha 75): "(sessão D1e)". Foi para "Por dentro".
- **Cópia para o espelho** (linha 76): "(decisão do Gui, 23/11/2026; sessão D1e; ...)"; "O limite do arquivo do espelho caiu de 20 MB para 1 MB" (ficou "é 1 MB"); "(correção 7 da revisão R-AB)". Foi para `docs/copia-no-drive.md`, "Cópia para o espelho".
- **GitHub Actions enxuto** (linha 78): "(decisão do Gui, 20/11/2026)"; "A estimativa era de 800 a 1.300 minutos por mês antes e de 50 a 70 depois."; "e não mais do e-mail do GitHub".
- **Sem aviso de falha de build por e-mail** (linha 79): "(decisão do Gui, 20/11/2026: o e-mail se perde)" virou "(Gui, 20/11: o e-mail se perde)".

`docs/copia-no-drive.md`, que já existia, também perdeu processo: o título "Em partes (desde 23/11/2026, sessão D1e)" e o título "De um instante só (desde 24/11/2026, sessões D1f e D1f3)" deram lugar a "Como a cópia é feita", que resume as duas seções (o detalhe ficou em "Por dentro"); saíram "desde a D1f3" e "O script não precisou mudar para isso.". Os textos antigos das duas seções:

> Em partes: No plano gratuito da Cloudflare, cada pedido ao site tem 10 ms de processador. A cópia inteira num pedido só gastava de 6 a 12 vezes isso com o acervo cheio. Por isso a cópia vem em partes: o script (e o navegador, no "Baixar cópia do acervo") pede primeiro o índice, em `/api/copia`, com as tabelas e quantas linhas cada uma tem, e depois cada tabela em páginas, em `/api/copia?tabela=<nome>`, seguindo `&depois=<n>` enquanto a parte disser `proxima`. Quem pede junta tudo e grava um arquivo só, no formato de sempre, sem recuo. Uma parte que falha é pedida de novo, até 3 vezes. Se ainda falhar, nada é gravado e o script falha, e o Google manda o e-mail. O script novo funciona também com o site de antes, que mandava a cópia inteira de uma vez. O script de antes, com o site novo, falha (o índice não é a cópia) e manda o e-mail. O token, as propriedades e o agendamento não mudam.

> De um instante só: O índice e cada parte trazem a `marca`, um número que sobe a cada gravação no acervo. As gravações de registro, que anotam o uso do site (a visita ao abrir o Início, o primeiro acesso, a anotação da cópia mensal), não sobem a marca: num dia de uso, a cópia não recomeça por causa delas. Se a marca de uma parte for diferente da do índice, algo foi gravado no meio da cópia, e o arquivo juntado poderia não restaurar (um relato sem a memória dele, por exemplo). Então quem junta recomeça a cópia inteira, até 4 vezes, com uma espera entre elas. Se o acervo mudar nas 4, nada é gravado: o script falha e o Google manda o e-mail ("o acervo mudou durante a cópia"); o botão da Administração diz para tentar de novo daqui a pouco. Basta rodar `fazerCopia` de novo mais tarde. O índice e cada parte trazem também a marca do esquema: uma tabela criada ou refeita no meio da cópia (numa publicação, por exemplo) faz a cópia recomeçar, como quando o acervo muda. Antes de gravar, o script confere o arquivo montado contra o esquema do banco, que vem no índice: nenhuma chave repetida e nenhuma linha apontando para outra que não está no arquivo. Se não conferir, a cópia é refeita, nas mesmas 4 tentativas. O arquivo continua com o mesmo nome e o mesmo formato. Ficam fora dele a tabela da marca e, desde a D1f3, `reservas_das_copias` (travas de minutos) e `limpezas_do_teste` (a faxina das prévias). O script novo funciona com o site de antes (sem a marca), juntando sem conferir. A conferência só vale com os dois atualizados.

## Fotos de exemplo

- **Cópias menores** (linha 93): "**Cópias menores** (sessão D1b):".

## Famílias, núcleos e parentes

- **"Bichinho" e não "bicho"** (linha 158): "(decisão do Gui, 18/11/2026: "bicho" soa frio)" virou "(Gui, 18/11: "bicho" soa frio)".

## Integrantes e laços

- **As datas das fases** (linha 166): "migração `101-datas-das-fases`, decisão do Gui de 18/11/2026" (a marca ficou como "Gui, 18/11").
- **Namoro, ex e amizade: a fase decide, num registro só** (linha 167): "decisões do Gui de 18/11/2026" (a marca ficou como "Gui, 18/11").
- **Ex que nunca foi da família** (linha 171): "(só namorou e terminou, sem a marca; o caso do Jean)"; saiu "; o caso do Jean".
- **Ex da família** (linha 172): "ex-casal, como antes (ver "Ex-casal")"; saiu "como antes".
- **O fim e o resto da história do casal são uma ação** (linha 178): "decisão do Gui, 18/11/2026: é o padrão de casal no site inteiro" (a marca ficou como "Gui, 18/11: é o padrão de casal no site inteiro").
- **Ex-casal** (linha 179): "migração `071-ex-casal`, decisões do Gui de 18/11/2026" (a marca ficou como "Gui, 18/11").
- **Em Pessoas e em "Quem estava"** (linha 182): "decisões do Gui depois do QA de 18/11/2026" (a marca ficou como "Gui, 18/11").
- **"Fora" de quem é pai ou mãe vale como "Discreto"** (linha 183): "resposta do Gui à sessão F, 18/11/2026" (a marca ficou como "Gui, 18/11").
- **O ex que virou amigo** (linha 185): "observações do Gui, 18/11/2026, o caso do Thiago"; "Na árvore (decisão do Gui depois da sessão I, 18/11/2026)" (as duas marcas ficaram como "Gui, 18/11").
- **A ficha da árvore** (linha 186): "O Thiago na homologação, até onde dá para ver sem entrar nela: a regra já pegava a amizade como fase de hoje; o que faltava era a ficha, que só olhava o parentesco de quem olha e ficava sem laço. Se no espelho o casal dele não tiver amizade como última fase (por exemplo, um registro só com namoro e separação), ele aparece pela regra do namoro que acabou e sai da árvore."
- **A tarja** (linha 188): "(acabamento, 18/11/2026)".
- **A página do laço** (linha 204): "onda 2, decisão do Gui de 17/11/2026" (a marca ficou como "Gui, 17/11").
- **Com um dos dois já falecido, o casal fica no passado** (linha 207): "defeito do QA de 18/11/2026; ".
- **Cadastros duplicados** (linha 214): "onda 2, decisão do Gui de 17/11/2026" (a marca ficou como "Gui, 17/11").
- **O recado de "Juntar" só cita o que o administrador vê** (linha 220): "decisão do Gui, 23/11/2026" (a marca ficou como "Gui, 23/11"); "revisão AA2, 23/11/2026; ".
- **Editar pessoa e laços é uma página só** (linha 224): "(proposta A do conceito da sessão E, escolha do Gui de 18/11/2026)" (a marca ficou como "Gui, 18/11").
- **Adicionar mora no grupo** (linha 227): "(correção do Gui, 18/11/2026)" (a marca ficou como "Gui, 18/11"); ""Com quem?" gerava dúvida (observação do Gui, 18/11/2026), e a pergunta diz o que fazer, conforme a escolha:" (a frase ficou "A pergunta diz o que fazer (Gui, 18/11), conforme a escolha:"); "A outra leitura, "Quem é essa pessoa para você?", ficou de fora porque pergunta o que a pessoa é, que é o "Nome do laço", logo embaixo."
- **A ordem da ficha** (linha 231): "(pedido do Gui, 18/11/2026)" (a marca ficou como "Gui, 18/11").
- **Cadastro guiado** (linha 232): "(observação do Gui, 18/11/2026: no pé, longe da pergunta, ficava escondido)" (a marca ficou como "Gui, 18/11").
- **A cor de quem é de duas famílias** (linha 242): "(pedido do Gui, 18/11/2026, visto na página da Giovanna)" (a marca ficou como "Gui, 18/11").
- **Na homologação, o retrato de cada pessoa é uma foto de exemplo** (linha 243): "(o espelho da sessão G, antes do #97)"; "defeito visto pelo Gui depois da sessão H, "; "os arquivos reais que a sessão G gravou debaixo de `retratos/`" (ficou "os arquivos reais gravados debaixo de `retratos/`").

## Árvore

- **Os centros da árvore** (linha 255): "(migração `073-ajustes-do-acervo`, onda 2, decisão do Gui de 17/11/2026; `src/lib/centros-da-arvore.ts`, teste em `testes/centros-da-arvore.test.ts`)", que virou "(Gui, 17/11; migração `073-ajustes-do-acervo`; ...)"; saíram "onda 2" e "decisão do Gui de 17/11/2026".
- **A página como mapa** (linha 270): "(proposta A, painel flutuante; conceito do Gui no Figma, https://www.figma.com/design/ymPTKrTROQFhfsYTfpLoRk, nó 16-1601; capturas em `docs/visual/quadro-do-mapa/`)"; saiu "proposta A", e a marca "(Gui, 17 e 18/11)" veio do histórico até 17/11 ("pedido do Gui em 17/11/2026, com conceito dele no Figma ...; escolha em 18/11/2026"); "conceito do Gui no Figma" virou "conceito dele no Figma".
- **O namoro fica colado** (linha 294): "(ajuste do Gui, 18/11/2026; `colado`, ...)"; "(decisão do Gui, 18/11/2026, opção A: na prévia, o Ed deixa de ser vizinho do Gui quando a namorada entra)"; "(decisão do Gui, 18/11/2026)".
- **O pai ou a mãe dos meio-irmãos fica do lado deles** (linha 305): "(defeito do QA de 18/11/2026; teste em `testes/arvore-meio-irmaos.test.ts`)"; "e a linha dela não passa mais por baixo dele."
- **Ramo aberto** (linha 307): "(defeito do QA de 18/11/2026, a Bia do Primo Téo; teste em `testes/arvore-ramo-namoro.test.ts`)".

## Página da pessoa

- **`/pessoas/<id>`: o verbete** (linha 323): "(proposta A do conceito da sessão L, escolha do Gui de 18/11/2026; o estudo, ...)" virou "(Gui, 18/11; o estudo, ...)"; "com as mesmas regras de quem vê o quê de antes" virou "com as regras de quem vê o quê".
- **O quadro** (linha 326): "tratado como o painel da árvore (pedido do Gui, 18/11/2026)"; "em tela baixa (decisão do Gui depois do QA de 18/11/2026, em 1280×800)".
- **Dados** (linha 327): "o nascimento com o aniversário em destaque (pedido do Gui, 18/11/2026)"; "Ver o histórico da página", para quem pode mudá-la "(decisão desta sessão, com a liberdade que o Gui deu: o histórico é da página da pessoa, então ganha o caminho dali; ...)".
- **Na árvore** (linha 328): "(defeito do QA de 18/11/2026; `nomeDoGrupoDePerto` e `contaDaFamiliaDePerto`, em `src/lib/pagina-da-pessoa.ts`)".
- **Você e Fulano** (linha 329): "("No seu círculo: Próximo", com "só você vê"; decisão do Gui, 18/11/2026)".
- **"Nas palavras de Fulano"** (linha 330): "como as mensagens da conversa na página da memória (pedido do Gui, 18/11/2026)".
- **"A vida de Fulano em memórias"** (linha 331): "com a forma de ver (pedido do Gui, 18/11/2026: pela idade é o padrão, e a linha do tempo continua como opção)"; "para a troca ser imediata (a troca demorava; observação do Gui, 18/11/2026)".

## Quem já faleceu

- **O retrato é de foto de álbum** (linha 338): "(decisão do Gui, 18/11/2026)"; "O arco saiu porque qualquer forma alta de topo redondo lembrava lápide." (virou "Sem arco, porque qualquer forma alta de topo redondo lembra lápide."); "todo mundo no círculo, que voltou aos retratos redondos depois da sessão J (decisão do Gui, 18/11/2026), e quem contou, na conversa dos relatos, o padrão de mensagens (decisão do Gui depois do QA de 18/11/2026)".
- **A marca** (linha 339): "Na ficha da árvore, no círculo e na conversa dos relatos (decisão do Gui depois do QA de 18/11/2026) o retrato fica em tom suave".
- **No cartão da árvore** (linha 341): "(ideia do Gui, 18/11/2026; o tom suave no cartão se confundia com o que a árvore apaga ao destacar uma família)" (o motivo ficou, no presente: "se confunde").

## Como você chama

- **Abertura da seção** (linha 371): "Decisão do Gui de 18/11/2026."
- **Cada pessoa pode dar o próprio apelido** (linha 373): "(defeito visto pelo Gui depois da sessão I; teste em `testes/apelidos.test.ts`)". A sessão I e as observações do Gui depois dela são de 18/11/2026.
- **Na ficha** (linha 376): "(decisão do Gui, 18/11/2026, depois da sessão H; `apelidosDaFicha` ...)"; "Quem não pode mudar a ficha dá o apelido só seu na página da pessoa, como antes."

## Círculo

- **Quem aparece** (linha 354): "(decisão do Gui depois da sessão J, 18/11/2026: o círculo volta ao redondo; o retrato de álbum fica no resto do site)".
- **O slider vai do mais distante ao mais próximo, em todo lugar** (linha 357): "(decisão do Gui, 18/11/2026)".
- **O desenho do slider: a régua com os nomes** (linha 358): "(proposta A do conceito da sessão J, escolha do Gui de 18/11/2026; a peça `Proximidade.astro`, ...)"; "O slider continua livre, sem etapas".
- **Proximidade em todo laço seu** (linha 360): "(decisão do Gui, 18/11/2026)".

## Tipos de momento

- **Cor e desenho** (linha 385): decisão do Gui, 18/11/2026 (o parêntese era "(decisão do Gui, 18/11/2026: sem biblioteca, todos no mesmo traço; em Fé, símbolos neutros; nada que remeta a cemitério)").

## Interação dos formulários

- **Quando o servidor recusa** (linha 400): fila da revisão Z2, sessão AA (o parêntese era "(`src/lib/formulario-devolvido.ts`; fila da revisão Z2, sessão AA)").
- **Salvar a memória grava tudo de uma vez** (linha 401): Y3 do PR #160, 22/11/2026 (o parêntese era "(Y3 do PR #160, 22/11/2026; `src/pages/api/memorias.ts`, testes em `testes/y3-falhas.test.ts` e `testes/y3-correcoes.test.ts`)"); "Os áudios e as mensagens do relato vão no mesmo lote (D1 da sessão Z, 22/11/2026)"; "com o que digitou (D2 da sessão Z)"; "(`comCodigoNovo`, sessão AA, teste em `testes/codigo-novo.test.ts`)".
- **Avisos do formulário da memória** (linha 403): "Na memória nova e no rascunho o script escrevia na linha da janela do relato, que vem antes na página e mora numa etapa escondida, e nada aparecia (revisão Z2, 23/11/2026; o script pega a linha que é filha direta do formulário, com teste em `testes/revisao-z2.test.ts`)."
- **Sete etapas** (linha 413): "(D6 da sessão Z, teste em `testes/z-correcoes.test.ts`)".
- **A frase é a trilha** (linha 414): "(proposta B do conceito da sessão D, decisão do Gui de 18/11/2026)".
- **O resumo ao lado** (linha 416): "O resumo ao lado ("A memória até aqui") saiu: a frase é o resumo. A frase de boas-vindas também saiu; a nota do administrador que só corrige os dados e a da correção de memória publicada ficam na primeira etapa."
- **A data por toque, sem teclado** (linha 418): "(proposta B, decisão do Gui de 18/11/2026)"; "O calendário do aparelho saiu da nova memória."
- **"Confira antes de publicar" mostra a frase completa** (linha 419): "(decisão do Gui, 18/11/2026)".
- **Tipo de momento** (linha 420): "marcado em "Dia a dia", um aniversário passava como dia a dia."
- **Só sai da memória a foto que a pessoa viu e tirou** (linha 423): "(Y3 do PR #160, 22/11/2026; teste em `testes/y3-correcoes.test.ts`)"; "e "Memória atualizada" não promete nada sobre as fotos (D7 da sessão Z)"; "(`comandoDaPrincipal`; D8 da sessão Z, teste em `testes/z-correcoes.test.ts`)"; "(revisão Z2, teste em `testes/revisao-z2.test.ts`)".
- **Quem pode ver** (linha 426): "(decisão do Gui, 17 e 18/11/2026, conceito da sessão D)"; "Na memória, um seletor segmentado com "Toda a família" e "Famílias escolhidas", no lugar dos dois rádios, com a explicação colada nele".
- **Nova pessoa: Pede só o essencial** (linha 433): "(o nascimento fica à vista no primeiro passo, ao lado de "Já faleceu": confirmado pelo Gui em 18/11/2026)".
- **Sem recarregar** (linha 435): "(premissa do Gui de 18/11/2026, "Interação sem recarregar a página", em `docs/visual.md`; `src/lib/cliente/no-lugar.ts`, teste em `testes/no-lugar.test.ts`)".
- **Recado sem formulário vai para o alto** (linha 438): "(decisão do Gui, 22/11/2026)"; "Cada formulário no lugar é ligado uma vez só: a página da pessoa chama o script de novo, e com a marca vazia cada toque mandava o pedido duas vezes e dizia o recado duas vezes."; "(revisão Z2, 23/11/2026; testes em `testes/revisao-z2.test.ts` e, no navegador, `testes/revisao-z2-navegador.test.ts`)".
- **O foco quando a própria região some** (linha 439): "(sessão AA, 23/11/2026; `no-lugar.ts`, teste no navegador em `testes/revisao-z2-navegador.test.ts`)".
- **No lugar** (linha 441): "Abrir e fechar (menus, sanfonas, fichas, "Quem marcou") já era no lugar, e o Explorar e o círculo já trocavam sem recarregar."
- **O botão de contar diz "Contar como foi"** (linha 448): "(resposta do Gui à crítica C1, 22/11/2026)".
- **"Quem estava" na memória** (linha 449): "(resposta do Gui à crítica C2, 22/11/2026: a voz de cada um é o que a memória tem de único)".
- **A lista de Pessoas** (linha 450): "(decisão do Gui, 18/11/2026, depois da sessão H; `nomeComApelido` e `buscaAcha`, testes em `testes/qa-respostas-pessoas.test.ts`)".
- **O alto de Pessoas e o filtro por família** (linha 451): "(proposta B do conceito da sessão E, escolhida pelo Gui em 17/11/2026; regras em `src/lib/ordem-das-pessoas.ts`, testes em `testes/qa-respostas-pessoas.test.ts`)".
- **A página da pessoa** (linha 452): "(`apelidoAoLado`; defeito visto pelo Gui depois da sessão I, teste em `testes/apelidos.test.ts`; capturas em `docs/visual/sessao-k/apelido/`)". A marca "(Gui, 18/11)" vem da data da observação do Gui depois da sessão I (18/11/2026, em `docs/historico/decidido-ate-2026-11-18.md`).

## Lixeira e histórico

- **Cada pessoa vê na lixeira só o que pode restaurar** (linha 462): "(revisão Y do PR #160)", no fim de "Ele conta na frase da lixeira de "Sua conta" ("Uma coisa sua na lixeira."), para quem administra e para os demais".
- **Remover um laço de árvore, um laço do coração ou um parente de amigo** (linha 464): "Continua valendo com o histórico de laços" (ficou "Vale mesmo com o histórico de laços").
- **Histórico de pessoas e laços** (linha 465): "onda 2, decisão do Gui de 17/11/2026" (ficou a marca "(Gui, 17/11)").
- **Apagar de vez** (linha 470): "onda 2, decisão do Gui de 17/11/2026" (ficou a marca "(Gui, 17/11)").
- **Excluir pessoa** (linha 472): "decisão do Gui depois da sessão I, 18/11/2026" (ficou a marca "(Gui, 18/11)").
- **Na lixeira,** (linha 478): "defeito do QA de 18/11/2026: a rota voltava para a lixeira", no parêntese do teste.
- **Como funciona: `integrantes.excluida_em`** (linha 480): "revisão AA2, 23/11/2026", no parêntese do teste.
- **Fotos sem memória** (linha 482): "onda 2, decisão do Gui de 17/11/2026" (ficou a marca "(Gui, 17/11)").
- **É a única rota que apaga arquivo do bucket das fotos de verdade** (linha 487): "(defeito corrigido na sessão D1c: antes as cópias ficavam no bucket sem uso)".

## Áudios nos relatos

- **Transcrição automática** (linha 518): onda 2, decisão do Gui de 17/11/2026.
- **A cota** (linha 519): conferida em 18/11/2026 (era "documentação do Cloudflare, conferida em 18/11/2026").
- **Para ligar** (linha 520): que está lá desde 18/11/2026; resposta do Gui à sessão F.

## Relato como conversa

- **Abertura da seção** (linha 529): Escolha do Gui depois da sessão I (18/11/2026), a partir do protótipo de `tst-relato-conversa` (a branch foi apagada; o leia-me do protótipo está em `docs/visual/sessao-i/conversa/leia-me.md`, trazido do commit `51d0587`), com as respostas às perguntas da construção no mesmo dia; Nasceu do pedido de escrever e falar com o mesmo peso, sem o áudio vir antes como se fosse a única possibilidade.
- **Primeiro publicar** (linha 532): resposta do Gui à crítica C1, 22/11/2026.
- **"Contar como foi"** (linha 538): resposta do Gui à P5 do QA de 23/11/2026.
- **O rascunho de quem não publicou primeiro** (linha 539): resposta do Gui à P4 do QA de 23/11/2026.
- **Sem script** (linha 540): D3 da sessão Z; revisão Z2 (era "(revisão Z2, teste em `testes/revisao-z2.test.ts`)"); (fila da revisão Z2, sessão AA).

## Capítulos e temas

- **No formulário, "Como as memórias entram?"** (linha 551): "pedido do Gui, 18/11/2026" (ficou a marca "(Gui, 18/11: para alguns capítulos, o dia faz diferença; ...)"); "e os capítulos de antes ficam sem dia", depois de "migração `104-dia-dos-capitulos`".
- **Página do tema: a coluna da esquerda fica parada e a lista rola por dentro** (linha 561): "(pedido do Gui, 19/11/2026)" (ficou a marca "(Gui, 19/11)").
- **O acervo de exemplo fica sem tema de muitos capítulos** (linha 562): "(resposta do Gui à P1 do QA de 20/11/2026, [`historico/qa/2026-11-20-perguntas.md`](historico/qa/2026-11-20-perguntas.md))" (ficou a marca "(Gui, 20/11)").
- **Página do capítulo: a coluna da capa fica parada e o que vem abaixo da data rola por dentro** (linha 563): "pedido do Gui, 19/11/2026" (ficou a marca "(Gui, 19/11; mesmo modelo da página do tema)"); "como antes", no fim de "e no celular as colunas se empilham como antes"; "Como a capa agora nunca passa da janela, o script que a media e a classe `.capitulo__parado--solta` saíram."
- **Largura inteira é a largura inteira disponível; trocar a forma de ver não muda o lugar de nada** (linha 564): "decisão do Gui, 19/11/2026" (ficou a marca "(Gui, 19/11; regra geral em ...)"); "Antes, a lista do tema e o mural e a lista do capítulo desciam para a largura toda, embaixo da capa, e a capa e as memórias saltavam a cada troca. Agora o conteúdo se adapta à coluna:" (ficou "O conteúdo se adapta à coluna:").

## Início (painel pessoal)

- **A carta de Natal** (linha 596): "resposta do Gui à crítica C2, 22/11/2026" (ficou a marca "(Gui, 22/11; a peça Polaroid aceita o `titulo`)").
- **Visitas seguintes, nesta ordem** (linha 597): "(proposta B do conceito da sessão H, escolha do Gui de 18/11/2026: o retrato pequeno ..." (ficou "(Gui, 18/11: o retrato pequeno ..."); "(resposta do Gui às críticas C1 e C2, 22/11/2026: no primeiro dia, a vontade é se ver)" (ficou "(Gui, 22/11: no primeiro dia, a vontade é se ver)").
- **"Neste dia, em outros anos"** (linha 598): "resposta do Gui à crítica C1, 22/11/2026" (ficou a marca "(Gui, 22/11; `noNatal` e `emOutrosAnos`, ...)").
- **Rascunho** (linha 600): "resposta do Gui à crítica C1, 22/11/2026" (ficou a marca "Gui, 22/11", dentro do parêntese).
- **Aniversário de casamento** (linha 604): "decisão do Gui, 18/11/2026" (ficou a marca "(Gui, 18/11; `aniversariosDeCasamento`, ...)").

## Sua conta

- **Igual para todos** (linha 619): "(decisão do Gui, 18/11/2026)" (ficou a marca "(Gui, 18/11)"); "O formato foi escolha da sessão, seguindo as ações do alto da conta, e fica para o Gui aprovar." (ficou "O formato segue as ações do alto da conta e fica para o Gui aprovar.").
- **Ordem** (linha 621): "(proposta A do conceito da sessão E, escolha do Gui de 17/11/2026)" (ficou a marca "(Gui, 17/11)"); "na largura toda, os avisos deixavam vazio demais com poucos itens." (ficou "deixariam").
- **Administração em página própria** (linha 627): "(decisão do Gui, 18/11/2026: "Sua conta" e "Administração" levavam à mesma página)" (ficou a marca "(Gui, 18/11)"); "O cartão (`administracao()` e `pendenciasDaAdministracao()`, em `src/lib/conta.ts`) continua como era em "Sua conta"." (ficou "O cartão vem de `administracao()` e `pendenciasDaAdministracao()`, em `src/lib/conta.ts`."); "Proposta A do conceito da sessão H (escolha do Gui, 18/11/2026; registro em `docs/visual/conceito-h/`): os atalhos ficam em grupos por tema (`gruposDaAdministracao`)," (ficou "Os atalhos ficam em grupos por tema (Gui, 18/11; registro em `docs/visual/conceito-h/`; `gruposDaAdministracao`),"); "(decisão do Gui depois do QA de 18/11/2026: a cópia continua levando tudo," (ficou "(Gui, 18/11: a cópia leva tudo,"); "(observação do Gui depois da sessão H, 18/11/2026)" (ficou a marca "(Gui, 18/11)"); "As pessoas ficavam fora da conta (achado da W2, corrigido na W3)."

## Avisos

- **Quando nasce** (linha 640): "(defeito do QA de 23/11/2026: os dois não avisavam)", depois de "inclusive aceitar uma sugestão de correção e restaurar uma versão pelo histórico".
- **O registro do primeiro acesso vale mesmo quando a rota recusa o pedido** (linha 641): "(decisão do chat, 24/11/2026, item 6 da revisão D1f)" (ficou a marca "(chat, 24/11)").

## Sugestão de correção

- **Abertura da seção** (linha 652): onda 2, decisão do Gui de 17/11/2026.
- **Ninguém muda o que outra pessoa registrou** (linha 654): observação do Gui, 18/11/2026, depois da sessão G.
- **Os dados da memória** (linha 655): resposta do Gui à sessão F, 18/11/2026; defeito do QA de 23/11/2026.
- **Quem recebe ganha o aviso** (linha 657): resposta do Gui à P6 do QA de 23/11/2026.

## Reações

- **Abertura da seção** (linha 664): onda 2, decisão do Gui de 17/11/2026; refeitas no padrão das redes na observação de 18/11/2026.
- **Os quatro símbolos** (linha 667): a versão final de 18/11/2026 (do riso).
- **As recebidas** (linha 669): Não há mais o link "Quem marcou".

## Botão de menu nas memórias

- **Abertura da seção** (linha 678): Observação do Gui de 18/11/2026 (era "Observação do Gui de 18/11/2026 ("Padrões que as pessoas já conhecem", em `docs/visual.md`).").
- **A memória, cada relato e cada foto da parede** (linha 680): sugestão do Gui, 18/11/2026: o menu ficava escondido na ponta da coluna, encostado nas fotos; No celular continua como está.
- **Memória** (linha 681): Compartilhar e sugerir saíram do pé da página; o pé continua com corrigir, as sugestões abertas, o histórico e excluir.

## Compartilhar como imagem

- **Abertura da seção** (linha 690): Onda 2, decisão do Gui de 17/11/2026.
- **No menu da memória publicada** (linha 692): Não há mais a assinatura com o nome do site (observação do Gui, 18/11/2026).
- **Qual nome usar** (linha 695): decisão do Gui, 18/11/2026, depois da sessão H; resposta do Gui à P7 do QA de 23/11/2026.
- **O espaço de personalizar** (linha 696): proposta A do conceito da sessão J, escolha do Gui de 18/11/2026; Em vez de uma escolha solta, que mudava o tamanho da página,.
- **"Em memória" é opção** (linha 701): resposta do Gui, 18/11/2026.

## Ampliar quem vê uma memória com relatos

- **Só quem criou grava o público** (linha 711): revisão Y2 do PR #160, 22/11/2026.
- **A conta sai dos relatos que existem na hora do lote** (linha 712): (revisão Y2 do PR #160); (Y3 do PR #160), depois de "a gravação do relato, nova ou não"; Caminho escolhido na W3 no lugar de calcular a espera no SQL do lote (ficou "A espera não é calculada no SQL do lote").
- **Só a mudança de quem vê recalcula os relatos** (linha 713): revisão Y do PR #160, 22/11/2026.
- **O relato só espera por quem nunca o viu** (linha 714): resposta do Gui à P3 do QA de 23/11/2026.
- **O rascunho de relato descartado fica fora da espera** (linha 716): (revisão Y do PR #160).
- **O autor** (linha 719): resposta do Gui à crítica C2, 22/11/2026 (do pedido que mostra o relato); (revisão Y do PR #160), do pedido que diz o público de agora; decisão do Gui, 22/11/2026 (do histórico do pedido com uma linha por ciclo de ampliar).
- **A resposta confere o público** (linha 721): (revisão Y2 do PR #160).
- **"Manter como estava" vale só para o público que foi perguntado** (linha 722): decisão do Gui, 22/11/2026; As respostas de antes da W3, sem o público guardado, pedem de novo.
- **O pedido para um público já recusado sai da lista** (linha 723): decisão do Gui, 22/11/2026, Y3 do PR #160.
- **O relato que nasce depois de a memória abrir espera** (linha 724): decisão do Gui, 22/11/2026, Y3 do PR #160; D5 da sessão Z.

## Explorar

- **`/explorar`: uma tela só** (linha 734): "Os controles seguem a proposta A do conceito da sessão D, "cada coisa no seu lugar" (decisão do Gui, 18/11/2026)".
- **"Forma de ver"** (linha 739): "(respostas do Gui às críticas C1 e C2, 22/11/2026, e escolha dele na E2: sem a segunda linha do esboço `explorar-saidas.html`, para a primeira foto subir)".
- **"Quem estava junto" com o parentesco de quem olha** (linha 742): "(respostas do Gui às críticas C1 e C2, 22/11/2026; ...)".
- **Quais fotos o mural mostra** (linha 769): "(pedido do Gui, 18/11/2026; construído em 19/11/2026)".
- **Modo TV: quem está vendo escolhe o tempo** (linha 770): a primeira metade do item foi para a seção "Modo TV", e "Mural:" ficou como item próprio em "Explorar". Nada saiu.

## Modo TV

A seção "Modo TV" separou do "Explorar" os itens do modo TV (linhas 749 a 770), sem mudar a ordem entre eles. O desenho que se repetia com `docs/visual.md`, "O modo TV", ficou só lá; o comportamento que só estava no `visual.md` (as teclas de mídia com os controles ocultos, o foco no botão do canto, o ponteiro à vista, a tabela das teclas, as setas, o Esc e o toque na foto abaixo de 62rem em pé) veio para cá.

- **Modo TV, a partir de 62rem: a barra** (linha 749): "(proposta A da sessão X, escolhida pelo Gui em 22/11/2026, com as respostas do mesmo dia; o conceito está em [`historico/sessao-x/leia-me.md`](sessao-x/leia-me.md))". O título dizia "Modo TV, a partir de 62rem: a barra"; com a seção própria, ficou "A partir de 62rem, a barra".
- **Proporcional à janela** (linha 751): as medidas foram juntadas com `docs/visual.md` ("Tudo é proporcional à janela" e "A memória longa desce na escala"), que já as tinha: "No modo TV, 1rem é 1/80 da largura ou 1/45 da altura, o que for menor: 16 px em 1280 × 720 e 24 px em 1920 × 1080, onde o que se lê tem 24 px e os controles, 22 px."
- **A barra** (linha 752): juntada com `docs/visual.md` ("A barra" e ""Ajustes""): "A barra é um cartão branco, o material do site, que flutua no pé da tela, centrado. "Sair do modo TV" e a conta ("Modo TV · 25 de 49") ficam no alto. "Ajustes" abre uma folha do mesmo cartão, que sobe da barra."
- **Símbolos com nome** (linha 753): a lista dos símbolos foi juntada com `docs/visual.md` ("Os símbolos"), que já a tinha: "anterior, tocar e pausar (no mesmo botão, que troca o símbolo e o nome: "Passar sozinho", "Pausar", "Retomar"), próxima, tela cheia e sair da tela cheia, ajustes e ocultar os controles. "Sair do modo TV", "Abrir esta memória", "Só as fotos" e "Mostrar o texto" continuam escritos." A frase "Os símbolos são peça do sistema (`Simbolo.astro` e `BotaoDeSimbolo.astro`), para a navegação usar depois." foi para `docs/visual.md`, "Os símbolos".
- **As teclas** (linha 754): "a tabela está em `docs/visual.md`" virou "A tabela das teclas está no fim desta seção": a tabela veio do `visual.md` (linhas 461 a 476 do `visual.md` antigo).
- **Ocultar os controles** (linha 755): "(pedidos do Gui, 22/11/2026: desocultar precisa ser fácil, e tocar em qualquer lugar ou apertar qualquer tecla não pode ser o comando, porque o teclado continua passando as memórias)" virou a marca "(Gui, 22/11: ...)", com o texto do Gui inteiro. Do `visual.md` (linha 459) vieram as teclas de mídia, o foco no botão do canto ao chegar a memória seguinte, o ponteiro à vista e "até a pessoa pedir de volta".
- **A janela deitada** (linha 756): "(aplicação da E1, 25/11/2026)". O desenho foi juntado com `docs/visual.md`, "A janela deitada abaixo de 62rem": "a unidade é outra para o toque continuar com 44 px (1rem é 1/52 da largura ou 1/24 da altura). A barra fica embaixo da foto, à esquerda, com a folha de "Ajustes" subindo da ponta dela e o botão que traz os controles no mesmo canto. O título fica em até duas linhas, o trecho em até duas, quem estava numa só".
- **Abaixo de 62rem, em pé** (linha 757): "o modo TV é o de antes" virou "o modo TV fica sem a barra". Do `visual.md` (linha 486) vieram "As setas passam, o Esc fecha "Ajustes" e depois sai, e tocar na foto passa para a seguinte. A tela cheia e o ocultar só existem na barra."
- **O modo TV segue os filtros de onde foi aberto** (linha 759): "(escolha do Gui, 22/11/2026, depois da exploração E1)"; "o tema e a pessoa na resposta do Gui à pergunta 2 do PR #174, 25/11/2026".
- **A TV da sala** (linha 760): "(aplicação da E1, o modo TV como porta; brief em ...)".
- **A regra da sala** (linha 761): "(respostas do Gui de 22 e 24/11/2026)".
- **O marcador da sala** (linha 762): "(correção 2 da revisão R-AB, 25/11/2026; ...)"; "(decisão do Gui, 25/11/2026, pergunta 4 do PR #174; correção 2 da revisão R-AB2)"; "O tamanho foi escolhido pela tela: a `npm run tv` confere cada parte nas oito janelas, e 480 é o maior que coube em 667 × 375 com um relato de 2.400 letras."; "(correção 2 da revisão R-AB3)"; "(R-AB4)"; "Capturas em `docs/visual/aplicacao-e1/ler-tudo-*.jpg`."
- **A carta na TV** (linha 764): "(a da proposta A)"; "(correção 3 da revisão R-AB2)"; "(correção 4 da revisão R-AB)"; "(resposta do Gui à pergunta 3 do PR #174, 25/11/2026)"; "Na janela deitada pequena, o parágrafo grande coube (667 × 375); a carta numa tela só, a reserva da exploração, não foi preciso."
- **O simulador de data** (linha 765): "desde a correção 8 da revisão R-AB"; "Desde a correção 5 da revisão R-AB2, também"; "Com essas, a regra para aqui (decisão do chat)".
- **A voz de quem contou no modo TV** (linha 767): "(aplicação da E1)"; "(`relatoNaTv`; a foto na correção 3 da revisão R-AB)"; "(correção 1 da revisão R-AB)"; "(correção 1 da revisão R-AB2)"; "(correção 1 da revisão R-AB3; `portaoDaVoz`, ...)"; "Os defeitos de uso achados na revisão R-AB4:" (virou "E mais:"); "(correção 4 da revisão R-AB2)"; "(correção 6 da revisão R-AB, decidido pelo chat; o Gui pode trocar)". O desenho foi juntado com `docs/visual.md`, "O botão de som e a voz": "Embaixo do trecho, "A voz de Vó Vivica · 0:11", com o fio que anda enquanto ela fala"; "(os símbolos `som` e `sem-som`)"; "o símbolo ganha um ponto na cor viva".
- **O modo TV lê uma memória só por passagem** (linha 768): "(causa 6 da medição M1, feita na aplicação da E1)"; "(correção 5 da revisão R-AB)"; "correção 1 da revisão R-AB"; e a medida: "No acervo cheio, celular e 4G lento: a passagem logo em seguida continua em 43 a 60 ms; depois de 35 segundos parado, a próxima leva uns 310 ms (o pedaço de novo); "Passar sozinho" a 10 segundos pede um pedaço por passagem e a 15, 1,7."

## Visual

- **Aspas curvas** (linha 788): "(resposta do Gui à P8 do QA de 23/11/2026)".
- **Nada salta na página** (linha 789): "(decisão do Gui, 19/11/2026)". A regra foi juntada com `docs/visual.md`, "O nível de qualidade", que já a tinha inteira: ""Largura inteira" quer dizer a largura inteira disponível: com um elemento parado ao lado, o conteúdo vai até onde dá, sem mudar de lugar. Trocar a forma de ver nunca muda o lugar de nada."
- **Gestalt que se confere sozinha** (linha 790): "(pedido do Gui, 17/11/2026; construída em 18/11/2026)"; "As exceções da lista ficam como o QA de 18/11/2026 deixou (decisão do Gui)." virou "ficam como estão (Gui, 18/11)".
- **Conceito primeiro, com parada** (linha 791): "(pedido do Gui, 17/11/2026)"; "Foi assim com o quadro do mapa, editar pessoa e laços, Pessoas, a conta, os controles do Explorar e a página da pessoa."

## visual.md, O nível de qualidade

- **Cor com função** (linha 85): "Deleite visual também é função (decisão do Gui, 16/11/2026)" (ficou a marca "(Gui, 16/11)").
- **Padrões que as pessoas já conhecem** (linha 88): "(premissa do Gui, 18/11/2026)" (ficou a marca "(Gui, 18/11)").
- **Interação sem recarregar a página** (linha 89): "(premissa do Gui, 18/11/2026)" (ficou a marca "(Gui, 18/11)").
- **Nada salta na página** (linha 90): "(decisão do Gui, 19/11/2026)" (ficou a marca "(Gui, 19/11)").
- **Gestalt em toda tela** (linha 91): "(premissa do Gui, 17/11/2026)" (ficou a marca "(Gui, 17/11)").
- **Proximidade** (linha 92): "(foi o caso das linhas na legenda da árvore)", depois de "\"Quase o mesmo antes e depois\" é defeito".

## visual.md, Sistema

**As peças e como usar**

- **Segmentado.astro** (linha 182): "(aprovado pelo Gui, 18/11/2026)" (ficou a marca "(Gui, 18/11)"); "A regra (liberada pelo Gui, 18/11/2026):" (ficou "A regra (Gui, 18/11):").
- **BotaoDeSimbolo.astro** (linha 183): "Nasceu no modo TV (22/11/2026) e fica para a navegação" (ficou "Fica para a navegação").
- **Medidas das peças** (linha 193): "O retrato é de foto de álbum (decisão do Gui, 18/11/2026)" (ficou a marca "(Gui, 18/11)"); "O arco saiu: qualquer forma alta de topo redondo lembrava lápide em quem faleceu." (ficou "O retrato não tem arco: qualquer forma alta de topo redondo lembra lápide em quem faleceu."); "No círculo, todos os retratos são redondos (decisão do Gui depois da sessão J)." (ficou a marca "(Gui, 18/11)", a data das decisões do Gui depois da sessão J); "(decisão do Gui depois do QA de 18/11/2026)" (ficou a marca "(Gui, 18/11)"); "(`TarjaDoDiscreto.astro`, pedido do Gui de 18/11/2026)" (ficou "(`TarjaDoDiscreto.astro`; Gui, 18/11)").

**Como a fonte é trocada**

- **A faixa do alto das prévias** (linha 255): "A faixa do alto das prévias não troca mais a combinação (decisão do Gui, 23/11/2026)" (ficou "não troca a combinação (Gui, 23/11)"); "Quem ainda tem uma combinação guardada de antes (o cookie `fontes`, ...)" (ficou "Quem tem uma combinação guardada (o cookie `fontes`, ...)").

**Tipos: paleta e ícones**

- **A paleta** (linha 283): "as doze de 17/11/2026 (limão, ...)" e "as onze de 18/11/2026 (salmão, ...)" (ficaram "as doze de `CORES_NOVAS`" e "as onze de `CORES_MAIS_NOVAS`").
- **Cor nova só entra com folga** (linha 284): "As onze de 18/11/2026 ficam" (ficou "As onze de `CORES_MAIS_NOVAS` ficam"); "mostarda, jade e tangerina foram tentadas e não couberam.", depois de "Entre o amarelo e o verde e entre o laranja e o amarelo a paleta está cheia:".
- **A mesma distância com folga de 1,2 vez** (linha 294): "As onze de 18/11/2026, contra todas" (ficou "As onze de `CORES_MAIS_NOVAS`, contra todas").
- **Os rabiscos** (linha 297): "Os 55 de 18/11/2026:" (ficou "Os outros 55:").
- **Como chega à tela** (linha 298): "A coluna antiga `cor` não é mais lida." (ficou "A coluna `cor` não é lida.").

**O que ficou de fora do sistema, de propósito**

- **Camadas do CSS** (linha 317): "tentadas uma vez, mudaram a altura de várias telas, porque elas dependem da ordem dos arquivos, e não foram adotadas. A regra continua a de \"A ordem do CSS\", abaixo." (ficou "não são usadas, porque as telas dependem da ordem dos arquivos, e com elas a altura de várias telas muda. A regra é a de \"A ordem do CSS\", abaixo.").

**Cuidados que custaram tempo**

- **Safari do iPhone e peças paradas** (linha 325): "com uma animação por ano, a faixa e o ano davam um pulinho na troca de ano" (ficou "dão um pulinho").

## visual.md, As telas

**Início**

- **Você no acervo** (linha 364): "(proposta B do conceito da sessão H, capturas em `docs/visual/conceito-h/`)" (ficou "(Gui, 18/11; capturas em `docs/visual/conceito-h/`)").

**Sua conta**

- **Composição** (linha 377): "Composição da proposta A do conceito da sessão E (escolha do Gui, 17/11/2026; capturas em `docs/visual/sessao-e/conta/`), igual para todos desde que a administração ganhou página própria (18/11/2026)." (ficou "Composição (Gui, 17/11; capturas em `docs/visual/sessao-e/conta/`), igual para todos.").
- **O cartão da administração** (linha 380): "(proposta A do conceito da sessão H, capturas em `docs/visual/conceito-h/`)" (ficou "(Gui, 18/11; capturas em `docs/visual/conceito-h/`)").

**Explorar**

- **Os textos do formulário, do palco e do pé do trilho** (linha 385): "(os da proposta A, 18/11/2026)" (ficou a marca "(Gui, 18/11)").
- **Os controles: cada coisa no seu lugar** (linha 387): "(proposta A do conceito da sessão D, decisão do Gui de 18/11/2026; capturas do conceito em ...)" (ficou "(Gui, 18/11; capturas do conceito em ...)").
- **O verso, no computador** (linha 431): "Virar a foto foi descartado: esconde a foto no momento em que a pessoa aponta para ela." (ficou "A foto não vira: virar esconderia a foto no momento em que a pessoa aponta para ela.").
- **Quais fotos** (linha 432): "(19/11/2026)".
- **A barra, a partir de 62rem** (linha 449): "(proposta A da sessão X, escolhida pelo Gui em 22/11/2026: o material do site ...)" (ficou "(Gui, 22/11: o material do site ...)").
- **A janela deitada abaixo de 62rem** (linha 478): "aplicação da E1, 25/11/2026; ".
- **O botão de som e a voz** (linha 480): "(aplicação da E1)".
- **A carta da sala** (linha 482): "aplicação da E1, a carta da proposta A; "; "(pergunta 3 do PR #174)" (ficou a marca "(Gui, 25/11)", a data da resposta do Gui à pergunta 3 do PR #174).
- **"Ler tudo" na sala** (linha 484): "correção 2 da revisão R-AB2; ".

**Página da memória**

- **4. Relatos, um por pessoa** (linha 525): "(observação do Gui depois da sessão K, construída na sessão L)" (ficou a marca "(Gui, 18/11)").

**Página da pessoa**

- **O verbete** (linha 535): "(proposta A do conceito da sessão L, escolha do Gui de 18/11/2026; o estudo ...)" (ficou "(Gui, 18/11; o estudo ...)").
- **A cor da família, com medida** (linha 542): "(pedido do Gui ao escolher: a página inteira em cor seria demais; aprovada depois de ver)" (ficou "(Gui, 18/11: a página inteira em cor seria demais)").

**Pessoas**

- **O alto** (linha 549): "Proposta B do conceito da sessão E (\"Índice ao lado\", escolhida pelo Gui em 17/11/2026, com dois ajustes)." (ficou "O desenho é o \"Índice ao lado\" (Gui, 17/11).").

**Página do laço**

- **A ideia** (linha 573): "A régua da primeira rodada saiu: ela dizia de novo o que as fases e os marcos já dizem, cortava os nomes das fases no celular e pintava cada fase com uma cor sem função." (ficou "Não há régua: ela diria de novo o que as fases e os marcos já dizem, cortaria os nomes das fases no celular e pintaria cada fase com uma cor sem função.").

**Formulários**

- **Nova memória (`/nova`): a frase é a trilha** (linha 605): "(proposta B do conceito da sessão D, decisão do Gui de 18/11/2026; capturas do conceito em ...)" (ficou "(Gui, 18/11; capturas do conceito em ...)").
- **Editar página e laços (`/pessoas/<id>/editar`)** (linha 622): "proposta A do conceito da sessão E (escolha do Gui, 18/11/2026; capturas em `docs/visual/sessao-e/editar/`)." (ficou "(Gui, 18/11; capturas em `docs/visual/sessao-e/editar/`)").

## visual.md, Para o futuro

- **Nada anotado no momento** (linha 632): "A página do laço, que estava aqui, foi feita (ver \"Página do laço\", em \"As telas\")."

## visual.md, as fontes A e B e a rota do conceito

O Gui decidiu em 26/11/2026 (pergunta 3 da auditoria AC, resposta a) tirar as combinações A e B de fontes e a rota do conceito (`/conceito/sobre`), e deixar a página do sistema só com a C; a sessão AC1 tira o código. O `visual.md` foi escrito já sem essas peças. O que saiu de "Como a fonte é trocada", "Monograma" e "Cuidados que custaram tempo":

- "hoje a combinação C. A combinação inteira: `combinacao('a')`, `combinacao('b')` ou `combinacao('c')`. Misturada: `{ ...combinacao('a'), mao: 'b' }`."
- "o monograma certo acende, a largura da assinatura acompanha e o ícone vem de `public/icones/<serifa>/`."
- "As três combinações ficam no sistema, todas de licença livre, pelo Fontsource:" e a tabela: A, Macia (Fraunces, Geist, Geist Mono, Oooh Baby; a mais próxima de Recoleta); B, Editorial (Instrument Serif, Instrument Sans, IBM Plex Mono, Reenie Beanie; condensada, de revista, com a grotesca do bayara.design); C, De cartaz, a do site (DM Serif Display, DM Sans, DM Mono, Nothing You Could Do; pesada, de cartaz).
- "A página `/sistema` tem o seletor "Fontes dos exemplos" (`?fontes=a`, `b` ou `c`), que põe os quatro atributos só no bloco dos exemplos (`.sis__exemplos`), para comparar se a decisão mudar. `/conceito/sobre` mostra as três lado a lado nas prévias."
- "A faixa do alto das prévias não troca a combinação (Gui, 23/11): a fonte do site está escolhida, e a comparação fica em `/sistema`. Quem tem uma combinação guardada (o cookie `fontes`, que só vale nas prévias de teste e no computador) vê um recado na faixa, com o link de volta à do site."
- "Fonte nova, fora das três".
- Monograma: "lê o M direto dos arquivos das três serifas" e "os ícones em `public/icones/<a, b ou c>/`".
- Cuidados: "e o script contorna isso para a Fraunces".

## CLAUDE.md

O `CLAUDE.md` passou de 31 KB para uns 15 KB em 26/11/2026 (sessão AC2, auditoria AC, proposta D-6, com o sim do Gui na pergunta 5). O texto inteiro de antes está no commit `1c7a642`. O que saiu como processo:

- **Quem lê o quê:** reescrito para a divisão em `docs/regras/` (D-7). Antes: "`docs/decisoes.md` e `docs/visual.md` trazem só as regras em vigor. ... Cada seção dos documentos enxutos termina com o link para o trecho do histórico de onde veio, e `docs/historico/mapa-da-reducao.md` diz para onde foi cada título antigo. Sessão de construção lê os enxutos. ... Decisão nova entra no enxuto, na seção do assunto, já como regra."
- **Divisão do trabalho:** "(decisão do Gui, 15/11/2026)"; "(decisão do Gui, 18/11/2026, trazida do bayara.design)".
- **Repensar a interface em vez de forçar uma decisão:** "(decisão do Gui, 22/11/2026)"; "O caso que deu origem à regra: o modo TV que cabia em 1280 × 720 à custa de cortar os controles (PR #157, fechado sem juntar)."
- **Pasta do projeto no Drive:** foi inteira para `docs/drive.md`; no `CLAUDE.md` ficou uma linha.
- **Branches e publicação:** a tabela juntou a do `docs/publicar.md` (a linha do computador, a aplicação do Access da homologação e a troca de pessoa no topo). A descrição dos dados da homologação dizia "a família de verdade espelhada da produção (nomes, retratos e laços)"; os retratos nunca passam (o código e `docs/copia-no-drive.md`), e a linha passou a dizer "o espelho da produção (a família de verdade, com memórias de exemplo)". Saíram: "(ou da `main`, enquanto a `homologa` não existir)"; "Mudança só de documentação ou de regras de trabalho (`CLAUDE.md`, `README.md`, `docs/`) pode ir direto para a `main`, para toda sessão nova já encontrar. Depois, traga a `main` para a `homologa`." (contradizia a linha da rodada; o Gui escolheu a `homologa` em 26/11, pergunta 6 da auditoria AC); "(decisão do Gui, 18/11/2026; antes disso, de 16 a 18/11, nada de código ia para a `main`). A primeira rodada levou a revisão visual e as estruturas novas em 18/11/2026."; "A antiga prévia `formulario`, que a Giovanna usava antes de a homologação existir, foi aposentada em 16/11/2026. A Giovanna usa a homologação." O jeito de apagar a branch pela página Branches foi para `docs/sessoes.md`.
- **O espelho da produção:** foi para `docs/copia-no-drive.md`, "O espelho da produção"; no `CLAUDE.md` ficaram duas linhas. Saiu "(sessão D1e, 23/11/2026)". Corrigido pelo código (auditoria AC, C-1): o texto dizia "O espelho é gravado direto no banco e no bucket da homologação" e "ela só lê os próprios retratos para montar a cópia"; o espelho não grava em bucket nenhum e a cópia para o espelho não lê o bucket. A frase da faixa ("diz "Homologação: a família de verdade, com memórias de exemplo"") ficou só como "listrada": o texto exato está em `docs/copia-no-drive.md`, "Espelho da produção".
- **O que nunca fazer:** ganhou as regras de "nunca" que estavam em outras seções (forçar push, editar migração publicada, a produção gravando na homologação, a sessão de QA na `main`), sem mudar o sentido.
- **Conferências:** o parágrafo da guarda, o de `npm test`, o da gestalt, o do desempenho e o do GitHub foram para `docs/regras/conferencias.md`. Saiu "desde a revisão D1f" e "de antes" (as recusas pela leitura do texto). A descrição de `npm test` dizia "os testes em `testes/`, das regras de permissão, das datas, do login, do parentesco e da árvore"; são mais de 130 arquivos sobre quase todo o site (auditoria AC, 2.2). Entraram `npm run tv` e as regras 8 e 9 da guarda, que faltavam. "(proposta do QA de 23/11/2026, aceita pelo Gui em 22/11/2026)" virou "(Gui, 22/11)"; "O motivo (decisão do Gui, 20/11/2026): o repositório vira privado depois de 10/12/2026, e a cota mensal de Actions do plano gratuito é uma só para todos os repositórios privados da conta" ficou em `docs/regras/infraestrutura.md`, "GitHub Actions enxuto".
- **Escrita:** "(resposta do Gui à P8 do QA de 23/11/2026)".
- **Visual:** "A direção visual foi definida em 16/11/2026 e está em `docs/visual.md`: claro, serifa macia nos títulos, pastéis com pontos saturados, foto como objeto e movimento discreto. A análise das referências está no Claude Doc linkado ali." (juntada com `docs/visual.md`, "A direção"); "A revisão visual foi do zero (o relato das fases está no histórico, `docs/historico/visual-ate-2026-11-17.md`). Na fase 3 todas as telas passaram para o visual novo, em quatro PRs empilhados para a `homologa`, e o estilo antigo (`src/styles/global.css`, `Base.astro`) foi apagado no último." e "Na `main`, o estilo antigo continua no ar até a revisão inteira ser levada para lá." (já não valia: a `main` não tem os dois arquivos; auditoria AC, C-4); "O sistema visual (fase 2) está em `src/visual/` e `src/components/visual/`, descrito em "Sistema" de `docs/visual.md`. A fonte do site é uma linha só: `FONTES_DO_SITE`, em `src/lib/visual.ts`." (juntada com `docs/visual.md`, "Sistema"); "O monograma e os ícones do site são gerados por `npm run monograma` e ficam versionados. Só rode de novo se uma serifa mudar." (juntada com `docs/visual.md`, "Monograma"); "Proximidade (pedido do Gui, 18/11/2026): ... O espaço entre grupos é bem maior que o espaço dentro de um grupo, e um título fica colado no que nomeia, nunca com quase o mesmo espaço antes e depois." virou "pelo menos o dobro", a formulação de `docs/visual.md` e a que `npm run gestalt` confere (auditoria AC, D-5).
- **Árvore:** os itens do arquivo de dados da prévia, da montagem e do desenho e do Figma foram para `docs/regras/arvore.md`, "Como trabalhar na árvore"; o dos centros da árvore foi juntado com "Os centros da árvore", que já tinha o mesmo texto. "(decisão do Gui, 17/11/2026)" virou "(Gui, 17/11)".
- **Relatório no fim de toda sessão:** "(18/11/2026)" virou "(18/11)".
- **Sessões de QA:** foi inteira para `docs/qa.md`, com as regras de "nunca" repetidas no `CLAUDE.md`. "As pendências conhecidas estão em "Em aberto" e nas questões de `docs/decisoes.md`" virou ""Decidido, a construir" e "Em aberto", em `docs/decisoes.md`".
- **Sessão de QA de UX:** o texto "arruma a interface atual em padrões ... para que a troca para o visual final seja feita em poucos lugares, sem julgar a aparência de hoje" partia de uma direção visual que ainda não existia (auditoria AC, D-2). No `CLAUDE.md` ficou uma linha que parte do visual que existe; o procedimento continua em `docs/qa-ux.md`.
- **Cuidados que já custaram tempo:** foram para `docs/sessoes.md`, fora a banda do Safari, que já estava inteira em `docs/visual.md`, "Cuidados que custaram tempo", e "Apply to existing Previews", que já estava em `docs/publicar.md`.

## Outros documentos

- **`docs/qa-ux.md`:** a premissa "A direção visual ainda não existe. Quando ela chegar, a interface atual vai trocar de pele: cores, tipografia, tamanhos, cantos, espaçamentos. Essa troca é barata se o site já repete poucos padrões bem nomeados, e cara se cada página resolve o mesmo problema do seu jeito. O objetivo da sessão é deixar a interface atual organizada em padrões, para que a troca de visual seja feita mexendo em poucos lugares. Ela não julga a aparência. Cor, fonte, raio e tamanho de hoje são provisórios e não entram como defeito." deu lugar à premissa do visual que existe. Também mudaram o título ("QA de UX: padrões para a troca de visual"), os exemplos de token (`--espaco-2` e `--toque-minimo`, que não existem, viraram `--e-2` e `--toque`), "para o visual final ajustar", o item 6 do relatório ("O que fica para quando o visual for definido") e o prompt ("A direção visual ainda não foi definida: não julgue aparência"; "para que a troca para o visual final seja feita em poucos lugares"). O escopo não mudou.
- **`docs/qa-design.md`:** foi para `docs/historico/qa-design.md`. Nenhum documento em uso apontava para ele, e ele falava da rodada de 17/11/2026.
- **`docs/publicar.md`:** a tabela dos ambientes foi juntada com a do `CLAUDE.md`; "O login dela é uma aplicação própria no Access, só com o Gui e a Giovanna." ganhou o Magno (auditoria AC, C-3); "(17/11/2026)" virou "(Gui, 17/11)"; "Mudar a estrutura do banco" passou a apontar para o `CLAUDE.md`, que tinha as mesmas regras.
- **`docs/briefs/busca-no-explorar.md` e `docs/briefs/feedback-de-estado.md`:** a linha "Situação" dizia "Vira a sessão de exploração E2 (E4): duas propostas numa prévia ..., e a sessão para até o Gui escolher."; a escolha já estava no fim de cada brief.
- **`docs/briefs/desempenho.md`:** os blocos "Feito na D1a" a "Feito na AB4" foram inteiros para `docs/historico/briefs/desempenho-feito.md`, e no lugar ficou "O que já está no site", com o estado atual.
- **`README.md`:** a lista dos documentos acompanhou a divisão, e `testes/` deixou de ser descrito como "testes das regras de permissão, das datas, do login, do parentesco e da árvore".

## Decidido, a construir

- **A introdução** (linha 797): "A limpeza de 18/11/2026 (sessão L) tirou daqui tudo o que já estava no site: as observações depois das sessões F, G, I e J, o retrato de álbum, o slider, o espaço de personalizar a imagem, os ícones e as cores dos tipos, a fonte C, a revisão de estrutura das telas, a página da pessoa (das sessões E e L), o círculo de volta aos retratos redondos e a conversa na página da memória; cada um está na seção do assunto, e a lista como estava antes fica em ...".
- **Críticas de design C1 e C2** (linha 799): "Os pontos pequenos foram construídos na sessão AA (23/11/2026) e viraram regra nas seções do assunto: "Início (painel pessoal)", "Explorar", "Páginas de leitura", "Relato como conversa" e "Ampliar quem vê uma memória com relatos"."
- **A peça de feedback de estado** (linha 806): "(exploração E4, aprovada pelo Gui em 24/11/2026)"; "Duas propostas numa prévia `tst-feedback`, e a sessão para até o Gui escolher." (a escolha foi feita em 24/11 e está no brief).
- **Desempenho antes do Natal** (linha 807): "em sessões D1 e D2" (a D1 e a causa 6 já estão no site; faltam a D2 e a D3).
- **Pacote pequeno** (linha 810): "(Sonnet)"; "até segunda".
- **Navegação do celular com cara de aplicativo** (linha 816): "escrito na segunda"; "(ver "Visual", no CLAUDE.md)" virou "Movimento", em `docs/visual.md`.
- **Rever a navegação e os botões do formulário de memória nova** (linha 817): "para depois de segunda".
- **O mínimo de recarregamentos** (linha 818): "(sessão L)".
- **Revisão visual: movimento, detalhes e o aparelho** (linhas 819 a 822): "e o tocador de áudio próprio" saiu da fase 4, porque já está no site (`docs/visual.md`; auditoria AC, C-6); "Quando a revisão terminar, `docs/ux/revisao-visual.md`, `docs/ux/padroes.md` e `docs/ux/capturas/` saem de cena (já movidos para `docs/historico/ux/` em 18/11/2026)."


## Depois da AC1

A AC1 (#176, juntada na `homologa` em 26/11/2026) mudou código que os documentos citavam. Ao trazer a `homologa`, os documentos acompanharam:

- `docs/regras/explorar.md`, abertura: a consulta citada era `explorarMemorias`, que a AC1 tirou por não ter uso; a citação passou a `contextoDoExplorar`, o que os filtros leem do banco.
- `docs/visual.md`, "As peças e como usar": a linha "Um áudio" apontava para `Audio.astro`, que a AC1 tirou; passou a apontar para a voz da conversa. Em "A página do sistema fica", entrou a voz da conversa no lugar do bloco de áudio.
- A guarda das migrações recusa também `ON DELETE SET NULL` e `SET DEFAULT` e a chave posta por `ALTER TABLE ... ADD COLUMN` (`docs/regras/conferencias.md` e `CLAUDE.md`, "Banco de dados"); o teste do esquema da cópia recusa tabela `WITHOUT ROWID` (`docs/copia-no-drive.md`, "O esquema que a cópia sustenta", e `docs/regras/conferencias.md`).
- `npm run tv` recusa a produção e a homologação (`docs/regras/conferencias.md` e `docs/regras/explorar.md`).
- A regra 8 da guarda passou a dizer que a rota do conceito não existe e que, se voltar, precisa da trava.
- Os motivos que a auditoria pedia escritos (6.4): o dos registros do Workers (`observability`) em `docs/regras/infraestrutura.md`, e o dos 7 dias da limpeza do bucket de teste em `docs/regras/exemplos.md`, como a AC1 escreveu no código.

## Revisão R-AC2

A revisão da AC2 (Grok e Codex) fechou com três correções de texto, sem mudar o sentido de nenhuma regra:

- `docs/regras/arvore.md`, "Linhas": voltou a regra geral do `CLAUDE.md` antigo (linha 139 de `1c7a642`), "Linhas que andam juntas são desenhadas uma vez só, para o tracejado não virar linha cheia.", ao lado da regra de curva e ângulo reto. Ela tinha sido dada como juntada com o item dos troncos dos laços do coração, que só cobre esse caso.
- `docs/regras/memoria.md`, "Reações": voltou "Não há mais o link "Quem marcou"." (linha 669 de `1c7a642`), que tinha saído como processo. O item "As recebidas" de "Reações", acima, registrava a saída.
- `docs/visual.md`, "O que falta", "Da fase 4": o tocador de áudio próprio saiu da lista, porque já existe (`conversa/Mensagem.astro`), como na fila de `docs/decisoes.md` (C-6).

## Crítica dos formulários

As respostas do Gui, em 30/11/2026, às doze perguntas da crítica MEM-19 ([relatório](../critica/2026-11-30-formularios.md), com o esboço em [`2026-11-30-formularios/padrao-de-acoes.html`](../critica/2026-11-30-formularios/padrao-de-acoes.html)): as doze na opção A, a recomendada. O padrão escolhido: o que a pessoa faz já fica guardado, só ela vê, e um botão só decide mostrar à família.

A sessão MEM-21 (branch `tst-formularios-pacote`, 30/11/2026) construiu a parte que não muda rota, permissão nem a forma de gravar, e as regras entraram nos arquivos do assunto com a marca "(Gui, 30/11)":

- **2A, etapa opcional vazia** (`regras/formularios.md`, "Etapa opcional"; `regras/integrantes.md`, "Cadastro guiado"): o botão diz sempre "Continuar", e a pergunta avisa que pode ficar em branco. Saiu a troca para "Pular esta etapa", que vinha do QA de UX de 16/11/2026 (`historico/ux/fluxos.md`), e com ela o defeito do relatório: a função `vazia` de `src/lib/cliente/etapas.ts` não enxergava as mensagens da janela, e o texto do botão não era refeito quando a lista mudava; o botão dizia "Pular esta etapa" com o relato escrito, com áudio e no rascunho reaberto. Os três jeitos de dizer opcional (a troca na nova memória, "Tudo aqui é opcional." no capítulo e o link "Pular esta pergunta" no guiado) viraram um só. No guiado, "Próxima pergunta" também virou "Continuar". O "Continuar" do guiado seguia sem gravar a escolha ainda não adicionada, e quem escolhia alguém e tocava nele perdia a escolha; o Gui tratou isso como defeito, pelo padrão de 1A (o que a pessoa fez fica guardado), e a correção entrou na mesma branch: com script, ele adiciona e depois segue.
- **3A, "Publicar relato" só com o que publicar** (`regras/relatos.md`): aparece com a primeira mensagem ou com texto na caixa, colado ao recado de estado que a janela já mostrava. O esboço não dizia o que fazer com texto na caixa e sem mensagem; a sessão escolheu mostrar o botão, porque o texto da caixa vai junto ao publicar.
- **7A, "Relato publicado." junto da voz** (`regras/relatos.md`): a regra dizia "no alto", cumprida ao pé da letra, e em 390 px o recado ficava quatro telas acima de onde a página chegava.
- **9A, a seta só em "Continuar"** (`regras/formularios.md`, "A seta só em Continuar"): nas telas de formulário (`.pagina-de-formulario`). Os botões fora delas, que levam a outra página, ficaram com a seta.
- **10A, os verbos da tabela "Como se chamam"** (`regras/formularios.md`, "O verbo do botão é o do recado"): onde a troca era só de texto. Onde ela deixaria dois "Salvar" iguais na mesma página (a edição do capítulo e a da pessoa, com mais de um formulário), os botões guardaram o nome e só o recado passou ao mesmo verbo. "Salvo na memória.", o recado da mensagem depois de publicado, depende da linha de estado e ficou para o conceito.
- **11A, a trilha da pessoa nova** (`regras/integrantes.md`, "Cadastro guiado"): duas marcas sempre; antes ela crescia de duas para quatro e para seis, e os nomes ("Ligação", "Perguntas", "Pronto") não batiam com a regra.
- **12A, "Contar mais"** (`regras/formularios.md`, "Páginas de leitura"): no lugar de "Editar meu relato", que prometia mexer no que já foi dito.

As respostas 1A, 4A, 5A, 6A e 8A (gravar a cada etapa, o caminho único de gravação, a etapa do relato na nova memória, "Salvar" como o cheio nas edições e o capítulo numa tela) tocam em rota, permissão ou na forma de gravar, e estão no [brief dos formulários](briefs/formularios.md), com o porquê de cada uma.

## A escolha do Gui no conceito dos formulários

O conceito MEM-22 (branch `tst-formularios-conceito`, commit `d6d8e80`, relatório em `docs/visual/formularios-conceito/leia-me.md` naquela branch) desenhou o padrão de gravar a cada passo em duas propostas: A, a linha de estado junto das ações, e B, no alto. Em 30/11/2026 o Gui respondeu às oito perguntas, todas na opção recomendada:

1. Janela do relato: a linha de estado abaixo da caixa (proposta A).
2. Nova memória e correção: a linha no alto, com a frase (proposta B).
3. Edição do capítulo: uma página e um "Salvar", com as memórias e "Sobre o capítulo" num pedido só (MEM-23).
4. Edição da pessoa: como está, com a linha "Você mudou este laço · falta salvar" no cartão aberto (MEM-23).
5. Sem rede no meio das etapas: a etapa anda, e o que ficou vai sozinho quando a internet voltar. "Publicar memória" e "Publicar relato" continuam pedindo a pessoa, pela regra da E4.
6. Antes do primeiro "Continuar": "Ainda não guardada · “Continuar” guarda como rascunho, e só você vê". Depois, uma vez, "Guardada como rascunho. Só você vê, e dá para continuar de qualquer aparelho.", e fica em "Rascunho · só você vê · guardado agora".
7. Relato publicado: "Voltar para a memória" some; a saída é "Ver na memória", na linha.
8. Capítulo novo: "Texto de abertura" recolhido enquanto está vazio (MEM-23).

A construção MEM-24 (branch `tst-formularios-gravar`, GUI-129) fez as respostas 1, 2, 5, 6 e 7, mais as respostas 1A, 4A, 5A e 6A da crítica na memória e no relato, e as regras entraram com a marca "(Gui, 30/11)" em `regras/formularios.md` ("Ações de etapa", "Gravar a cada passo", "A linha de estado", "Sem rede no meio das etapas", "Um caminho só de gravação", "Envio repetido, uma chave só") e em `regras/relatos.md` ("A linha de estado da janela", "Sem script", "O envio repetido", "No banco"). O que mudou no caminho:

- **Saiu o envio comum da ficha e da janela.** As rotas recusam o que não é JSON. Saíram `src/lib/formulario-devolvido.ts`, o `rewrite` das duas rotas, `locals.memoriaDevolvida` e `locals.textoDoRelatoDevolvido`, o campo `acrescentar` e o `cita` sem script de `/api/relatos`, e o desvio que recompunha o acréscimo na conversa atual (a comparação de `acompanharConversa` vale sempre). Antes, sem script, a ficha e a janela voltavam preenchidas pela própria página (sessão AA, 23/11) e o relato acrescentava parágrafos no fim (MEM-8, MEM-15).
- **"Salvar rascunho" saiu da nova memória**, com a volta para a etapa em que a pessoa estava (P127, 17/11), que recarregava a página.
- **A correção perdeu o "Continuar"** (6A): antes, "Salvar" em contorno vinha antes de "Continuar" (P135, 17/11).
- **O envio repetido passou a ter uma chave só**, `chaveDoEnvioUnico`, também na primeira criação da memória, que antes ficava fora da chave. O cálculo duplicado de `relatos.ts` (`chaveDoEnvio`) saiu. O código deixou de morar na página (um por página, D3 da sessão Z) e passou a ser um por intenção, gerado no navegador.
- **"Salvo na memória."** virou o estado "Na memória · cada mensagem entra na hora".

Ficam para a MEM-23, como a fazer: a edição do capítulo num "Salvar" só (resposta 3), o capítulo novo numa tela com o recolhido (8A e resposta 8) e a linha no cartão do laço na edição da pessoa (resposta 4).

## Revisão MEM-25 da construção dos formulários

A revisão de outra família da MEM-24 (MEM-25, 1º/12/2026; relatório em `docs/historico/qa/2026-12-01-revisao-mem24.md`, na branch da revisão, commit `0427528`) conferiu os oito pontos da lista fechada. O Gui pediu cinco correções antes do merge, feitas na mesma branch `tst-formularios-gravar`, cada uma com o teste que reproduz o caminho do relatório:

- **A etapa fora de ordem (pontos 2 e 8).** Uma etapa antiga que saía da fila depois de outra mais nova, ou depois de publicar, gravava com 200 e voltava o público para "todos" e o lugar para o anterior. Agora a etapa leva a versão que a página conhecia, o lote confere a versão e que a memória ainda é rascunho, e "Quem pode ver" e as famílias saem da etapa: só a ação que os escolheu os grava. Antes, a página mandava o formulário inteiro, com o público, em toda etapa.
- **O id do nome trocado (ponto 4).** A página associava o id devolvido ao nome que estava no campo na hora da resposta; agora, ao nome que foi mandado.
- **Quem está contando, só da autora (ponto 3).** Entrou na conferência de quem só você vê ao publicar. Já acontecia na `homologa`, e a correção veio junto porque a conferência é a mesma.
- **A correção do administrador (ponto 6).** A gravação de "só os dados" deixou de regravar o título e as fotos lidos antes.
- **A foto de relato em rascunho (ponto 7).** A leitura pela memória passou a exigir o relato publicado, e o lote da ficha confere o vínculo das fotos que leu soltas.

**Decisão do Gui (1º/12), ponto 1 da revisão:** a pessoa cadastrada pelo nome em "Quem estava" entra no acervo na hora, mesmo vinda de um rascunho; a memória continua só de quem escreve. O relatório sugeria um cadastro provisório preso ao rascunho até publicar; o Gui ficou com o comportamento de hoje, que virou regra em `regras/integrantes.md`.

Ficaram de fora, como casos de borda que o uso real não percorre, anotados no brief dos formulários: o público forjado por um cliente alterado (ponto 4), a ocupação de código revelada por colisão e a ambiguidade de duas intenções da mesma autora (ponto 5), a criação repetida depois de dois dias (ponto 8) e a perda de acesso no meio de uma correção (ponto 8).

**As respostas do Gui às duas escolhas da sessão (1º/12/2026).** A sessão das correções tinha decidido que "Quem pode ver" num rascunho só gravava com "Publicar memória", e que "Publicar sem citar" com quem conta "só eu vejo" deixava o relato em rascunho. O Gui respondeu:

1. **"Quem pode ver" e as famílias num rascunho gravam na hora da escolha**, num pedido próprio, com a chave e a versão, nunca junto de uma etapa, e só para quem criou. Assim, quem muda na última etapa e sai sem publicar não perde a escolha.
2. **"Publicar sem citar" com quem conta "só eu vejo" fica como a sessão fez:** a memória sai, e o relato dessa pessoa continua em rascunho, só de quem escreve.

**A terceira correção (segunda revisão, MEM-26, 1º/12/2026).** O relatório (`docs/historico/qa/2026-12-01-revisao-mem24-rodada2.md`, na branch da revisão, commit `e889bcc`) confirmou dois itens e achou defeito em quatro. O Gui escolheu corrigir e manter a fila automática, em três itens:

- **A etapa sem versão.** Os pedidos como a página de antes realmente mandava, sem a versão e com o público, ainda gravavam com 200. A rota passou a recusar a gravação de rascunho sem versão numa memória que já existe, e a linha pede para recarregar a página.
- **A fila não perde a vez.** A etapa que chegava enquanto outra esperava a resposta tomava o lugar dela, e a perda da resposta a fazia sumir. A fila foi para `src/lib/cliente/fila-de-gravacao.ts`: a intenção sai da vaga quando é mandada, e a que ficou sem resposta vai de novo antes de qualquer outra. A repetição passou a devolver a versão que o primeiro pedido gravou.
- **Publicar não reenvia o público.** Com a escolha gravando na hora, "Publicar memória" deixou de levar "Quem pode ver" e as famílias, e na correção "Salvar" só os leva quando a pessoa mexeu neles na página.

Ficaram como borda, no brief: a foto principal que muda quando o administrador salva só o lugar depois de restaurar a única foto, a foto com os dois vínculos (estado que a correção anterior impede de nascer) e a perda de acesso no meio do pedido da escolha.

## MEM-23: o capítulo numa tela e a edição com um "Salvar"

A MEM-23 (1º/12/2026, branch `tst-capitulo-numa-tela`, [GUI-145](https://linear.app/gui-bayara/issue/GUI-145/mem-23-capitulo-numa-tela-edicao-com-um-salvar-e-o-primeiro-clique-da)) construiu o que a escolha do Gui no conceito deixou para ela: as respostas 3, 4 e 8, mais a 8A da crítica. As regras entraram com a marca "(Gui, 30/11)" em `regras/capitulos.md` ("O capítulo novo numa tela", "A edição numa página e um Salvar", "Um pedido só"), `regras/formularios.md` ("Ações de etapa", "A linha de estado", "O verbo do botão é o do recado") e `regras/integrantes.md` ("Editar laço"). O que mudou no caminho:

- **O capítulo deixou de ter etapas.** Antes, três etapas com trilha ("Que capítulo é esse?", "Onde ele se encaixa?", "Quem vê"), "Continuar" e a linha "Se não souber agora, é só continuar." (MEM-21). Agora uma tela, com o recolhido no valor de sempre. A trilha de "Sobre o capítulo" na coluna da esquerda (P79 do QA de design, 17/11) saiu junto.
- **A edição virou um formulário só.** Antes, dois formulários, cada um com o seu salvar ("Salvar capítulo" e "Salvar memórias do capítulo", com os recados "Capítulo salvo." e "Memórias do capítulo salvas.", MEM-21), com "Sobre o capítulo" primeiro (P78). Agora as memórias vêm antes, e "Salvar" e "Salvo." são um só. A ação `memorias` de `/api/capitulos` saiu: a ficha e as memórias vão num pedido e gravam num lote. O conceito mandava dois pedidos em sequência e anotou que a falha do segundo deixava a página salva pela metade.
- **A linha no cartão do laço é a peça da página.** No conceito, o script criava a linha no cartão (`criarLinhaFixa`); na construção, cada cartão que salva traz o `LinhaDeEstado.astro` escondido. A guarda da regra 16 (`scripts/formularios-gravar.mjs`) barrava `capituloMudou` e `lacoMudou` como coisas da MEM-23; com ela, esses dois textos entraram em `src/lib/linha-de-estado.ts`, e a guarda passou a barrar só a linha criada pelo script.
- **Na época e no capítulo por período, "Sobre o capítulo" não tem título de parte.** É a página inteira, e o título ficava empilhado logo acima de "Que capítulo é esse?". Escolha da sessão, que o Gui pode rever.
- **O defeito do primeiro clique.** Na edição, com mouse, o primeiro clique numa memória achada pela busca não marcava a caixa. A causa confirmada: o campo de busca disparava `change` ao perder o foco, entre o `mousedown` e o `mouseup` do clique; o ouvinte de `change` da lista rodava `aplicar()`, e o `lista.prepend(...)` tirava e punha de volta as linhas (42 nós num caso medido), o que cancelava o `click`. No toque e pelo teclado o clique chegava, como o Gui tinha visto. O `change` vindo da busca deixou de arrumar a lista.

## MEM-30: a memória como lugar de ler e contar

A MEM-30 (1º/12/2026, branch `tst-memoria-ler-e-contar`, [GUI-157](https://linear.app/gui-bayara/issue/GUI-157/mem-30-a-memoria-como-lugar-de-ler-e-contar-aplicacao-da-e3-b-com-a)) aplicou a exploração E3 ([brief](briefs/memoria-ler-e-contar.md); a exploração ficou na branch `tst-memoria-vozes`, com o relatório em `docs/visual/memoria-vozes/leia-me.md`). Olhando a prévia, o Gui escolheu a proposta B, a conversa editada, com estas mudanças:

1. A ordem fica a de antes: os relatos, o lugar de contar e, depois, a parede. Na B, a parede subia para antes da conversa.
2. A parede sem símbolo nenhum. Reagir a uma foto e baixá-la acontecem na foto aberta, na galeria, como na proposta A. Antes, cada foto da parede tinha o coração e os três pontos; na B, só o coração.
3. "Citar" mora no menu da voz ("Citar um trecho no meu relato"), como na A, e sai do lado de cada mensagem.
4. Depois de publicado, a linha de estado mostra só "Na memória · cada mensagem entra na hora", sem ação, porque a pessoa já está na memória. Antes, ela carregava "Ver na memória".
5. A caixa do pé fica sempre aberta, também para quem já contou. A recomendação da exploração era fechá-la e abrir com "Contar mais".
6. A mensagem nova entra na voz da pessoa na hora, sem recarregar. Na prévia da B, ela aparecia no pé e só entrava na voz ao recarregar: o Gui tratou como defeito, e a MEM-30 corrigiu.
7. A etapa do relato da nova memória fica como está.
8. A dica "Enter envia; Shift e Enter muda de linha." some no toque e fica no computador.

O resto da B veio como estava na prévia: a conversa sem balões, o nome na margem no computador, a voz de quem olha numa faixa pastel, as reações e o menu na linha do nome, "4 pessoas contaram. Contar como foi" no alto dos relatos (contando só o que quem olha vê) e o rascunho no pé, acima da caixa, que vira uma voz ao publicar.

O que saiu do site com a aplicação:

- **O convite do fim** ("Cada pessoa conta o dia do jeito que lembra.", o bilhete em branco com o retrato, as linhas vazias e a assinatura apagada, depois da parede) e **a linha quieta de quem já contou** ("Você já contou esse dia." e "Contar mais", resposta do Gui à P54 do QA de design de 17/11). A frase do convite ficou no lugar de contar, em branco.
- **A conversa num container recuado** (o fundo `--papel-recuo` com até 44rem, observação do Gui depois da sessão K, 18/11), com as vozes como balões, as de quem olha à direita. Passou a ser a conversa editada.
- **O menu da foto da parede** ("Ver a foto inteira" e "Baixar a foto"): ver é o toque na foto, e baixar mora na galeria.
- **A página do relato como lugar de contar o próprio relato.** `/memorias/<id>/relato` sem `?por=` passou a levar a `/memorias/<id>#contar`, com `?cita=` junto. Com `?por=`, ela ficou como era.
- **"A foto no alto da página de escrever"** (crítica C1 e C2, esperando a E3): a escrita na própria memória resolve, com a foto pequena, a data e quem estava no alto do lugar de contar.
- **"Escrever o relato na própria página da memória"**, que estava em "Em aberto" desde a ideia do Gui de 18/11, virou regra.

O que a sessão de construção escolheu e o Gui pode rever:

- Embaixo da foto da parede que já recebeu reações, a conta pequena ("2 pessoas reagiram"), como na proposta A. É texto, sem símbolo.
- A voz de quem olha que coube inteira na abertura fica escondida na página e aparece com a primeira mensagem nova. Antes de mandar, a linha da caixa diz que as mensagens estão "no alto da página".
- "Estou escrevendo por outra pessoa", no pé da caixa, é uma linha recolhida com a escolha da pessoa e "Abrir o relato", que leva à página do relato com `?por=`, também sem script.
- A página do relato com `?por=` continua com as vozes em balões na coluna "Na memória": ela ficou só para quem registra por outra pessoa.

### A revisão MEM-31 da MEM-30

A revisão de permissão da MEM-30 (MEM-31, 1º/12, [PR #197](https://github.com/guilhermebayara/Bayaranascimento/pull/197), relatório em `docs/historico/qa/2026-12-01-revisao-mem30.md` daquela branch) achou, no ponto 3, a segunda aba que apaga a mensagem já salva: com a mesma conversa aberta em duas abas, a primeira gravava, e a segunda, com a lista de antes, gravava por cima, e as duas recebiam 200. A comparação de `acompanharConversa` só protegia o que mudasse entre a leitura e o lote. Com a caixa sempre aberta na página da memória, uma aba esquecida no celular passou a ser caso de uso. A correção leva à janela a marca da conversa que a página leu, e a gravação que parte de uma conversa já mudada recebe 409, como na regra de 28/11 ("Conflito no mesmo relato"). Os outros achados ficaram em "Em aberto", sem construir (chat, 1º/12, pela regra do uso de 28/11).

### A revisão MEM-32 da marca da conversa

A segunda revisão (MEM-32, 1º/12, [PR #198](https://github.com/guilhermebayara/Bayaranascimento/pull/198), relatório em `docs/historico/qa/2026-12-01-revisao-mem30-conflito.md` daquela branch) confirmou que a aba esquecida recebe 409 e achou que o reenvio da própria mensagem, com a rede ruim, virava conflito: conforme a ordem de chegada, a nova tentativa recebia 409 na hora (ela perdia a versão para a primeira cópia do mesmo pedido e, ao reler, achava a conversa mudada antes de conferir a intenção), ou recebia 200 com a marca das leituras guardadas no começo do pedido, e a próxima mensagem da mesma aba levava 409. Nada se perdia, mas a pessoa via "Esta memória mudou enquanto você editava" sem ninguém ter mexido. A correção confere a intenção antes de responder conflito e faz a resposta repetida ler um estado só, o de agora. Os outros achados ficaram em "Em aberto", sem construir (chat, 1º/12, pela regra do uso de 28/11).

### A revisão MEM-33 das decisões da MEM-30

O Gui reviu na homologação as decisões de interface da MEM-30 (MEM-33, 1º/12/2026, [GUI-177](https://linear.app/gui-bayara/issue/GUI-177/mem-33-ajustes-das-decisoes-da-mem-30-revistas-pelo-gui-na-homologacao)) e mudou duas, as que a sessão de construção tinha escolhido por conta própria na lista "O que a sessão de construção escolheu e o Gui pode rever" da MEM-30. As outras três ficaram como estão ("Estou escrevendo por outra pessoa", a página do relato com `?por=` em balões e a lista "Com…" da caixa sem quem olha).

- **A parede sem a conta de reações.** A linha "N pessoas reagiram" embaixo da foto saiu. A parede fica sem símbolo e sem conta; reagir e ver as reações continua só na foto aberta, na galeria. Saíram `quantasPessoasReagiram` (`src/lib/reacoes.ts`), a conta em `Parede.astro` (que também deixou de receber as reações e `publicada`) e o CSS `.parede-calma__conta`. A leitura de reações da página ficou, porque a galeria e os relatos a usam: o número de consultas da página não mudou.
- **A voz de quem olha aparece sempre.** Antes, quando o relato dele cabia inteiro na abertura, a voz ficava na página, escondida, e só aparecia com a primeira mensagem nova. Agora ela aparece desde a chegada, mesmo repetindo o texto da abertura, e a linha da caixa ("As N mensagens que você já mandou estão na sua voz, acima.") aponta para ela desde o início. Saíram o `hidden` da voz (`Voz.astro`, `Vozes.astro`), o trecho de `contar-na-memoria.ts` que o tirava e trocava a linha, e a frase "no alto da página". `vozesDaConversa` devolve, com o relato na abertura, só a voz de quem olha (o relato já passou pelo filtro de quem vê, então nenhuma voz que ele não vê aparece). Com a voz à vista, "Relato publicado." fica junto dela também nesse caso, e o título do alto vira "Relato", com "1 pessoa contou." e "Contar mais".

## MEM-36: a memória como conversa de WhatsApp

O Gui recusou a MEM-34 (a caixa de contar com as coisas jogadas dentro) e decidiu, em 2/12/2026, outro caminho: a memória inteira como uma conversa de grupo do WhatsApp, com envio direto, sem rascunho de relato nem "Publicar relato", fiel ao WhatsApp mais que original, para quem não é nativo digital usar o que já sabe (a Elizete manda áudio e foto no WhatsApp todo dia). A MEM-35 fez a prévia na branch `tst-memoria-whatsapp` e escreveu o brief; o Gui aprovou a prévia como estava e respondeu às quatro perguntas pela recomendação: a caixa no fim da conversa, sem peça presa na borda no toque (presa ao pé só com mouse); editar e apagar sem prazo; as reações com os quatro desenhos do site, uma por pessoa em cada mensagem; e uma pessoa registra por quem não acessa o site em cada memória. Os textos novos de interface ficaram como na prévia (chat, 2/12): "Conversa", "Responder em particular", "Apagar para todos", "Escrevendo por Vó Bela" e "Você apagou esta mensagem".

A MEM-36 construiu ([GUI-187](https://linear.app/gui-bayara/issue/GUI-187/mem-36-a-memoria-como-conversa-de-whatsapp-construcao)): as migrações `117` a `119` (as mensagens de todos os relatos, as marcas de editada e apagada, e a reação em cada mensagem, com as de relato passando para a primeira mensagem), a gravação com a mensagem apagada no lugar dela, a página com a conversa no lugar das vozes e do lugar de contar da MEM-30 (que saíram, com o desvio da prévia), o redirecionamento de `?por=`, os 20 pontos de permissão do brief em `testes/conversa-whatsapp.test.ts` e as regras em `docs/regras/relatos.md` ("A conversa"). O brief está em [`historico/briefs/memoria-whatsapp.md`](briefs/memoria-whatsapp.md), e o relatório da prévia, com as capturas da construção, em `docs/visual/memoria-whatsapp/leia-me.md`.

## MEM-40: cadastro de ex, "Estão juntos hoje?" e as dicas de como o ex aparece

Em 2/12/2026 (branch `tst-cadastro-ex`, [GUI-198](https://linear.app/gui-bayara/issue/GUI-198/mem-40-cadastro-de-ex-estao-juntos-hoje-e-as-dicas-de-como-o-ex)), o Gui decidiu tornar o cadastro de um ex-casal direto já na primeira pergunta e acertar as dicas de "Como Fulano aparece para você" para o ex que nunca foi da família. As regras entraram em `docs/regras/integrantes.md` com a marca "(Gui, 2/12)".

- **"Estão juntos hoje?" antes da fase:** no cadastro guiado e em "Adicionar casal" (`PrimeiraFase.astro`), a primeira pergunta do casal passou a ser "Estão juntos hoje?", com "Sim" e "Não" no seletor segmentado (`Segmentado.astro`). Em "Sim", fica como antes ("Como estão hoje?" com as quatro fases em pílulas, "Começou em" e "Já é da família" só no namoro de hoje). Em "Não", a primeira fase vira "Como estavam?" e aparece "Como terminou?" (separação e amizade, pela lista `FASES_DE_FIM` de `src/lib/fases-do-formulario.ts`) com "Terminou em". "Adicionar o que aconteceu depois" (`FasesDepois.astro`) ficou entre o começo e "Como terminou?", em ordem cronológica, para contar fases no meio (namoro, casamento, separação) sem confundir a ordem das fases gravadas. "Editar o casal" e o que se grava no banco não mudaram.
- **Sem script e validação:** sem JavaScript, as perguntas do Sim e do Não aparecem juntas com uma dica curta dizendo o que preencher, e `lerFasesDoFormulario` em `src/lib/fases-do-formulario.ts` recusa o que não fecha (Não sem "Como terminou?", Sim com "Como terminou?" preenchido ou com fase final de término, fim antes do começo).
- **Dicas para o ex que nunca foi da família:** o comportamento de 18/11 ficou igual (Presente basta para quem só namorou sem "Já é da família"). Em `src/lib/ex-casal.ts`, `opcoesDoModo(nome, naArvore)` passou a trocar as dicas de "Discreto" e "Fora" quando o casal não aparece na árvore (`apareceComoCasal(c.casal)` falso em `src/pages/pessoas/[id]/editar.astro`), tirando a menção a sair da árvore e dizendo o que acontece em Pessoas, na página, na busca e em "Quem estava".

## MEM-41: as famílias da memória, sugeridas por quem estava, e restringir sem lista

Em 2/12/2026 (branch `tst-familias-da-memoria`, GUI-200), o Gui decidiu separar os dois papéis das famílias de uma memória. Numa memória aberta a todos, elas são só a etiqueta que acha a memória no filtro de família; numa restrita, são quem vê. Até ali, quem registrava só marcava as famílias de que era membro, nos dois casos, e a etiqueta errava: o Natal que o Gui registrou com o Magno ficava só em Bayara. As regras entraram em `docs/regras/formularios.md` ("Quem pode ver" e "Famílias da memória") e em `docs/regras/permissoes.md`, com a marca "(Gui, 2/12)".

- **Sugeridas por quem estava, qualquer família na etiqueta.** Cada pessoa de "Quem estava?" traz as famílias dela, como membro ou como parente, e quem mexe nas famílias da memória (quem criou e os citados) marca qualquer família do acervo. O aviso para conferir continua.
- **Soma, nunca tira.** Quem entra em "Quem estava?" de uma memória aberta a todos soma as famílias dela, na criação, na correção e na correção dos dados por um administrador. Tirar uma pessoa não tira família, e a marca feita à mão fica. Antes, a sugestão parava quando a pessoa mexia nas famílias; agora a família de quem entra depois volta a ser acrescentada. A memória restrita nunca muda por esta regra.
- **A migração `120`** somou, uma vez, as famílias de quem estava às memórias abertas a todos. Os rascunhos entraram, pela regra 2: o rascunho é aberto a todos e soma em cada etapa (decisão da sessão).
- **Restringir só entre as famílias de quem criou, sem lista quando é uma só.** Quem é de uma família só vê "Só a família Bayara", sem a lista; a lista "Quais famílias podem ver?" fica para quem é de mais de uma, só com as famílias dele. Ao passar para restrita, as outras famílias da etiqueta não viram acesso, e a rota recusa o pedido forjado.

Escolhas da sessão (chat, 2/12; o Gui pode rever):

- A soma vale também em "Entrar em Quem estava", ao aceitar uma sugestão e ao restaurar uma versão: os três acrescentam gente a "Quem estava" e já gravavam a ficha pelo mesmo `atualizarMemoria`.
- Quando o pedido traz a lista escolhida à mão (a escolha do rascunho, ou "Salvar" na correção depois de mexer nas famílias), o servidor não soma: a tela já somou, e a marca feita à mão fica.
- A etiqueta volta inteira ao voltar para "Toda a família" na mesma página. Depois de salvar como restrita, volta a lista de quem vê: guardar a etiqueta à parte pediria mais uma coluna.
- A explicação colada no seletor, na opção direta, diz a família: "Só quem é da família Bayara vê. Quem não pode ver não fica sabendo que a memória existe."
- Uma memória nova começa sem família marcada. Antes, quem era de uma família só a via marcada de saída, mas a marca só era gravada se a pessoa mexesse nas famílias (as etapas e "Publicar memória" não levam o público desde a MEM-25): as memórias criadas desde então ficaram sem família. A soma no servidor e a migração `120` acertam isso.

### A revisão MEM-42 da MEM-41

A revisão do Codex (PR 207, [relatório](qa/2026-12-02-revisao-mem41.md)) achou três defeitos, nenhum que abre memória, corrigidos na mesma branch. A soma das famílias passou a valer sempre para quem entra em "Quem estava?" naquele pedido, também quando o pedido traz a visibilidade ou a lista à mão: antes, mandar um dos dois desligava a soma, e quem era acrescentado pelo nome e já estava no acervo ficava sem a família. A lista à mão vale para o resto, e o pedido que restringe a memória no mesmo lote não soma nada. Entraram os testes que faltavam (a corrida com alguém de uma família de fora enquanto quem criou restringe, com a lista exata no fim; a escolha do rascunho sem a lista; a família de fora que já estava numa restrita; os dois caminhos da soma), e o caso de navegador da MEM-41 passou a esperar o script antes de marcar o tipo. Quatro casos de borda ficaram em "Em aberto", em `docs/decisoes.md`.


## MEM-43: editar a memória numa tela só, com as fotos

Pedido do Gui em 2/12/2026 (Linear GUI-205): corrigir uma memória publicada era o passo a passo da nova memória com outro nome, e as fotos não tinham ordem. A parte 1 mostrou dois conceitos na prévia `tst-editar-memoria` ([leia-me e capturas](../visual/editar-memoria/leia-me.md)): A, a ficha e as fotos em fila, e B, as fotos na mesa com a ficha ao lado.

As respostas do Gui (2/12):

1. A proposta A, com o bloco do título e do tipo na cor do tipo, que vem da B.
2. A foto da linha do tempo fica independente da ordem, como hoje, marcada em "Usar na linha do tempo".
3. No computador, "Salvar" fica preso embaixo da tela, só com o mouse. A sessão tinha tirado essa versão porque o botão cobria os campos ao rolar; o Gui pediu para resolver em vez de tirar: o fim da página e o campo com foco nunca ficam atrás dele. No celular e no toque, nada fica preso na borda.
4. A lista das partes à esquerda no computador fica.

O que mudou na construção (parte 2):

- A página `/memorias/<id>/editar` substitui a correção dentro de `nova.astro`. O endereço antigo da memória publicada (`/nova?id=`) leva para ela, e a nova memória ficou só com o caminho do rascunho. O botão e o título dizem "Editar memória"; quem não pode editar continua com "Sugerir uma correção".
- A rota `/api/memorias` passou a conferir a versão também na edição da memória publicada, no mesmo lote da ficha e das fotos: a página aberta antes de outra gravação recebe 409 com o recado de hoje. Antes, só as etapas do rascunho levavam a versão.
- Restaurar uma versão (`/api/lixeira`, `restaurar-versao`) também sobe a versão da memória, relendo e tentando de novo se outra gravação chegou no meio: a página de editar aberta antes da restauração recebe 409 em vez de desfazer a restauração sem saber. A ordem das fotos que a memória mostra fica como estava.
- A foto da linha do tempo abre a memória e a galeria (as fotos são lidas com ela primeiro), então a escolha à parte (resposta 2) ficou visível na tela: ela sobe para o alto da fila, e "Subir" e "Descer" mudam a ordem das outras. Sem isso, pôr outra foto antes dela não mudava nada na memória, e a pessoa só descobriria depois de salvar.
- A soma das famílias da MEM-41 saiu de `nova.astro` para `src/lib/cliente/familias-da-memoria.ts`, usada pelas duas páginas.

Fica de fora: mover uma foto para outra memória, que continua no QA de UX.

### A revisão MEM-44 (2/12)

A revisão de QA da MEM-43 ([relatório](qa/2026-12-02-revisao-mem43.md), PR 209) foi triada no chat pela regra do uso de 28/11: só o que aparece no uso real virou correção.

- Ponto 4: aceitar uma sugestão, entrar em "Quem estava?" pela reação, "Acrescentar fotos" e restaurar uma foto pela lixeira passaram a subir a versão da memória no mesmo lote. A aba de "Editar memória" aberta antes recebe 409. A conversa continua lendo a versão do banco a cada pedido e tentando de novo.
- Ponto 8: `restaurar-versao` passa pela conferência de quem só você vê, como a edição, e recusa com o recado da edição sem script. A escolha entre as três saídas dentro do histórico não existe: ficou para o Gui decidir se vale desenhar.
- Fora da lista: "Adicionar alguém que não está no acervo" na tela de editar não fazia nada (a peça de `/nova` passou para `ligarPessoasNovas`, usada pelas duas), e a lista travada do administrador aceitava arrastar pelo mouse.
- Os pontos 2, 3 e 5, a página antiga sem versão do ponto 4 e o resto do ponto 9 foram para "Em aberto".

## D2: a lista leve do Explorar (3/12)

A decisão 2 do brief de desempenho e a causa 5, construídas a partir do pedido do Gui de 3/12 (meta: o mínimo de linhas lidas no dia 25 sem perder desempenho; os 3 milhões são o teto). Regra em [`regras/explorar.md`, "A lista leve"](../regras/explorar.md#a-lista-leve); números em [`desempenho/2026-12-03-d2.md`](../desempenho/2026-12-03-d2.md).

- `paraOLeitor` ganhou os campos que a tela já mostrava: a situação, as famílias e se é restrita, se é de exemplo, quando entrou, a conta dos relatos, o áudio, o "contei", até três fotos e os capítulos já calculados. A lista do que nunca sai ficou num teste.
- O desenho da linha, do mural, da lista e dos controles passou para um arquivo só (`src/lib/explorar-html.ts`), usado pelo servidor e pelo celular. `Controles.astro` saiu; `Linha.astro`, `Mural.astro` e `Lista.astro` embrulham o mesmo desenho para as outras páginas.
- O pacote fica no cache do servidor por pessoa e pela marca do acervo. A primeira versão do pacote lia 23.343 linhas sem o cache; ler as tabelas ao lado inteiras, em vez de pela lista de ids, baixou para 14.985.
- `estimar-natal.mjs` passou a contar a abertura do Explorar sem o cache e as trocas como toques sem pedido, e a recusar um banco sem o acervo de exemplo (guarda, regra 12). `conferir-consultas.mjs` mede o Explorar com o cookie do celular, com tetos novos, e `medir-cpu.mjs` ganhou `--leve`.
- A linha do tempo filtrada sem nenhuma memória mostra o vazio com “Limpar filtros” nas três formas de ver (teste em `testes/lista-leve.test.ts`).
- As fotos do mural que chegam enquanto a pessoa rola recebem o tamanho guardado no aparelho (teste em `testes/mural-fotos.test.ts`).
- A revisão MEM-47 ([relatório](qa/2026-12-03-revisao-d2.md)) achou três defeitos, corrigidos na mesma branch pela triagem do chat. Achado A: a marca era lida depois do aquecimento do pedido, e uma gravação no meio deixava o pacote antigo sob a marca nova por até 6 horas; agora `guardadoPorMarca` lê a marca antes e, sem o pacote no cache, a montagem lê tudo de novo depois dela. A peça serve ao cache por pessoa do Início (MEM-48). Achado B: o id de um capítulo restrito chegava no `dentroDe` do capítulo de dentro; agora só vai o de um capítulo que a pessoa vê. Fora da lista: com o cookie, abrir ou recarregar o mural com “Todas as fotos” trazia só a primeira parte, que o celular não continuava; agora vem inteiro. O achado C e duas lacunas de teste ficaram em "Em aberto", em `decisoes.md`.

## MEM-50: a navegação nova, Memórias no celular e os formulários iguais (3/12)

Brief em [`briefs/navegacao.md`](briefs/navegacao.md) ([GUI-235](https://linear.app/gui-bayara/issue/GUI-235/mem-50-navegacao-barra-flutuante-familia-sino-e-rodape)), com o conceito B3 escolhido pelo Gui e o B4 acrescentado por ele no mesmo dia. Juntou quatro itens de "Decidido, a construir": o menu com nomes que dizem o que há dentro, o rodapé com o painel pessoal, o sino dos avisos e o celular com cara de aplicativo.

- **A navegação** ([`regras/site.md`, "A navegação"](../regras/site.md)). No celular, a barra flutuante embaixo (Início, Memórias, Contar, Procurar, Família); no computador, o topo com as mesmas seções. Família, o sino e o retrato abrem cartões; sem script, levam a `/familia`, `/avisos` e `/conta`. Os avisos saíram do Início e de Sua conta e foram para o sino. O menu do retrato saiu. O rodapé ganhou “Para você continuar”. A regra do `position: fixed` mudou: a barra que flutua, sem encostar nas bordas, é a exceção, e falta conferir no Safari do iPhone se a banda sólida aparece.
- **Capítulos dentro de Memórias**, como a quarta aba das formas de ver (decisão da sessão, com o motivo em [`regras/explorar.md`](../regras/explorar.md)).
- **Memórias no celular (B4)**: o botão “Como ver e filtrar” e o cartão nascido da barra no lugar das sete camadas de controle; a linha “Ir para a década” saiu. O Gui liberou mudar o visual do conceito: o botão e o cartão ficaram com o papel, o fio, a sombra e os cantos da barra, e a escolha de agora com a marca do item ativo da barra.
- **Formulários iguais** ([`regras/formularios.md`, "Formulários iguais"](../regras/formularios.md)). A barra de ações presa embaixo em todo aparelho, com “Voltar”, a ação principal e a linha de estado colada em cima. A linha de estado da memória nova saiu do alto (Gui, 30/11) e foi para a barra. “Salvar” de “Editar memória” deixou de ser preso só com o mouse (Gui, 2/12). O bloco na cor do tipo e a fila de fotos de “Editar memória” passaram a valer na memória nova; a foto da memória sai com “Tirar foto” em todo lugar.
- **Correções do Gui olhando no iPhone (3/12, 20h).** A barra flutuante não ganhou a banda sólida do Safari, mas estava longe das barras dele: o pé caiu de 22 px para 8 px. O cartão aberto com o toque mostrava a marca do foco no primeiro item; agora o foco fica no próprio cartão e só o teclado leva ao primeiro item. “Como ver e filtrar” estava colado na faixa de décadas e ganhou o vão de um grupo para o outro. No alto do celular, o nome “Memórias” ao lado do monograma saiu: o monograma basta.
- **O levantamento** do celular e do computador, com as capturas em `docs/visual/levantamento-celular/`, ficou no relatório da sessão, para o chat fazer os conceitos.


## MEM-51: listas com “Como ver e filtrar”, Explorar e pessoa na tela grande (4/12)

Brief em [`briefs/linha-c.md`](briefs/linha-c.md) ([GUI-246](https://linear.app/gui-bayara/issue/GUI-246/mem-51-listas-com-como-ver-e-filtrar-explorar-e-pessoa-na-tela-grande)), com a linha C do canvas da navegação, aprovada inteira pelo Gui em 4/12. Continua a MEM-50.

- **As listas de dentro de outras páginas** ([`regras/capitulos.md`](../regras/capitulos.md)). O capítulo, a época, o tema e “Sua vida em memórias” trocaram as linhas de “Forma de ver” pelo botão e o cartão do Explorar no celular e pela fileira no computador, com a ordem (mais recentes ou mais antigas) e o modo TV. O que mudou: a capa do capítulo e a coluna do tema, paradas com o mouse desde 19/11, deixaram de ficar paradas e de rolar por dentro, porque as memórias saíram da coluna e ocupam a largura toda embaixo do cabeçalho; a versão de coluna da lista (`linha--coluna`) saiu. “Quem aparece” foi para o fim do capítulo, com o link “Ver quem aparece” no cabeçalho.
- **O Explorar no computador** ([`regras/explorar.md`](../regras/explorar.md)): a fileira com o segmento, as famílias, a ordem, o modo TV e “Filtrar”; as abas (`.abas`) viraram o segmento (`.segmento`). “Me mostre uma memória” foi para a linha do título.
- **Capítulos como forma de ver**: a fila de abas no alto de `/capitulos`, cortada na borda no celular, saiu.
- **A página da pessoa** ([`regras/pessoa.md`](../regras/pessoa.md)): o quadro em sanfona (de 18/11) saiu. No lugar, a capa na cor da família, a faixa entre fios, os números numa linha e as ações; no computador, a coluna da esquerda parada com o mouse. O pedaço da árvore que o quadro abria saiu: a família de perto está inteira em “Família e laços”, e “Na árvore” leva até lá.
- **Defeitos corrigidos junto:** o título do tema partia no meio da palavra em 1280 px (agora encolhe, `titulo-que-cabe`) e os números da pessoa encostavam em “Na árvore”.
- **Fora do pedido:** o teste das páginas do histórico (`testes/mem7-paginas.test.ts`) dependia da data do dia no aviso de alterações; a data passou a ser trocada por um marcador antes da comparação.
- **Correções do Gui antes do merge (4/12), no mesmo PR.** Aprovados sem mudança: a saída do pedaço da árvore da página da pessoa e os textos novos.
  - *A fileira do Explorar numa linha só a 1280 px.* Com as quatro famílias em pílulas, ela quebrava (a decisão 4 do brief aceitava a quebra). As pílulas saíram da fileira; no lugar, uma pílula só com a família escolhida e o ponto da cor, que abre “De qual família”, com o texto e as opções do cartão do celular, no seletor da ordem (`details.ordenar`), sem peça nova. Como a família aceita mais de uma escolha, esse seletor fica aberto entre um toque e outro; o da ordem continua fechando.
  - *Capítulos igual às outras formas de ver.* Ao escolher Capítulos, parecia que se mudava de página: sumia o alto “Memórias”, o segmento subia e mudava de lugar, as famílias sumiam e entrava um cabeçalho próprio (a conta, “Capítulos” grande, a frase e as ações, parado com o mouse). Agora o alto de `/capitulos` é o do Explorar, e a lista vem embaixo, na largura toda, no ritmo da Lista, com a conta e as ações numa linha no alto dela. As famílias, a ordem e “Filtrar” ficam fora só nessa forma, porque a regra dos capítulos não tem filtro por família; nenhuma regra de quem vê o quê mudou. A conta do alto vem na mesma leitura dos capítulos, e a página passou de duas leituras dos agregados (cores e resumos, cada uma com a sua consulta) para uma (`sumarioDosCapitulos`).


## MEM-52: Cuidar do acervo, a Administração do zero (4/12)

Brief em [`briefs/cuidar-do-acervo.md`](briefs/cuidar-do-acervo.md) ([GUI-257](https://linear.app/gui-bayara/issue/GUI-257)), com o conceito D do canvas escolhido pelo Gui: a mesa da D1 com a fileira de números da D2. As regras ficaram em [`regras/conta.md`](../regras/conta.md) ("Cuidar do acervo" e "Já entraram") e em `visual.md` ("Sua conta").

- **O que mudou:** o cartão com quatro grupos que abriam e fechavam e o balão das pendências saíram. No lugar, os números no alto, "Pede sua atenção" com um cartão por pendência e os quatro cartões sempre à vista. A coluna "Quem já entrou" do canvas saiu; ficou o número "Já entraram", que abre um cartão com os nomes.
- **O nome:** a página se chama "Cuidar do acervo", como já se chamava no cartão Você e no sino. "Administração" saiu do título, do rótulo das páginas de cada atalho ("Voltar para a Administração" virou "Voltar"), do atalho de "Sua conta", do passo a passo do espelho e dos dois recados da cópia para o espelho. Ficou onde não é nome de página: "pendência da administração" no nome do sino, o `secao="administracao"` do esqueleto, os ids das âncoras antigas e os comentários do código.
- **"Já entraram"** lê a tabela `acessos` (`quemJaEntrou`), a única leitura nova, só nesta página e só para quem administra. No computador local, de 28 consultas, 11 idas e 176 linhas para 29, 12 e 177; a ida nova corre em paralelo com as da situação. Na produção, as linhas são as pessoas que já entraram, no máximo as que têm acesso.
- **Na construção:** "Só na produção", fora da produção, quebrava em duas linhas no número grande; virou "Nenhuma", com "Só a produção faz a cópia mensal" embaixo.


## MEM-55: a barra no site salvo na tela inicial do iPhone (4/12)

- **O defeito** (Gui, 4/12, [GUI-266](https://linear.app/gui-bayara/issue/GUI-266/mem-55-a-barra-de-baixo-no-site-salvo-na-tela-inicial-do-iphone)): aberto pelo ícone salvo na tela inicial, os cantos de baixo da barra quase encostavam na borda curva da tela. No Safari estava certo.
- **A causa:** o viewport não tinha `viewport-fit=cover`, e sem ele `env(safe-area-inset-bottom)` vale zero. Na tela inicial não há a barra do Safari para guardar o vão, e a barra ficava a 8 px do fim físico da tela.
- **A correção:** o `cover` entra só no modo da tela inicial, por script, para o Safari continuar exatamente como estava; o `--barra-pe` desse modo vem da área segura. A soma da área segura saiu das regras da barra, dos cartões e dos formulários, porque no Safari ela já valia zero.
- **As medidas:** a referência foi a barra do Instagram no iOS 26, numa captura do Gui (iPhone Pro Max): uns 24 pt dos lados, uns 26 pt do fim, uns 63 pt de alto, cápsula. A nossa passou de 12 px dos lados e canto de 28 px para 20 px (a margem da página no celular) e canto de 36 px, a metade da altura; o pé, na tela inicial, ficou em uns 22 px. A altura (72 px) ficou, porque cada item tem o ícone e a palavra.


## MEM-56: os filtros dentro de “Como ver e filtrar” e o vão abaixo dele (4/12)

Pedido do Gui em [GUI-267](https://linear.app/gui-bayara/issue/GUI-267/mem-56-filtros-dentro-do-como-ver-e-filtrar-e-o-espaco-abaixo-dele). As regras ficaram em [`regras/explorar.md`](../regras/explorar.md) e em `visual.md` (“No celular: Como ver e filtrar”).

- **O que mudou:** “Filtrar por pessoa, tipo ou lugar” era a única linha do cartão que levava para fora dele: fechava o cartão e abria o painel dos filtros no alto da página. Agora troca o conteúdo do mesmo cartão pelos filtros, com “Voltar” no alto e a ação com a conta no fim. O painel da página perdeu o caminho pelo toque no celular: com o script, a fileira inteira some, e o código que abria o painel pelo cartão saiu.
- **O histórico:** cada filtro escolhido na etapa entra no histórico por baixo da entrada do cartão, que fica sempre por cima. Assim, fechar, o Esc e o voltar do aparelho fecham o cartão sem desfazer o filtro, e os voltar seguintes desfazem um filtro por vez. A etapa não tem entrada própria: o voltar do aparelho dentro dela fecha o cartão, e não volta às formas de ver.
- **A ação no pé:** a primeira versão deixava “Ver as N memórias” parada no pé do cartão, mas a regra do toque (só a parada do ano e a cabeça do ano ficam presas, pela banda do Safari) não permite; a ação ficou no fim do fluxo da etapa.
- **O vão:** no celular, entre o botão e a primeira memória havia de 56 a 88 px, a soma da margem de baixo do botão (`--e-6`) com o respiro de baixo do alto (`--e-5`) ou o vão da fileira escondida e o respiro de cima de cada forma de ver (de `--e-5` a `--e-7`). Ficou `--e-6` em toda lista, medido a partir do grupo do botão.
- **O que o pedido citava e não existia:** a regra “Mesma coisa, mesmo lugar” não está em `docs/visual.md`; valeu o que ela diz pelo nome, e o cartão continua o mesmo, nascendo da barra.

## MEM-58: guardas e testes que leem o código

4/12/2026. A guarda da produção passa a compartilhar leituras e a árvore do código. Os casos de recusa continuam documentados por prova. A TV, a árvore e o histórico ganham provas de comportamento, e o histórico mantém a prova textual para revisão de outra família. A parte da cópia valida só a tabela pedida, e as rotas reais passam a provar a retirada e a disputa de áudio. [Relatório da MEM-58](qa/2026-12-04-mem58.md)

## MEM-59 · Capítulos e CPU antes do dia 25 (4/12)

- A referência da `homologa` foi medida antes do código, com as duas cargas AD e os quatro perfis. A lista, o capítulo e a época compartilham o sumário com o índice dos temas. Os marcos leem a primeira foto visível. Os pedidos para liberar relatos no sino leem em lote. A entrada da TV sem filtros completa só a memória do palco. O dia dos relatos, o HTML e a pontuação da busca passam pelo mesmo resultado com menos trabalho.
- A forma anterior do SQL agregado foi preservada depois que a suíte reproduziu o limite de subconsultas no workerd do Astro. A prova dos marcos roda também nesse motor. As regras de acesso continuam nas funções existentes.
- Em ambas as cargas, a maior contagem foi 45 consultas e o dia 25 ficou abaixo de 1,42 milhão de linhas. A repetição alternada baixou a mediana de CPU de Capítulos, e Natais, época, tema Natal, mural completo e busca de várias palavras ainda têm valores locais acima de 10 ms. A calibração de CPU e parede no Workers Observability continua pendente. [Relatório da MEM-59](../desempenho/2026-12-04-mem59.md)

## MEM-62: os recados de estado no site todo (5/12)

Pedido do Gui em [GUI-219](https://linear.app/gui-bayara/issue/GUI-219/mem-62-recados-de-estado-no-site-todo-aplicacao-da-e4), a aplicação da exploração E4. A regra ficou em [`regras/site.md`](../regras/site.md#os-recados-de-estado), e o brief foi para [`historico/briefs/feedback-de-estado.md`](briefs/feedback-de-estado.md).

- **A origem:** a medição M1 (22/11) achou cada parte do site avisando do seu jeito, recados técnicos em inglês e a falta de rede levando à página de erro do navegador. A E4 desenhou duas propostas na prévia `tst-feedback`, e o Gui escolheu em 24/11 o desenho da A com a regra da falha da B, sem service worker e com o aviso de rede por cima do começo da página.
- **O rodapé das telas de formulário** (Gui, 5/12): “Contar uma memória” saiu dali, porque abria outra nova memória por cima da que a pessoa preenchia. A regra está em [`regras/site.md`](../regras/site.md), no rodapé.
- **Os ajustes que a sessão decidiu:** os dois `estado.ts` viraram um; a busca, os formulários no lugar e o reenvio sozinho do relato passaram pelo módulo; no Explorar, a espera só aparece quando o servidor de reserva responde, e o tocado vale sempre; o modo TV usa a falha do módulo, com a frase de antes; “Me mostre outra” ganhou a espera do link; o recado de “Acrescentar fotos” foi para dentro da barra de ações, porque embaixo dela ficava escondido no computador.
- **Sem gravação dobrada:** as fotos e os áudios passaram a levar o código do envio, e a rota devolve o que já recebeu com ele (sem migração: a chave do arquivo nasce do código). As reações passaram a dizer o que a pessoa quer (`quero`), para a repetição não desfazer a marca. Cada rota mexida ganhou o caso em `testes/pedido-recusado.test.ts`.
- **Achado no navegador:** a troca do Explorar montada no próprio celular dava a rede por voltada e tirava o aviso; agora só um pedido de verdade tira.

## MEM-65: o topo do computador com só o monograma (6/12)

Pedido do Gui em GUI-361. A regra ficou em [`regras/site.md`](../regras/site.md), no item “No computador e na TV”.

- **A decisão** (Gui, 6/12): no computador e na TV, a palavra “Memórias” saiu do lado do M, como já tinha saído do celular em 3/12, e Início, Memórias e Família encostaram no M, à esquerda. Antes, a navegação ficava solta entre a marca e a busca, com um vão próprio de até 2,5rem. Agora o M lê como o primeiro elemento da fileira.
- **A medida:** do M ao ícone de Início vão os mesmos 32 px que vão do fim de “Início” ao ícone de Memórias (`--e-4` do fim do item, `--e-1` da fileira e `--e-3` do começo do outro). O M ficou do tamanho de antes e na mesma altura dos itens. O nome do site continua no `aria-label` do link, para o leitor de tela, e a peça `.topo__nome` saiu do código.
- **O cartão Família** continua nascendo embaixo do item, porque a posição dele é lida do item na hora de abrir (`cartoes.ts`).

## Correção da MEM-65: o menu do computador num trilho (8/12)

Decisão do Gui em 8/12, no projeto do coordenador, olhando a linha F do canvas (https://claude.ai/artifact/CMVNstJMjbDXYW9U9tGZCm#artboard-F2-trilho; a F0 mostra o topo de antes). As regras ficaram em [`regras/site.md`](../regras/site.md), no item “No computador e na TV”, e em [`visual.md`](../visual.md), no topo do computador e na lupa.

- **O que a correção desfaz.** O prompt da MEM-65 (GUI-361) levou dois pedidos como decididos, tirar a palavra “Memórias” do lado do M e encostar o menu no M, mas o Gui queria só o primeiro. O monograma sozinho fica como está; o menu encostado sai.
- **O vão.** O M volta a ficar separado da navegação, com 40 px até o trilho, em toda largura a partir de 62rem: o fim da marca (`--e-4`) e o vão próprio (`--e-5`), descontado o vão da fileira. Ele deixa de ser o primeiro item.
- **O trilho.** Início, Memórias e Família ficam numa cápsula com o fundo `--papel-recuo` e 4 px de respiro por dentro. A marcada continua a pílula pastel com contorno em tinta, agora dentro do trilho. Os itens passaram de `--tinta-suave` para `--tinta`, com peso 500 e o mesmo tamanho: sem nada marcado, como na conta, o menu se lê pelo próprio trilho.
- **O Procurar.** Saiu a pílula branca com sombra: ele ganhou o fundo do trilho, sem sombra, e o peso do menu. “Contar uma memória” é o único elemento cheio da direita. A amostra da lupa na página do sistema acompanha.
- **O que não mudou:** o sino, o retrato, o nome a partir de 100rem e o celular. O cartão Família continua nascendo embaixo do item, porque a posição é lida do item na hora de abrir (`cartoes.ts`); conferido em 1280 e 1920 px.

## MEM-67

Os ajustes do QA de UX de 6/12/2026 (MEM-66, relatório em [`docs/ux/fluxos.md`](../ux/fluxos.md), fluxos 4, 5 e 6 e "Achados por peso"), decididos pelo Gui em 6/12, em [GUI-363](https://linear.app/gui-bayara/issue/GUI-363/mem-67-ajustes-do-qa-de-ux-carta-publicacao-capitulo-e-icone). Os outros achados da espera (E1 a E19) ficaram numa linha de [`decisoes.md`](../decisoes.md), "Decidido, a construir"; D3, D5 e D7 vão para um estudo de coesão no chat, e o cadastro de pessoa e laço, a edição de pessoa e a Administração, para a MEM-68.

- **A1, a carta no celular** ([`regras/inicio.md`](../regras/inicio.md)): "Abrir o acervo" e "Ver na TV" ficavam colados, e um toque um pouco à direita do botão abria o modo TV. Ganharam um vão de `--e-6` (32 px) e "Ver na TV" desce de linha quando não cabe. Em 390 px os dois ainda cabem na mesma linha, com o vão.
- **A3, o rótulo depois de publicar** ([`regras/formularios.md`](../regras/formularios.md)): quem continuava um rascunho via "Continuar rascunho" acima de "Memória publicada". A confirmação passou a dizer "Nova memória", no rótulo e na aba, como a de quem começou do zero. A QA deu as duas saídas (sumir ou dizer "Nova memória"); a sessão escolheu a segunda, porque a página continua com um título no alto e fica igual nos dois caminhos.
- **T3, os recados do capítulo** ([`regras/capitulos.md`](../regras/capitulos.md) e [`regras/site.md`](../regras/site.md#os-recados-de-estado)): a rota mandava "Capítulo criado." e "Salvo." no endereço, e a página não lia. Agora a faixa de recados fica antes do capítulo, como no Início e na pessoa, e mostra também a recusa da rota.
- **D6, o capítulo reunido vazio** ([`regras/formularios.md`](../regras/formularios.md), "Ação principal no alto"): sem memórias, "Escolher memórias" é o botão cheio e "Nova memória neste capítulo" é texto. O nome do botão é "Escolher memórias" para todos, também para quem pode editar (antes, "Escolher memórias e editar"), e a frase do vazio acompanha. Com a primeira memória, volta a ser como antes.
- **T4, a busca da edição do capítulo** ([`regras/capitulos.md`](../regras/capitulos.md)): acha também por quem estava e pelo lugar. Na edição de "Natais" como o Gui, no acervo de exemplo, a página ficou com as mesmas 32 consultas e 700 linhas do Server-Timing de antes, e o HTML passou de 253.966 para 257.605 bytes (91 memórias). A conta de CPU com o acervo cheio não foi refeita: o trabalho a mais é montar um texto curto por memória a partir de um mapa que já estava lido.
- **T5, o nome do atalho** ([`regras/site.md`](../regras/site.md)): o iPhone e o Android davam ao atalho o título da aba. Entraram `apple-mobile-web-app-title` e um manifesto com `short_name` "Memórias", pedido com a credencial por causa do Cloudflare Access e com `"display": "browser"`, para o atalho continuar abrindo no navegador. O título das páginas na aba não mudou.
- **As capturas:** as de depois, em 390 px, saíram da prévia `tst-qa-ajustes`, com o acervo de exemplo, e estão em [`docs/ux/capturas/mem67/`](../ux/capturas/mem67/), com o mesmo nome das de antes, da MEM-66, em [`docs/ux/capturas/`](../ux/capturas/): `5-carta-390`, `6-publicada-390`, `4-capitulo-criado-390` e `4-capitulo-editar-390`. Na prévia, a busca é por "Vó Benta", o nome que o banco de teste usa.

## MEM-68: acessos conferidos na Administração e cadastro de parente por quem não administra (6/12)

Pedido do Gui em GUI-364, com as decisões dele de 6/12 sobre o QA de UX dos fluxos da MEM-66 (`docs/ux/fluxos.md`, fluxos 2, 5 e 7, “Decisões para o Gui”). As regras ficaram em [`regras/conta.md`](../regras/conta.md) (“Acessos”), [`regras/integrantes.md`](../regras/integrantes.md) (“Cadastro por quem não administra”, “O recado fica onde a página para”, “Estão juntos hoje?” e os grupos de laço) e [`regras/permissoes.md`](../regras/permissoes.md), e uma linha em [`publicar.md`](../publicar.md).

- **D1, a linha “Acessos”** (Gui, 6/12): conferir o segredo `ACESSOS` dentro do site, em vez de só no painel do Cloudflare, onde um JSON quebrado fechava o login de todo mundo sem aviso. Ela diz quantos e-mails o segredo tem, quantos estão ligados a alguém do acervo e quais ids não existem, só o id e nunca o e-mail. O segredo que não lê virou pendência visível, e o id de cada pessoa aparece na página dela para quem administra, para copiar sem abrir o endereço. Confere configuração e nunca mostra uso, pela regra do Gui de 4/12 sobre “Já entraram”. `lerAcessos()` continua fechando o login quando o JSON não lê, e o log do Worker registra a falha só com a posição do erro, porque a mensagem do `JSON.parse` pode trazer e-mails.
- **Escolhas da sessão, para o Gui rever:** o id que não existe também virou pendência, além do segredo que não lê, porque é o caso em que alguém da lista não entra; nas prévias, que dividem o segredo da produção e não têm login, a linha diz “Sem conferir”, para nenhum id da família de verdade aparecer num endereço público.
- **D2, quem não administra cadastra um parente** (Gui, 6/12): o passo guiado “Da família” aparecia só para quem dividia família com a pessoa nova, e a pessoa recém-cadastrada não tem família, então quem cadastrava sem administrar só via o caminho “Do coração”. Agora a página abre os laços de árvore para quem cadastrou a pessoa, e cada laço segue a regra dos envolvidos, no servidor: passa com a outra pessoa da família de quem cadastra e é recusado, com o recado de sempre, com alguém de fora. “Parentes de fora das famílias” deixou de aparecer na pessoa recém-cadastrada, sem laço nenhum. O “Editar” dos laços que já existem só aparece quando a rota aceitaria a mudança.
- **D4, o casal sem nada marcado** (Gui, 6/12): “Sim” e “Casamento” vinham marcados, e um namoro cadastrado sem olhar as pílulas virava casamento. Agora nada vem marcado, nos dois lugares em que a pergunta aparece (o guiado e “Adicionar casal”), e “Continuar” pede a resposta.
- **T2, o recado onde a página para** (Gui, 6/12): depois de adicionar um laço, a página voltava no grupo, mas o recado de qual família o parente entrou ficava no alto, fora da tela. Agora ele aparece no grupo ou na pergunta do guiado.
- **A revisão MEM-69** (6/12, relatório em [`historico/qa/2026-12-06-revisao-mem68.md`](qa/2026-12-06-revisao-mem68.md)) achou dois defeitos de forma, corrigidos antes do merge, com teste para cada um:
  - **A conta da linha “Acessos”** (`src/lib/acessos.ts`): um id só com espaços entrava no mapa e virava uma ficha em branco, e o mesmo e-mail em duas linhas, com maiúsculas diferentes, apagava a linha de cima. O id da linha apagada sumia, e o número do alto dizia “Todos ligados” enquanto o cartão dizia outra coisa. Agora o id em branco fica entre os valores que não são um id, a conferência conta linha por linha e o e-mail repetido vira pendência, com o número, o cartão e a pendência contando igual.
  - **A página só oferece o que o servidor aceita** (`editar.astro`): “Trocar pelo caminho completo” seguia a porta do cadastro e aparecia para quem a rota recusa; agora segue a conta da rota (quem administra, quem cadastrou o atalho ou quem pode mexer nos laços das duas pontas). “Ver o histórico” segue a conta da página do histórico, e some quando ela responderia 404.
- **“Acessos” e “Já entraram” numa célula só** (Gui, 6/12): com cinco números, “Já entraram” ficava sozinho numa linha, no celular e no computador. Os dois dividem a última célula, um em cima do outro, e o toque em “Acessos” continua abrindo o cartão dos ids.

## MEM-72: coesão na edição da pessoa, nas décadas e no nome de contar (7/12)

Pedido do Gui em GUI-380, com as decisões dele de 6/12 sobre o QA de UX dos fluxos da MEM-66 (`docs/ux/fluxos.md`, fluxos 1 e 6, achados E1, E2, E8 e E10, decisões D3, D5 e D7, todas na opção recomendada). As regras ficaram em [`regras/pessoa.md`](../regras/pessoa.md), [`regras/integrantes.md`](../regras/integrantes.md), [`regras/formularios.md`](../regras/formularios.md) e [`regras/explorar.md`](../regras/explorar.md); o desenho, em [`visual.md`](../visual.md). Testes em `testes/mem72-coesao.test.ts` e, no navegador, em `testes/formularios-navegador.test.ts`.

- **D3, duas portas na edição da pessoa** (E1 e E2): "Editar página e laços" servia a duas tarefas, e no celular o índice ocupava o primeiro terço da tela repetindo os grupos de baixo. A página da pessoa passou a ter "Editar a ficha" (`#ficha`, a ficha aberta) e "Editar laços" (`#lacos`). A página de edição continua uma só (Gui, 18/11), e no celular o índice saiu; no computador, fica. Quem pode ver cada porta segue a regra de antes: "Editar a ficha" para quem pode mudar a ficha, "Editar laços" para quem pode mudar a ficha ou os laços, e "Adicionar laço" para os outros, agora também direto nos laços. O rótulo do alto da página de edição continua "Editar página e laços", porque a página é a mesma.
- **D5, as décadas em grade** (E8): a fileira tinha 1003 px em 390 e pedia arrastar de lado para chegar aos anos 60. Virou grade de 5 colunas que quebra linha, em todo aparelho, como os anos logo abaixo, com "Antes de 1900" em duas colunas, no desenho do canvas (https://claude.ai/artifact/CMVNstJMjbDXYW9U9tGZCm#artboard-E1-decadas-grade). Saiu o script que rolava a fileira até a década marcada.
- **D7, um nome para contar** (E10): a mesma ação tinha quatro nomes. Ficou "Contar uma memória" em toda entrada, com o complemento quando há, "Contar outra memória" na confirmação, "Contar" só na barra do celular e "Nova memória" só no formulário. Entraram também, pelo mesmo motivo, o vazio e o fecho da linha do tempo, "Sua conta" e a escolha de memórias do capítulo vazio, que diziam "Nova memória" ou "Registrar uma memória".
- **Escolha da sessão, para o Gui rever:** com o nome mais longo, "Contar uma memória com Vó Bela" quebrava no meio do nome, também no computador, onde a coluna da pessoa é estreita. O complemento passou a descer inteiro para a linha de baixo ("Contar uma memória / com Vó Bela"), pela classe `.botao__junto`, que vale também no capítulo.

## MEM-73: os testes intermitentes da MEM-70 e a página com mais de 100 relatos (7/12)

Pedido do Gui no projeto do coordenador, 7/12 (opção "a": fazer agora o que estava em espera desde a MEM-70).

- **O erro 500 na página da pessoa com mais de 100 relatos.** As consultas das mensagens, dos áudios e das fotos dos relatos (`repositorio.ts`) mandavam um `?` por relato, e a D1 recusa mais de 100 valores num comando. O banco de teste aceitava, então nenhum teste via. Agora a lista vai num valor só, pelo `json_each`, como o resto do repositório, e o banco de teste recusa como a D1. Com essa recusa, a suíte inteira passou sem outro caso acima de 100.
- **MEM-25:** o caso marcava o tipo antes de o script da página carregar, e o clique não mudava a marca (3 falhas em 20 rodadas dos dois casos, antes). Passou a usar a mesma espera de `ateORelato` e espera a resposta da segunda etapa antes de abrir a outra aba.
- **MEM-41:** o caso lia o último pedido depois de marcar o público, e ele podia ser a etapa atrasada (1 falha em 20). Agora espera a resposta do pedido da escolha, como o caso de 1º/12 na MEM-70.
- **MEM-72 (D5), as décadas:** na primeira série de 20 rodadas depois da correção, o caso das décadas caiu uma vez pelo mesmo clique no tipo que não marcava, mesmo depois do script. Passou a usar a mesma espera, que confere a marca.
- Depois: 0 falhas em 20 rodadas do arquivo inteiro, com os 10 casos passando em cada uma. O arquivo precisa da barra do Astro desligada (`npx astro preferences disable devToolbar`): com ela, 9 dos 10 casos falharam numa rodada, com cliques que não chegavam aos botões.

## As marcas de provisório no código (7/12)

O Gui respondeu as sete perguntas que esperavam em "Em aberto", numa rodada de cartões: as 23 cores novas dos tipos e os nomes delas ficam como estão; os nomes dos rabiscos ficam como estão; dois tipos podem ter a mesma cor, com o aviso da amostra; o tipo que nasce de um texto livre continua com cor e brilho, e o desenho se escolhe depois; a tarja "assunto encerrado" do ex discreto fica como está; o cartão do bichinho continua com a espécie; a tela `/admin/familias` fica com a aparência mínima. As marcas saíram do código, e a regra de repetir cor ganhou a marca do Gui em `docs/regras/formularios.md`.

## A etiqueta fora da chave do público do relato (7/12)

Achado da MEM-41 (2/12), que esperava a decisão do Gui em "Em aberto" de `decisoes.md`. O Gui escolheu corrigir agora (7/12, rodada do coordenador, opção 1A).

- **Antes:** a rota do relato (`aPaginaPodeTerMostrado`, em `src/pages/api/relatos.ts`) aceitava na chave "nucleos:" qualquer família da memória, também numa memória aberta a todos, em que as famílias são só a etiqueta do filtro. Com a MEM-41, a etiqueta pode ter qualquer família do acervo, então um pedido forjado fazia o relato nascer esperando só por uma família da etiqueta. Restringia o relato e não abria nada, mas era o único caminho achado em que a etiqueta fazia papel de acesso.
- **Agora:** a família da memória só conta quando a memória está restrita. Numa aberta, a família da etiqueta é recusada com "Envio inválido.", sem gravar nada, a não ser que seja de quem escreve ou de um público que a memória já teve. O resto da regra ficou como era. A página nunca mandou isso (ela manda `chaveDoPublico(memoria)`), então ninguém vê diferença usando o site.
- Testes em `testes/nucleos-etiqueta.test.ts` e um caso em `testes/pedido-recusado.test.ts`. Prompt da revisão de outra família em [`revisoes/nucleos.md`](../revisoes/nucleos.md).
- **A revisão de outra família** (Codex, 7/12; relatório e pesos em [`historico/qa/2026-12-07-revisao-nucleos.md`](qa/2026-12-07-revisao-nucleos.md)) achou a leitura partida da memória: a linha e as famílias saíam de duas consultas, e entrar em "Quem estava" ou aceitar uma sugestão com a memória aberta no meio deixava no histórico um público que ela nunca teve. `obterMemoria` passou a conferir a versão no mesmo lote das famílias e a ler de novo se ela mudou.

## O esmaecimento só no modo TV (7/12)

Da espera da QA de 7/12 ([relatório](qa/2026-12-07-qa-natal.md)): o `@view-transition` de `telas/explorar.css`, que o comentário dizia ser só para o modo TV, valia em toda página que carrega o arquivo, e a troca entre o Explorar, a pessoa, os capítulos e os temas também esmaecia. A troca de página só esmaece quando as duas pedem, e a regra precisa continuar nessas páginas, porque é delas que se entra no modo TV. Então a página que sai confere o destino no evento `pageswap` e desliga o esmaecimento quando nenhuma das duas é o modo TV (`src/lib/cliente/esmaecer.ts`, ligado em `Visual.astro`; teste em `testes/esmaecer.test.ts`). Conferido no Chromium local: antes, as três trocas esmaeciam; depois, só a entrada no modo TV.

## Menos recarregamentos (7/12)

- **Pedido:** o Gui pediu em 18/11 que tudo o que não leva a outra página aconteça no lugar. Brief em [`historico/briefs/recarregamentos.md`](briefs/recarregamentos.md); o Gui decidiu em 7/12 que entram só as telas que a família usa no dia a dia, e a busca ficou fora, pela recomendação do brief.
- **O inventário:** dos 31 arquivos com formulário sem `data-no-lugar`, só o histórico da pessoa grava e deixa a pessoa onde estava. Ele passou para o lugar, com o formulário que fica (`data-fica`). O resto leva a outra página, é formulário de trabalho, é da administração ou não grava (as buscas do círculo e da árvore filtram na própria página). A lista está em "Sem recarregar", em [`regras/formularios.md`](../regras/formularios.md).
- **Achado no caminho:** "Descartar este rascunho" na página do relato voltava para ela, e ela levava à memória sem o recado: a pessoa chegava sem saber se tinha descartado. A página agora passa o recado adiante (teste em `testes/rascunho-que-ficou.test.ts`).

## Os achados de borda que fazem a tela dizer algo falso (7/12)

O Gui decidiu que, dos achados de borda das revisões MEM-31 a MEM-47, entram antes do Natal só os que fazem a tela dizer algo falso; o resto continua em "Em aberto". Conferida a lista, só um cabe: na MEM-42, a correção de uma memória antiga restrita a duas famílias, de quem hoje é membro de uma só, mostrava "Só a família Fulana" e escondia a lista, um público menor que o gravado. A conta de "Só a família" passou a olhar as famílias que a lista teria (as de quem criou mais as que a memória restrita já tinha), e não só as de quem criou; a tela mostra as duas marcadas, e o que se grava não muda. Os outros ficam: a citação "Uma foto" de uma foto retirada pede um endereço antigo de `?cita=`; a pessoa já contada por outra em "Estou escrevendo por outra pessoa" leva a uma recusa, sem texto falso; o relato só de brancos nas contas (G da MEM-37) pede dado de antes da migração 117; e os demais pedem pedido forjado, duas abas ou corrida.

## Revisão visual: a foto que amplia no lugar e a limpeza (7/12)

Parte da fase 4 do brief [`briefs/revisao-visual.md`](../briefs/revisao-visual.md), construída a pedido do Gui em 7/12 ("avance o máximo que puder"), sem a frase que acende, que espera o conceito do projeto de chats (decisão do Gui no brief). Branch `tst-revisao-visual`.

- **O levantamento.** Fora da página da memória, nenhuma tela levava a foto ao arquivo: a página da pessoa, a linha do tempo, o tema, o capítulo e o Explorar levam à memória, que abre a galeria. A única foto que não ampliava era a dos relatos em "Nas palavras de", na página da pessoa, que nem era link. A sessão escolheu levar a galeria para lá, sem perguntar, porque o brief diz que a foto que amplia usa o desenho que existe.
- **A galeria virou peça** (`Galeria.astro`, o CSS em `pecas.css`, no começo, para as peças de dentro continuarem vencendo no empate, e o script em `src/lib/cliente/galeria.ts`), como `docs/visual.md` previa para quando uma segunda tela precisasse ampliar foto. As capturas da memória, da pessoa e do sistema saíram iguais, menos a galeria aberta, que mudou só pelo espaço das ações.
- **A foto que amplia no lugar.** Aberta por um toque, a foto sai de onde estava, com a inclinação e o corte da foto pequena, e cresce até a foto inteira, enquanto o papel chega em volta; fechando por qualquer caminho, ela volta. Pelo teclado e com movimento reduzido, a galeria aparece pronta. Escolha da sessão, para o Gui rever: as ações da foto aberta em "Nas palavras de" são "Ver a memória “título”" e "Baixar a foto", sem reações, que são da página da memória.
- **A limpeza.** Os testes das telas saíram do `describe('conceito')`, que ficou só com o que confere que a rota saiu. As capturas do Explorar e da família em `docs/visual/fase-3/` foram refeitas, e a lista de `scripts/capturas.mjs` ganhou "Só as fotos", as animações Revelação e Mesa (o Álbum já era a captura do modo TV), a família com duas marcadas e as duas galerias abertas.

## A espera do QA de UX na edição e no cadastro da pessoa (7/12)

Pedido do Gui no projeto do coordenador, 7/12: construir antes do Natal o que estava em espera e não pede decisão nem conceito. Achados da MEM-66 em [`docs/ux/fluxos.md`](../ux/fluxos.md), "Espera". As regras ficaram em [`regras/integrantes.md`](../regras/integrantes.md) e [`regras/formularios.md`](../regras/formularios.md); testes em `testes/editar-pessoa.test.ts`.

- **E3:** em "Editar o casal", a fase sem data dizia só "1. Casamento"; o período já aparecia quando havia ano. Agora diz "sem data", e quem abre sabe que o ano está faltando, sem tocar em "Mudar". A ordem do cartão (a proximidade no alto) segue a regra de antes.
- **E5:** a caixa recuada de "Só eu" e "A família toda" virou recuo com fio no celular (escolha da sessão, para o Gui rever).
- **E6:** Esc fecha o laço em edição e o "Adicionar" aberto, pelo "Cancelar".
- **E7:** com um nome novo nos pais ou nos filhos, a dica de "Como se referir" diz como o laço sai sem escolha ("pai ou mãe de Vó Bela"). A outra metade da sugestão, o papel com o gênero quando a pessoa escolhe, já acontecia.
- **E11:** "ninguém" no índice e "ninguém ainda." no grupo vazio (era "nenhum ainda.").
- **E12:** "Ver o laço" na coluna do nome, também em 390 px.
- **E14 e E19:** "Ver na árvore" no fim do guiado e o foco na pergunta a cada página. O foco é posto depois do `load`, porque a ida ao `#guia` que o navegador faz ao carregar tirava o foco posto antes.
- **E15** (Gui, 7/12): "Adicionar o que aconteceu depois" virou "Contar o que aconteceu depois", no guiado, em "Adicionar casal" e em "Editar o casal". Na pergunta do casal, o verbo diferente separa a fase do "Adicionar" do laço.
- **E16:** já resolvido pela altura da barra na MEM-62 (`--barra-de-acoes`): ao chegar na etapa 2, "Onde foi?" fica abaixo da dobra, e a página rola até o campo sair de baixo da barra.
- **E17:** `regras/formularios.md` dizia em "Sem recarregar" que publicar levava à memória; vale a confirmação.

## A espera do QA de UX na administração (7/12)

Mesmo pedido da seção anterior. Regras em [`regras/inicio.md`](../regras/inicio.md); testes em `testes/qa-respostas-conta-admin.test.ts` e `testes/pedido-recusado.test.ts`.

- **E13:** "Voltar Fulano à primeira visita" perdia o `?hoje=`, e o "Abrir o acervo" da carta também. Os dois voltam ao Início no mesmo dia simulado. O dia vem de `diaSimuladoDoPedido`, como manda a regra 14 da guarda, e a rota só aceita a raiz ou a raiz com uma data.
- **E18:** "Ver como fica" abre numa aba nova a prévia do que está nos campos (`/admin/carta/previa`), sem salvar. "Ver a carta salva" foi para a linha da última versão, porque com quatro ações a barra quebrava em três linhas no celular. A resposta P170 (17/11) tirou um "Ver como fica" que mostrava a carta salva; o de agora mostra o que está escrito, e o teste da P170 confere a diferença.

## Mover foto para outra memória (E9, 7/12)

O Gui decidiu que E9 entra antes do Natal, no lugar recomendado pela QA de UX: "Mover para outra memória" ao lado de "Tirar foto", em "Editar memória", com a foto da conversa fora da primeira versão. Antes, o caminho tinha três telas (baixar, acrescentar na outra memória, tirar da primeira), copiava o arquivo e perdia a legenda. Agora a foto muda de memória numa linha do banco, com a legenda, e vai para o fim da outra memória. Quem move precisa poder corrigir tudo nas duas memórias e poder tirar a foto; o administrador que só corrige os dados de uma delas não move, porque as fotos ficam fora do alcance dele. As versões das duas memórias sobem só quando a foto muda de lugar, para que uma edição aberta antes seja recusada. Como mexe em quem vê a foto, o PR traz o prompt de revisão de outra família em `docs/revisoes/mover-foto.md`.

## A revisão do Codex no "Mover foto" (7/12)

A revisão de outra família no PR 253 conferiu seis pontos. Certos: a permissão nas duas pontas (1) e a foto de relato ou já tirada (2). Pesados pela regra de 5/12: o ponto 3 é ação imediata, porque o lote gravava o movimento mesmo se, entre a leitura e o lote, a pessoa saísse de "Quem estava" ou uma das memórias fosse para a lixeira ou voltasse a rascunho, uma gravação com permissão vencida. O ponto 4 (dois pedidos iguais subiam as versões duas vezes) é espera pelo peso, mas sai com a mesma correção: o lote agora exige as duas memórias publicadas, fora da lixeira e na versão lida, e só sobe as versões nessa condição. O ponto 6 (testes das corridas) entrou junto, em `testes/pedido-recusado.test.ts`. O ponto 5 (a foto guardada sete dias no aparelho de quem já a viu) é espera: vale também para "Tirar foto" e para restringir a memória, só no aparelho de quem já viu, e ficou no "a construir".

## Uma linha do tempo só (8/12)

A decisão de 19/11 (uma linha do tempo só, a do Explorar) foi construída em 8/12, pelo brief em `historico/briefs/linha-do-tempo-unica.md`, que o Gui aprovou com três respostas: o capítulo fica sem trilhos e sem época, como o tema; a numeração dos marcos some de vez, no capítulo e no laço; e “Pela idade” continua o padrão da pessoa. O porquê: duas formas de mostrar a mesma coisa (os marcos numerados e a linha do Explorar) dividiam a atenção da família, e o número do marco dizia pouco a quem chegava. A página do capítulo trocou os marcos pela linha e passou a ler as memórias completas, as mesmas do mural e da lista, e `memoriasDosMarcos` saiu. A página do laço ganhou os controles da pessoa. Na primeira versão, as memórias desceram para a largura toda, porque na coluna de seis partes a linha apertava; o Gui não aprovou (8/12: o laço segue as colunas das outras páginas, como a da pessoa, em vez de passar as memórias para baixo), e o laço passou às colunas da pessoa, com as memórias na coluna da direita e a mesma regra da linha na coluna (`.linha-na-coluna`). A pessoa perdeu a versão simples da coluna e ganhou o ano parado e a faixa de décadas; o tema ganhou a faixa de décadas. A faixa, que no Explorar segue os trilhos, ganhou uma escolha própria (`decadas`), para as páginas que têm a lista inteira sem os trilhos.

## A versão 1.0.0, o selo e o Sobre (8/12)

Em 8/12 o Gui decidiu a numeração do site (MAIOR.MENOR.CORREÇÃO, regra comum do gestao), a versão 1.0.0 com o nome Ipê, a série de árvores brasileiras, as flores do Ipê para as MENORes, o nome Verso para o sistema visual, com a série de pigmentos (a 1.0 é Urucum), e o changelog (PRs 268 e 269). No mesmo dia escolheu, no canvas da linha G (https://claude.ai/artifact/CMVNstJMjbDXYW9U9tGZCm), a direção GA "Carimbo" para o selo do rodapé e o cartão Sobre, com o desenho "Copa" da direção B no lugar do traço, a última linha do cartão Você e o recado do Início quando uma MENOR floresce. A construção (branch `tst-selo-versao`) pôs a versão no `package.json` como fonte única e leu de lá o resto. Escolhas da construção, sem conceito desenhado: a página `/sobre` (o Sobre para quem está sem script, com "O que mudou" lido do changelog, para onde o recado leva), o círculo atrás do ícone num tom mais claro do pastel da flor, para a copa continuar sendo a massa de cor, e o simulador `?versao=` fora da produção, para ver uma flor antes de ela entrar.

## As artes das versões (8/12)

Ainda em 8/12, no chat de Gestão de projetos, o Gui tirou o ícone Copa de todo lugar (o selo do rodapé, o Sobre, o cartão Você e o recado do Início): achou a Copa feia e com pouca presença. No lugar entram as artes da rodada 3, refinada, do canvas das artes das versões (https://claude.ai/artifact/PgUi9Q8GbFE9kmUZ8u8WC7#artboard-Rodada-2): o ipê inteiro como objeto solto, a mesma forma em todas as versões, só a flor muda; e, para o Verso, o verso de uma foto com o pigmento urucum passado à mão. As artes têm cor fixa, degradês e filtros e deixaram de ser um traço pintado pelo CSS (`--copa`). A 2.0 será outra árvore, desenhada na mesma gramática. Ficou para a thread conferir a leitura a 16 e 22 px no selo e decidir se o círculo pastel atrás do ícone saía.

A construção (branch `tst-artes-ipe`) pôs as artes em `public/versao/`, sem o manifesto de origem que vinha nos arquivos, e as serve como imagem, porque os ids dos degradês de duas artes se cruzariam na página `/sistema`, onde aparecem juntas. O círculo pastel saiu do selo e do Sobre, como o Gui previa. A leitura: a 16 px a arte vira mancha de cor com tronco; a 22 px já é uma árvore; o Ipê-branco some no papel claro abaixo de 32 px. Como a pílula do selo já tinha 44 px de altura e o círculo ocupava 34, a arte entrou com 32 px no selo, sem mudar o tamanho da pílula. O Gui confirmou os 32 px olhando o quadro da leitura (8/12).

## O Sobre do Verso e as abas da /sobre (8/12)

Ainda em 8/12, olhando a homologação, o Gui achou o “Fechar” do Sobre gigante na TV (crescia 1,6 vez com o cartão) e pediu que do Sobre desse para ir à página dedicada, e que o Verso tivesse o seu balão de Sobre. O “Fechar” voltou ao tamanho dos outros cartões e o Sobre ganhou embaixo o link para a `/sobre`. O Verso ganhou o Sobre no mesmo cartão e na mesma ficha, com a frase tirada da ideia que dá nome ao sistema. Para o que mudou no Verso, o Gui escolheu a página Sobre do site, e não o fim da página do sistema; e, entre empilhar, pôr lado a lado, usar uma barra lateral ou abas, escolheu as abas “Memórias” e “Verso”, cada uma com endereço próprio. O Gui liberou fazer esse desenho na própria thread, sem passar pelo projeto de chats.

## A barra de ações igual em todo formulário (8/12)

O Gui relatou, com capturas do passo "Laços" da pessoa nova, que os botões trocavam de peso depois de "Adicionar" e que "Adicionar" deu a impressão de concluir a pessoa de vez. Pediu a mesma parte fixa em todo formulário, com seguir, voltar, salvar e concluir sempre no mesmo lugar e com o mesmo peso. O levantamento e a proposta estão no brief, em [`historico/briefs/barra-de-acoes.md`](briefs/barra-de-acoes.md). O Gui respondeu quatro cartões, todos na opção recomendada: "Adicionar" sai da barra e vira "Guardar e adicionar mais alguém", na pergunta (muda a decisão de 18/11, "Adicionar" cheio até alguém ser adicionado); passo com outro depois diz sempre "Continuar →" ("Cadastrar pessoa" virou "Continuar"); a linha de estado fica à vista em todo formulário (muda a de 30/11, só quando a pessoa mexe); e as confirmações de excluir entram na barra, com "Voltar" no lugar de "Cancelar". Regras em [`regras/formularios.md`](../regras/formularios.md), "A barra de ações", e em [`regras/integrantes.md`](../regras/integrantes.md), "Cadastro guiado".

## Nada salta na abertura e a barra em todo o guiado (9/12)

O QA do Codex dos fluxos da 1.0.2 achou três telas em que algo mudava de lugar quando o script carregava: a lista e o "Sobre o capítulo" na edição do capítulo (F4.1, trava), os campos de laço do guiado (F2.2) e o rodapé e o rótulo da memória nova (6.2). A mesma medida achou também o aviso de nome repetido da pessoa nova, que ocupava lugar até o script o esconder. A regra "nada salta", que era sobre a troca de forma de ver, passou a valer na abertura, e a correção reserva o lugar antes do script, sem mudar o desenho. O resto do salto da frase da memória nova, de poucos pixels, é a serifa itálica chegando, e ficou de fora. O mesmo QA achou a escolha do caminho e o fim do guiado sem "Voltar" (F2.1), e as duas telas ganharam a barra de sempre. [Relatório A](qa/2026-12-10-qa-codex-fluxos-a.md) · [Relatório B](qa/2026-12-10-qa-codex-fluxos-b.md)

## O ex discreto ou fora no seletor de "Quem estava?" (9/12)

No QA de permissões do Codex (achado A2, PR 289), o "Procurar pelo nome" da nova memória e de "Editar memória" ainda oferecia, legível e marcável, o ex que a pessoa tinha deixado discreto ou fora, e o HTML levava o id dele. O peso foi "trava". A correção (branch `tst-quem-estava-ex`) tirou esse ex de tudo o que o seletor recebe (a lista, a busca, as sugestões e o `?com=`), só para quem escolheu. Como o formulário deixa de mostrar a marca, a API passou a mantê-la numa edição, do mesmo jeito que já mantinha a de quem a pessoa não vê: assim, salvar a memória não desmarca ninguém sem a pessoa ter visto. O "De quem é" do capítulo, que usa a mesma peça, ficou fora porque o achado e a fila falavam só da memória.

A revisão do Codex no PR 292 achou que a ficha aberta antes de a pessoa trocar o ex para "Presente" em outra aba apagava, ao salvar, a marca que a ficha não tinha mostrado. O coordenador primeiro pôs o ponto em espera e depois reviu o peso: apagar uma marca gravada sem a pessoa ver é gravar dado errado, então é ação imediata. A correção (branch `tst-quem-estava-marca`) fez a ficha levar o sinal dos exes escondidos ao abrir e a API recusar quando ele mudou, em vez de adivinhar qual marca manter.

## As visitas medidas pelo Divã (10/12)

O Gui decidiu, em 10/12, no projeto do Divã (a medição de audiência dele, sem cookies), que o Memórias passa a ser medido já, para chegar ao Natal conferido. Pediu a Catraca em todas as páginas, sem medir cliques para fora, o modelo da rota no `<html>` em vez do endereço, que carrega nomes, e "uma linha de aviso" na página Sobre, com o conteúdo que ele escreveu. A produção espera o Divã com sites fechados no ar; antes disso ele recusa os envios com 403, sem gravar nada. A thread construiu na branch `tst-diva`. Não houve prompt de revisão de outra família: o que o site manda é o padrão da rota, que sai do nome do arquivo e é conferido por teste, sem regra de quem vê; o dado pessoal que passa pelo Divã é tratado do lado dele.

A rodada de produção do Divã subiu primeiro como 1.1.0 (Ipê-amarelo), pela regra das versões. Logo depois o Gui abriu uma exceção: "apesar de justificar 1.1.0, vamos abrir exceção e deixar como 1.0.4. não quero trocar de ipê ainda". A versão foi corrigida para 1.0.4 em seguida (branch `tst-diva-versao`), com o changelog e as amostras. A decisão está em [`regras/site.md`](../regras/site.md#versão-e-nomes-gui-812).

## As correções do QA da 1.0.4 (10/12)

O QA profundo do Antigravity na 1.0.4, revisado pelo Codex, foi corrigido pelo Codex no PR 308 (branch `tst-correcoes-qa-1-0-4`): a lixeira com laço privado, o rascunho de `/nova` com dono, o ex discreto ou fora em “Quem estava”, em Sugerir, no Explorar e nos capítulos, e o “saem” e as datas da sugestão. A revisão de outra família, pelo Claude, conferiu cada correção contra a regra e o teste e não achou nada que segurasse o merge.

Na mesma branch entraram duas decisões do Gui. Em 10/12 ele decidiu que, em “Sugerir uma correção” > “Alguém não estava?”, o ex discreto já marcado aparece borrado com a tarja “assunto encerrado”, como em Pessoas, e continua marcável; o PR mostrava o nome legível. Como a opção não tem retrato, a tarja fica sobre o nome borrado, como no cartão da árvore. Em 10/12, olhando as medidas do Codex, ele escolheu resolver a gestalt de “As memórias dos dois” em 390 px afastando a capa do corpo da página do laço (`--e-8` para `--e-9`), em vez de aproximar os controles do título. A barra de “Juntar fichas” e o selo do próprio capítulo na Lista esperam decisão de escopo.
