# Revisão: o histórico de mover foto

Codex · GPT-6.2 Sol · High · revisão de permissão contra lista fechada, rodada curta.

Prompt para colar no Codex (ou no Antigravity com um modelo que não seja Claude). A revisão lê o código da branch `tst-historico-mover-foto` do repositório `guilhermebayara/Bayaranascimento` e comenta no PR dessa branch para a `homologa`. Não faz push, merge nem mudança em código.

---

Você revisa uma correção pequena no site de memórias de uma família (Astro, Cloudflare D1, TypeScript). Leia `CLAUDE.md`, `docs/regras/lixeira.md` (o item "Foto movida para outra memória") e a linha "Mover foto para outra memória" da tabela de `docs/regras/permissoes.md` antes do código.

**O contexto.** "Mover para outra memória" leva uma foto de uma memória para outra (`moverFoto`, em `src/lib/servidor/repositorio.ts`, chamado por `src/pages/api/mover-foto.ts`). Antes desta correção, o histórico das duas memórias dizia "Esta memória nunca foi alterada". Agora o mesmo lote grava uma linha `versoes` do tipo `foto-movida` em cada memória (`item_id` é a memória, `dados` traz a foto, a origem e o destino, `autor` é quem moveu). A página `src/pages/memorias/[id]/historico.astro` mostra a linha, montada por `src/lib/fotos-movidas.ts`. A regra: a outra memória aparece pelo título, com link, só para quem a vê hoje (`obterMemoria`); para os outros, "outra memória". A foto e a legenda não aparecem na linha.

**Responda só a estes pontos, um por um, com "certo" ou "defeito", o porquê em poucas linhas e o arquivo e a linha.**

1. Existe alguém que abre o histórico de uma das memórias e lê o título, o id ou o endereço da outra sem vê-la hoje? Pense na memória restrita a famílias, no rascunho, na lixeira, em quem saiu de "Quem estava" depois do movimento e na memória apagada de vez. Veja também o HTML da página (atributos, `href`, texto escondido) e a `aba` do título.
2. O `INSERT` em `versoes` grava as duas linhas só quando este pedido levou a foto? Confira os pedidos repetidos com a mesma leitura, a corrida com "Tirar foto" e com outro "Mover" e o lote recusado por versão, lixeira ou rascunho, que não podem deixar linha nenhuma.
3. Uma versão `foto-movida` pode ser usada por outra rota que lê `versoes` pelo id ou pelo tipo, como "Restaurar esta versão" da memória (`src/pages/api/lixeira.ts`) ou o histórico da pessoa (`src/pages/api/historico-pessoa.ts`, `obterVersao`), para restaurar ou mostrar algo que não devia?
4. A cópia do acervo e o espelho da homologação tratam a linha nova como as outras de `versoes` (o espelho apaga `versoes`; `src/lib/espelho.ts`)? Algum caminho leva o título de uma memória da produção para a homologação por ela?
5. Os testes (`testes/mover-foto.test.ts`, o bloco "o histórico das duas memórias", e o bloco "/api/mover-foto" de `testes/pedido-recusado.test.ts`) provam os pontos 1 e 2? Diga qual caso falta e que viraria teste.

Fora da lista: não proponha mudança de regra de quem vê, de interface ou de texto. Se achar algo grave fora destes pontos, diga numa linha no fim, marcado "fora da lista".

Escreva em português, sem travessão. Termine o comentário no PR com:

```
---
_Revisão de outra família (Codex), pedida pelo coordenador do Memórias_
```
