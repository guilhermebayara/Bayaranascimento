// Regras que nasceram das respostas do Gui ao QA de design de 17/11/2026, nos capítulos e nos temas
// (docs/historico/qa/2026-11-17-perguntas.md, P60 a P83).
import { describe, expect, it } from 'vitest';
import {
  FORMAS_DO_CAPITULO,
  NOMES_DAS_FORMAS_DO_CAPITULO,
  achaNaBusca,
  detalheDoCruzamento,
  enderecoDoCapitulo,
  lerFormaDoCapitulo,
  ordemDeMarcar,
  resumoDoCapitulo,
  tituloDasMemorias,
  type Capitulo,
} from '../src/lib/capitulos';

// A leitura de arquivos segue o jeito de testes/visual.test.ts, que não pede os tipos do Node
const fs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fs)) as { readFileSync: (caminho: URL, codificacao: string) => string };
const ler = (caminho: string) => readFileSync(new URL(`../${caminho.replace(/\[/g, '%5B').replace(/\]/g, '%5D')}`, import.meta.url), 'utf8');

const css = ler('src/visual/telas/capitulo.css');
const capitulo = (c: Partial<Capitulo>): Capitulo =>
  ({ id: 'c', titulo: 'C', modo: 'reunido', inicio: null, fim: null, dentroDe: null, temas: [], pessoas: [], familias: [], nucleos: [], visibilidade: 'todos', abertura: '', ...c }) as Capitulo;

describe('a lista de capítulos', () => {
  const lista = ler('src/pages/capitulos/index.astro');
  it('P60: continua do mais antigo para o mais recente, como um sumário', () => {
    expect(lista).toContain('.sort((a, b) => a.ordem - b.ordem)');
  });
  it('P61: o título de cada linha tem o tamanho de item de lista', () => {
    expect(css).toMatch(/\n\.entrada-de-capitulo__titulo \{\s*font-size: var\(--t-titulo-3\);/);
    expect(css).not.toMatch(/entrada-de-capitulo[^{]*\{[^}]*--t-titulo-2/);
  });
  // P62 mudou na correção do Gui de 4/12 (linha C): Capítulos é só mais uma forma de ver. O alto é o do Explorar,
  // e o cabeçalho próprio, que ficava parado com o mouse, saiu: nada do sumário fica parado
  it('P62: o alto é o mesmo das outras formas de ver, e nada do sumário fica parado', () => {
    expect(lista).toMatch(/<header class="linha__capa linha__capa--explorar miolo">\s*<p class="linha__nome" aria-hidden="true">Memórias<\/p>/);
    expect(lista).toMatch(/<p class="linha__conta">\{conta\}<\/p>\s*<a class="acao acao--quieta linha__acaso" href=\{acaso\}>/);
    expect(lista).not.toMatch(/sumario__abre|sumario__frase|class="serifa t-1"/);
    expect(css).not.toMatch(/position:\s*sticky/);
  });
  it('a conta e as duas ações ficam numa linha no alto da lista, sem título grande', () => {
    expect(lista).toMatch(/<div class="sumario__cabeca">\s*<p class="sumario__conta">[\s\S]*?<p class="sumario__acoes">\s*<a class="acao acao--quieta" href="\/capitulos\/novo">\s*Novo capítulo/);
    expect(lista).toMatch(/<a class="acao acao--quieta" href="#temas">\s*Ver os temas/);
    // A conta do alto é a do Explorar, na mesma leitura dos capítulos (nenhuma leitura nova)
    expect(lista).toMatch(/const \[\{ resumos, cores, memorias \}, temas\] = await Promise\.all\(\[sumarioDosCapitulos\(usuario, capitulos\), listarTemasVisiveis\(usuario\)\]\);/);
    expect(lista).not.toMatch(/coresDosCapitulosNoBanco|resumosDosCapitulos/);
  });
  it('P63: toda linha tem o ponto, e o da época é cinza, para os selos alinharem', () => {
    expect(css).toMatch(/\n\.entrada-de-capitulo__dados::before \{[^}]*border: 2px solid color-mix\(in srgb, var\(--tinta-suave\) 45%, transparent\);/);
    expect(css).toMatch(/\.entrada-de-capitulo\[data-com-cor\] \.entrada-de-capitulo__dados::before \{\s*border-color: var\(--trilho-ponto, var\(--vivo\)\);/);
  });
  it('P64: os temas continuam no fim, com um atalho no alto que desce até eles', () => {
    expect(lista).toMatch(/temas\.length > 0 && \(\s*<a class="acao acao--quieta" href="#temas">\s*Ver os temas/);
    // A âncora é da parte dos temas (o endereço /temas leva a ela)
    expect(lista).toContain('<section class="temas" id="temas"');
    expect(lista.indexOf('id="temas"')).toBeGreaterThan(lista.indexOf('class="indice"'));
  });
});

describe('a página do capítulo', () => {
  const pagina = ler('src/pages/capitulos/[id]/index.astro');
  const capa = pagina.slice(pagina.indexOf('<header class="capitulo__capa miolo">'), pagina.indexOf('</header>'));
  const abre = capa.slice(capa.indexOf('<div class="capitulo__abre">'), capa.indexOf('capitulo__indices'));

  it('P65: a frase de abertura vem antes das ações, na ordem da marcação', () => {
    // Linha C (MEM-51): o cabeçalho é um bloco só, sem peças paradas, e a ordem é a mesma nas duas larguras
    expect(abre.indexOf('capitulo__abertura')).toBeGreaterThan(0);
    expect(abre.indexOf('capitulo__abertura')).toBeLessThan(abre.indexOf('<p class="capitulo__acoes">'));
    expect(css).not.toContain('capitulo__parado');
    expect(css).not.toContain('capitulo__rolagem');
  });
  it('P66: cada nome de "Quem aparece" continua sendo um link, na parte do fim da página', () => {
    const gente = pagina.slice(pagina.indexOf('<section class="capitulo__gente miolo"'));
    expect(gente).toMatch(/<p class="capitulo__nomes ficha">[\s\S]*?<a href=\{`\/pessoas\/\$\{id\}`\}>/);
    expect(css).toMatch(/\.capitulo__gente \.capitulo__nomes \{[^}]*line-height: var\(--toque\);/);
    // O cabeçalho leva até ela
    expect(abre).toMatch(/<a class="acao acao--quieta" href="#quem-aparece">\s*Ver quem aparece/);
  });
  it('P67: o botão cheio é o de contar, e editar é texto', () => {
    expect(capa).toMatch(/capitulo\.modo === 'reunido' && \(\s*<a class="botao" href=\{`\/nova\?capitulo=\$\{capitulo\.id\}`\}>\s*<span>Contar uma memória <span class="botao__junto">neste capítulo<\/span><\/span>/);
    expect(capa).toMatch(/<a class="acao" href=\{`\/capitulos\/\$\{capitulo\.id\}\/editar`\}>\s*\{nomeDoEditar\}/);
    // A exceção da D6 (MEM-67): só o reunido ainda vazio tem "Escolher memórias" como botão cheio; um botão cheio
    // por caso. O HTML de cada caso é conferido em testes/mem67-ajustes.test.ts
    expect(capa.match(/class="botao"/g)).toHaveLength(2);
    expect(capa).toMatch(/reunidoVazio \? \(\s*<>\s*<a class="botao" href=\{`\/capitulos\/\$\{capitulo\.id\}\/editar`\}>\s*Escolher memórias\s*<\/a>\s*<a class="acao" href=\{`\/nova\?capitulo=\$\{capitulo\.id\}`\}>/);
    expect(pagina).toMatch(/const reunidoVazio = capitulo\.modo === 'reunido' && memorias\.length === 0;/);
  });
  it('P68: o cabeçalho fica na largura toda e rola com a página; as memórias vêm embaixo', () => {
    // Linha C (MEM-51): nada do capítulo fica parado, nem o alto do sumário (correção do Gui de 4/12)
    expect(css).not.toMatch(/position:\s*sticky/);
    expect(pagina.indexOf('</header>')).toBeLessThan(pagina.indexOf('class="capitulo__memorias"'));
    // No computador, o que o capítulo é à esquerda e os índices à direita
    expect(css).toMatch(/\.capitulo__abre \{\s*grid-column: 1 \/ span 7;/);
    expect(css).toMatch(/\.capitulo__indices \{\s*grid-column: 9 \/ -1;/);
  });
  it('P69: a forma de ver fica na própria página, com o atalho para o modo TV', () => {
    expect(FORMAS_DO_CAPITULO).toEqual(['linha', 'mural', 'lista']);
    expect(NOMES_DAS_FORMAS_DO_CAPITULO.mural).toBe('Mural de fotos');
    // 46-N7: a primeira forma tem o nome da página da pessoa
    expect(NOMES_DAS_FORMAS_DO_CAPITULO.linha).toBe('Linha do tempo');
    expect(lerFormaDoCapitulo(new URLSearchParams(''))).toBe('linha');
    expect(lerFormaDoCapitulo(new URLSearchParams('ver=lista'))).toBe('lista');
    // O que não é forma de ver do capítulo cai na linha do tempo, e o endereço antigo dos marcos também
    // (uma linha do tempo só, Gui, 8/12)
    expect(lerFormaDoCapitulo(new URLSearchParams('ver=tv'))).toBe('linha');
    expect(lerFormaDoCapitulo(new URLSearchParams('ver=marcos'))).toBe('linha');
    expect(enderecoDoCapitulo('natais', 'linha')).toBe('/capitulos/natais');
    expect(enderecoDoCapitulo('natais')).toBe('/capitulos/natais');
    expect(enderecoDoCapitulo('natais', 'mural')).toBe('/capitulos/natais?ver=mural');
    expect(pagina).not.toContain('Ver no Explorar');
    // Linha C (MEM-51): o modo TV entra pela mesma peça de controles das listas
    expect(pagina).toMatch(/controlesDaListaHtml\(/);
    expect(pagina).toMatch(/tv: [^\n]*`\/explorar\?capitulo=\$\{capitulo\.id\}&ver=tv`/);
    expect(pagina).toMatch(/data-explorar>/);
    expect(pagina).toMatch(/import \{ ligarTroca \} from '\.\.\/\.\.\/\.\.\/lib\/cliente\/explorar-troca';\s*ligarTroca\(\);/);
    // As três formas leem as mesmas memórias, só as publicadas que a pessoa vê (memoriasDoCapitulo)
    expect(pagina).toMatch(/memoriasDoCapitulo\(usuario, capitulo, capitulos\)/);
    expect(pagina).not.toMatch(/memoriasDosMarcos/);
    expect(pagina).toMatch(/<Mural memorias=\{memorias\}/);
    expect(pagina).toMatch(/<Lista memorias=\{memorias\}/);
  });
  it('P70: o capítulo de dentro diz de qual faz parte acima do título', () => {
    expect(abre).toMatch(/maior && \(\s*<a class="capitulo__maior rotulo" href=\{`\/capitulos\/\$\{maior\.id\}`\}>\s*Capítulo de “\{maior\.titulo\}”/);
    expect(abre.indexOf('capitulo__maior')).toBeLessThan(abre.indexOf('<h1'));
    expect(pagina).not.toContain('Parte de');
    expect(css).toMatch(/\.capitulo__maior \{[^}]*min-height: var\(--toque\);/);
  });
  it('P71: a época não chama as memórias de "do capítulo"', () => {
    expect(tituloDasMemorias(capitulo({ modo: 'epoca' }), 4)).toBe('Memórias da época');
    expect(tituloDasMemorias(capitulo({ modo: 'epoca', pessoas: ['giovanna'] }), 4)).toBe('Memórias do capítulo');
    expect(tituloDasMemorias(capitulo({}), 4)).toBe('Memórias do capítulo');
    expect(tituloDasMemorias(capitulo({}), 0)).toBe('Memórias');
  });
  it('P73 e 46-N9: "Aconteceu neste período" diz só a exceção, que é o "em parte"', () => {
    expect(detalheDoCruzamento('inteiro')).toBeUndefined();
    expect(detalheDoCruzamento('parte')).toBe('em parte neste período');
    expect(pagina).toContain('detalhe={detalheDoCruzamento(como)}');
  });
  it('uma linha do tempo só (Gui, 19/11 e 8/12): a do Explorar, sem trilhos e sem época, com a faixa de décadas', () => {
    expect(pagina).toMatch(/<Linha memorias=\{memorias\} capitulos=\{outrosCapitulos\} [^>]*trilhos=\{false\} decadas \/>/);
    // Sem numeração: os marcos saíram de vez, da página e do CSS
    expect(pagina).not.toMatch(/class="marcos|marco__numero|numero: lista\.length/);
    expect(css).not.toMatch(/\.marcos?\b|\.marco__/);
    // O endereço antigo #marcos continua chegando às memórias
    expect(pagina).toMatch(/<h2 class="serifa t-2" id="marcos">/);
  });
});

describe('a página do tema', () => {
  const tema = ler('src/pages/temas/[id].astro');
  it('P81: o nome e os capítulos no alto, como índice ao lado no computador, e as memórias na largura toda', () => {
    // Linha C (MEM-51): o tema usa o mesmo cabeçalho do capítulo
    expect(tema).toContain('<header class="capitulo__capa miolo">');
    expect(tema.indexOf('class="capitulo__indices"')).toBeLessThan(tema.indexOf('class="capitulo__memorias"'));
    expect(tema.indexOf('</header>')).toBeLessThan(tema.indexOf('class="capitulo__memorias"'));
  });
  it('P82: tem as mesmas formas de ver da página da pessoa', () => {
    expect(tema).toMatch(/formas: FORMAS_DA_PESSOA\.map\(\(f\) => \(\{ opcao: f, nome: NOMES_DAS_FORMAS\[f\], href: `\$\{enderecoDoTema\(f, daOrdem\)\}#memorias-do-tema`/);
    expect(tema).toMatch(/import \{ ligarTroca \} from '\.\.\/\.\.\/lib\/cliente\/explorar-troca';\s*ligarTroca\(\);/);
    for (const peca of ['<Linha ', '<Mural ', '<Lista ']) expect(tema).toContain(peca);
  });
  it('P83: a linha de cada capítulo é igual à do sumário, com o período e a conta', () => {
    expect(tema).toMatch(/<Entrada href=\{`\/capitulos\/\$\{c\.id\}`\} titulo=\{c\.titulo\} selo=\{nomeDoModo\(c\)\} periodo=\{r\.periodo\} detalhe=\{contar\(r\.memorias\)\}/);
    expect(ler('src/pages/capitulos/index.astro')).toContain('sumarioDosCapitulos(usuario, capitulos)');
    const natais = capitulo({ id: 'natais' });
    const dentro = capitulo({ id: 'na-vo', dentroDe: 'natais' });
    const memorias = [
      { ano: 1994, mes: 12, capitulos: ['na-vo'] },
      { ano: 2025, mes: 12, capitulos: ['natais'] },
      { ano: 2000, mes: 1, capitulos: [] },
    ];
    // O reunido conta as memórias dele e as dos capítulos de dentro
    expect(resumoDoCapitulo(natais, [natais, dentro], memorias)).toEqual({ periodo: 'dez de 1994 a dez de 2025', ordem: 199412, memorias: 2 });
    const epoca = capitulo({ id: 'anos-90', modo: 'epoca', inicio: { ano: 1990 }, fim: { ano: 1999 } } as Partial<Capitulo>);
    expect(resumoDoCapitulo(epoca, [epoca], memorias).memorias).toBe(1);
  });
});
