// Memórias no celular (MEM-50, conceito B4 do Gui, 3/12/2026; docs/regras/explorar.md, "Como ver e filtrar"):
// no celular, com o script, o alto do Explorar é só “Memórias” com a conta colada, e os controles viram um botão
// só, que abre um cartão nascido da barra. Sem script e no computador, a fileira (linha C, MEM-51, Gui, 4/12).
// Na linha C, a mesma peça vale em toda lista: o capítulo, a época, o tema, a vida da pessoa e /capitulos.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contaDasMemorias, contaDoExplorar } from '../src/lib/explorar';

const ler = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');
const html = ler('src/lib/explorar-html.ts');
const tela = ler('src/lib/explorar-tela.ts');
const pagina = ler('src/pages/explorar.astro');
const barra = ler('src/components/navegacao/BarraDeNavegacao.astro');
const troca = ler('src/lib/cliente/explorar-troca.ts');
const css = ler('src/visual/telas/explorar.css');
const linhaCss = ler('src/visual/telas/linha.css');
const comoVer = html.slice(html.indexOf('function comoVerHtml('), html.indexOf('return { botao, fileira, modelo:'));
const controles = html.slice(html.indexOf('export function controlesHtml('), html.indexOf('/** O resumo do botão é curto'));

describe('o alto do Explorar no celular', () => {
  it('mostra “Memórias” em serifa, com a conta colada; a assinatura continua como título para o leitor de tela', () => {
    expect(tela).toMatch(/<p class="linha__nome" aria-hidden="true">Memórias<\/p>\$\{assinaturaHtml\(sobrenomes, true\)\}<p class="linha__conta"/);
    expect(css).toMatch(/\.linha__nome \{[^}]*font-family: var\(--serifa\);/);
    expect(css).toMatch(/\.linha__capa--explorar \.assinatura \{\s*position: absolute;[^}]*clip-path: inset\(50%\);/);
  });
  it('“Me mostre uma memória” fica na linha do título, à direita; no celular com o script, mora no cartão', () => {
    expect(tela).toMatch(/<\/p><a class="acao acao--quieta linha__acaso"\$\{at\('href', enderecoDoExplorar\(filtros, 'acaso'\)\)\}>\$\{simboloHtml\('ao-acaso'\)\}<span>Me mostre uma memória<\/span><\/a>\$\{controles\}/);
    expect(css).toMatch(/\.linha__acaso \{[^}]*margin-left: auto;/);
    expect(css).toMatch(/html\.com-troca \.linha__acaso \{\s*display: none;/);
  });
  it('as décadas continuam paradas, com o ano grande; só sai a linha “Ir para a década”', () => {
    expect(html).not.toMatch(/comDecadas|decadasHtml|decadas__nome/);
    expect(linhaCss).not.toMatch(/controle__nome--decadas/);
    expect(linhaCss).toMatch(/\.decadas \{/);
  });
});

describe('o botão “Como ver e filtrar”', () => {
  it('é um botão só, com o resumo do que está valendo, e abre o cartão', () => {
    expect(comoVer).toMatch(/<button class="como-ver" type="button" data-abrir-cartao="como-ver" aria-haspopup="dialog">/);
    expect(comoVer).toMatch(/<span class="como-ver__nome">Como ver e filtrar<\/span><span class="como-ver__resumo">\$\{texto\(resumo\)\}/);
    // O resumo: a forma, as famílias e a ordem, com o nome curto
    expect(controles).toMatch(/const resumo = \[NOMES_DAS_FORMAS\[forma\], deQuem, ORDENS_NO_RESUMO\[filtros\.ordem\]/);
    expect(html).toMatch(/recentes: 'Mais recentes', antigas: 'Mais antigas'/);
    expect(controles).toMatch(/'Família completa'/);
  });
  it('só aparece no celular e com o script; no lugar dele sai a fileira inteira, filtros inclusive (Gui, 4/12)', () => {
    expect(css).toMatch(/\.como-ver \{\s*display: none;/);
    expect(css).toMatch(/@media \(max-width: 61\.99rem\) \{[\s\S]*html\.com-troca \.como-ver \{\s*display: flex;/);
    expect(linhaCss).toMatch(/@media \(max-width: 61\.99rem\) \{\s*html\.com-troca \.fileira \{\s*display: none;\s*\}\s*\}/);
    // O painel da página não abre mais pelo cartão: os filtros moram numa etapa dele
    expect(linhaCss).not.toMatch(/\.filtros\[open\]\)\)/);
  });
  it('fala a língua da barra: o branco, o fio, a sombra do bilhete e os cantos da barra', () => {
    const regra = css.slice(css.indexOf('html.com-troca .como-ver {'), css.indexOf('}', css.indexOf('html.com-troca .como-ver {')));
    expect(regra).toMatch(/border-radius: var\(--raio-barra\);/);
    expect(regra).toMatch(/background: var\(--branco\);/);
    expect(regra).toMatch(/box-shadow: var\(--sombra-bilhete\);/);
    expect(css).toMatch(/html \.como-ver:focus-visible,\s*html \.como-ver__forma:focus-visible \{\s*border-radius: var\(--raio-barra\);/);
  });
});

describe('o cartão “Como ver e filtrar”', () => {
  it('nasce da barra: o mesmo modelo do cartão Família, com a barra na base e Memórias marcada', () => {
    expect(pagina).toMatch(/<CartaoDaNavegacao id="como-ver" titulo="Como ver e filtrar">\s*<div class="como-ver__corpo" data-como-ver-corpo \/>/);
    expect(pagina).toMatch(/<BarraDeNavegacao slot="base" secao="explorar" caminho="\/explorar" [^>]*noCartao="memorias" \/>/);
    expect(barra).toMatch(/noCartao === 'memorias' \? \(\s*<ItemDaBarra href="\/explorar" simbolo="memorias" palavra="Memórias" atual="true" data-fechar-cartao \/>/);
  });
  it('as partes, nesta ordem: Como ver, De qual família, Em que ordem e, no fim, as linhas', () => {
    const ver = html.slice(html.indexOf('const ver = `'), html.indexOf('\n', html.indexOf('const ver = `')));
    expect(ver).toMatch(/\$\{texto\(rotulo\)\}<\/h3>[\s\S]*\$\{familiasNoCartao\}\$\{ordensNoCartao\}\$\{mais\}`;$/);
    expect(comoVer).toMatch(/De qual família<\/h3>/);
    expect(comoVer).toMatch(/Em que ordem<\/h3>/);
  });
  it('“Como ver” é uma grade de dois, com Capítulos, cada uma com uma linha do que é', () => {
    expect(css).toMatch(/\.como-ver__formas \{\s*display: grid;\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
    expect(html).toMatch(/\{ forma: 'linha', simbolo: 'linha-do-tempo', sobre: 'Por ano, com as décadas' \}/);
    expect(html).toMatch(/FORMA_DOS_CAPITULOS = \{ nome: 'Capítulos', simbolo: 'capitulos', sobre: 'Memórias juntadas como num livro' \}/);
    expect(html).toMatch(/\{ nome: FORMA_DOS_CAPITULOS\.nome, href: '\/capitulos', atual: atual === 'capitulos'/);
  });
  it('as famílias e as ordens são pílulas que quebram linha, nunca cortadas', () => {
    expect(comoVer).toMatch(/class="linha__opcoes linha__opcoes--etiquetas como-ver__familias"/);
    expect(comoVer).toMatch(/class="linha__opcoes linha__opcoes--etiquetas como-ver__ordens"/);
    expect(linhaCss).toMatch(/\.linha__opcoes--etiquetas \{\s*display: flex;\s*flex-wrap: wrap;/);
  });
  it('no fim, em linhas: filtrar, “Me mostre uma memória” e “Passar no modo TV”', () => {
    expect(comoVer).toMatch(/<button class="como-ver__linha" type="button" data-abrir-filtros>\$\{linha\(l\)\}<\/button>/);
    expect(controles).toMatch(/\{ nome: 'Filtrar por pessoa, tipo ou lugar', simbolo: 'filtrar', abrirFiltros: true[^}]*\},\s*\{ nome: NOMES_DAS_FORMAS\.acaso, simbolo: 'ao-acaso'[^}]*\},\s*\{ nome: 'Passar no modo TV', simbolo: 'tv'/);
  });
});

describe('a troca pelo cartão', () => {
  it('o conteúdo do cartão vem do modelo da região e acompanha cada troca', () => {
    expect(troca).toMatch(/template\[data-como-ver\]/);
    expect(troca).toMatch(/document\.addEventListener\('explorar:trocou', copiar\);/);
  });
  it('escolher troca a região com o movimento de sempre, no lugar da entrada do cartão no histórico', () => {
    expect(troca).toMatch(/history\.replaceState\(\{ explorar: true \}, '', endereco\)/);
    expect(troca).toMatch(/ligarComoVer\(\(endereco\) => trocar\(endereco, \{ empurrar: false, foco: '\.como-ver' \}\), daRegiao\);/);
  });
});

// Tudo o que o cartão oferece acontece dentro dele (Gui, 4/12, MEM-56): "Filtrar por pessoa, tipo ou lugar" era a
// única linha que fechava o cartão e abria outro painel na página. Agora troca o conteúdo do mesmo cartão.
describe('a etapa dos filtros, dentro do cartão', () => {
  const ligar = troca.slice(troca.indexOf('function ligarComoVer('), troca.indexOf('/** O endereço que um formulário dos filtros pede'));
  it('o cartão tem duas etapas, uma por vez: as formas de ver e, onde a lista tem filtro, os filtros', () => {
    expect(comoVer).toMatch(/const cartao = `<div class="como-ver__etapa" data-etapa="ver">\$\{ver\}<\/div>\$\{etapaDosFiltros\}`;/);
    expect(comoVer).toMatch(/<section class="como-ver__etapa" data-etapa="filtros" aria-labelledby="como-ver-filtros" hidden>/);
    expect(css).toMatch(/\.como-ver__etapa\[hidden\] \{\s*display: none;/);
    // Onde o cartão não tem filtro (o capítulo, o tema, a pessoa e /capitulos), não há a segunda etapa
    expect(comoVer).toMatch(/const etapaDosFiltros = filtrosNoCartao\s*\?/);
    expect(html.slice(html.indexOf('export function controlesDaListaHtml('))).not.toMatch(/filtrosNoCartao/);
  });
  it('a linha troca a etapa; não fecha o cartão nem abre o painel da página', () => {
    expect(comoVer).toMatch(/<button class="como-ver__linha" type="button" data-abrir-filtros>\$\{linha\(l\)\}<\/button>/);
    expect(ligar).toMatch(/return irPara\(passo\.matches\('\[data-abrir-filtros\]'\) \? 'filtros' : 'ver', porToque\);/);
    expect(troca).not.toMatch(/abrirOsFiltros|filtros\.open = true/);
  });
  it('"Voltar" no alto, na pílula do "Fechar", com o nome da etapa; o foco vai ao nome e volta à linha', () => {
    expect(comoVer).toMatch(/<button class="cartao-nav__fechar" type="button" data-voltar-ao-ver>\$\{simboloHtml\('voltar'\)\}Voltar<\/button><h3 class="como-ver__etapa-nome" id="como-ver-filtros" tabindex="-1">Filtrar<\/h3>/);
    expect(ligar).toMatch(/if \(nova === 'filtros'\) \{\s*cartao\.scrollTop = 0;\s*titulo\(\)\?\.focus\(\{ preventScroll: true \}\);/);
    expect(ligar).toMatch(/const linha = corpo\.querySelector<HTMLElement>\('\[data-abrir-filtros\]'\);/);
  });
  it('os filtros são o mesmo formulário do painel da fileira, sem o papel dele, e a ação com a conta vem no fim', () => {
    expect(controles).toMatch(/filtrosNoCartao: formulario\('filtros__cartao como-ver__filtros', 'data-filtros-do-cartao'\)/);
    expect(css).toMatch(/\.como-ver__filtros\.filtros__cartao \{[^}]*padding: 0;[^}]*background: none;/);
    expect(css).toMatch(/\.como-ver__filtros \.filtros__acoes > :is\(\.botao, span\) \{\s*flex: 1 0 100%;/);
    // "Ver as N memórias" fecha o cartão e leva ao resultado, como no painel
    expect(ligar).toMatch(/if \(passo\.matches\('\[data-ver-resultado\]'\)\) return verAsMemorias\(\);/);
  });
  it('cada escolha vale na hora, e a entrada do cartão fica por cima: fechar e voltar não desfazem nem saem da página', () => {
    expect(ligar).toMatch(/history\.replaceState\(\{ explorar: true \}, '', endereco\);\s*history\.pushState\(\{ \.\.\.estado, explorar: true \}, '', endereco\);/);
    expect(ligar).toMatch(/corpo\.addEventListener\('change'/);
    expect(ligar).toMatch(/corpo\.addEventListener\('submit'/);
    // "Limpar filtros" fica no cartão, como mais uma escolha
    expect(ligar).toMatch(/closest<HTMLAnchorElement>\('\[data-etapa="filtros"\] a\[href\]'\)/);
  });
  it('o conteúdo novo chega com os grupos abertos, a rolagem e o foco de antes, e a conta vai ao leitor de tela', () => {
    expect(ligar).toMatch(/const abertos = grupos\(\)\.map\(\(d\) => d\.open\);/);
    expect(ligar).toMatch(/cartao\.scrollTop = rolagem;/);
    expect(ligar).toMatch(/voz\.setAttribute\('aria-live', 'polite'\);/);
    // A conta vai pela voz do cartão, que é a voz do módulo de estado quando ele está aberto (MEM-62)
    expect(ligar).toMatch(/voz\.dataset\.voz = '';/);
    expect(troca).toMatch(/dizerFeito: \(\) => document\.querySelector\(`\$\{REGIAO\} \.linha__conta`\)\?\.textContent\?\.trim\(\) \|\| null,/);
  });
  it('fechado, o cartão volta às formas de ver', () => {
    expect(ligar).toMatch(/cartao\.addEventListener\('close', \(\) => \{\s*if \(etapa === 'ver'\) return;\s*etapa = 'ver';/);
  });
});

// O vão abaixo do botão (Gui, 4/12): a margem dele somava com o respiro do alto, a fileira vazia e o respiro de
// cima de cada forma de ver. Agora o grupo do botão termina a --e-6 do que vem depois, em toda lista.
describe('o vão abaixo de “Como ver e filtrar”', () => {
  const celular = css.slice(css.indexOf('html.com-troca .como-ver {'), css.indexOf('.como-ver__icone,'));
  it('o botão não tem margem embaixo; o grupo dele termina a --e-6, com as fichas e o tamanho a --e-2', () => {
    expect(celular).toMatch(/margin-block: var\(--e-4\) 0;/);
    expect(celular).toMatch(/:is\(\.linha__capa--explorar, \.capitulo__memorias-abre, \.vida__abre\) > \.controles \{\s*gap: var\(--e-2\);\s*padding-bottom: var\(--e-6\);/);
    expect(celular).toMatch(/> \.controles > :not\(\.como-ver\) \{\s*margin-top: 0;/);
  });
  it('quem vem depois começa sem respiro próprio, nas formas de ver do Explorar e das listas de dentro', () => {
    expect(celular).toMatch(/html\.com-troca \.linha__capa--explorar \{\s*padding-bottom: 0;/);
    for (const seletor of [
      'html.com-troca .linha__capa--explorar ~ :is(.lista, .mural, .sumario)',
      'html.com-troca .linha__capa--explorar ~ .linha__trilho:not(:has(.decadas)) > .ano:first-of-type',
      'html.com-troca .capitulo__memorias-abre ~ .capitulo__explorar > :is(.lista, .mural)',
      'html.com-troca :is(.capitulo__memorias-abre, .vida__abre) ~ .linha > .linha__trilho > .ano:first-of-type',
      'html.com-troca .vida__abre ~ .linha > .mural',
      'html.com-troca .capitulo__memorias-abre ~ .marcos',
      'html.com-troca .vida__abre ~ .vida',
    ])
      expect(celular).toContain(seletor);
  });
  it('só no celular e com o script: o computador e quem está sem script ficam como estavam', () => {
    const antes = css.slice(0, css.indexOf('html.com-troca .como-ver {'));
    expect(antes.slice(antes.lastIndexOf('@media')).startsWith('@media (max-width: 61.99rem) {')).toBe(true);
    expect(celular.slice(0, celular.indexOf('.como-ver__icone'))).not.toMatch(/@media/);
  });
});

// Linha C (MEM-51, Gui, 4/12): uma peça só para o botão e o cartão em todas as listas, sem segunda versão
describe('“Como ver e filtrar” em toda lista', () => {
  const listas = ['src/pages/capitulos/[id]/index.astro', 'src/pages/temas/[id].astro', 'src/pages/pessoas/[id]/index.astro'];
  it('o capítulo, o tema e a pessoa usam os controles da lista, e cada página põe o cartão da barra', () => {
    for (const caminho of [...listas, 'src/pages/capitulos/index.astro']) {
      const fonte = ler(caminho);
      expect(fonte, caminho).toMatch(/controlesDaListaHtml\(|comoVerHtml\(/);
      expect(fonte, caminho).toMatch(/<CartaoDaNavegacao id="como-ver" titulo="Como ver e filtrar">\s*<div class="como-ver__corpo" data-como-ver-corpo \/>\s*<BarraDeNavegacao slot="base" [^>]*noCartao="memorias" \/>/);
      expect(fonte, caminho).toMatch(/ligarTroca\(\);/);
      // As linhas de texto antigas de "Forma de ver" saíram
      expect(fonte, caminho).not.toMatch(/controle__nome rotulo suave" id="controle-forma"|<QuaisFotos /);
    }
  });
  it('os controles da lista são a mesma peça do Explorar, sem as famílias, com as duas ordens do tempo e o modo TV no fim', () => {
    const lista = html.slice(html.indexOf('export function controlesDaListaHtml('));
    expect(lista).toMatch(/comoVerHtml\(\{\s*resumo,\s*rotulo: p\.rotulo,\s*formas: p\.formas,\s*ordens,\s*tv: p\.tv,/);
    expect(lista).not.toMatch(/familias/);
    expect(html).toMatch(/export const ORDENS_DAS_LISTAS = \['recentes', 'antigas'\]/);
    expect(lista).toMatch(/\[\{ nome: 'Passar no modo TV', simbolo: 'tv', href: p\.tv \}\]/);
    // Uma peça só: comoVerHtml existe uma vez, e o Explorar também passa por ela
    expect(html.match(/export function comoVerHtml\(/g)).toHaveLength(1);
    expect(controles).toMatch(/comoVerHtml\(\{/);
  });
  it('em /capitulos não há mais a fila de abas: o botão no celular e o segmento no computador, com Capítulos marcada', () => {
    const sumario = ler('src/pages/capitulos/index.astro');
    expect(sumario).not.toMatch(/class="abas"/);
    expect(sumario).toMatch(/formasDoExplorar\(\(f\) => \(f === 'linha' \? '\/explorar' : `\/explorar\?ver=\$\{f\}`\), 'capitulos'\)/);
    expect(ler('src/visual/pecas.css')).not.toMatch(/^\.abas \{/m);
  });
  // Correção do Gui de 4/12: Capítulos é só mais uma forma de ver, com o alto das outras três
  it('/capitulos tem o alto do Explorar: “Memórias”, a conta, “Me mostre uma memória” e a fileira com Capítulos marcada', () => {
    const sumario = ler('src/pages/capitulos/index.astro');
    expect(sumario).toMatch(/<header class="linha__capa linha__capa--explorar miolo">[\s\S]*?<div class="controles">\s*<Fragment set:html=\{comoVer\.botao \+ comoVer\.fileira\} \/>\s*<\/div>\s*<\/header>/);
    // Sem regra de filtro por família nos capítulos: as pílulas, a ordem e “Filtrar” ficam fora só aqui
    const chamada = sumario.slice(sumario.indexOf('comoVerHtml({'), sumario.indexOf('});', sumario.indexOf('comoVerHtml({')));
    expect(chamada).not.toMatch(/familias|ordens|filtrar/);
    expect(chamada).toMatch(/\{ nome: 'Me mostre uma memória', simbolo: 'ao-acaso', href: acaso \}/);
    expect(chamada).toMatch(/\btv,/);
  });
  it('a conta do alto de /capitulos é a mesma do Explorar', () => {
    expect(contaDasMemorias(49, 1958, 2026)).toBe(contaDoExplorar([1958, 2026, ...Array(47).fill(2000)]));
    expect(contaDasMemorias(1, 1994, 1994)).toBe('1 memória · em 1994');
    expect(contaDasMemorias(0, null, null)).toBe('Nenhuma memória');
  });
  it('no celular, o botão “Como ver e filtrar” vai na largura inteira, mesmo com um resumo curto', () => {
    expect(css).toMatch(/@media \(max-width: 61\.99rem\) \{[\s\S]*?\.linha__capa--explorar \.controles \{\s*align-self: stretch;/);
  });
  it('a ordem escolhida vale em todas as formas de ver da lista, inclusive nos marcos e pela idade', () => {
    for (const caminho of listas) {
      const fonte = ler(caminho);
      expect(fonte, caminho).toMatch(/lerOrdemDaLista\(Astro\.url\.searchParams\)/);
      expect(fonte, caminho).not.toMatch(/ordem="recentes"/);
    }
    expect(ler('src/pages/capitulos/[id]/index.astro')).toMatch(/<ol class="marcos miolo" reversed=\{ordem === 'recentes'\}>/);
  });
});
