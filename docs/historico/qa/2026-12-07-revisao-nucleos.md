# Revisão de outra família do PR #241: a etiqueta fora da chave do público do relato (7/12)

Codex, com o prompt de [`docs/revisoes/nucleos.md`](../../revisoes/nucleos.md), no commit `ae40540`. O comentário inteiro está no [PR #241](https://github.com/guilhermebayara/Bayaranascimento/pull/241#issuecomment-7486612828).

## Os pontos

1. **Certo.** A família que só está na etiqueta é recusada antes de conferir `envio`, com ou sem `mensagens`; quem registra por outra pessoa usa as famílias de quem envia.
2. **Defeito.** `obterMemoria` lia a visibilidade e a versão numa consulta e as famílias em outra. A validação podia aceitar por um instante uma chave que o estado de agora recusaria; o lote confere a versão e refaz a conta, mas a leitura partida existia.
3. **Certo.** As outras regras de quem vê ficaram iguais.
4. **Defeito.** Aceitar uma sugestão ou entrar em "Quem estava" grava no histórico a memória lida, sem conferir a versão. Com a leitura partida do ponto 2, a memória aberta no meio da leitura deixava no histórico a visibilidade restrita de antes com a etiqueta de depois, um público que ela nunca teve, e a rota do relato passava a aceitá-lo.
5. **Defeito.** Faltavam testes da memória que muda durante a leitura, do efeito no histórico, do envio já usado e do relato por outra pessoa.

## O peso (painel-gestao.md)

- **Ponto 4, ação imediata:** grava no histórico um público que a memória nunca teve, dado errado de permissão que fica e se acumula se esperar.
- **Ponto 2, espera por si só:** o lote já voltava e refazia a conta, e nada errado chegava ao banco; foi corrigido junto porque é a mesma causa do ponto 4.
- **Ponto 5, trava:** os casos pedidos provam as duas correções e entraram no mesmo PR.

## A correção

`obterMemoria` (`src/lib/servidor/repositorio.ts`) lê a versão de novo no mesmo lote das famílias (`completar`, sem consulta a mais). Se ela mudou desde a leitura da linha, a leitura recomeça, até três vezes. Toda rota que lê a memória por ali passa a ver um estado só. Testes em `testes/nucleos-etiqueta.test.ts`: o de "Quem estava" com a memória aberta no meio da leitura falha sem a correção; os do relato com a memória aberta na leitura e antes do lote, do envio já usado e do relato pela Vó Bela passam com e sem ela, e ficam como prova.
