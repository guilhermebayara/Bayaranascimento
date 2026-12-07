# Revisão: a etiqueta fora da chave do público do relato

Prompt para colar no Codex (ou no Antigravity com um modelo que não seja Claude). A revisão lê o código da branch `tst-nucleos` do repositório `guilhermebayara/Bayaranascimento` e comenta no PR dessa branch para a `homologa`. Não faz push, merge nem mudança em código.

---

Você revisa uma correção de permissão no site de memórias de uma família (Astro, Cloudflare D1, TypeScript). Leia `CLAUDE.md`, `docs/regras/ampliar.md` (o item "O relato que nasce depois de a memória abrir espera"), `docs/regras/formularios.md` (o item "Famílias da memória") e `docs/regras/permissoes.md` antes do código.

**O contexto.** Uma memória é aberta a todos ou restrita a famílias (núcleos). Numa restrita, as famílias da memória (`memoria.nucleos`, tabela `memoria_nucleos`) são quem vê. Numa aberta, as mesmas famílias são só uma etiqueta para o filtro do Explorar, e qualquer família do acervo pode ser marcada nela. A rota `POST /api/relatos` recebe o campo `publico`, a chave do público que a página mostrava (`chaveDoPublico`: `todos` ou `nucleos:` e as famílias em ordem). O relato que nasce com um público menor que o da memória fica só para esse público e espera o sim de quem escreveu (`relatoQueNasce`, em `src/lib/servidor/permissoes.ts`).

**O defeito corrigido.** `aPaginaPodeTerMostrado`, em `src/pages/api/relatos.ts`, aceitava na chave qualquer família de `memoria.nucleos`, também numa memória aberta. Um pedido forjado fazia o relato nascer restrito a uma família da etiqueta. A correção conta as famílias da memória só quando `memoria.visibilidade === 'nucleos'`. O resto da regra deve ficar igual: `todos`, as famílias de quem escreve e os públicos que a memória já teve (`publicosQueAMemoriaJaTeve`).

**Responda só a estes pontos, um por um, com "certo" ou "defeito", o porquê em poucas linhas e o arquivo e a linha.**

1. Numa memória aberta a todos, existe ainda algum caminho em que uma família que está só na etiqueta (que não é de quem escreve nem de um público do histórico) entra no público de um relato? Confira `POST /api/relatos` do começo ao lote, inclusive com `envio` repetido, com `mensagens` e sem elas, e quando quem envia registra por outra pessoa (`por` diferente de quem envia).
2. `memoria.visibilidade` é lida na mesma leitura de `memoria.nucleos` (`obterMemoria`)? Se a memória mudar de aberta para restrita, ou o contrário, entre essa leitura e o lote, a conta de `aPaginaPodeTerMostrado` pode aceitar uma chave que a memória de agora recusaria? Veja `refazerSeAMemoriaMudou` e a conferência de versão no lote.
3. A correção mudou algum outro caso de quem vê? Compare o comportamento antes e depois para: memória restrita com chave de uma família dela; memória aberta com a família de quem escreve; memória aberta que já foi restrita, com a chave do público antigo; chave `todos`; pedido sem o campo `publico` (`publicoQueAPaginaMostrava`).
4. Há outra rota ou leitura que trate `memoria.nucleos` de uma memória aberta como acesso (quem vê, avisos, pedidos de liberar, a resposta em `src/pages/api/avisos.ts`, o filtro do Explorar)? Liste só o que dá acesso ou restringe alguém por causa da etiqueta, não o filtro em si.
5. Os testes provam o caso? `testes/nucleos-etiqueta.test.ts` e o caso novo em `testes/pedido-recusado.test.ts` falham sem a correção e passam com ela? Falta algum caso dos pontos 1 a 3 que deveria virar teste?

Fora da lista: não proponha mudança de regra de quem vê, de interface ou de texto. Se achar algo grave fora destes pontos, diga numa linha no fim, marcado "fora da lista".

Escreva em português, sem travessão. Termine o comentário no PR com:

```
---
_Revisão de outra família (Codex), pedida pelo coordenador do Memórias_
```
