# Conferências: a guarda, os testes e o build

## Conferências

O plano gratuito do GitHub não protege branches de repositório privado. As regras que não podem falhar ficam no próprio repositório e travam a publicação. Os comandos estão no `CLAUDE.md`, "Conferências"; aqui fica o que cada um confere.

### A guarda da produção

`npm run confere` (`scripts/confere-producao.mjs`) falha:

- se a produção deixar de usar o banco e o bucket reais ou de se declarar `producao`, se uma prévia apontar para o banco ou o bucket reais, se a homologação dividir banco ou bucket com a produção ou com as prévias de teste, ou se a produção enxergar o banco da homologação;
- se as memórias de exemplo puderem rodar na produção ou na homologação;
- se as fotos de exemplo puderem chegar ao pacote ou ao bucket da produção, se a homologação puder fazer no bucket de teste algo além de ler o prefixo `exemplos/`, ou se a limpeza de 7 dias do bucket de teste puder rodar na produção ou na homologação (os áudios de exemplo seguem as mesmas regras; ver [`exemplos.md`](exemplos.md#fotos-de-exemplo));
- se aparecer um e-mail de verdade em arquivo versionado, ou se um arquivo de segredo local for versionado;
- se as telas do conceito da revisão visual (a rota `/conceito`, que hoje não existe) voltarem sem a trava do servidor que só as deixa responder onde há acervo de exemplo (regra 8);
- se a página do sistema, que existe em todos os ambientes, abrir para quem não é administrador fora das prévias de teste, ler o acervo ou usar fotos de exemplo (regra 9);
- se o código apagar arquivo do bucket das fotos fora da limpeza do bucket de teste e da rota das fotos sem memória (`src/pages/api/fotos-soltas.ts`, que só os administradores usam, que nunca apaga uma foto de exemplo nem uma de menos de 30 dias e que apaga as cópias de uma foto só junto com ela, `scripts/apagar-no-bucket.mjs`), ou ler `env.DB` e `env.FOTOS` fora de `ambiente.ts`;
- se uma migração apagar uma tabela da qual outra ainda depende com exclusão em cascata, ou com `ON DELETE SET NULL` ou `SET DEFAULT` (`scripts/migracoes.mjs`: a cascata levaria as linhas da outra junto, e o `SET NULL` anularia as chaves dela, mesmo com `defer_foreign_keys`), valendo também para a chave que entrou por `ALTER TABLE ... ADD COLUMN ... REFERENCES`;
- se a cópia para o espelho ler algo além das tabelas da família, coluna por coluna, ou o espelho aceitar outro arquivo (regra 11, `scripts/copia-para-o-espelho.mjs`; ver [`docs/copia-no-drive.md`](../copia-no-drive.md#o-espelho-da-produção));
- se um script de medição de desempenho (`scripts/desempenho/`, regra 12) puder tocar prévia, homologação ou produção com dados de carga: a carga só grava no servidor local, pela Local Explorer, num banco com o acervo de exemplo; a medição no navegador recusa a produção e a homologação; e o site não importa esses scripts;
- se as cópias menores das fotos e dos retratos (regra 13, `scripts/copias-no-bucket.mjs`) puderem ser gravadas fora das rotas do site (o envio e o ajuste da Administração, que é só dos administradores e confere de novo, foto por foto, quem vê a original e se ela já tem cópia), ganharem o nome de uma original, forem entregues antes da conferência da original, ou se as cópias das fotos de exemplo puderem chegar ao pacote publicado;
- se o simulador de data (`?hoje=`, que mostra o cartão "Na TV da sala" antes do Natal) puder valer na produção (regra 14, `scripts/simulador-de-data.mjs`: `diaSimulado` recusa a produção, e só `src/lib/servidor/dia-do-pedido.ts` lê o "hoje" do endereço, conferido pela árvore do código em qualquer forma: `.get`, `.getAll`, `.has`, também por colchete, `Object.fromEntries`, desestruturação, comparação, modelo de texto com interpolação, as expressões da marcação dos `.astro` ou `diaSimulado` importado com outro nome).
- se o simulador de versão (`?versao=1.1.0`, que mostra o selo, o Sobre e o recado do Início de uma flor que ainda não entrou) puder valer na produção (regra 17): `versaoSimulada`, em `src/lib/versao.ts`, recusa a produção logo no começo, e só `src/lib/servidor/versao-do-pedido.ts` lê a "versao" do endereço, com o ambiente do pedido;
- se a lupa ou a folha da busca entrarem no palco da TV, se a folha entrar na página `/busca`, ou se uma chamada a `soFiltrosConhecidos` omitir a escolha explícita de `busca`. A guarda confere o código, com casos em `testes/guarda-busca.test.ts` (regra 15).
- se a busca escrever quem vê o quê à mão (regra 15, `scripts/busca.mjs` e `testes/guarda-busca.test.ts`): `src/lib/servidor/busca.ts` não filtra no SQL por visibilidade, núcleo, situação, espera do relato, lixeira ou remoção. A regra de quem vê o quê só entra no SQL por fragmento importado de `quem-ve.ts` (qualquer outro `${sql…}` é recusado): a memória por `sqlVeMemoria`; o relato por `veORelato` (ou `sqlVeORelato`), e a espera dele só por `lerEspera`, nunca por uma leitura própria da coluna (a que tratava `'[]'` como sem espera, defeito 1 da revisão MEM-3).

A regra das exclusões e a regra 13 leem a árvore do código (`scripts/codigo-lido.mjs`): o bucket é seguido até `bucketDeFotos` ou o env, e `chaveDaCopia`, `chaveDaCopiaDoRetrato`, `chavesDasCopias` e `guardarCopias` são reconhecidas pela origem, com qualquer nome local (apelido na importação, `import * as`, variável, desestruturação, função do projeto que devolve o valor ou recebe o bucket); as recusas pela leitura do texto continuam somadas. A regra da cópia para o espelho usa só a árvore para as importações da montagem, com aspas simples ou duplas, reexportada, dinâmica ou por `require`.

### Os testes

`npm test` roda os testes de `testes/`, que cobrem quase todo o site: as regras de quem vê e de quem pode, as datas, o login, o parentesco, a árvore, as telas e os textos, as rotas que gravam e os módulos da guarda. As suítes de navegador que recebem `SALA_SERVIDOR`, `Z2_SERVIDOR`, `INTERACOES_SERVIDOR` e `MEM63_SERVIDOR` ficam puladas sem o servidor. Alguns que valem para toda sessão:

- `testes/sala.test.ts` confere que a sala ignora o `q` recebido e que a TV de fora da sala conserva a busca legítima. `testes/lista-leve.test.ts` confere que o Explorar respeita o `q` ao montar os resultados no SQLite, sem servidor.
- `testes/qa-respostas-arvore.test.ts` confere no código a ficha da árvore, seu fechamento, o retorno do foco e a proteção contra o clique que encerra um arrasto. As provas dos gestos também rodam no navegador.
- `testes/esquema-da-copia.test.ts` falha se o esquema de verdade passar a ter coluna gerada, índice único por expressão, collation diferente da BINARY numa coluna de chave ou tabela `WITHOUT ROWID`: a cópia do acervo confere o arquivo por uma régua que não sustenta isso, e o recado diz para ajustar a cópia junto (ver "A rede no fim da cópia" e "O esquema que a cópia sustenta", em [`docs/copia-no-drive.md`](../copia-no-drive.md#por-dentro-as-regras-da-cópia)).
- O banco de teste de `testes/apoio/d1.ts` recusa um comando com mais de 100 valores, como a D1. Uma lista de ids vai num valor só, pelo `json_each(?)`, e não com um `?` por item: com um por relato, a página da pessoa com mais de 100 relatos deu 500 (MEM-73). `testes/pessoa-com-muitos-relatos.test.ts` abre a página real com 130 relatos.
- `testes/pedido-recusado.test.ts`: para cada rota que grava, o pedido recusado, com a impressão do banco inteiro (todas as tabelas) antes e depois, que precisa sair igual.
- `testes/estado.test.ts` confere o módulo dos recados de estado (as frases de cada falha, o tocado, a espera depois de 400 ms, o que é leve indo uma vez quando a rede volta, a fila das fotos e a voz), e `testes/recados-de-estado.test.ts` confere uma região viva por página nas telas da E4, o aviso de rede num lugar só abaixo do topo, nenhum service worker e nenhum `.message` de erro na tela (MEM-62).
- `testes/aba.test.ts` confere que toda guarda na aba leva quem está logado na chave, que a guarda sem dono ou de outra pessoa sai ao ler e que a conversa guarda o texto até gravar, com uma espera de rede por pessoa (revisão MEM-63).
- `testes/aspas-curvas.test.ts`, `testes/sistema.test.ts` e `testes/visual.test.ts`, as regras de escrita e do sistema visual.
- `testes/documentos-historico.test.ts` e `testes/documentos-referencias.test.ts`, os links e as referências dos documentos.
- `testes/capitulos-d1.test.ts` roda os agregados de `/capitulos` e `/capitulos/natais` para Gui, Giovanna, Elizete e Lucas Magno, com as migrações e o acervo de exemplo num D1 local descartável. O Miniflare fixa o workerd `1.20261110.1`, que reproduz o limite de expansão de subconsultas encontrado na MEM-15. A conferência roda sem subir o site. [Relatório da MEM-15](../historico/qa/2026-11-27-correcoes.md#capítulos-l1)

### As conferências com o servidor local

Ficam fora do build, porque o build do Cloudflare não tem servidor nem navegador.

- `MEM63_SERVIDOR=http://localhost:4321 NODE_PATH=$(npm root -g) npx vitest run testes/mem63-navegador.test.ts` confere na conversa que o texto do 502 volta depois de recarregar e só sai da aba quando é gravado, que o texto por outra pessoa sem rede não cancela a espera do anterior e que a Giovanna, na mesma aba, não recebe o texto do Gui. Grava no banco local mensagens que começam por “MEM63”.
- `INTERACOES_SERVIDOR=http://localhost:4400 npx vitest run testes/interacoes-navegador.test.ts` abre a lupa e a folha da busca no Explorar e confere que os controles ficam fora do palco da TV. Na árvore, confere o toque, o arrasto, o Esc e a volta do foco. No histórico, confere quem pode ver e restaurar cada versão, junto da prova textual em `testes/vazamentos.test.ts`. Usa o Playwright instalado na máquina. Se estiver global, rode com `NODE_PATH=$(npm root -g)`.
  - Nas interações no navegador, o toque no vazio do mapa se testa com clique direto no elemento, não com `touchscreen.tap`, pelo ajuste de toque do modo celular.
- `npm run gestalt` (`scripts/confere-gestalt.mjs`): a gestalt que se confere sozinha. Precisa do servidor local no ar (`npm run dev` e `npm run fotos-de-exemplo`); recebe o endereço, como `npm run gestalt -- http://localhost:4400`. A regra e o que fica de fora estão em ["Visual"](telas.md#visual).
- `npm run tv` (`scripts/confere-tv.mjs`): o modo TV com todas as memórias de exemplo em oito janelas (ver ["Modo TV"](explorar.md#modo-tv)). Roda só no computador e nas prévias de teste: recusa a produção e a homologação.
- Desempenho, à mão, com o acervo cheio (`scripts/desempenho/carga-local.mjs`): `node scripts/desempenho/conferir-consultas.mjs` falha se uma página passar de 50 consultas ao D1, e `node scripts/desempenho/estimar-natal.mjs`, se o dia 25 passar de 3 milhões de linhas lidas (ver "Desempenho do servidor", em [`site.md`](site.md#como-o-site-funciona)).

### O build e o GitHub

- `npm run build` roda a guarda e os testes antes do build (`prebuild`). O Cloudflare publica com `npm run build`: se algo falhar, nada vai ao ar e a versão anterior continua.
- No GitHub, `.github/workflows/confere.yml` roda a gestalt e todos os testes de navegador (`testes/*-navegador.test.ts`, um arquivo de cada vez, com todas as variáveis de servidor apontando para o mesmo servidor local) no PR para a `main` e por disparo manual (aba Actions, "Run workflow"). As duas rodadas usam o mesmo servidor local, com o acervo de exemplo num `.wrangler` novo e a barra do Astro desligada, e a mesma instalação do Playwright. `testes/navegador-no-github.test.ts` falha se um arquivo `*-navegador` novo usar uma variável de servidor que o workflow não define (QA de 7/12: só as interações rodavam lá, e os outros envelheciam sem aviso). A guarda e a suíte sem servidor rodam no prebuild do Cloudflare, que já roda em todo push e trava a publicação. Nos PRs para a `homologa`, o GitHub não roda nada, e a gestalt da máquina da sessão, antes de cada push, é a única conferência dela nesse caminho. PR só de documento não dispara. Um push novo no PR, ou um novo disparo manual na mesma branch, cancela a rodada anterior. Falha vira marca vermelha no PR. O motivo (Gui, 20/11) está em ["Infraestrutura"](infraestrutura.md#infraestrutura), "GitHub Actions enxuto".

Origem: o `CLAUDE.md`, "Conferências", até 26/11/2026; o processo está no [histórico depois de 17/11](../historico/decisoes-depois-de-2026-11-17.md#claudemd).

Em `testes/pessoas-dia25.test.ts`, cada página de pessoa e as contagens dos grupos de Pessoas são comparadas com as memórias visíveis antes do filtro por integrante, para os quatro leitores da medição, com laço privado e relato em espera.

`testes/marca-do-pacote.test.ts` refaz o pacote dos quatro leitores a cada tipo de operação nas tabelas da cópia e compara marca e conteúdo. Também confere os gatilhos instalados e o esquema das tabelas cujas atualizações têm exceções. `estimar-natal.mjs --entre-aberturas=coracao` mede o cenário em que apenas um coração separa duas aberturas do Explorar. A execução padrão continua medindo a perda do cache do pacote em toda abertura.

Na estimativa da MEM-48, `--inicio-frio` intercala uma gravação antes de cada abertura do Início para medir os cartões quando a visita perde o cache. Pode ser combinado com `--entre-aberturas=coracao`.
