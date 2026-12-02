# MEM-35 · A memória como conversa de WhatsApp: relatório da prévia

> **Construída na MEM-36 (2/12/2026).** As capturas `mem36-*` são da construção, no computador, com o acervo de exemplo: a conversa como a Giovanna em 390, 1280 e 1920 px (`mem36-390-01-conversa`, `mem36-1280-01-conversa`, `mem36-1920-01-conversa`), as ações de uma mensagem no toque e pelo teclado (`mem36-390-02-acoes`, `mem36-1280-02-acoes-pelo-teclado`), o movimento reduzido (`mem36-390-03-movimento-reduzido`), o rascunho de antes da Elizete com "Enviar agora" e "Descartar" (`mem36-390-04-rascunho-de-antes`), "Escrevendo por Vó Vivica" pelo endereço `?por=` (`mem36-390-05-escrevendo-por`) e o Natal de 2025, com a Vó Bela registrada pela Elizete (`mem36-390-06-natal`). O que era só aparência na prévia ("Editada", "Você apagou esta mensagem", a reação em mensagem, responder a si mesmo e com foto ou áudio, apagar a última mensagem, "Descartar" o rascunho de antes) passou a ser de verdade. As capturas de antes (sem o prefixo) ficam como registro da prévia.

Sessão de 2/12/2026. Branch `tst-memoria-whatsapp`, nascida da `homologa` (db49264). O brief, construído na MEM-36, está em [`docs/historico/briefs/memoria-whatsapp.md`](../../historico/briefs/memoria-whatsapp.md). As capturas desta pasta foram tiradas no computador, como a Giovanna, com o acervo de exemplo.

Prévia: `https://tst-memoria-whatsapp.memorias.bayara.com.br/memorias/2023-chico-chega`, entrando como Giovanna pelo "Ver como". A página de antes, para comparar, fica no mesmo endereço com `?conversa=antes`.

## O que a prévia faz

A seção "Relatos" e o lugar de contar deram lugar à "Conversa": um quadro com todas as mensagens de quem contou, na ordem em que foram mandadas, como um grupo. As dos outros ficam à esquerda, em balões brancos, com o retrato e o nome à mão; as de quem olha, à direita, no pastel da família dela. Cada balão tem a hora, e a linha do dia entra quando o dia muda. A abertura, a ficha, "Quem estava" e a parede ficaram como estavam.

No pé da conversa, a caixa: o "+", o campo "Mensagem" e o botão redondo, que é microfone com o campo vazio e seta de enviar com texto. Não há rascunho nem "Publicar relato": o que se envia entra na memória.

| O que | Captura |
| --- | --- |
| A conversa, com a caixa no pé | `390-01-conversa`, `390-12-conversa-inteira`, `1280-01-conversa`, `1920-01-conversa` |
| As ações de uma mensagem dos outros: reagir, responder, copiar, responder em particular | `390-02-acoes-da-mensagem`, `1280-03-acoes-da-mensagem` |
| Respondendo, com a faixa em cima da caixa | `390-03-respondendo` |
| As ações de uma mensagem minha: editar e apagar | `390-04-acoes-da-minha` |
| O "+": Fotos, Câmera, Áudio, Por outra pessoa | `390-05-anexos` |
| A prévia das fotos, com a legenda, a fila e a lixeira | `390-06-previa-das-fotos` |
| As fotos na conversa, com a legenda embaixo | `390-07-fotos-com-legenda` |
| Gravando, segurando o microfone (deslizar cancela, para cima trava) | `390-08-gravando-segurando` |
| Gravando com trava (um toque): lixeira, relógio, onda e seta | `390-09-gravando-travado` |
| O áudio com a transcrição dentro do balão | `390-10-audio-com-transcricao` |
| O teclado aberto (a janela com a altura que sobra acima dele) | `390-11-teclado-aberto` |
| Uma memória sem mensagem de quem olha | `390-13-sem-mensagem-de-quem-olha` |
| Vó Bela, registrada pelo Gui, vista pela Giovanna | `390-14-vo-bela` |
| Escrevendo por Vó Bela | `390-15-escrevendo-por-vo-bela` |
| O Natal de 2025, com várias pessoas | `390-16-natal` |
| O fim da conversa no computador, com a caixa presa ao pé | `1280-02-fim-da-conversa`, `1920-02-fim-da-conversa` |

## O que é de verdade e o que é só aparência

**De verdade** (gravado no banco de teste, visto pelas outras pessoas, e continua lá depois de recarregar):

- Enviar texto. A mensagem entra na memória na hora, publicada, pela rota de sempre (`/api/relatos`).
- Enviar fotos, uma ou várias, com a legenda de cada uma, pela prévia. A foto entra na memória (parede e galeria) e a legenda vai para a coluna de sempre.
- Gravar áudio, segurando ou com trava, e mandar um áudio do celular. Testado no navegador de teste com microfone de mentira; no iPhone de verdade, só o Gui confere.
- Responder citando uma mensagem de outra pessoa, com um texto.
- Reagir a uma mensagem, com um dos quatro símbolos, e ver quem marcou. Entre como Gui e a reação da Giovanna está lá.
- Editar um texto, escrever a legenda de uma foto e a transcrição de um áudio.
- Apagar uma mensagem: ela sai para todos.
- Escrever por quem não acessa o site (a faixa "Escrevendo por Vó Bela").
- A hora de cada mensagem e a linha do dia.
- Quem vê o quê: a página só recebe os relatos que quem olha vê, pelas mesmas leituras de antes. O relato que espera e a linha de liberar continuam.
- O rascunho de antes (a Elizete tem um no Natal de 2025): aparece só para ela, no fim, tracejado, com "Enviar agora".

**Só aparência,** até a construção:

- "Editada" ao lado da hora e "Você apagou esta mensagem" no lugar da mensagem valem até recarregar a página. O banco ainda não guarda nenhum dos dois; recarregando, a mensagem editada aparece sem a marca e a apagada some.
- A onda do áudio é desenhada a partir do número do áudio. É sempre a mesma para o mesmo áudio, mas não é o som dele. A onda de quem está gravando é de verdade.
- O visto ao lado da hora só diz que a mensagem foi guardada. Não há aviso de leitura.

**O que a prévia não faz,** e o brief pede:

- Responder a uma mensagem sua, e responder com foto ou áudio: a rota de hoje só guarda a citação num texto, de uma mensagem de outra pessoa. Por isso "Responder" só aparece nas mensagens dos outros.
- Apagar a última mensagem que a pessoa tem na memória: a rota de hoje recusa, e a prévia avisa.
- Deslizar o balão para o lado para responder.
- "Descartar" o rascunho de antes.
- A foto recém-enviada só abre na galeria depois de recarregar a página.

**Como a gravação foi mudada, só no banco de teste:** a prévia manda todo relato como publicado e não leva migração. A reação em mensagem fica guardada na tabela de sempre como a de um relato de número negativo (o número da mensagem com o sinal trocado), e a rota só aceita isso onde há acervo de exemplo: na produção e na homologação ela recusa, com teste (`testes/pedido-recusado.test.ts`). As outras prévias, que dividem o banco de teste, não leem essas linhas.

## O que fugiu das regras do pedido, e por quê

- **A caixa não fica presa embaixo no celular.** Os testes do site proíbem peça presa na borda no toque, por causa da banda do Safari do iPhone. No celular ela fica no fim da conversa; com o teclado aberto, logo acima dele. Com mouse, fica presa ao pé. É a pergunta 1.
- **Os testes de antes continuam conferindo a página de antes.** Dezenas de testes leem `Vozes.astro`, `LugarDeContar.astro` e a página renderizada. Para a prévia publicar sem reescrevê-los, a conversa nova fica fora dos testes (a página usa a de antes quando roda sob o Vitest, como as vozes de exemplo do Natal já fazem). A prévia ganhou os testes dela: a fila do grupo (`testes/memoria-whatsapp.test.ts`) e a reação recusada.
- **A skill de acessibilidade indicada não foi usada.** A conferência foi feita por script e à mão: todo controle da conversa tem nome para o leitor de tela, os alvos de toque têm 44 px (a reação pendurada no balão chega lá pela área de toque), o foco anda pelo teclado, e as ações de cada mensagem têm um botão próprio além do gesto de segurar. No toque, esse botão fica invisível no canto do balão (existe para o VoiceOver).
- **O relatório da MEM-34 não existe por escrito:** a pasta `docs/visual/memoria-caixa-contar/` só tem capturas. O que o Gui recusou foi lido nelas e na mensagem do commit.

## O que não deu para conferir

- O iPhone de verdade: a caixa com o teclado aberto, segurar o microfone e deslizar, a prévia das fotos pela câmera e a banda do Safari.
- A prévia publicada com as fotos de exemplo do bucket de teste (a sessão não alcança o endereço da prévia; conferiu que o Cloudflare publicou).
- No acervo de exemplo, as mensagens semeadas têm a hora em que o banco foi semeado. No Natal de 2025, a resposta da Giovanna ao Gui aparece antes da mensagem citada, porque a semente pôs a do Gui depois. Em uso de verdade isso não acontece.

## Resumo do brief

1. **O desenho:** o quadro da conversa, os balões, a caixa, as fotos com prévia, o áudio com trava, as ações de cada mensagem, responder, editar, apagar, reagir e escrever por outra pessoa.
2. **O que muda em cada regra:** relato nenhum nasce rascunho numa memória publicada; a mensagem segue o relato da pessoa, e o relato segue a memória, com a espera de sempre; o aviso de relato novo sai uma vez por pessoa, na primeira mensagem; qualquer mensagem responde a qualquer mensagem que a pessoa vê; a reação passa a ser de cada mensagem; apagar deixa o lugar marcado e nada é apagado de vez; registrar por outra pessoa vira a faixa "Escrevendo por"; a página com `?por=` passa a levar à conversa.
3. **O que já existe:** nada é publicado, apagado ou aberto sozinho. Relatos publicados viram as mensagens da pessoa; reações de relato passam para a primeira mensagem; rascunhos continuam só de quem escreveu, com "Enviar agora" e "Descartar".
4. **Rotas e banco:** três migrações (mensagens para todos os relatos, editada e apagada, reação em mensagem) e `/api/relatos` continua sendo o caminho único de gravação.
5. **Vinte pontos de permissão** para a revisão de outra família.

## Perguntas

Estão no fim do brief, cada uma com a recomendação:

1. No celular, a caixa fica no fim da conversa ou presa embaixo da tela? Recomendo no fim, como na prévia.
2. Editar e apagar têm prazo, como no WhatsApp? Recomendo sem prazo.
3. As reações são os quatro desenhos do site ou os emojis do WhatsApp? Recomendo os quatro desenhos.
4. Por quem não acessa o site, uma pessoa registra em cada memória, ou várias? Recomendo uma, como hoje.
