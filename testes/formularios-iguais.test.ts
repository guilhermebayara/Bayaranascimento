// Formulários iguais (MEM-50, parte 2, Gui, 3/12/2026; docs/regras/site.md, "Formulários iguais"): o "Editar
// memória" é a referência. A barra de ações fixa em todo formulário, o bloco na cor do tipo também na memória
// nova e a mesma peça (e o mesmo verbo) para as fotos.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ler = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');
const barra = ler('src/components/formularios/BarraDeAcoes.astro');
const pagina = ler('src/components/formularios/Pagina.astro');
const css = ler('src/visual/telas/formulario.css');

// Os formulários com a barra: o caminho da página e quantas barras ela tem no código
const COM_A_BARRA: [string, number][] = [
  ['src/pages/nova.astro', 1],
  ['src/pages/memorias/[id]/editar.astro', 1],
  ['src/pages/capitulos/novo.astro', 1],
  ['src/pages/capitulos/[id]/editar.astro', 1],
  ['src/components/FichaDoIntegrante.astro', 1],
  ['src/pages/pessoas/[id]/editar.astro', 4], // as perguntas do guiado, a sem formulário, a escolha do caminho e o fim (F2.1)
  ['src/pages/admin/carta.astro', 1],
  ['src/pages/admin/familias.astro', 1],
  ['src/pages/admin/arvore.astro', 1],
  ['src/pages/memorias/[id]/recado.astro', 1],
  ['src/pages/memorias/[id]/sugerir.astro', 1],
  ['src/pages/memorias/[id]/fotos.astro', 1],
  ['src/pages/memorias/[id]/mover-foto.astro', 1],
  ['src/pages/memorias/[id]/excluir.astro', 1],
  ['src/pages/pessoas/[id]/excluir.astro', 1],
  ['src/pages/capitulos/[id]/excluir.astro', 1],
];

describe('a barra de ações', () => {
  it('é a mesma peça da barra de navegação, com a linha de estado sempre em cima (Gui, 8/12)', () => {
    expect(barra).toMatch(/<Barra tipo="acoes" rotulo="Ações do formulário" class="barra-de-acoes">\s*<LinhaDeEstado lugar="acoes" estado=\{pronto \? 'guardado' : tipoDoEstado\} texto=\{pronto \?\? estado\} \/>/);
    // Depois de salvar, a linha diz o recado de pronto, o mesmo do alto (QA do Codex, 7.2, 9/12)
    expect(barra).toContain("const pronto = Astro.url.searchParams.get('erro') ? null : Astro.url.searchParams.get('ok');");
    // A linha nunca nasce escondida: ela está à vista em todo formulário
    expect(barra).not.toMatch(/<LinhaDeEstado[^>]*escondida/);
    expect(barra).not.toContain('<slot name="estado"');
  });
  it('três lugares fixos: “Voltar” à esquerda, a secundária colada na principal e a principal à direita', () => {
    const botoes = barra.slice(barra.indexOf('barra-de-acoes__botoes'));
    const voltar = botoes.indexOf('>Voltar</a>');
    const secundaria = botoes.indexOf('barra-de-acoes__secundaria');
    const principal = botoes.indexOf('barra-de-acoes__principal');
    expect(voltar).toBeGreaterThan(0);
    expect(secundaria).toBeGreaterThan(voltar);
    expect(principal).toBeGreaterThan(secundaria);
    expect(css).toMatch(/\.barra-de-acoes__secundaria > \.botao \{\s*background: transparent;\s*box-shadow: inset 0 0 0 var\(--traco\) var\(--tinta\);/);
  });
  it('fica presa embaixo pela regra da barra que flutua, e a tela de formulário não mostra a barra de navegação', () => {
    expect(barra).not.toMatch(/flutuante=\{false\}/);
    expect(pagina).toMatch(/<Visual [^>]*\bformulario>/);
    expect(css).not.toMatch(/\.barra-de-acoes \{[^}]*position: fixed/);
  });
  it('o campo com foco e o fim da página nunca ficam atrás dela', () => {
    expect(css).toMatch(/html:has\(\.pagina-de-formulario \.barra-de-acoes\) \{\s*--barra-de-acoes: 8\.75rem;\s*scroll-padding-bottom: calc\(var\(--barra-de-acoes\)/);
    expect(pagina).toMatch(/new ResizeObserver\(\(\) => document\.documentElement\.style\.setProperty\('--barra-de-acoes'/);
  });
  it('sem script, ela fica no fim do formulário, no lugar dela', () => {
    expect(pagina).toMatch(/<noscript>[\s\S]*\.pagina-de-formulario \.barra-de-acoes \{ position: static !important;[\s\S]*<\/noscript>/);
  });
  it.each(COM_A_BARRA)('%s usa a barra, com “Voltar”, a linha de estado e um só botão cheio que não troca de peso', (caminho, quantas) => {
    const fonte = ler(caminho);
    const barras = [...fonte.matchAll(/<BarraDeAcoes([^>]*)>([\s\S]*?)<\/BarraDeAcoes>/g)];
    expect(barras.length).toBe(quantas);
    for (const [, atributos, dentro] of barras) {
      // "Voltar" e a linha vêm do componente: a tela só diz para onde e o que a linha diz em repouso
      expect(atributos).toMatch(/\bvoltar=/);
      expect(atributos).toMatch(/\bestado=/);
      expect(dentro).not.toMatch(/>\s*Voltar\s*</);
      expect(dentro).not.toContain('<LinhaDeEstado');
      // Nada de botão em texto nem de peso que depende do estado
      expect(dentro).not.toContain('botao--leve');
      expect(dentro).not.toMatch(/class=\{/);
      // No máximo uma secundária
      expect((dentro.match(/slot="secundaria"/g) ?? []).length).toBeLessThanOrEqual(1);
    }
  });
  it('a linha de estado da memória nova mora na barra, e não mais no alto', () => {
    const nova = ler('src/pages/nova.astro');
    expect(nova).not.toContain('lugar="alto"');
    expect(nova).toMatch(/<BarraDeAcoes [^>]*estado=\{memoria \? LINHA\.rascunhoAberto : LINHA\.semNada\}[^>]*etapas>/);
  });
  it('na primeira etapa da memória nova, “Voltar” sai da tela; nas outras, volta uma etapa', () => {
    expect(barra).toContain('data-etapa-sair={etapas || undefined}');
    const etapas = ler('src/lib/cliente/etapas.ts');
    expect(etapas).toContain('if (sair && voltar) sair.hidden = atual !== 0;');
  });
  it('passo com outro depois diz “Continuar”, com a seta; o verbo de fim só no último (Gui, 8/12)', () => {
    const ficha = ler('src/components/FichaDoIntegrante.astro');
    expect(ficha).toContain('<button class="botao" type="submit" data-continuar>Continuar</button>');
    expect(ficha).not.toMatch(/>Cadastrar pessoa</);
    expect(css).toMatch(/\.botao\[data-continuar\]::after/);
  });
  it('“Adicionar” do guiado de laços sai da barra e fica na pergunta, em ação de texto (Gui, 8/12)', () => {
    const editar = ler('src/pages/pessoas/[id]/editar.astro');
    expect(editar).toContain('<button class="acao" type="submit" data-adicionar>Guardar e adicionar mais alguém</button>');
    for (const [, , dentro] of editar.matchAll(/<BarraDeAcoes([^>]*)>([\s\S]*?)<\/BarraDeAcoes>/g)) expect(dentro).not.toContain('Adicionar');
  });
});

describe('o bloco na cor do tipo', () => {
  it('a memória nova e o rascunho usam a peça de “Editar memória”, e a cor acompanha o tipo escolhido', () => {
    const nova = ler('src/pages/nova.astro');
    expect(nova).toMatch(/<fieldset class="editar__abertura" data-bloco-do-tipo style=\{memoria \? estiloDoTipo\(memoria\.tipo\) : undefined\}>/);
    expect(nova).toContain("blocoDoTipo?.setAttribute('style', radio.closest('label')?.getAttribute('style') ?? '');");
    expect(css).toMatch(/\.pagina-de-formulario \.editar__abertura \{[^}]*background: var\(--tipo-pastel, var\(--papel-recuo\)\);/);
  });
});

describe('as fotos', () => {
  it('a memória nova e “Acrescentar fotos” usam a fila de “Editar memória”', () => {
    expect(ler('src/pages/nova.astro')).toContain('<li class="foto-enviada foto-em-fila" data-foto-id={foto.id} data-mostrada>');
    expect(ler('src/lib/cliente/fotos.ts')).toContain("li.className = 'foto-enviada foto-em-fila';");
    for (const caminho of ['src/pages/nova.astro', 'src/pages/memorias/[id]/fotos.astro']) expect(ler(caminho)).toContain("visual/telas/editar-memoria.css';");
  });
  it('um verbo só para a foto da memória: “Tirar foto”', () => {
    for (const caminho of ['src/pages/nova.astro', 'src/lib/cliente/fotos.ts', 'src/pages/memorias/[id]/editar.astro']) {
      const fonte = ler(caminho);
      expect(fonte).not.toContain('Remover foto');
      expect(fonte).toContain('Tirar foto');
    }
  });
});
