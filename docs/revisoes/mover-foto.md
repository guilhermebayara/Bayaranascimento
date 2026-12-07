# Revisão: mover uma foto para outra memória

Codex · GPT-6.2 Sol · High · revisão de permissão contra lista fechada, primeira rodada.

Prompt para colar no Codex (ou no Antigravity com um modelo que não seja Claude). A revisão lê o código da branch `tst-mover-foto` do repositório `guilhermebayara/Bayaranascimento` e comenta no PR dessa branch para a `homologa`. Não faz push, merge nem mudança em código.

---

Você revisa uma ação nova no site de memórias de uma família (Astro, Cloudflare D1, TypeScript). Leia `CLAUDE.md`, `docs/regras/permissoes.md` (a tabela "Quem pode o quê", as linhas "Corrigir a ficha da memória", "Remover foto" e "Mover foto para outra memória") e `docs/regras/formularios.md` (o item "As fotos em fila") antes do código.

**O contexto.** Cada foto de memória é uma linha da tabela `fotos`, com `memoria_id`, `ordem`, `principal` (a foto da linha do tempo), `legenda`, `enviada_por`, `relato_id` (a foto que veio com um relato da conversa) e `removida_em` (lixeira). Quem vê a foto é quem vê a memória (e, na foto de relato, quem vê o relato). Corrigir a memória tem dois alcances (`alcanceDaCorrecao`, em `src/lib/servidor/permissoes.ts`): `tudo`, para quem criou e quem está nela, e `dados`, para o administrador que só corrige data, lugar, tipo, quem estava, capítulos e temas, sem tocar nas fotos.

**A ação nova.** Em "Editar memória", cada foto ganha "Mover para outra memória", que leva a `src/pages/memorias/[id]/mover-foto.astro` e envia para `POST /api/mover-foto`. A foto vai com a legenda para o fim da memória escolhida. A regra está em `podeMoverFoto` (`permissoes.ts`): quem pede precisa de `tudo` nas duas memórias, as duas publicadas e diferentes, precisa poder tirar a foto (`podeRemoverFoto`: quem enviou ou administrador), e a foto não pode ter `relato_id`. O lote está em `moverFoto` (`src/lib/servidor/repositorio.ts`).

**Responda só a estes pontos, um por um, com "certo" ou "defeito", o porquê em poucas linhas e o arquivo e a linha.**

1. Existe pedido, forjado ou não, em que alguém move uma foto de uma memória onde não tem `tudo`, ou para uma memória onde não tem `tudo`? Confira o administrador que só corrige os dados de uma das duas, quem não vê a origem ou o destino, o rascunho, a memória na lixeira e o destino igual à origem. Veja também a página `mover-foto.astro`, que lista os destinos.
2. A foto de relato (`relato_id` preenchido) pode sair da memória por este caminho? E a foto já na lixeira, ou a que outra pessoa tirou entre a leitura e o lote (`removida_em`)? O `UPDATE` de `moverFoto` exige `memoria_id` igual à origem, `removida_em IS NULL` e `relato_id IS NULL`: isso basta com dois pedidos ao mesmo tempo (mover duas vezes, mover e "Tirar foto", mover para dois destinos)?
3. A permissão é lida em `obterMemoria` antes do lote, e o lote não confere de novo. Se, entre a leitura e o lote, a pessoa sai de "Quem estava" de uma das memórias, ou uma delas vai para a lixeira ou volta a rascunho, a foto ainda pode ser movida? Diga se a janela existe e se ela grava algo que a pessoa não poderia gravar no fim, sem propor uma regra nova.
4. Depois do lote, cada memória fica com exatamente uma foto `principal` quando tem fotos, e nenhuma quando não tem (`comandoDaPrincipal`)? A `ordem` no destino fica sem repetir? As versões das duas memórias sobem só quando a foto mudou de lugar, para que uma edição aberta em outra aba seja recusada como "a memória mudou" e não grave a lista de fotos antiga por cima? Confira a gravação de "Editar memória" (`atualizarMemoria`) com a página aberta antes do movimento, nas duas memórias.
5. A foto passa a ser vista por quem vê o destino. Algum caminho deixa a foto, a legenda ou o arquivo visível para quem não vê o destino, ou ainda visível pela origem depois de mover? Pense na busca (`busca_textos` e os gatilhos sobre `fotos`), nas cópias do arquivo em R2, no histórico da origem e no texto que a tela "Mover foto" mostra sobre quem passa a ver.
6. Os testes provam o caso? `testes/mover-foto.test.ts` e o bloco "/api/mover-foto" em `testes/pedido-recusado.test.ts` cobrem os pontos 1 a 4? Diga qual caso falta e que viraria teste.

Fora da lista: não proponha mudança de regra de quem vê, de interface ou de texto. Se achar algo grave fora destes pontos, diga numa linha no fim, marcado "fora da lista".

Escreva em português, sem travessão. Termine o comentário no PR com:

```
---
_Revisão de outra família (Codex), pedida pelo coordenador do Memórias_
```
