// A versão do site e o que a mostra (docs/regras/site.md, "Versão e nomes"; conceito da linha G, direção GA, com
// as artes do Ipê, Gui, 8/12): a fonte única no package.json, as flores do Ipê, o selo do rodapé, o cartão Sobre, a
// última linha do cartão Você, o recado do Início e o simulador de versão, que nunca vale na produção.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import pacote from '../package.json';
import {
  FLORES_DO_IPE,
  FRASE_DO_SOBRE,
  FRASE_DO_VERSO,
  VERSAO_DO_SITE,
  VERSO,
  enderecoDaArte,
  entradasDoSite,
  entradasDoVerso,
  lerVersao,
  linhaDoVerso,
  marcaDaVersao,
  mostraORecadoDaVersao,
  versaoSimulada,
} from '../src/lib/versao';

const ler = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');
const esqueleto = ler('src/layouts/Visual.astro');
const changelog = ler('docs/changelog.md');

describe('a versão tem uma fonte só', () => {
  it('é o version do package.json, MAIOR.MENOR.CORREÇÃO, e o lock diz o mesmo', () => {
    expect(VERSAO_DO_SITE.numero).toBe(pacote.version);
    expect(pacote.version).toMatch(/^\d+\.\d+\.\d+$/);
    const lock = JSON.parse(ler('package-lock.json'));
    expect(lock.version).toBe(pacote.version);
    expect(lock.packages[''].version).toBe(pacote.version);
  });
  it('a versão de agora tem a sua entrada no changelog do site', () => {
    const entradas = entradasDoSite(changelog);
    expect(entradas.map((e) => e.numero)).toContain(pacote.version);
    expect(entradas[0]!.numero).toBe(pacote.version);
  });
  it('ninguém escreve o número da versão à mão: quem mostra lê de src/lib/versao.ts', () => {
    for (const arquivo of ['src/layouts/Visual.astro', 'src/pages/index.astro', 'src/pages/sobre.astro', 'src/components/visual/SeloDaVersao.astro', 'src/components/visual/FichaDoSobre.astro']) {
      expect(ler(arquivo), arquivo).not.toMatch(/\b\d+\.\d+\.\d+\b/);
    }
  });
  it('o Verso de visual.md é o mesmo do código', () => {
    expect(ler('docs/visual.md')).toContain(`versão **${VERSO.versao} "${VERSO.nome}"**`);
    expect(linhaDoVerso()).toBe('Sistema visual Verso 1.1 · Urucum');
  });
});

describe('as flores do Ipê', () => {
  it('1.0 é o Ipê em folha; cada MENOR floresce numa cor, e cada flor tem a sua arte', () => {
    expect(FLORES_DO_IPE.map((f) => [f.nome, f.arte])).toEqual([
      ['Ipê', 'folha'],
      ['Ipê-amarelo', 'amarelo'],
      ['Ipê-rosa', 'rosa'],
      ['Ipê-roxo', 'roxo'],
      ['Ipê-branco', 'branco'],
    ]);
    for (const f of FLORES_DO_IPE) {
      expect(enderecoDaArte(f.arte)).toBe(`/versao/ipe-${f.arte}.svg`);
      expect(existsSync(new URL(`../public${enderecoDaArte(f.arte)}`, import.meta.url)), f.arte).toBe(true);
    }
    expect(existsSync(new URL(`../public${VERSO.arte}`, import.meta.url))).toBe(true);
  });
  it('as artes têm cor fixa e chegam limpas: sem script, sem endereço de fora e sem o manifesto de origem', () => {
    for (const arquivo of [...FLORES_DO_IPE.map((f) => enderecoDaArte(f.arte)), VERSO.arte]) {
      const svg = ler(`public${arquivo}`);
      expect(svg, arquivo).toMatch(/^<svg /);
      expect(svg, arquivo).not.toMatch(/<script|<foreignObject|<metadata|https?:\/\/(?!www\.w3\.org)|currentColor|var\(--/i);
      // Abaixo de 64 KB, para o selo do rodapé não pesar na página
      expect(svg.length, arquivo).toBeLessThan(64 * 1024);
    }
  });
  it('a CORREÇÃO não muda a flor; a 1.0 não floresce; acabando as flores, fica o nome da árvore', () => {
    expect(lerVersao('1.0.0')!.flor.nome).toBe('Ipê');
    expect(lerVersao('1.0.0')!.floresceu).toBe(false);
    expect(lerVersao('1.1.0')!.flor).toEqual({ nome: 'Ipê-amarelo', arte: 'amarelo' });
    expect(lerVersao('1.1.3')!.flor.nome).toBe('Ipê-amarelo');
    expect(lerVersao('1.1.3')!.floresceu).toBe(true);
    expect(lerVersao('1.5.0')!.flor.nome).toBe('Ipê');
    expect(lerVersao('1.5.0')!.floresceu).toBe(false);
    expect(lerVersao('versão')).toBeUndefined();
  });
});

describe('o recado do Início', () => {
  it('aparece uma vez por MENOR que floresceu, neste aparelho', () => {
    const amarelo = lerVersao('1.1.0')!;
    expect(mostraORecadoDaVersao(amarelo, undefined)).toBe(true);
    expect(mostraORecadoDaVersao(amarelo, '1.0')).toBe(true);
    expect(mostraORecadoDaVersao(amarelo, marcaDaVersao(amarelo))).toBe(false);
    // A correção 1.1.1 não anuncia de novo
    expect(mostraORecadoDaVersao(lerVersao('1.1.1')!, '1.1')).toBe(false);
    expect(mostraORecadoDaVersao(lerVersao('1.0.0')!, undefined)).toBe(false);
  });
  it('diz que a flor floresceu, com a arte da flor nova, leva ao que mudou e não aparece com a carta', () => {
    const inicio = ler('src/pages/index.astro');
    expect(inicio).toMatch(/const recadoDaVersao = versaoNova && !cartaNoAlto;/);
    expect(inicio).toMatch(/<a class="versao-nova" href="\/sobre#o-que-mudou">/);
    expect(inicio).toMatch(/<ArteDaVersao arte=\{versao\.flor\.arte\} \/>/);
    expect(inicio).toMatch(/O \{versao\.flor\.nome\} floresceu/);
    expect(inicio).toMatch(/O que mudou no site nesta versão/);
    // O simulador mostra sem gravar a marca
    expect(inicio).toMatch(/if \(recadoDaVersao && !versaoSimulada\) Astro\.cookies\.set\(COOKIE_DA_VERSAO_VISTA/);
  });
});

describe('o selo, o Sobre e o cartão Você', () => {
  it('o selo fica na linha do acervo, no rodapé, e abre o Sobre; sem script, leva a /sobre', () => {
    const rodape = esqueleto.slice(esqueleto.indexOf('<footer class="rodape"'), esqueleto.indexOf('</footer>'));
    expect(rodape).toMatch(/<div class="rodape__linha">\s*<p class="rodape__acervo">Acervo privado da família\. Você entrou como \{usuario\.nome\}\.<\/p>\s*<SeloDaVersao versao=\{versao\} \/>/);
    const selo = ler('src/components/visual/SeloDaVersao.astro');
    expect(selo).toMatch(/<a class="selo-versao" href="\/sobre" data-abrir-cartao="sobre"/);
    expect(selo).toMatch(/aria-label=\{`Sobre o Memórias: versão \$\{versao\.flor\.nome\}, \$\{versao\.numero\}`\}/);
  });
  it('o selo é uma pílula de fio, sem fundo; o número em mono, na tinta suave', () => {
    const pecas = ler('src/visual/pecas.css');
    const regra = (nome: string) => pecas.slice(pecas.indexOf(`${nome} {`), pecas.indexOf('}', pecas.indexOf(`${nome} {`)));
    expect(regra('.selo-versao')).toMatch(/box-shadow: inset 0 0 0 1px var\(--fio\)/);
    expect(regra('.selo-versao')).not.toMatch(/background/);
    // A arte entra solta, sem o círculo pastel atrás (Gui, 8/12)
    expect(regra('.selo-versao__icone')).not.toMatch(/background|border-radius/);
    expect(regra('.ficha-sobre__icone')).not.toMatch(/background|box-shadow/);
    expect(regra('.selo-versao__numero')).toMatch(/font-family: var\(--mono\)[\s\S]*color: var\(--tinta-suave\)/);
  });
  it('o Sobre mostra a arte, “Memórias”, a versão, a linha do Verso e a frase do Gui', () => {
    expect(FRASE_DO_SOBRE).toBe('O acervo das famílias Bayara e Bracarense, contado por quem estava lá.');
    const ficha = ler('src/components/visual/FichaDoSobre.astro');
    expect(ficha).toMatch(/<ArteDaVersao arte=\{versao\.flor\.arte\} \/>/);
    expect(ficha).toMatch(/>Memórias<\/Titulo>/);
    expect(ficha).toMatch(/\{versao\.flor\.nome\} <span class="ficha-sobre__numero">\{versao\.numero\}<\/span>/);
    expect(ficha).toMatch(/\{linhaDoVerso\(\)\}/);
    expect(ficha).toMatch(/\{FRASE_DO_SOBRE\}/);
  });
  it('o Sobre é um cartão da navegação, fora do modo TV, e a página /sobre traz o mesmo e o que mudou', () => {
    expect(esqueleto).toMatch(/\{!palco && <CartaoSobre versao=\{versao\} \/>\}/);
    const cartao = ler('src/components/navegacao/CartaoSobre.astro');
    expect(cartao).toMatch(/<dialog class="cartao-nav cartao-nav--sobre"[^>]*data-cartao=\{id\}>/);
    expect(cartao).toMatch(/const id = de === 'verso' \? 'verso' : 'sobre';/);
    const pagina = ler('src/pages/sobre.astro');
    expect(pagina).toMatch(/<FichaDoSobre de=\{de\} versao=\{versao\} idDoTitulo="sobre-titulo" nivel=\{1\} \/>/);
    expect(pagina).toMatch(/<OQueMudou entradas=\{entradas\} \/>/);
    expect(ler('src/components/OQueMudou.astro')).toMatch(/id="o-que-mudou"/);
  });
  it('do cartão Sobre dá para ir à página /sobre: o do site à aba Memórias, o do Verso à aba Verso (Gui, 8/12)', () => {
    const cartao = ler('src/components/navegacao/CartaoSobre.astro');
    expect(cartao).toMatch(/href: '\/sobre#o-que-mudou', texto: 'Ver o que mudou em cada versão'/);
    expect(cartao).toMatch(/href: '\/sobre\?de=verso#o-que-mudou', texto: 'Ver o que mudou no Verso'/);
    expect(cartao).toMatch(/<p class="cartao-sobre__mudou"><a class="acao acao--quieta" href=\{mudou\.href\}>\{mudou\.texto\}<\/a><\/p>/);
    const pagina = ler('src/pages/sobre.astro');
    expect(pagina).toMatch(/<nav class="segmento pagina-sobre__abas" aria-label="Sobre o quê">/);
    expect(pagina).toMatch(/\{ de: 'site', texto: 'Memórias', href: '\/sobre' \}/);
    expect(pagina).toMatch(/\{ de: 'verso', texto: 'Verso', href: '\/sobre\?de=verso' \}/);
    expect(pagina).toMatch(/de === 'verso' \? entradasDoVerso\(changelog\) : entradasDoSite\(changelog\)/);
  });
  it('o “Fechar” do Sobre não cresce com o cartão na TV: fica do tamanho do dos outros cartões (Gui, 8/12)', () => {
    expect(ler('src/visual/pecas.css')).not.toMatch(/\.cartao-nav--sobre \.cartao-nav__fechar/);
  });
  it('o selo do Verso abre o Sobre do Verso, no mesmo cartão; sem script, leva à aba Verso da /sobre', () => {
    const selo = ler('src/components/visual/SeloDoVerso.astro');
    expect(selo).toMatch(/<a class="selo-versao selo-versao--verso" href="\/sobre\?de=verso" data-abrir-cartao="verso"/);
    const sistema = ler('src/pages/sistema.astro');
    expect(sistema).toMatch(/<CartaoSobre de="verso" \/>/);
    expect(FRASE_DO_VERSO).toBe('O verso da foto, onde alguém escreveu quem estava e quando.');
    const ficha = ler('src/components/visual/FichaDoSobre.astro');
    expect(ficha).toMatch(/>Verso<\/Titulo>/);
    expect(ficha).toMatch(/\{FRASE_DO_VERSO\}/);
    const changelog = ler('docs/changelog.md');
    expect(entradasDoVerso(changelog)[0]!.numero).toBe(VERSO.versao);
    expect(entradasDoSite(changelog)[0]!.numero).toBe(VERSAO_DO_SITE.numero);
  });
  it('no celular nasce embaixo; no computador fica no meio; na TV cresce na mesma proporção', () => {
    const css = ler('src/visual/estrutura.css');
    const computador = css.slice(css.indexOf('@media (min-width: 62rem)'));
    expect(computador).toMatch(/\.cartao-nav--sobre \{\s*--cartao-origem: center;\s*inset: 0;\s*width: 25rem;/);
    const tv = css.slice(css.indexOf('@media (min-width: 100rem)'));
    expect(tv).toMatch(/\.cartao-nav--sobre \{\s*--sobre: 1\.6;\s*width: 40rem;/);
  });
  it('sem itens no cartão, o foco do teclado e do controle começa no “Fechar”', () => {
    const cartoes = ler('src/lib/cliente/cartoes.ts');
    expect(cartoes).toMatch(/\?\?\s*alvo\.querySelector<HTMLElement>\('\[data-fechar-cartao\]'\)/);
    // O link para o que mudou, embaixo do Sobre, não toma o lugar do “Fechar”
    expect(cartoes).toMatch(/alvo\.classList\.contains\('cartao-nav--sobre'\) \? null :/);
    // O item que abre outro cartão não é seguido como link
    expect(cartoes).toMatch(/:not\(\[data-abrir-cartao\]\)/);
  });
  it('o cartão Você termina com “Sobre o Memórias”, depois de um fio, e abre o mesmo Sobre', () => {
    const voce = esqueleto.slice(esqueleto.indexOf('<CartaoDaNavegacao id="voce"'), esqueleto.indexOf('</CartaoDaNavegacao>', esqueleto.indexOf('<CartaoDaNavegacao id="voce"')));
    expect(voce).toMatch(/<ul class="cartao-nav__lista cartao-nav__lista--sobre">[\s\S]*nome="Sobre o Memórias" descricao=\{`Versão \$\{versao\.flor\.nome\}, \$\{versao\.numero\}`\} abrir="sobre"/);
    expect(voce.trim().endsWith('</ul>')).toBe(true);
  });
});

describe('o simulador de versão', () => {
  it('nunca vale na produção, com qualquer valor', () => {
    expect(versaoSimulada('1.1.0', 'producao')).toBeUndefined();
    expect(versaoSimulada('1.1.0', 'outro')).toBeUndefined();
    expect(versaoSimulada('1.1.0', 'previa')!.flor.nome).toBe('Ipê-amarelo');
    expect(versaoSimulada('1.1.0', 'homologa')!.numero).toBe('1.1.0');
    expect(versaoSimulada('x', 'desenvolvimento')).toBeUndefined();
  });
  it('a guarda da produção confere a recusa e quem lê a “versao” do endereço (regra 17)', () => {
    const guarda = ler('scripts/confere-producao.mjs');
    expect(guarda).toMatch(/\/\/ 17\. O simulador de versão/);
    expect(ler('src/lib/servidor/versao-do-pedido.ts')).toMatch(/versaoSimulada\(url\.searchParams\.get\('versao'\), ambiente\(\)\)/);
  });
});
