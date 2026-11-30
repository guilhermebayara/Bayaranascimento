# Ficha de crítica e de QA de design: Memórias Bayara e Bracarense

Escrita em 27/11/2026 pelo chat do projeto, a partir da base de crítica do projeto "Gestão de projetos" do Gui (fora deste repositório), com as confirmações do Gui de 27/11 e o foco de 29/11. Vale para toda sessão de crítica de design e de QA de design deste repositório. Lida junto com `CLAUDE.md`, `docs/decisoes.md`, `docs/visual.md` e `docs/regras/`. Onde esta ficha e um desses documentos divergirem, vale o documento do assunto, e a divergência entra no relatório.

Marcas usadas: **(repo)** quando a fonte é um documento daqui; **(Gui, data)** quando o Gui confirmou; **(hipótese)** quando é inferência que o Gui ainda não confirmou. Hipótese não vira defeito.

## 1. Produto e estágio

- **O que é.** O acervo da família: memórias com fotos, relatos escritos ou falados, pessoas, laços, árvore, capítulos e temas. Cada pessoa conta a própria versão da mesma memória, e ninguém edita o relato de outra.
- **Para quem.** Gui, Giovanna e Lucas Magno como doadores e administradores, Elizete e, depois, o resto da família que ganhar acesso. Acesso fechado às famílias, sem amigos (repo, `docs/decisoes.md`).
- **Estágio.** Construção e refinamento antes do lançamento. O presente é do Natal de 2026, dia 25. A produção tem a família de verdade e poucas memórias reais; a homologação espelha a família com memórias e fotos de exemplo (repo, `CLAUDE.md`, `docs/qa.md`).
- **Surpresa.** Giovanna, Magno e Elizete já têm acesso técnico, mas não sabem que o endereço existe. Nenhuma crítica ou QA pode gerar e-mail, aviso ou compartilhamento que quebre isso.
- **Propósito de uso.** Ver junto, na sala, no dia 25; e contar a própria parte, em casa, nas semanas seguintes (repo, C2).

## 2. Fluxos e cenários de chegada

Fluxos que toda rodada percorre, na ordem em que a família vive o presente:

1. Receber o acesso e entrar (login por código de e-mail do Cloudflare Access, renovado a cada mês).
2. A carta de Natal (primeira ida) e o Início depois dela.
3. Passear: Explorar, forma de ver (linha do tempo, mural, lista), filtros, busca, "Me mostre uma memória".
4. Ler uma memória: fotos, "Quem estava", vozes, reações.
5. Contar a própria parte: "Contar como foi", janela de conversa, áudio, fotos, rascunho, "Publicar relato".
6. Ver junto: modo TV e TV da sala (24 a 26 de dezembro), "Ler tudo".
7. Pessoa, laços e árvore.
8. Decisões de administrador: liberar relato que espera, ampliar quem vê, lixeira e histórico.

**Foco (Gui, 29/11): todos os formulários, de ponta a ponta, avaliados juntos.** Memória (nova e ficha), relato, capítulo (criar, juntar memórias, editar) e pessoa (cadastro, ficha e laços). A crítica olha os formulários como um conjunto, para que a solução proposta dê a mesma experiência em todos. O relato tem destaque porque é onde está o maior atrito hoje: abrir "Contar como foi", escrever, gravar áudio, pôr foto, citar, guardar rascunho, voltar ao rascunho, publicar e acrescentar depois de publicado. Atritos que o Gui já viu (29/11): várias ações para a mesma coisa (enviar a mensagem, salvar rascunho, seguir para a próxima etapa) e o botão que vira "Pular esta etapa" depois que já há um relato escrito. Os outros fluxos entram só no que tocam nos formulários.

**Cenários de chegada.** Todos usam iPhone (Gui, 27/11). A prévia não substitui um iPhone de verdade (C1).

| Cenário | Quem usa | Aparelho | O que está em jogo |
| --- | --- | --- | --- |
| A. Primeira visita na festa, dia 25 | Elizete, que entra pela primeira vez na festa (Gui, 27/11) | iPhone, em pé, com gente em volta (a situação é hipótese) | Entender o que ganhou e se ver ali. Desiste no primeiro passo que não entende. Passa pelo login por código. Um toque a mais pesa |
| B. Ver junto na sala | Gui (Gui, 27/11) | Mac ligado à TV por cabo (Gui, 27/11) | Só entra o aberto a toda a família. Nada rola. Toque de 44 px e teclado |
| C. Contar a própria parte, em casa | Elizete, Giovanna, Magno | iPhone (Gui, 27/11), sozinhos, sem pressa (hipótese) | Escrever ou gravar sem perder o que fez. Saber se publicou. Ver a foto da memória enquanto escreve |
| D. Administrar | Gui, Giovanna, Magno | Gui no Mac e no iPhone; Giovanna e Magno no iPhone (Gui, 27/11) | Liberar relato às cegas, ampliar quem vê, a carta de Natal na Administração, corrigir dados sem ver o que não veem |
| E. Entrar de novo depois de um mês | Qualquer um | O mesmo aparelho de antes | O código por e-mail volta, e quem já aprendeu uma vez pode ter esquecido |

Contagem de toques e de rolagem entra no relatório para A, B e C, do abrir do link até a tarefa pronta, em 390 px.

## 3. Objetivos visuais e onde estão escritos

Todos em `docs/visual.md`, que é a fonte; esta ficha só aponta.

- **A ideia central:** um álbum de família editado, a caixa de fotografias da família que se abre. A qualidade de referência é a do bayara.design e a da @bsurda ("O nível de qualidade").
- **Uma ideia forte por tela.** Nada salta na página: o movimento é conservador e natural.
- **Luz só.** Pastéis por família, tons saturados só em acento. Títulos em DM Serif Display, texto em DM Sans, DM Mono em apoio, "Nothing You Could Do" para o nome à mão de quem conta.
- **Polaroid (Instax)** para a foto-chave.
- **Gestalt:** o espaço entre grupos é pelo menos o dobro do espaço dentro do grupo (`npm run gestalt`).
- **Padrões conhecidos:** menu de três pontos, reações como em redes sociais, folha de compartilhar. Quem tem pouca familiaridade reconhece, em vez de aprender.
- **Mobile primeiro** em 390 px; o desktop e a TV (1280 a 1920) são o momento de ver juntos.
- **A beleza conta como objetivo.** O produto é para o Gui e para a família: a crítica julga a aparência contra estes objetivos, além dos padrões.
- **Para quem** (`docs/visual.md`, "Para quem"): gente com pouca familiaridade com sites, quase sempre no celular. O caso conhecido é a Elizete e a rolagem fora do comum da página Sobre da @bsurda.

## 4. Lentes extras

Duas lentes, confirmadas pelo Gui (27/11). Cada ponto da crítica passa por elas além das perguntas da base.

1. **O que cada pessoa vê e a permissão.** Toda tela é olhada com os quatro perfis do "Ver como" (Gui, Giovanna, Elizete, Lucas Magno). Pergunta: o que esta pessoa vê aqui que outra não vê, e a tela deixa isso claro sem expor o que ela não pode ver? A recusa deve parecer inexistência (mesma resposta de uma memória que não existe), os textos de espera devem dizer a quem a decisão afeta, e nenhuma contagem, nome, foto ou trecho de restrito pode vazar, nem na TV da sala. Fonte: `docs/regras/permissoes.md`, `docs/regras/ampliar.md`, `src/lib/servidor/quem-ve.ts`.
2. **O tom da família.** Texto e imagem soam como alguém da família falando com outro. "Sua avó", "Contar como foi", "Que bom que você chegou". Nada que lembre cemitério ou cultos; a morte aparece só como "em memória", sem data por padrão, e o painel nunca lembra data de falecimento. Afeto sem excesso, sem prêmio nem contagem que cobre participação. Fonte: `docs/regras/pessoa.md` ("Quem já faleceu"), `docs/regras/inicio.md`.

A pouca familiaridade digital fica sem lente própria: ela já pesa nos cenários A, C e E e no gabarito (toque, texto, rolagem).

## 5. Decisões fechadas com motivo, e premissas abertas

A crítica não reabre nenhuma decisão desta lista. Onde discordar, diz qual e propõe, e a escolha volta ao Gui, como nas críticas C1 e C2 de 22/11. As decisões e os motivos completos estão em `docs/decisoes.md` e nos arquivos de `docs/regras/`.

| Decisão | Motivo (do repositório) |
| --- | --- |
| Luz só, sem fundo escuro; cores pastel por família | Direção visual do Gui de 16/11 ("álbum de família editado"); fundo escuro foge do tom |
| Polaroid para a foto-chave | Escolha do Gui entre referências, já aplicada |
| Animação conservadora | A Elizete se perdeu na rolagem do Carnaval da página Sobre da @bsurda |
| "Família" na tela, nunca "núcleo" | Núcleo é termo interno; a tela fala como a família fala |
| A carta aparece uma vez, depois vira link discreto | Decisão do Gui; a carta é um momento |
| "Você no acervo" vem antes de contar | Gui, 22/11: no primeiro dia, a vontade é se ver |
| "Contar como foi" no lugar de "Escrever meu relato" | Resposta do Gui à C1: contar também pode ser falar |
| Data de falecimento oculta; o painel não lembra | Gui e Elizete preferem não lembrar; vale em todo lugar |
| Sem nível de visibilidade "só eu" | Rascunho cobre; o acervo é da família |
| O relato só espera por quem nunca o viu; lista de famílias vazia também espera | Gui, 23/11 e 26/11 |
| Admins não editam o que não veem nem o relato de outra pessoa | Confiança entre famílias sem criptografia por família; correção só de dados |
| Fechado à família; login pelo Cloudflare Access, um mês | Gui decidiu o acesso restrito; duração em `docs/publicar.md` |
| TV da sala só com o aberto a toda a família | Gui, 22 e 24/11: a sala tem gente de todas as famílias |
| Modo TV sem rolagem; "Ler tudo" em partes de até 480 letras | O que não rola é o que cabe na TV; medido em oito janelas |
| Busca fora do modo TV | Regra 15 da guarda; na TV a busca não vale |
| Sem "Ver como" na produção | Só prévias e homologação; a produção é a família real |
| Aspas curvas, sem travessão em texto novo, português | `CLAUDE.md`; `testes/aspas-curvas.test.ts` |
| Conflito no mesmo relato responde com o recado existente, sem reler | Gui, 28/11: duas abas da mesma pessoa no mesmo relato não correspondem ao uso |
| Texto recusado quando o acesso cai no meio da escrita fica sem lugar próprio | Gui, 28/11: quase tudo fica com o mesmo acesso para sempre, e a troca é raríssima |

**Premissas abertas.** Não são decisões, e a crítica pode apontar:

- O login do Cloudflare Access não está desenhado: idioma, nome do acervo e logo do e-mail do código ainda são do padrão (C1, fluxo 1). Fica fora da homologação e só se vê na produção.
- Como cada pessoa recebe o link e o convite não foi decidido (QA de UX, "Decidido, a construir").
- A pessoa mais velha com um iPhone de verdade nunca foi observada.

**Antes de apontar um problema, a crítica confere se ele corresponde ao uso (Gui, 28/11).** Quase tudo fica aberto a todos ou com o mesmo acesso para sempre, a troca de acesso é rara e o uso alto é no começo. Caso de borda que não corresponde a esse uso entra no relatório só como nota, sem proposta.

## 6. Larguras e estados

**Larguras.** As padrão da base (320, 390, 768, 1024 e 1440) mais as do produto: 844 × 390, 932 × 430 e 667 × 375 (celular deitado), 1280 × 720 e 1920 × 1080 (a TV, pelo Mac). A que decide é 390.

**Estados que cada rodada percorre:**

- Primeira visita (carta), visita seguinte, e primeira visita sem avisos nem rascunhos (a Elizete de exemplo chega com dois de cada, o que no dia 25 não acontece).
- Acervo vazio da pessoa, memória sem foto, memória só com áudio, relato muito longo, título longo, nome longo.
- Rascunho de memória e de relato, relato que espera, pedido de liberação, relato recusado.
- Memória restrita a uma família, pessoa falecida ("em memória"), laço encerrado, bichinho.
- Sem JavaScript (as peças que funcionam sem; a nova memória e a janela do relato mostram o recado de que o site não carregou), movimento reduzido, teclado, zoom de 200%.
- Rede lenta e sem rede (a prévia `tst-feedback`, quando existir).
- O dia: `?hoje=2026-12-25` para o cartão "Na TV da sala"; a data real para o resto.

## 7. Gabarito do QA

O QA de design confere contra lista fechada, sem julgar gosto. Os itens vêm destes lugares:

- `CLAUDE.md`, `docs/regras/` e `docs/visual.md`: regras escritas, uma por uma.
- `docs/qa.md` e `docs/qa-ux.md`: procedimento, o que o QA decide e o que não decide.
- Testes que já cobrem o visual: `testes/visual.test.ts`, `testes/sistema.test.ts`, `testes/aspas-curvas.test.ts`, `testes/pedido-recusado.test.ts`, `testes/quem-ve-equivalencia.test.ts`, `testes/sala.test.ts`.
- Comandos: `npm run gestalt`, `npm run tv`, `npm run confere`, `npm test`, `npm run build`.
- **Acessibilidade (WCAG 2.2 AA):** alvo de toque mínimo de 24 px pela norma e de 44 px pela regra do projeto (vale a de 44); teclado completo com foco visível; nomes acessíveis em todo controle sem texto; contraste; zoom de 200% sem perda; movimento reduzido respeitado. O VoiceOver é só do Gui e vai na lista dele.
- **Escrita:** aspas curvas; sem travessão em texto novo; "sua avó" e parentesco do ponto de vista de quem olha; nenhum "núcleo" na tela; verbo do botão igual ao do recado ("Publicar" e "Publicada").
- **Permissão:** os quatro perfis em cada tela; a recusa devolve a mesma resposta de inexistência.

O que o QA não decide: texto, layout, cor, permissão, arranjo da árvore e dados de exemplo são do Gui e da Giovanna (`docs/qa.md`).

## 8. Prévia e dados de exemplo

- **Onde se olha.** Local, com `npm run dev` e `npm run fotos-de-exemplo`, ou na prévia da branch (o endereço da branch em memorias.bayara.com.br). A homologação fica atrás de login e a sessão não entra: o que só dá para ver lá vai para a lista do relatório.
- **Como se olha como cada pessoa.** O "Ver como" do topo, só com Gui, Giovanna, Elizete e Lucas Magno. "Voltar Fulano à primeira visita" (fim da página) repete a carta. `?hoje=2026-12-25` mostra o Início de outro dia, só fora da produção.
- **Dados.** O acervo de exemplo reúne casos difíceis inventados para estressar o site; as fotos de exemplo são de cães; nenhum dado real. A homologação com o espelho da produção (família de verdade, memórias de exemplo) é o segundo nível de aprovação do Gui.
- **O que a prévia não mostra.** O login do Cloudflare Access e o e-mail do código, a TV de verdade, um iPhone de verdade, a gravação de áudio (o navegador de teste não tem microfone) e uma pessoa mais velha usando. Esses itens entram em toda crítica como "não deu para ver", e quem puder verificar é o Gui.
- **Nunca** a produção. A guarda (`npm run confere`) recusa o que tocar nela.
