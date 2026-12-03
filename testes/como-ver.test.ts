// Memórias no celular (MEM-50, conceito B4 do Gui, 3/12/2026; docs/regras/explorar.md, "Como ver e filtrar"):
// no celular, com o script, o alto do Explorar é só “Memórias” com a conta colada, e os controles viram um botão
// só, que abre um cartão nascido da barra. Sem script e no computador, ficam os controles de sempre.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ler = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');
const html = ler('src/lib/explorar-html.ts');
const tela = ler('src/lib/explorar-tela.ts');
const pagina = ler('src/pages/explorar.astro');
const barra = ler('src/components/navegacao/BarraDeNavegacao.astro');
const troca = ler('src/lib/cliente/explorar-troca.ts');
const css = ler('src/visual/telas/explorar.css');
const linhaCss = ler('src/visual/telas/linha.css');
const comoVer = html.slice(html.indexOf('function comoVerHtml('), html.indexOf('return `${botao}<template data-como-ver>'));

describe('o alto do Explorar no celular', () => {
  it('mostra “Memórias” em serifa, com a conta colada; a assinatura continua como título para o leitor de tela', () => {
    expect(tela).toMatch(/<p class="linha__nome-celular" aria-hidden="true">Memórias<\/p>\$\{assinaturaHtml\(sobrenomes, true\)\}/);
    expect(css).toMatch(/\.linha__nome-celular \{\s*display: block;\s*order: -2;[^}]*font-family: var\(--serifa\);/);
    expect(css).toMatch(/\.linha__capa--explorar \.assinatura \{\s*position: absolute;[^}]*clip-path: inset\(50%\);/);
    expect(css).toMatch(/html\.com-troca \.linha__capa--explorar \.linha__conta \{\s*order: -1;/);
  });
  it('as décadas continuam paradas, com o ano grande; só sai a linha “Ir para a década”', () => {
    expect(html).not.toMatch(/comDecadas|decadasHtml/);
    expect(linhaCss).not.toMatch(/controle__nome--decadas/);
    expect(linhaCss).toMatch(/\.decadas \{/);
  });
});

describe('o botão “Como ver e filtrar”', () => {
  it('é um botão só, com o resumo do que está valendo, e abre o cartão', () => {
    expect(comoVer).toMatch(/<button class="como-ver" type="button" data-abrir-cartao="como-ver" aria-haspopup="dialog">/);
    expect(comoVer).toMatch(/<span class="como-ver__nome">Como ver e filtrar<\/span><span class="como-ver__resumo">\$\{texto\(resumo\)\}/);
    // O resumo: a forma, as famílias e a ordem, com o nome curto
    expect(comoVer).toMatch(/const resumo = \[NOMES_DAS_FORMAS\[forma\], familias, ORDENS_NO_RESUMO\[filtros\.ordem\]/);
    expect(html).toMatch(/recentes: 'Mais recentes', antigas: 'Mais antigas'/);
    expect(comoVer).toMatch(/'Família completa'/);
  });
  it('só aparece no celular e com o script; no lugar dele saem as famílias, as abas, as saídas e a ordem', () => {
    expect(css).toMatch(/\.como-ver,\s*\.linha__nome-celular \{\s*display: none;/);
    expect(css).toMatch(/@media \(max-width: 61\.99rem\) \{[\s\S]*html\.com-troca \.como-ver \{\s*display: flex;/);
    expect(css).toMatch(/html\.com-troca \.controles__familias,\s*html\.com-troca \.controles__formas,\s*html\.com-troca \.controles__ferramentas > \.ordenar \{\s*display: none;/);
    // Os filtros abrem pelo cartão, no alto da página, e somem de novo quando fecham
    expect(css).toMatch(/html\.com-troca \.controles__ferramentas:not\(:has\(> \.filtros\[open\]\)\) \{\s*display: none;/);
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
    const cartao = html.slice(html.indexOf('const cartao = `'), html.indexOf('\n', html.indexOf('const cartao = `')));
    expect(cartao).toMatch(/Como ver<\/h3>[\s\S]*\$\{familiasHtml\}\$\{ordens\}\$\{mais\}/);
    expect(comoVer).toMatch(/De qual família<\/h3>/);
    expect(comoVer).toMatch(/Em que ordem<\/h3>/);
  });
  it('“Como ver” é uma grade de dois, com Capítulos, cada uma com uma linha do que é', () => {
    expect(css).toMatch(/\.como-ver__formas \{\s*display: grid;\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
    expect(html).toMatch(/\{ forma: 'linha', simbolo: 'linha-do-tempo', sobre: 'Por ano, com as décadas' \}/);
    expect(comoVer).toMatch(/href="\/capitulos"><span class="como-ver__forma-icone">\$\{simboloHtml\('capitulos'\)\}<\/span><span class="como-ver__forma-nome">Capítulos<\/span><span class="como-ver__forma-sobre">Memórias juntadas como num livro/);
  });
  it('as famílias e as ordens são pílulas que quebram linha, nunca cortadas', () => {
    expect(comoVer).toMatch(/class="linha__opcoes linha__opcoes--etiquetas como-ver__familias"/);
    expect(comoVer).toMatch(/class="linha__opcoes linha__opcoes--etiquetas como-ver__ordens"/);
    expect(linhaCss).toMatch(/\.linha__opcoes--etiquetas \{\s*display: flex;\s*flex-wrap: wrap;/);
  });
  it('no fim, em linhas: filtrar, “Me mostre uma memória” e “Ver no modo TV”', () => {
    expect(comoVer).toMatch(/<button class="como-ver__linha" type="button" data-abrir-filtros>\$\{linha\('', 'filtrar', 'Filtrar por pessoa, tipo ou lugar'/);
    expect(comoVer).toMatch(/'Ver no modo TV'/);
    expect(comoVer).toMatch(/NOMES_DAS_FORMAS\[f\]/);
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
  it('“Filtrar” fecha o cartão e abre os filtros de hoje, na página', () => {
    expect(troca).toMatch(/evento\.target\.closest\('\[data-abrir-filtros\]'\)/);
    expect(troca).toMatch(/details\.filtros`\);[\s\S]*filtros\.open = true;/);
  });
});
