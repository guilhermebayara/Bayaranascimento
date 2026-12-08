// A navegação nova (MEM-50, conceito B3 escolhido pelo Gui em 3/12/2026; docs/regras/site.md, "A navegação"):
// a barra flutuante do celular, o topo do computador, os cartões Família, Você e o sino, e o rodapé
// "Para você continuar". Substitui o teste do menu da conta, que saiu com o menu.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { itensDaFamilia, marcaDoItem, SECOES_DA_FAMILIA, SECOES_DE_MEMORIAS } from '../src/lib/navegacao';

const ler = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');
const esqueleto = ler('src/layouts/Visual.astro');
const barra = ler('src/components/navegacao/BarraDeNavegacao.astro');
const css = ler('src/visual/estrutura.css');
const pecas = ler('src/visual/pecas.css');
const tokens = ler('src/visual/tokens.css');
const topo = esqueleto.slice(esqueleto.indexOf('<header class="topo">'), esqueleto.indexOf('</header>'));
const cartao = (id: string) => esqueleto.slice(esqueleto.indexOf(`<CartaoDaNavegacao id="${id}"`), esqueleto.indexOf('</CartaoDaNavegacao>', esqueleto.indexOf(`<CartaoDaNavegacao id="${id}"`)));

describe('a barra do celular', () => {
  it('os cinco itens, nesta ordem: Início, Memórias, Contar, Procurar e Família, cada um com ícone e palavra', () => {
    const palavras = [...barra.matchAll(/<ItemDaBarra [^>]*simbolo="(\w+)" palavra="([^"]+)"/g)].map((m) => m[2]);
    // Memórias e Família aparecem duas vezes no código (na página e na base do cartão de onde nasceram)
    expect([...new Set(palavras)]).toEqual(['Início', 'Memórias', 'Contar', 'Procurar', 'Família']);
    const item = ler('src/components/visual/ItemDaBarra.astro');
    expect(item).toMatch(/<Simbolo id=\{simbolo\} \/>/);
    expect(item).toMatch(/class="barra__palavra">\{palavra\}/);
  });
  it('Memórias leva ao Explorar, Procurar abre a busca e Família abre o cartão; sem script, são links', () => {
    expect(barra).toMatch(/<ItemDaBarra href="\/explorar" simbolo="memorias"/);
    expect(barra).toMatch(/href=\{`\/busca\?volta=\$\{volta\}`\} simbolo="procurar"[^>]*data-abrir-busca/);
    expect(barra).toMatch(/href="\/familia" simbolo="familia"[^>]*data-abrir-cartao="familia"/);
  });
  it('é um nav com nome, e só uma "Navegação principal" aparece por largura', () => {
    expect(ler('src/components/visual/Barra.astro')).toMatch(/<nav class:list=\{\['barra', 'barra--navegacao'[^>]*aria-label=\{rotulo\}>/);
    expect(barra).toMatch(/'Navegação principal'/);
    expect(topo).toMatch(/<nav class="topo__nav" aria-label="Navegação principal">/);
    expect(css).toMatch(/\.topo__nav,\s*\.topo__contar \{\s*display: none;/);
  });
  it('flutua sem encostar nas bordas, acima da área segura do aparelho', () => {
    expect(tokens).toMatch(/--barra-lado: 1\.25rem;/);
    expect(tokens).toMatch(/--barra-pe: 0\.5rem;/);
    expect(css).toMatch(/\.barra--flutuante \{\s*position: fixed;\s*left: var\(--barra-lado\);\s*right: var\(--barra-lado\);\s*bottom: var\(--barra-pe\);/);
  });
  it('a barra de navegação é uma cápsula: o canto é a metade da altura (MEM-55)', () => {
    expect(tokens).toMatch(/--barra-altura: 4\.5rem;/);
    expect(tokens).toMatch(/--raio-barra: 2\.25rem;/);
  });
  it('salvo na tela inicial do iPhone, a área segura vale, e no Safari o viewport fica como era (MEM-55)', () => {
    const esqueleto = ler('src/layouts/Visual.astro');
    // O viewport parado no HTML não cobre a tela: no Safari, nada muda (Gui, 3/12)
    expect(esqueleto).toMatch(/<meta name="viewport" content="width=device-width, initial-scale=1" \/>/);
    // Só o modo da tela inicial liga a área segura
    expect(esqueleto).toMatch(/if \(navigator\.standalone \|\| window\.matchMedia\('\(display-mode: standalone\)'\)\.matches\) \{\s*raiz\.classList\.add\('tela-inicial'\);[\s\S]*?viewport-fit=cover/);
    // O pé sobe com a área segura, acima do traço do gesto de início, e nunca fica menor que os lados
    expect(css).toMatch(/html\.tela-inicial \{\s*--barra-pe: max\(var\(--barra-lado\), calc\(env\(safe-area-inset-bottom, 0px\) - var\(--e-3\)\)\);/);
    // O relógio do alto não cobre a página
    expect(css).toMatch(/html\.tela-inicial body \{\s*padding: env\(safe-area-inset-top, 0px\)/);
    // Fora desse modo, nenhuma medida da barra soma a área segura
    for (const arquivo of ['src/visual/estrutura.css', 'src/visual/tokens.css', 'src/visual/telas/formulario.css']) {
      expect(ler(arquivo), arquivo).not.toMatch(/var\(--barra-pe\) \+ env\(safe-area-inset-bottom/);
    }
  });
  it('o item ativo tem a pílula com contorno e a palavra mais forte, sem depender só da cor', () => {
    expect(pecas).toMatch(/\.barra__item\[aria-current\] \{[^}]*font-weight: 700;/);
    expect(pecas).toMatch(/\.barra__item\[aria-current\] \.barra__icone \{[^}]*box-shadow: inset 0 0 0 2px var\(--tinta\);/);
  });
  it('o campo com foco e o fim da página ficam acima da barra', () => {
    expect(css).toMatch(/html:has\(\.barra--flutuante\) \{\s*scroll-padding-bottom: var\(--barra-reserva\);/);
    expect(css).toMatch(/\.rodape \{\s*padding-bottom: var\(--barra-reserva\);/);
  });
});

describe('o item marcado', () => {
  it('"page" na própria página e "true" nas páginas da seção', () => {
    // O esqueleto tira a barra do fim do caminho: o Início chega como ''
    expect(marcaDoItem('/', '', 'painel', [])).toBe('page');
    expect(marcaDoItem('/explorar', '/explorar', 'explorar', SECOES_DE_MEMORIAS)).toBe('page');
    expect(marcaDoItem('/explorar', '/capitulos', 'capitulos', SECOES_DE_MEMORIAS)).toBe('true');
    expect(marcaDoItem('/explorar', '/memorias/1', 'explorar', SECOES_DE_MEMORIAS)).toBe('true');
    expect(marcaDoItem('/familia', '/arvore', 'arvore', SECOES_DA_FAMILIA)).toBe('true');
    expect(marcaDoItem('/familia', '/conta', 'conta', SECOES_DA_FAMILIA)).toBeUndefined();
  });
  it('no cartão Família, a barra da base marca só Família', () => {
    expect(barra).toMatch(/const marca = \(href: string, secoes: readonly Secao\[\] = \[\]\) => \(noCartao \? undefined :/);
    expect(barra).toMatch(/<ItemDaBarra href="\/familia" simbolo="familia" palavra="Família" atual="true" data-fechar-cartao \/>/);
  });
});

describe('o cartão Família', () => {
  it('três itens, cada um dizendo em uma linha o que há dentro; o círculo só para quem tem página', () => {
    expect(itensDaFamilia(true).map((i) => i.nome)).toEqual(['Árvore da família', 'Pessoas', 'Seu círculo social']);
    expect(itensDaFamilia(false).map((i) => i.nome)).toEqual(['Árvore da família', 'Pessoas']);
    for (const i of itensDaFamilia(true)) expect(i.descricao, i.nome).toMatch(/^[A-ZÁÉ].{10,70}\.$/);
  });
  it('a página /familia traz os mesmos itens, para quem está sem script', () => {
    expect(ler('src/pages/familia.astro')).toMatch(/itensDaFamilia\(/);
    expect(cartao('familia')).toMatch(/itensFamilia\.map\(/);
    expect(esqueleto).toMatch(/const itensFamilia = itensDaFamilia\(temPagina\);/);
  });
});

describe('o cartão Você', () => {
  const voce = cartao('voce');
  it('Sua página, Seus rascunhos e dados, Cuidar do acervo e Sair, nesta ordem', () => {
    const ordem = ['Sua página', 'Seus rascunhos e dados', 'Cuidar do acervo', 'Sair'].map((t) => voce.indexOf(`nome="${t}"`));
    expect(ordem.every((n) => n > 0)).toBe(true);
    expect([...ordem].sort((a, b) => a - b)).toEqual(ordem);
  });
  it('Cuidar do acervo só para quem administra, com as pendências; Sair só onde há login; Sua página só para quem tem página', () => {
    expect(voce).toMatch(/\{usuario\.admin && \(\s*<li>\s*<ItemDoCartao href=\{ENDERECO_DA_ADMINISTRACAO\}[^>]*extra=\{pendenciasDaAdministracao > 0 \? contaDePendencias/);
    expect(voce).toMatch(/\{saida && \(/);
    expect(voce).toMatch(/\{temPagina && \(\s*<li>\s*<ItemDoCartao href=\{`\/pessoas\/\$\{usuario\.pessoa\}`\}/);
  });
  it('nasce do retrato, que é um link para Sua conta e diz o nome', () => {
    expect(topo).toMatch(/<a class="topo__voce" href="\/conta" aria-label=\{`Sua página e sua conta, \$\{usuario\.nome\}`\} data-abrir-cartao="voce"/);
    expect(voce).toMatch(/nasce="alto"/);
  });
});

describe('o sino', () => {
  it('é o único lugar dos avisos no topo: o número sai do retrato e vai para o sino', () => {
    const sino = topo.slice(topo.indexOf('class="topo__sino"'), topo.indexOf('</a>', topo.indexOf('class="topo__sino"')));
    expect(sino).toMatch(/aria-label=\{rotuloDoSino\(avisosPendentes, pendenciasDaAdministracao\)\}/);
    expect(sino).toMatch(/numeroDoSinoAgora/);
    const voce = topo.slice(topo.indexOf('class="topo__voce"'));
    expect(voce).not.toMatch(/numeroDo|avisosPendentes/);
  });
  it('o cartão traz a lista dos avisos e, para quem administra, as pendências', () => {
    const sino = cartao('sino');
    expect(sino).toMatch(/<Avisos avisos=\{avisos\} onde="sino"/);
    expect(sino).toMatch(/href="\/avisos"/);
    expect(sino).toMatch(/usuario\.admin &&/);
  });
  it('o Início e Sua conta não mostram mais a lista dos avisos', () => {
    expect(ler('src/pages/index.astro')).not.toMatch(/<Avisos /);
    expect(ler('src/pages/conta.astro')).not.toMatch(/<Avisos /);
    expect(ler('src/pages/avisos.astro')).toMatch(/<Avisos [^>]*onde="pagina"/);
  });
});

describe('os cartões seguem a folha da busca', () => {
  const cliente = ler('src/lib/cliente/cartoes.ts');
  it('o voltar do aparelho fecha o cartão, e o foco volta a quem abriu', () => {
    expect(cliente).toMatch(/history\.pushState\(/);
    expect(cliente).toMatch(/addEventListener\('popstate'/);
    expect(cliente).toMatch(/volta\?\.focus\(\{ focusVisible: !quemAbriu\?\.porToque \} as FocusOptions\);/);
  });
  it('a página embaixo não rola e o cartão cresce de onde nasceu; com movimento reduzido, aparece pronto', () => {
    expect(css).toMatch(/html:has\(dialog\[open\]\) \{\s*overflow: hidden;/);
    expect(pecas).toMatch(/transform-origin: var\(--cartao-origem/);
    expect(pecas).toMatch(/@starting-style/);
    // A regra geral de movimento reduzido (base.css) zera as transições de todo o site
    expect(ler('src/visual/base.css')).toMatch(/prefers-reduced-motion: reduce/);
  });
});

describe('o rodapé "Para você continuar"', () => {
  const rodape = esqueleto.slice(esqueleto.indexOf('<footer'), esqueleto.indexOf('</footer>'));
  it('o rascunho quando a página o leu, os avisos quando há, Sua página e Contar uma memória', () => {
    expect(rodape).toMatch(/\{rascunho && \(/);
    expect(rodape).toMatch(/\{avisosPendentes > 0 && \(/);
    expect(rodape).toMatch(/Sua página/);
    expect(rodape).toMatch(/Contar uma memória/);
  });
  // Mesma coisa, mesmo lugar (Gui, 5/12): na tela de formulário, "Contar uma memória" abria outro formulário de
  // nova memória por cima do que a pessoa estava preenchendo
  it('nas telas de formulário, sem "Contar uma memória": o resto do rodapé fica', () => {
    expect(rodape).toMatch(/\{!formulario && \(\s*<a class="botao" href="\/nova">\s*Contar uma memória/);
    expect(rodape).toMatch(/\{temPagina && \(\s*<a class="acao" href=\{`\/pessoas\/\$\{usuario\.pessoa\}`\}>\s*Sua página/);
    expect(ler('src/components/formularios/Pagina.astro')).toMatch(/<Visual [^>]*\bformulario>/);
    // A tela de formulário também não tem a barra do celular: no lugar dela, a barra de ações
    expect(esqueleto).toContain('const barra = Astro.props.barra ?? !formulario;');
  });
  it('o Início e Sua conta mandam o rascunho', () => {
    for (const tela of ['src/pages/index.astro', 'src/pages/conta.astro']) expect(ler(tela), tela).toMatch(/rascunho=\{rascunhoDoRodape\}/);
  });
});

// Correções do Gui olhando no iPhone (3/12/2026, 20h)
describe('o que o Gui corrigiu no iPhone', () => {
  const cartoes = ler('src/lib/cliente/cartoes.ts');
  const troca = ler('src/lib/cliente/explorar-troca.ts');
  it('o cartão aberto com o toque não marca o foco num item: o foco fica no cartão, e só o teclado vai ao primeiro item', () => {
    expect(cartoes).toContain('abrir(quem.dataset.abrirCartao!, quem, evento.detail > 0);');
    expect(cartoes).toMatch(/if \(porToque\) \{[^}]*alvo\.tabIndex = -1;\s*alvo\.focus\(\{ preventScroll: true \}\);/);
    expect(cartoes).toContain('volta?.focus({ focusVisible: !quemAbriu?.porToque } as FocusOptions);');
    expect(css).toMatch(/\.cartao-nav:focus \{\s*outline: none;\s*\}/);
    // A etapa dos filtros também: o foco volta à linha sem marca quando a pessoa tocou (Gui, 4/12)
    expect(troca).toContain('const porToque = evento.detail > 0;');
    expect(troca).toContain('linha?.focus({ preventScroll: true, focusVisible: !porToque } as FocusOptions);');
  });
  it('o monograma sozinho, no celular e no computador; o nome fica só para o leitor de tela', () => {
    expect(topo).not.toContain('topo__nome');
    expect(css).not.toContain('.topo__nome');
    expect(topo).toMatch(/<a class="topo__marca" href="\/" aria-label="Memórias Bayara e Bracarense, página inicial">/);
  });
  it('no computador, o M separado do trilho por 40 px, e o menu num trilho de papel recuado (Gui, 8/12)', () => {
    // Correção da MEM-65: o M deixa de ser o primeiro item da fileira. O fim da marca (--e-4) e o vão
    // próprio (--e-5) somam 40 px, sem o vão da fileira, em toda largura
    expect(css).toMatch(/@media \(min-width: 62rem\) \{[\s\S]*?\.topo__marca \{\s*min-width: 0;\s*margin-right: 0;\s*padding-inline-end: var\(--e-4\);/);
    expect(css).toMatch(/\.topo__nav \{[^}]*margin-inline: calc\(var\(--e-5\) - var\(--topo-vao\)\) auto;/);
    expect(css).toMatch(/\.topo__nav \{[^}]*padding: var\(--e-1\);[^}]*border-radius: var\(--raio-pilula\);[^}]*background: var\(--papel-recuo\);/);
    expect(css).toMatch(/\.topo__item \{[^}]*padding-inline: var\(--e-3\) var\(--e-4\);/);
    // Os itens em tinta, com peso 500: o menu se lê pelo próprio trilho, mesmo sem nada marcado
    expect(css).toMatch(/\.topo__item \{[^}]*color: var\(--tinta\);[^}]*font-weight: 500;/);
    expect(css).toMatch(/\.topo__item\[aria-current\] \{\s*background: var\(--pastel\);\s*box-shadow: inset 0 0 0 2px var\(--tinta\);/);
  });
  it('no computador, “Procurar” no fundo do trilho, sem sombra: “Contar uma memória” é o único cheio da direita (Gui, 8/12)', () => {
    const busca = ler('src/visual/telas/busca.css');
    const procurar = busca.match(/@media \(min-width: 62rem\) \{\s*\.topo__procurar \{([^}]*)\}/)?.[1] ?? '';
    expect(procurar).toContain('background: var(--papel-recuo);');
    expect(procurar).toContain('font-weight: 500;');
    expect(procurar).not.toContain('box-shadow');
    expect(procurar).not.toContain('--branco');
  });
  it('“Como ver e filtrar” fica no grupo do título, com o dobro do vão antes das décadas', () => {
    // O vão de baixo é do grupo do botão, e não do botão (Gui, 4/12): ver testes/como-ver.test.ts, "O vão abaixo"
    expect(ler('src/visual/telas/explorar.css')).toMatch(/html\.com-troca \.como-ver \{[^}]*margin-block: var\(--e-4\) 0;/);
    expect(ler('src/visual/telas/explorar.css')).toMatch(/html\.com-troca :is\(\.linha__capa--explorar, \.capitulo__memorias-abre, \.vida__abre\) > \.controles \{\s*gap: var\(--e-2\);\s*padding-bottom: var\(--e-6\);/);
  });
});
