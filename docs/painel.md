# Painel do Memórias

Situação, o que espera o Gui, decisões que pesam agora e as regras de trabalho do coordenador. Quem escreve é o coordenador do Memórias (projeto do Claude Code com este repositório e o gestao), a cada merge ou decisão, abaixo de uns 8 KB e sem histórico. A fila mora em `docs/decisoes.md` ("Decidido, a construir" e "Em aberto"). As regras comuns a todos os projetos moram em https://github.com/guilhermebayara/gestao (`painel-gestao.md`). Histórico no `docs/historico/` e no git deste arquivo.
Atualizado: 7/12, pelo coordenador (estado depois dos PRs 238 a 245, com a rodada para a `main` pronta).

Prioridade: Urgente. Go-live: Natal, data fixa da família. Datas são do Gui; o coordenador orienta só a ordem.

## Situação

- **Produção (`main`)** em 6f8d0d8, publicada em 7/12 às 8h07 (Brasília), com a MEM-71 e a MEM-72.
- **Homologa** em c1908f1, com os PRs 238 a 245 incorporados e sem migração: MEM-73 (testes intermitentes firmados e a página da pessoa com mais de 100 relatos sem erro 500), a etiqueta fora da chave `nucleos:` do relato (PR 241, revisada pelo Codex), as marcas de provisório decididas (PR 242), o histórico da pessoa que restaura no lugar (PR 243), a QA do Natal (PR 244) e a foto que amplia no lugar (PR 245). A rodada para a `main` está pronta no PR 247 (build com 3192 testes, interações no navegador 6 de 6 local, gestalt) e espera o sim do Gui.
- Branches: `tst-provisorios` (PR 242, já juntado) pode ser apagada; `tst-ci-navegador` tem o PR 246 aberto para a `homologa`.
- **Estudo de coesão da interface:** continua no projeto de chats, partindo dos achados da MEM-66. O coordenador recebe o link do artefato escolhido e a decisão, e só então constrói. D3, D5 e D7 já vieram (MEM-72, na produção); o resto fica para janeiro, e direção nova fica fora.
- **Em espera** (linhas no "a construir"): os achados E1 a E19 da QA de UX; a CPU da busca do capítulo com o acervo cheio; `observability.traces` desligado no `wrangler.jsonc`.
- **Documentos da Giovanna e do Magno:** em dia com as duas rodadas de 7/12 (MEM-71 e MEM-72) nos três. A rodada dos PRs 238 a 245 entra neles depois do push.
- Próximo número livre: MEM-74.

## Espera pelo Gui

- O sim da rodada dos PRs 238 a 245 para a `main` (PR 247).
- Limpeza (o que era a GUI-13 do Linear): apagar o documento "painel-memorias.md" do projeto do Claude; no Mac, conferir e descartar as mudanças não salvas da pasta do repo em `tst-capitulos-cpu` (MEM-59, já juntada; não conferido daqui); arquivar as sessões antigas do Claude Code e do Codex.
- O merge do PR 246 (testes de navegador no GitHub).

## Decisões que pesam agora

- **Leituras do dia 25 (Gui, 3/12):** o mínimo possível sem perder desempenho; os 3 milhões de `estimar-natal.mjs` são só o teto. Desempenho é a medida de pronto de `docs/briefs/desempenho.md`. Corte que tira função vem ao Gui como pergunta. A medição da MEM-59 na homologação foi dispensada (5/12): volta só se aparecer erro de CPU no Workers Observability.
- **Sem monitorar uso (Gui, 4/12):** nada mostra a administradores quando ou quanto alguém usa o acervo; "Já entraram" diz só se a pessoa já fez a conta.
- **Mesma coisa, mesmo lugar (Gui, 4/12)** e **tudo dentro do cartão (Gui, 4/12):** ver `docs/regras/explorar.md`.
- **Ícone na tela inicial (Gui, 7/12):** o fundo creme fica como está, mesmo virando uma placa clara nos modos Escuro, Transparente e Tingido do iPhone.
- **Sem congelamento antes do Natal (Gui, 7/12):** entra tudo que der, na ordem: a QA primeiro, depois "menos recarregamentos" e a revisão visual.
- **`nucleos:` (Gui, 7/12):** corrigido no PR 241, com a revisão de outra família.
- **Marcas de provisório (Gui, 7/12):** decididas, todas mantidas como estão (PR 242).
- **Login do dia 25:** pronto desde 30/11. O segredo `ACESSOS` se confere na linha "Acessos" depois de cada edição.

## Regras de trabalho

- **Peso de cada achado (Gui, 5/12):** o coordenador separa os achados em ação imediata, trava o que vem depois e espera antes de escrever a correção, com o porquê em uma linha (regra no `CLAUDE.md`). Caso de borda que não corresponde ao uso não vira thread nem pergunta: quase tudo fica aberto a todos, troca de acesso é raríssima e o uso alto é só no começo.
- **Revisão de outra família** onde o erro é caro e não aparece na tela (permissão, dado pessoal, importação): o coordenador escreve o prompt em `docs/revisoes/<assunto>.md`, com lista fechada; o Gui cola no Codex e a revisão comenta no PR.
- **Menos vai e vem (Gui, 2/12):** decisões de desenho em rodada de perguntas antes da construção. **Conferência na medida do uso (Gui, 4/12):** nada de roteiros longos de conferência manual para o Gui.
- **Conceito vem dos chats:** o canvas das propostas é https://claude.ai/artifact/CMVNstJMjbDXYW9U9tGZCm (linhas A a E); a construção recebe o link do quadro escolhido. Se faltar conceito para interface nova, o coordenador pede ao Gui antes de construir.
- **Threads em paralelo** que tocam `docs/historico/decisoes-depois-de-2026-11-17.md` escrevem em seções próprias; antes do segundo merge, o coordenador testa a junção.
- **Rodada para a main:** commit só de documentos não ganha build nem marca do Cloudflare; vale a marca do Workers Builds posterior ao push, e o Gui abrindo a produção. O passo "Interações no navegador" da gestalt só roda em PR para a main: quando o arquivo ou o `src` mudou, a thread roda o teste localmente antes (`npm ci`, Playwright 1.63.0, `astro dev`). A barra de ferramentas do Astro fica desligada na gestalt e no servidor local.
- **Prévias:** sem login, com o acervo de exemplo e outros nomes (a Elizete aparece como Estela); a guarda da produção recusa `?proposta=`; a linha "Acessos" diz "Sem conferir". Build de prévia que falha depois de uns 30 minutos é do lado da Cloudflare: "Retry build".
- **Documentos da Giovanna e do Magno:** a cada rodada para a main, o coordenador atualiza a cópia para comentários (https://docs.google.com/document/d/10RXmIjMROoJIr2e8ETq2uqakWZyutz5PyeOH1-e3I5Y/edit), a parte técnica (https://docs.google.com/document/d/1O4jHp10OP66RRHIcz8_nnXcADIhiwBUc0QJuCakfKcw/edit) e o documento principal (https://claude.ai/artifact/35pDU29F4JH1edsCYZTGAD). A cópia é grande demais para ler inteira pelo conector: o resultado vai para um arquivo e os trechos se acham por script.
- **Limite conhecido:** o painel do Cloudflare só abre no Chrome do Gui.

## Onde

memorias.bayara.com.br · homologa.memorias.bayara.com.br · `docs/decisoes.md` (índice e fila) · `docs/regras/` · `docs/ux/fluxos.md` · `docs/briefs/desempenho.md` · `docs/visual.md` · `docs/historico/qa/` · Regras comuns: https://github.com/guilhermebayara/gestao · Linear (só leitura, em teste desde 7/12): https://linear.app/gui-bayara
