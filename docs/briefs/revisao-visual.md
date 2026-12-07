# Revisão visual: movimento, detalhes e o aparelho

Situação em 7/12/2026, à tarde: a foto que amplia no lugar e a limpeza foram construídas em `tst-revisao-visual` (a galeria virou a peça `Galeria.astro` e entrou em "Nas palavras de", na página da pessoa, a única tela em que a foto ainda não ampliava). Falta a frase que acende, à espera do conceito, e o roteiro da fase 5, que é do Gui.

Brief escrito em 7/12/2026 pelo coordenador, a partir da fila ("Decidido, a construir"), de `docs/visual.md` ("Movimento", "O que ficou de fora do sistema, de propósito" e "O que falta") e do código. A construção espera a aprovação do Gui. Decisão do Gui de 7/12: construir antes do Natal tudo o que der, com a QA primeiro. As fases 1 a 3 da revisão do zero (decisões de 16/11) estão no site. Faltam as fases 4 e 5.

## O que falta, em duas partes

**Fase 4, movimento e detalhes (trabalho para uma thread).** Dois efeitos que o sistema visual aceita e ainda não existem:

1. **A frase que acende palavra por palavra.** Referência: a home do bayara.design (`src/redesign/motion.js` do repositório `bayara`). As regras já estão em `docs/visual.md`: acompanha a rolagem natural, não prende a página, aparece pronta com movimento reduzido e sem script. Fica de fora tudo o que segura a página.
2. **A foto que amplia no lugar.** A galeria da memória já é um `<dialog>` (`memorias/[id].astro`, `telas/memoria.css`) e ampliar ao toque e fechar ao tocar fora está na lista dos efeitos que entram. Falta onde a foto ainda só leva ao arquivo, e `docs/visual.md` diz que a galeria vira peça quando uma segunda tela precisar ampliar foto. A sessão levanta primeiro em quais telas a foto hoje abre o arquivo (página da pessoa, linha do tempo, tema, capítulo, Explorar) e propõe a lista.

**Fase 5, QA visual no aparelho (trabalho do Gui, com roteiro da sessão).** O que o código não confere está em `docs/visual.md`, "O que falta", "Da fase 5": iPhone de verdade, TV com controle, a homologação com o espelho da produção, alguém mais velho olhando a aba do ano no mural e o que nenhuma tela mostrou ainda (envio de foto nova, gravação de áudio, recorte do retrato com foto, histórico com alterações). Nada disso uma thread faz sozinha. O que a thread faz é o roteiro: uma página ou arquivo com cada item, o endereço completo onde conferir na homologação, o que deve acontecer e uma linha para o Gui marcar "passou" ou "defeito". O resultado entra na fila como defeito (vira trabalho) ou fica registrado em `docs/visual.md`.

**Limpeza** (da mesma seção, pequena, entra na mesma thread): separar os testes das telas do `describe('conceito')` em `testes/visual.test.ts`, refazer as capturas da árvore (cartão de bichinho antigo) e do Explorar (modo TV, família, mural) em `docs/visual/fase-3/`, e pôr na lista de `scripts/capturas.mjs` "Só as fotos", as três animações e a família com duas marcadas.

## O que já está decidido

- Efeito é bem-vindo, sem excesso. A rolagem é sempre a do aparelho e nenhum efeito quebra um padrão de navegação conhecido (`docs/visual.md`).
- Com movimento reduzido, tudo aparece pronto (`base.css` desliga transição e animação; efeito novo precisa aparecer pronto, e as capturas já rodam assim). Peça parada por animação ligada à rolagem leva `data-preso`.
- Sem script, o efeito não existe e a página continua inteira.
- O modo TV é o lugar de experimentar movimento mais ousado, mas as regras de sempre continuam; isso não faz parte desta rodada.
- Modo escuro continua fora (decisão: claro, sem fundo escuro).
- A polaroid em toda foto-chave espera o Gui confirmar vendo a linha do tempo; não entra aqui sem ele.

## O que falta vir do projeto de chats

Falta conceito visual para uma parte, e a thread não deve inventar:

- **Onde a frase acende e qual é a frase.** `docs/visual.md` descreve "uma frase de abertura", mas não diz em que tela ela mora nem o texto. Hoje não há tela escolhida. O que precisa vir do projeto de chats: o link do artefato com a tela escolhida (Início, a carta, a abertura da memória ou outra), o texto da frase e a cor e o tamanho, com a versão do celular e a da TV. Sem isso a thread não constrói esse efeito e faz só a foto que amplia, a limpeza e o roteiro.
- A foto que amplia no lugar não precisa de conceito novo: usa o desenho da galeria que já existe.

## Perguntas ao Gui

1. **A frase que acende. Decidido (Gui, 7/12): pedir o conceito ao projeto de chats antes de construir.** O efeito só entra depois que o Gui trouxer o link da tela, o texto e o desenho; até lá a thread não o constrói.
2. **Quando fazer a QA no aparelho.** Recomendação: o roteiro fica pronto antes, e o Gui confere num bloco só (celular e TV), depois dos recarregamentos, para não conferir duas vezes as mesmas telas.

## Conferência de pronto

- Cada efeito novo: conferido em 390, 1280 e 1920 px, por teclado e com movimento reduzido (aparece pronto), e sem script.
- `npm run capturas -- comparar <antes> <depois>` das telas que usam as peças mexidas, para provar que nada mudou onde não era para mudar.
- Teste de `testes/sistema.test.ts` e `testes/visual.test.ts` sem valor solto de cor, fonte, raio ou largura.
- O roteiro da fase 5 com endereços que existem no espelho ou no acervo de exemplo.

## Peso e revisão

- Interface: Opus, esforço médio. Nenhuma regra de permissão muda, então não há revisão de outra família. A tela é conferida pelo Gui na prévia.
- Ordem: a QA primeiro; esta thread depois dos recarregamentos, porque a foto que amplia e a frase mexem em telas que os recarregamentos também tocam.
