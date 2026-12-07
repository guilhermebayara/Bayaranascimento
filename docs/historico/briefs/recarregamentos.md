# O mínimo de recarregamentos no site todo

Situação: brief escrito em 7/12/2026 pelo coordenador, a partir da fila ("Decidido, a construir"), de `docs/regras/formularios.md` ("Sem recarregar") e do código de hoje. Construído em 7/12 na branch `tst-recarregamentos`; o resultado está em "Sem recarregar", em `docs/regras/formularios.md`, e a origem em `docs/historico/decisoes-depois-de-2026-11-17.md`, "Menos recarregamentos". Decisão do Gui de 7/12: construir antes do Natal tudo o que der, com a QA primeiro.

## O problema, em poucas linhas

O Gui pediu em 18/11 que tudo o que não leva a outra página aconteça no lugar, sem recarregar e sem perder a rolagem. O mecanismo existe: `src/lib/cliente/no-lugar.ts` envia o formulário marcado com `data-no-lugar`, a rota responde como sempre e o script troca só as regiões (`data-regiao`). Sem script, ou se o pedido falhar, o formulário comum recarrega. Hoje 8 dos 38 arquivos com `<form>` têm a marca. O resto recarrega, uns de propósito e uns por falta de revisão.

## O que já está decidido

- O mesmo `no-lugar.ts` e o formulário comum como reserva. Nenhum mecanismo novo.
- Recarregam de propósito, e a decisão não se reabre aqui (`regras/formularios.md`): os formulários de trabalho (editar pessoa e laços, capítulo, carta, tipos, famílias), porque salvar muda a página inteira e leva a outro lugar; a lixeira e o histórico (restaurar leva ao item restaurado); o espelho; os ajustes raros da administração; os filtros de Pessoas, que esperam o movimento que mostra o que mudou, como no Explorar; e "Voltar à primeira visita".
- Já no lugar: reagir, a proximidade dos laços, responder ao pedido de liberar relato, "Liberar", "Entrar em Quem estava", "Como você chama", "Mostrar datas", as sugestões de correção, "Não são a mesma pessoa", a conversa da memória, o Explorar e o círculo. A nova memória e a janela do relato gravam a cada passo.
- Regra de leitura do pedido: "não leva a outra página" quer dizer que, depois de gravar, a pessoa continua onde estava.

## O que a sessão faz

1. **Fazer o inventário antes de mexer.** Para cada `<form>` e cada `fetch` que hoje termina em recarga, anotar numa tabela em `docs/ux/` (ou na descrição do PR): a tela, quem usa (a família ou só quem administra), onde a pessoa para depois de gravar e a decisão (já no lugar, passa para o lugar, recarrega de propósito). O inventário parte dos arquivos com formulário sem `data-no-lugar` e a sessão confere cada um no código, porque a lista deste brief é uma pista e não uma prova.
2. **Candidatos prováveis**, a confirmar no inventário: a busca (`CaixaDeBusca.astro`), os formulários da página da memória que ainda recarregam (`historico`, `sugerir`, `fotos`, `recado`), os de `index.astro` e `circulo.astro` fora os já marcados, `pessoas/[id]/historico.astro` e `memorias/[id]/historico.astro` quando o restaurar não leva a outro item, e os ajustes que ficam na mesma página (`admin/familias.astro`, `admin/tipos.astro`, `admin/duplicados/juntar.astro` quando não leva a outra tela). A lista de "recarregam de propósito" vale sobre esta.
3. **Passar para o lugar** o que o inventário aprovar, com `data-no-lugar` e as regiões que mudam. Em cada um valem as regras que já existem: recado no próprio formulário ou, se a região sumiu, na faixa de `data-recados`; o foco vai para a região que mudou, ou para o recado ou o título quando ela some; o leitor de tela ouve o recado uma vez; o formulário é ligado uma vez só.
4. **Sem script, ou com pedido que falha:** o formulário comum recarrega, como hoje. Cada passagem para o lugar mantém essa reserva.
5. **Atualizar a lista "No lugar / Não recarregam / Continuam recarregando"** em `regras/formularios.md` com o resultado, e o que foi aprovado como "de propósito" com o motivo em uma linha.

## O que não muda

- Nenhuma rota perde a conferência de permissão que tem hoje. Passar para o lugar só muda como a resposta chega.
- O desenho das telas. Se uma troca no lugar pedir um estado novo (por exemplo "Salvando…"), usa a peça de estado que já existe (`estado.ts`, `enviando.ts`).
- A árvore.

## Conferência de pronto

- Toda rota que grava e passou para o lugar mantém o caso em `testes/pedido-recusado.test.ts` (CLAUDE.md: pedido recusado, com a impressão do banco antes e depois igual).
- Um teste em `testes/no-lugar.test.ts` (ou no de navegador, como `revisao-z2-navegador.test.ts`) por formulário passado: troca a região, mantém a rolagem, mostra o recado e cai no formulário comum sem script.
- Conferido em 390 e 1280 px, por teclado e com movimento reduzido.
- A lista de `regras/formularios.md` bate com o código: nenhum formulário fora dela.

## Perguntas ao Gui

1. **Quais telas entram. Decidido (Gui, 7/12): só as que a família usa no dia a dia.** As telas da administração (famílias, tipos, duplicados, exclusões) ficam como estão, porque só o Gui e o Magno as usam e recarregar ali não custa nada.
2. **A busca.** Hoje ela leva a uma página de resultados. Se o resultado aparecesse no lugar, o voltar do navegador e o endereço do resultado precisariam continuar servindo. Recomendação: deixar a busca fora desta rodada e tratar com o Explorar leve, quando a sessão D2 do `docs/briefs/desempenho.md` for construída.

## Peso e revisão

- Interface e construção: Opus, esforço médio.
- Mexe em rotas que gravam, mas não muda quem vê o quê. Revisão de outra família só se o inventário achar uma rota em que a troca no lugar altere a conferência de permissão; nesse caso a sessão para e avisa o coordenador.
- Ordem: depois da QA, junto com o que a QA achar para as mesmas telas, para não mexer duas vezes no mesmo formulário.
