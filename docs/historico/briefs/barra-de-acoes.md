# A barra de ações igual em todo formulário

Defeito relatado pelo Gui em 8/12, com capturas do passo "Laços" da pessoa nova: depois de tocar "Adicionar", os botões trocam de peso ("Adicionar" deixa de ser o cheio e "Continuar" passa a ser), e "Adicionar" deu a impressão de concluir a pessoa de vez. Ele pediu que a parte fixa seja a mesma em todo formulário: o mesmo componente, cada um só ajustando os rótulos, com seguir, voltar, salvar e concluir sempre no mesmo lugar e com o mesmo peso.

A peça já é uma só (`src/components/formularios/BarraDeAcoes.astro`, MEM-50, parte 2). O que varia é o que cada tela põe dentro dela. Este brief levanta o que existe e propõe a regra.

## O que existe hoje

| Formulário | Esquerda | Meio | Direita (cheio) | Linha de estado | Desvio |
| --- | --- | --- | --- | --- | --- |
| Nova memória, etapas 2 a 6 | Voltar | | Continuar → | sempre | |
| Nova memória, etapa 1 | nada | | Continuar → | sempre | sem saída |
| Nova memória, etapa 7 | Voltar | | Publicar memória | sempre | |
| Editar memória | Voltar | | Salvar | quando mexe | |
| Capítulo novo | Voltar | | Criar capítulo | nenhuma | |
| Editar capítulo | Voltar | | Salvar | quando mexe | |
| Pessoa nova ("Quem é", passo 1 de 2) | Voltar | | Cadastrar pessoa | nenhuma | verbo de fim num passo que tem outro depois |
| Laços, pergunta com campos | Voltar | Adicionar (cheio até alguém entrar) | Continuar (cheio depois) | nenhuma | três botões, o peso troca, "Adicionar" parece concluir |
| Laços, pergunta sem campos | Voltar | | Continuar | nenhuma | "Continuar" sem a seta |
| Acrescentar fotos | Voltar | | Acrescentar fotos | no envio | |
| Mover foto | Voltar | | Mover foto | nenhuma | |
| Sugerir correção, recado | Voltar | | Enviar a sugestão, Enviar o recado | nenhuma | |
| Carta de Natal | Voltar | Ver como fica (leve) | Salvar carta | nenhuma | |
| Famílias, centros da árvore | Voltar | | Salvar famílias, Salvar os centros | nenhuma | |
| Excluir memória, pessoa, capítulo | botão de perigo | | Cancelar (leve) | sem barra | ordem invertida, fora da barra, saída chamada "Cancelar" |

Ficam fora, por terem várias ações por item ou nenhum envio único: tipos de momento, transcrição, duplicados, lixeira, histórico e compartilhar. O relato antigo publica dentro da janela da conversa (Gui, 30/11) e também fica fora.

## A proposta

A barra tem sempre a mesma forma, de três lugares, e nenhum botão muda de peso depois de um toque.

1. **Esquerda, a saída:** "Voltar", em texto sublinhado, em toda tela e em todo passo. Em fluxo com etapas, volta ao passo anterior; no primeiro, sai para onde a pessoa estava. A nova memória ganha "Voltar" na etapa 1.
2. **Direita, a ação principal, cheia:** uma só por tela. Quando há outro passo depois, ela diz "Continuar →", com a seta, em todo formulário. No último passo, ou na tela única, ela diz o verbo do que acontece ("Publicar memória", "Salvar", "Criar capítulo", "Enviar o recado"). Na exclusão, é o botão de perigo, no mesmo lugar.
3. **Meio, no máximo uma ação secundária,** em contorno, colada à esquerda da principal, sempre com o mesmo peso. Hoje só a carta precisa ("Ver como fica").
4. **Em cima, a linha de estado** (a decidir: em todo formulário ou só onde há o que dizer).
5. **O que é do conteúdo fica no conteúdo.** Adicionar mais uma pessoa a uma pergunta do guiado é ação da pergunta: sai da barra e fica logo abaixo dos campos, em ação de texto. "Continuar" já guarda o que estiver preenchido (Gui, 30/11), então quem cadastra uma pessoa só nunca precisa dela.

O componente passa a receber a saída, a principal e a secundária por propriedades, e não mais por botões soltos no slot, para nenhuma tela montar a barra de outro jeito. Um teste confere que toda tela com `Pagina.astro` e envio único usa a barra e que nenhuma classe troca de peso conforme o estado.

## O que precisa do Gui

As perguntas vão em cartões, na thread. Esta proposta muda duas decisões dele: "Adicionar" cheio até alguém ser adicionado (18/11) e a linha de estado só quando a pessoa mexe, em "Editar memória" e no capítulo (30/11).

## Decidido

Em 8/12 o Gui escolheu a opção recomendada nas quatro perguntas: "Adicionar" vai para a pergunta, passo com outro depois diz "Continuar →", a linha de estado fica em todo formulário e as exclusões entram na barra. Construído na branch `tst-barra-acoes`.
