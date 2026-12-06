# Painel do Memórias

Situação, decisões que pesam agora, regras do chat e onde. Quem escreve é o chat do Memórias, no projeto "Gestão de projetos" do Claude. A fila, as sessões com a meta ou o prompt, as decisões abertas e o que só o Gui faz ficam no Linear (projeto "Memórias Bayara e Bracarense", time GUI; a Limpeza é a GUI-13, permanente). As regras comuns a todos os projetos moram em https://github.com/guilhermebayara/gestao. Histórico no `docs/historico/`.
Atualizado: 6/12, 19h, pelo chat 35 Memórias (painel trazido do projeto do Claude).

Prioridade: Urgente. Go-live: Natal, data fixa da família. Datas são do Gui; o chat orienta só a ordem.

## Situação

- **Produção** em fa6504b (rodada MEM-64, 6/12).
- **Homologa** em 16f808f, à frente da produção com a MEM-65 (topo do computador com só o monograma e o menu colado a ele), a MEM-66 (QA de UX, só documentos, `docs/ux/fluxos.md`) e a MEM-67 (ajustes do QA: carta, rótulo depois de publicar, recados e botão do capítulo, busca do capítulo, nome "Memórias" no ícone).
- **PR 231 (MEM-68, `tst-acessos-familia`)** com a linha "Acessos" em "Cuidar do acervo" (confere o segredo `ACESSOS`, sem e-mail nem uso à vista; a pendência aparece quando o segredo não lê, quando um id não existe e quando um e-mail se repete) e o cadastro de parente por quem não administra, pela regra dos envolvidos. Revisada no Codex (MEM-69, sem defeito de segurança; relatório em `docs/historico/qa/2026-12-06-revisao-mem68.md`) e corrigida. Espera o merge do Gui.
- **Próximo:** a MEM-70 (o teste intermitente "Gui, 1º/12: Quem pode ver…", em `testes/formularios-navegador.test.ts`, que falhou 3 em 6 na homologa) antes da rodada para a main, para ela não travar no passo do navegador. Depois, a rodada (MEM-65, MEM-67, MEM-68) e os documentos da Giovanna e do Magno.
- **Estudo de coesão da interface (Gui, 6/12):** no chat, depois destas entregas, partindo dos achados da MEM-66, com duas propostas numa linha nova do canvas. Entram D3 (a entrada da edição de pessoa no celular), D5 (as décadas no celular) e D7 (o nome da ação de contar). O pequeno entra antes do Natal; o resto, em janeiro. Direção nova fica fora.
- **Em espera:** os achados E1 a E19 da QA de UX (linha no "a construir"); a CPU da busca do capítulo com o acervo cheio (mesmas 32 consultas); `observability.traces` desligado no `wrangler.jsonc`.
- **Documentos da Giovanna e do Magno:** em dia com a rodada MEM-64. A próxima rodada para a main atualiza os três.
- Próximo número livre: MEM-71.

## Decisões que pesam agora

- **Leituras do dia 25 (Gui, 3/12):** o mínimo possível sem perder desempenho; os 3 milhões de `estimar-natal.mjs` são só o teto. Desempenho é a medida de pronto de `docs/briefs/desempenho.md`. Corte que tira função vem ao Gui como pergunta. A medição da MEM-59 na homologação foi dispensada (5/12): volta só se aparecer erro de CPU no Workers Observability.
- **Sem monitorar uso (Gui, 4/12):** nada mostra a administradores quando ou quanto alguém usa o acervo; "Já entraram" diz só se a pessoa já fez a conta.
- **Mesma coisa, mesmo lugar (Gui, 4/12)** e **tudo dentro do cartão (Gui, 4/12):** ver `docs/regras/explorar.md`.
- **Ícone na tela inicial (4/12):** o fundo creme vira uma placa clara nos modos Escuro, Transparente e Tingido do iPhone. Trocar o fundo é escolha de identidade do Gui, ainda não pedida.
- **Login do dia 25:** pronto desde 30/11. O segredo `ACESSOS` se confere na linha "Acessos" depois de cada edição.

## Regras do chat

- **Coordenador (Gui, 6/12):** o trabalho de Claude Code sai como meta curta na issue (o que entregar, o que não mexer, como conferir, "Closes GUI-n"), com a linha de ferramenta, modelo e esforço acima; o Gui cola no projeto "Memórias (coordenador)", que divide em threads. Revisão de outra família (permissão, dado pessoal) continua com prompt na issue, contra lista fechada. O chat confere o PR contra a meta.
- **Peso de cada achado (Gui, 5/12):** o chat separa os achados em ação imediata, trava o que vem depois e espera antes de escrever a correção, com o porquê em uma linha. Revisão nova depois de correção só quando a correção vai além dos itens apontados. Caso de borda que não corresponde ao uso não vira sessão nem pergunta: quase tudo fica aberto a todos, troca de acesso é raríssima e o uso alto é só no começo.
- **Menos vai e vem (Gui, 2/12):** decisões de desenho em rodada de perguntas antes da construção. **Conferência na medida do uso (Gui, 4/12):** nada de roteiros longos de conferência manual para o Gui.
- **Estudo conceitual no chat:** rodada de perguntas, depois propostas no canvas https://claude.ai/artifact/CMVNstJMjbDXYW9U9tGZCm (linhas A a D até 6/12); a construção recebe o link. O chat gera os quadros por script Python local e publica em modo patch; antes, lê o `canvas.json` atual.
- **Sessões em paralelo** que tocam `docs/historico/decisoes-depois-de-2026-11-17.md` escrevem em seções próprias; o chat testa a junção antes do segundo merge.
- **Rodada para a main:** commit só de documentos não ganha build nem marca do Cloudflare; vale a marca do Workers Builds posterior ao push, e o Gui abrindo a produção. O passo "Interações no navegador" da gestalt só roda em PR para a main: quando o arquivo mudou, o chat roda o teste localmente antes (clone, `npm ci`, Playwright 1.63.0, `astro dev`). A barra de ferramentas do Astro fica desligada na gestalt e no servidor local.
- **Prévias:** sem login, com o acervo de exemplo e outros nomes (a Elizete aparece como Estela); a guarda da produção recusa `?proposta=`; a linha "Acessos" diz "Sem conferir". Build de prévia que falha depois de uns 30 minutos é do lado da Cloudflare: "Retry build".
- **Documentos da Giovanna e do Magno:** a cada rodada para a main, o chat atualiza a cópia para comentários (https://docs.google.com/document/d/10RXmIjMROoJIr2e8ETq2uqakWZyutz5PyeOH1-e3I5Y/edit), a parte técnica (https://docs.google.com/document/d/1O4jHp10OP66RRHIcz8_nnXcADIhiwBUc0QJuCakfKcw/edit) e o documento principal (https://claude.ai/artifact/35pDU29F4JH1edsCYZTGAD). A cópia é grande demais para ler inteira pelo conector: o resultado vai para um arquivo e o chat acha os trechos por script.
- **Limites do chat:** o painel do Cloudflare só abre no Chrome do Gui; o comentário do chat no Linear foi recusado (texto de correção vai pelo Gui, colado na sessão); o chat não sobe imagem para o Linear.

## Onde

memorias.bayara.com.br · homologa.memorias.bayara.com.br · `docs/decisoes.md` (índice e fila) · `docs/regras/` · `docs/ux/fluxos.md` · `docs/briefs/desempenho.md` · `docs/visual.md` · `docs/historico/qa/` · Linear: https://linear.app/gui-bayara (projeto Memórias) · Regras comuns: https://github.com/guilhermebayara/gestao
