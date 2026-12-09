# Peso dos achados das sessões do Codex de 9/12 (QA da 1.0.2)

O coordenador, pela regra "A gestão dos achados" do `CLAUDE.md`, sobre os relatórios [fluxos 1 a 4](2026-12-10-qa-codex-fluxos-a.md), [fluxos 5 a 7 e a conversa](2026-12-10-qa-codex-fluxos-b.md) e [permissões](2026-12-10-qa-codex-permissoes.md). A sessão das telas e da TV (`revisoes/qa-1-0-2-visual-tv.md`) não rodou: o prompt dos fluxos 5 a 7 foi colado duas vezes, e a segunda rodada deixou num commit local do Codex (9ecd2cc, sem push) o achado dos centros da árvore, que entra aqui pela descrição dela.

## Ação imediata

- **F3.1, os históricos dizem que nada mudou depois de mover uma foto.** A tela afirma algo falso nas duas memórias: `moverFoto` sobe a versão e não grava nada no histórico, e `historico.astro` mostra "Esta memória nunca foi alterada".

## Trava o que vem depois

- **A2, o seletor "Quem estava?" oferece o ex discreto ou fora de quem escolheu.** A regra tira os dois da busca de quem escolheu, e o fora também de "Quem estava" (`regras/integrantes.md`, "Ex-casal"); o seletor procura pelo nome e os mostra marcáveis.
- **Centros da árvore (9ecd2cc), as sugestões cobrem "Salvar os centros".** O toque em "Salvar" cai numa sugestão e grava um centro que ninguém escolheu; só administradores, e desfaz-se na mesma tela, por isso não é imediata.
- **7.1, a barra cobre o campo da carta com foco em 390 px.** Fere a regra da barra, na tela que se usa agora, antes do Natal.
- **F4.1, a lista do capítulo muda de lugar quando a busca carrega.** O alvo do toque muda na tela de juntar memórias, a mais usada até o Natal.

## Espera

- **F2.2 e 6.2, os campos do guiado e o rodapé da memória nova saltam na abertura.** Não mudam o que se toca nem o que se grava; entram na mesma thread da F4.1, porque o conserto é o mesmo.
- **7.2, a linha de estado volta ao repouso logo depois de salvar na Administração.** O "Salvo." aparece no alto e é verdade; entra na mesma thread da 7.1, que mexe nessas telas.
- **F2.1, o guiado sem "Voltar" na escolha do caminho e na tela do fim.** Quem está ali sai pelos links da tela; fica no "a construir".

## Sem defeito

- **6.1, a memória nova volta à primeira etapa ao recarregar ou retomar.** É o comportamento da regra: no rascunho reaberto, a primeira etapa leva aos rascunhos (`regras/formularios.md`, "A barra de ações"); os dados ficam, e o prompt pediu mais do que a regra.
- **A1, a busca não lista quem ainda não tem memória.** A busca é de memórias, e a pessoa nela leva ao Explorar filtrado por ela, que sairia vazio; quem não tem memória se acha em Pessoas.
- **A cópia do acervo leva as escolhas privadas e as visitas.** É a regra da cópia (`regras/conta.md`; `docs/copia-no-drive.md`): ela é o acervo inteiro, para restaurar, e só administradores a pedem.
