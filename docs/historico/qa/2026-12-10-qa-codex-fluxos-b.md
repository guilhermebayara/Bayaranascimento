# QA da 1.0.2, fluxos 5 a 7 e conversa

Rodada local de 9/12/2026. Branch `qa-2026-12-10-fluxos-b`, criada de `origin/homologa` em `8a95ef8`. Usei uma cópia isolada no ambiente Cloud Linux, pois os metadados Git da pasta inicial estavam disponíveis para leitura. O servidor Astro rodou na porta 4332, com banco novo, a barra de desenvolvimento desligada e 36 de 36 arquivos no bucket local.

## 1. O que foi conferido

`npm ci` terminou. `npm test` passou com 3.277 testes e 88 pulados na execução padrão. `npm run build` passou com a guarda da produção e a suíte. A contagem de partida do TypeScript 7.0.2 foi de 365 erros com `tsc --noEmit`. As passagens abaixo foram feitas com Playwright e Chromium 156, em janelas de 390 × 844, 1280 × 900 e 1920 × 1080 px. A janela de 390 px emulou toque.

| Fluxo | Resultado | O que vi |
| --- | --- | --- |
| 5. A chegada no Natal | **Certo no acervo local.** | Escrevi e salvei a carta com o Gui. Nas 12 passagens, a carta mostrou a saudação da pessoa, as assinaturas e três polaroids. A 390 px, medi 32 px de vão entre “Abrir o acervo” e “Ver na TV”. “Voltar à primeira visita” e “Abrir o acervo” conservaram 25/12. Na segunda visita veio o Início, com “Na TV da sala” antes dos demais blocos e a carta acessível pelo link. O cartão apareceu em 24 e 26/12 e ficou ausente em 23 e 27/12. |
| 6. Formulário de memória nova | **Defeito.** | Elizete e Gui passaram pelas sete etapas nas três larguras. Marcaram a Vó Vivica, cadastraram uma pessoa de exemplo, enviaram foto com legenda, escreveram relato e marcaram Natais e um tema. Usei ano sem mês ou dia com Elizete e mês sem dia com Gui. O banco confirmou as seis fotos com legenda, as datas parciais e as escolhas de público. A família Bayara entrou como etiqueta com Elizete e como público restrito com Gui. A escolha restrita persistiu ao reabrir. As seis publicações apareceram na ficha, no Explorar, na linha do tempo da Vó Vivica e em Natais. O rótulo da confirmação passou a “Nova memória”. Voltar uma etapa conservou o lugar e outro perfil recebeu 404 ao tentar abrir o rascunho. Descartei outro rascunho pela retomada e confirmei a saída da conta e a entrada na lixeira. A recarga e a retomada voltaram à etapa 1. A abertura também deslocou o rodapé. |
| 7. Cuidar do acervo | **Defeito.** | Gui abriu pelo cartão Você e pelo sino, seguiu os números e conferiu o estado “Tudo em dia”. Dois cadastros de exemplo com o mesmo nome geraram uma pendência que abriu a página de duplicados nas três larguras. “Já entraram” listou os quatro perfis que constavam em `acessos`, sem data ou contagem por pessoa. Esc fechou e devolveu o foco ao número. A prévia da carta abriu em outra aba com o texto antes de salvar. Gravei e conferi de novo a carta, os sobrenomes e os centros da árvore nas três larguras. Elizete ficou sem o atalho na conta e recebeu 404 por endereço direto nas cinco páginas verificadas, incluindo a prévia. A barra cobriu parte do campo da carta em 390 px e os recados pós-gravação ficaram no alto das páginas. |
| 8. Conversa | **Certo.** | Em “O Chico chega”, Elizete e Gui enviaram texto e foto com legenda nas três larguras. Editei a própria mensagem, conferi “Editada”, troquei Coração por Riso e retirei a reação. Usei “Escrevendo por” e conferi o nome e a atribuição na visão de outra pessoa. “Apagar para todos” deixou o recado apropriado em cada perfil e retirou o texto. Reabri para conferir as gravações. O microfone falso do Chromium gravou e enviou áudio que abriu no outro perfil. |

A barra mostrou “Voltar” à esquerda e a ação cheia à direita. “Continuar” tinha seta nas etapas intermediárias, e “Publicar memória” vinha sem seta na última. A secundária em contorno estava na carta. As barras e as linhas de estado ficaram dentro da janela nos pontos medidos. As exceções observadas estão abaixo.

### Teclado, a 1280 px

Os números são Tabs a partir do foco que a ação anterior deixou. Digitei nos campos, usei setas nas escolhas e Esc nos cartões. O foco foi conferido por `:focus-visible` e pelo estilo aplicado no controle ou em seu rótulo.

| Fluxo | Passagem |
| --- | --- |
| 5. Carta, Elizete | 11 até “Abrir o acervo”, com o anel visível, e Enter até o Início. |
| 6. Memória, Elizete | Título 12, tipo 1 e seta, primeiro “Continuar” 3. Década 6, ano 14, lugar 19, segundo “Continuar” 2. Busca 1, volta à busca 28 depois de marcar Vó Vivica, cadastro 1, tratamento 1 e seta, terceiro “Continuar” 4. Escolher fotos 1, legenda 1, quarto “Continuar” 4. Relato 2, quinto “Continuar” 4. Natais 2, temas 3, sexto “Continuar” 2. Publicar 14, “Ver a memória” 1. |
| 7. Administração, Giovanna | Você 10, Cuidar do acervo 2, Pede sua atenção 11, Banco 30, Cópia mensal 20, Acessos 21, Já entraram 23. Ao abrir “Já entraram”, o foco foi ao primeiro nome e Esc o devolveu ao número. Carta 4, texto 12, prévia 4, salvar 1, voltar 15. Famílias 17, campo 12, salvar 4, voltar 15. Árvore 18, campo 12, salvar 5, voltar ao padrão 18, voltar 16. |
| 8. Conversa, Elizete em “Natal de 2025” | Contar 11, seta da mensagem 63, Editar 6. Anexar 64, escolher foto e editar a legenda com o foco da abertura, enviar foto 1. Voltar às ações 64 para reagir, 1 para trocar de reação, 45 para reabrir após a recarga e 1 para retirar. Anexar 48, “Por outra pessoa” 3, fechar a faixa 68. Ações da mensagem 63, Apagar 8, confirmação 1. Microfone 50. Onde a abertura levou o foco ao próprio controle, a ação seguiu sem Tab adicional. |

### Movimento reduzido

Repeti a chegada e o formulário de memória com Gui, a Administração com Lucas Magno e a conversa com Gui. Os eventos `animationstart` e `transitionrun` e as animações do documento ficaram vazios nas telas e ações medidas. Com a preferência normal, o navegador registrou transições de botão, de foto e de cartão. A animação ligada à rolagem da faixa de décadas do Explorar é a exceção do gabarito.

## 2. O que foi corrigido

O trabalho desta branch é o relatório e as capturas da rodada.

## 3. O que foi encontrado

### 6.1. Recarregar ou retomar volta à primeira etapa

Elizete, 390 px, em [Nova memória](http://localhost:4332/nova). Preencha título e tipo, continue, marque 1975 e informe um lugar. Na etapa 3, recarregue. A tela volta a “O que aconteceu”, embora a frase e o campo de lugar conservem o dado. O mesmo ocorreu ao retomar por “Sua conta” em outra sessão do navegador, em 1280 px, e com Gui. O roteiro desta rodada pede voltar ao mesmo ponto. A regra de gravação conserva os dados a cada passo, o que funcionou. [Regra de gravação, linha 26](../../regras/formularios.md#L26) · [Antes da recarga](capturas-2026-12-10-fluxos-b/6-etapa-3-antes-da-recarga-390.png) · [Após recarregar](capturas-2026-12-10-fluxos-b/6-recarga-retorna-etapa-1-390.png) · [Retomada em 1280 px](capturas-2026-12-10-fluxos-b/6-rascunho-conta-retorna-etapa-1-1280.png)

### 6.2. O rodapé salta quando a memória nova termina de abrir

Elizete, 390, 1280 e 1920 px, em [Nova memória](http://localhost:4332/nova). Abra a página em contexto novo e espere o formulário aparecer. A 390 px, o rodapé começa a cerca de 684 px do alto e sai da janela quando a primeira etapa entra. O rótulo de abertura também muda de posição, de 136 para 152 px na medição a 390 px. O observador registrou o deslocamento na abertura normal, antes de qualquer ação. As duas capturas de 390 px usam uma pausa no carregamento do script para mostrar a troca. A rodada pede que nada salte no fim do carregamento. [Regra “Nada salta”, linha 9](../../regras/telas.md#L9) · [Antes do formulário](capturas-2026-12-10-fluxos-b/6-abertura-antes-do-formulario-390.png) · [Com o formulário](capturas-2026-12-10-fluxos-b/6-abertura-com-formulario-390.png)

### 7.1. A barra cobre parte do campo de texto da carta em foco

Gui, 390 px, em [Carta de Natal](http://localhost:4332/admin/carta). Abra a página, toque na parte visível de “Texto da carta” e digite até o fim. O campo permanece com foco e parte de sua área fica sob a barra. Na captura, o campo termina a 737 px e a barra começa a 650 px. A rolagem manual permite trazer o resto do campo para cima. A regra pede que o campo em foco nunca fique atrás da barra. [Regra da barra, linha 38](../../regras/formularios.md#L38) · [Campo em foco](capturas-2026-12-10-fluxos-b/7-carta-campo-em-foco-390.png)

### 7.2. A linha fixa volta ao repouso logo depois de salvar

Gui, 390, 1280 e 1920 px, em [Carta de Natal](http://localhost:4332/admin/carta), [Famílias](http://localhost:4332/admin/familias) e [Centros da árvore](http://localhost:4332/admin/arvore). Mude um campo e salve. As gravações deram certo e os recados apareceram no alto. A linha fixa voltou a “Nada mudou ainda · vale quando tocar em …”. Ao descer, o recado de sucesso sai da janela e só sobra a linha de repouso. A regra põe o retorno do estado junto aos botões e a rodada pede que a linha sempre visível diga o resultado depois de gravar. O recarregamento em si é previsto para essas telas. [Linha de estado, linha 27](../../regras/formularios.md#L27) · [Recarregamento previsto, linha 101](../../regras/formularios.md#L101) · [Recado após salvar](capturas-2026-12-10-fluxos-b/7-carta-recado-no-alto-390.png) · [Linha fixa no fim da página](capturas-2026-12-10-fluxos-b/7-carta-recado-fora-da-barra-390.png)

| Achado | Peso sugerido | Por quê |
| --- | --- | --- |
| 6.1. Retomada reinicia a etapa | Trava o que vem depois | Obriga a refazer o caminho num uso esperado, com os dados preservados. |
| 6.2. Salto na abertura | Espera | O salto é visível na chegada, antes da interação, e não impede preencher nem gravar. |
| 7.1. Campo em foco atrás da barra | Trava o que vem depois | A carta é editada no celular e exige rolar para ver o campo inteiro. |
| 7.2. Confirmação fora da linha fixa | Trava o que vem depois | O sucesso aparece no alto, mas a linha que acompanha a pessoa volta ao recado de antes de gravar. |

Para a conferência permanente dos defeitos, o teste de navegador pode verificar a etapa ativa antes e depois da recarga, a posição do rodapé na abertura em duas fases, a área do campo em foco em relação à barra e o texto da linha fixa após salvar.

### Para o Gui decidir

Nenhum ponto adicional de aparência.

## 4. O que não deu para conferir e por quê

- **Safari do iPhone:** a emulação do Chromium não reproduz o teclado do aparelho nem a faixa do Safari atrás de elementos fixos. No aparelho, conferir a carta e o atalho “Memórias”, a barra com o teclado aberto e os gestos de gravação da conversa. O áudio local foi validado com microfone simulado.
- **Homologação e produção:** a rodada usou só o acervo de exemplo local. Na homologação, cabe ao Gui conferir os perfis reais, a carta salva, a configuração de “Acessos” e “Já entraram”. Na produção, cabe ao Gui ensaiar o primeiro login pelo Cloudflare Access, a entrada na carta e a instalação do atalho usadas na festa.

## O quê | Onde ver

| O quê | Onde ver |
| --- | --- |
| Carta e Início no Natal | [Ver como Elizete](http://localhost:4332/como/elizete) → [Início em 25/12](http://localhost:4332/?hoje=2026-12-25) → “Voltar Elizete à primeira visita”, no fim → “Abrir o acervo”. A segunda visita também dá acesso à [carta salva](http://localhost:4332/carta). |
| Criar, retomar e descartar memória | [Nova memória](http://localhost:4332/nova) → avance até “Quem estava?” → recarregue ou abra o rascunho por [Sua conta](http://localhost:4332/conta#rascunhos). “Descartar este rascunho” fica depois do resumo na última etapa do rascunho reaberto. |
| Memória publicada na rodada | [Memória de exemplo da rodada](http://localhost:4332/memorias/6kg336ug) → procure o título no [Explorar](http://localhost:4332/explorar), na [linha do tempo da Vó Vivica](http://localhost:4332/pessoas/vo-vivica?ver=linha) e em [Natais](http://localhost:4332/capitulos/natais). O endereço da memória criada depende do banco local da rodada. |
| Cuidar do acervo e a carta em 390 px | [Ver como Gui](http://localhost:4332/como/gui) → [Cuidar do acervo](http://localhost:4332/admin) → [Carta de Natal](http://localhost:4332/admin/carta), [Famílias](http://localhost:4332/admin/familias) ou [Centros da árvore](http://localhost:4332/admin/arvore). |
| Conversa | [O Chico chega](http://localhost:4332/memorias/2023-chico-chega#contar) para o caminho principal e [Natal de 2025](http://localhost:4332/memorias/2025-natal#contar) para o percurso só com teclado. |
