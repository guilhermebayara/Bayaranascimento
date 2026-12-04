// Mural de fotos: só as capas ou todas as fotos (pedido do Gui, 18/11/2026, docs/regras/explorar.md, "Explorar").
// A regra está em src/lib/explorar.ts; o desenho, em muralHtml (src/lib/explorar-html.ts), que o componente
// src/components/explorar/Mural.astro e a tela do Explorar (src/lib/explorar-tela.ts) usam.
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { enderecoDoExplorar, FOTOS_DO_MURAL, fotosDoMuralNoEndereco, itensDoMural, lerFotosDoMural, SEM_FILTRO, tamanhoNoEndereco } from '../src/lib/explorar';
import { enderecoDaVida } from '../src/lib/pagina-da-pessoa';
import { enderecoDoCapitulo } from '../src/lib/capitulos';

const foto = (chave: string) => ({ chave, legenda: null });
const memorias = [
  { id: 'a', fotos: [foto('a1'), foto('a2'), foto('a3')] },
  { id: 'sem-foto', fotos: [] },
  { id: 'b', fotos: [foto('b1')] },
];

describe('quais fotos o mural mostra', () => {
  it('as capas são o padrão, e qualquer outro valor volta a elas', () => {
    expect(FOTOS_DO_MURAL).toEqual(['capas', 'todas']);
    expect(lerFotosDoMural(new URLSearchParams(''))).toBe('capas');
    expect(lerFotosDoMural(new URLSearchParams('fotos=tudo'))).toBe('capas');
    expect(lerFotosDoMural(new URLSearchParams('fotos=todas'))).toBe('todas');
  });

  it('a escolha vai no endereço, menos o padrão, e convive com o tamanho', () => {
    expect(enderecoDoExplorar(SEM_FILTRO, 'mural', fotosDoMuralNoEndereco('capas'))).toBe('/explorar?ver=mural');
    expect(enderecoDoExplorar(SEM_FILTRO, 'mural', fotosDoMuralNoEndereco('todas'))).toBe('/explorar?ver=mural&fotos=todas');
    const junto = enderecoDoExplorar(SEM_FILTRO, 'mural', { ...tamanhoNoEndereco('grandes'), ...fotosDoMuralNoEndereco('todas') });
    expect(lerFotosDoMural(new URLSearchParams(junto.split('?')[1]))).toBe('todas');
  });

  it('as páginas da pessoa e do capítulo levam a escolha no endereço', () => {
    expect(enderecoDaVida('gui', 'mural')).toBe('/pessoas/gui?ver=mural');
    expect(enderecoDaVida('gui', 'mural', fotosDoMuralNoEndereco('todas'))).toBe('/pessoas/gui?ver=mural&fotos=todas');
    expect(enderecoDaVida('gui')).toBe('/pessoas/gui');
    expect(enderecoDoCapitulo('natais', 'mural', fotosDoMuralNoEndereco('todas'))).toBe('/capitulos/natais?ver=mural&fotos=todas');
    expect(enderecoDoCapitulo('natais')).toBe('/capitulos/natais');
  });

  it('só as capas: um item por memória, e a sem foto entra como cartão', () => {
    const itens = itensDoMural(memorias, 'capas');
    expect(itens.map((i) => [i.m.id, i.foto?.chave, i.n])).toEqual([
      ['a', 'a1', 0],
      ['sem-foto', undefined, 0],
      ['b', 'b1', 0],
    ]);
  });

  it('todas as fotos: as outras vêm logo depois da capa, na ordem da memória', () => {
    const itens = itensDoMural(memorias, 'todas');
    expect(itens.map((i) => [i.m.id, i.foto?.chave, i.n])).toEqual([
      ['a', 'a1', 0],
      ['a', 'a2', 1],
      ['a', 'a3', 2],
      ['sem-foto', undefined, 0],
      ['b', 'b1', 0],
    ]);
  });

  it('em todas as fotos, as capas são as mesmas de só as capas', () => {
    const capas = itensDoMural(memorias, 'capas').map((i) => i.foto?.chave);
    const capasDeTodas = itensDoMural(memorias, 'todas').filter((i) => i.n === 0).map((i) => i.foto?.chave);
    expect(capasDeTodas).toEqual(capas);
  });
});

describe('todo mural do site tem a escolha', () => {
  const ler = (caminho: string) => readFileSync(caminho, 'utf8');
  const paginas = ['src/pages/explorar.astro', 'src/pages/pessoas/[id]/index.astro', 'src/pages/capitulos/[id]/index.astro', 'src/pages/temas/[id].astro'];
  const desenho = ler('src/lib/explorar-html.ts');
  const desenhoDoMural = desenho.slice(desenho.indexOf('// --- O mural'), desenho.indexOf('// --- A lista'));
  const telaDoExplorar = ler('src/lib/explorar-tela.ts');

  it.each(paginas.slice(1))('%s passa a escolha ao mural', (pagina) => {
    const fonte = ler(pagina);
    expect(fonte).toMatch(/<Mural [^>]*fotos=\{fotosDoMural\}/);
    expect(fonte).toContain('lerFotosDoMural');
  });

  it('src/pages/explorar.astro passa a escolha ao mural', () => {
    // Desde a sessão D2, a página passa o endereço a montarTelaDoExplorar (src/lib/explorar-tela.ts), que lê a
    // escolha e a entrega ao mural; com todas as fotos, a página busca as fotos de cada memória
    const pagina = ler(paginas[0]!);
    expect(pagina).toMatch(/montarTelaDoExplorar\(\{[^}]*\bparametros\b/);
    expect(pagina).toMatch(/forma === 'mural' && lerFotosDoMural\(parametros\) === 'todas'/);
    expect(pagina).toContain('pacoteDoExplorar(usuario, Astro.url.origin, todasAsFotos)');
    expect(telaDoExplorar).toContain('const fotosDoMural = lerFotosDoMural(parametros);');
    expect(telaDoExplorar).toMatch(/const props: PropsDoMural = \{[^}]*fotos: fotosDoMural \};\s*const mural = [^\n]*muralHtml\(props, parte\)/);
    // O mural com todas as fotos nunca sai da lista leve, que leva só as três primeiras de cada memória
    expect(telaDoExplorar).toContain("if (forma === 'mural' && fotosDoMural === 'todas' && !todasAsFotos) return null;");
  });

  it.each(paginas.slice(1))('%s mostra o seletor das fotos só no mural', (pagina) => {
    // Na linha C (MEM-51), o seletor entra nos controles da lista (controlesDaListaHtml), o mesmo do Explorar
    expect(ler(pagina)).toMatch(/extra: forma === 'mural' \? quaisFotosHtml\(/);
  });

  it('no Explorar, o seletor fica nos controles do mural, e os filtros levam a escolha junto', () => {
    // Os controles moram em controlesHtml (src/lib/explorar-html.ts), e o seletor, em quaisFotosHtml, o mesmo
    // desenho do componente QuaisFotos.astro
    const controles = desenho.slice(desenho.indexOf('export function controlesHtml('));
    expect(controles).toContain('quaisFotosHtml(fotos, ');
    expect(controles).toContain('name="fotos"');
    expect(telaDoExplorar).toContain("...(forma === 'mural' ? { tamanho, fotos: fotosDoMural } : {}),");
    expect(ler('src/components/explorar/QuaisFotos.astro')).toContain('quaisFotosHtml(atual, endereco)');
  });

  it('uma página nova com mural não passa sem a escolha', () => {
    // Qualquer arquivo que desenha o <Mural> precisa passar `fotos`, para o seletor valer lá também
    const arquivos = globSync('src/**/*.astro').filter((a: string) => /<Mural\s/.test(ler(a)));
    for (const a of arquivos) expect(ler(a), a).toMatch(/<Mural [^>]*fotos=/);
    // E quem chama muralHtml direto (o componente e a tela do Explorar) também passa `fotos`: no objeto da
    // chamada ou nas props do mural montadas antes dela
    const chamam = globSync('src/**/*.{astro,ts}').filter((a: string) => /(?<!function )muralHtml\(/.test(ler(a)));
    expect(chamam.map((a: string) => a.replace(/\\/g, '/'))).toEqual(expect.arrayContaining(['src/components/explorar/Mural.astro', 'src/lib/explorar-tela.ts']));
    for (const a of chamam) expect(ler(a), a).toMatch(/muralHtml\(\{[^}]*\bfotos\b[^}]*\}|: PropsDoMural = \{[^}]*\bfotos: /);
    // As três páginas com <Mural>; o Explorar entra pela lista de quem chama muralHtml
    expect(arquivos.length).toBeGreaterThanOrEqual(3);
  });

  it('as fotos a mais ficam fora da âncora da troca e sem aba de ano', () => {
    const mural = desenhoDoMural;
    expect(mural).toContain("`f:${m.id}:${n}`");
    expect(mural).toMatch(/const abreAno = n === 0 &&/);
    expect(mural).toMatch(/const abreDecada = n === 0 &&/);
  });

  it('as fotos que a lista leve desenha ao rolar recebem o tamanho guardado no aparelho', () => {
    // O script do tamanho, dentro do mural, não roda no HTML que o celular põe na página
    const troca = ler('src/lib/cliente/explorar-troca.ts');
    expect(troca).toMatch(/addEventListener\('explorar:cresceu', \(\) => aplicarTamanho\(\)\)/);
    expect(ler('src/lib/cliente/explorar-leve.ts')).toContain("new CustomEvent('explorar:cresceu')");
  });
});
