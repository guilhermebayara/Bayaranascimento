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
  ['src/pages/pessoas/[id]/editar.astro', 2],
  ['src/pages/admin/carta.astro', 1],
  ['src/pages/admin/familias.astro', 1],
  ['src/pages/admin/arvore.astro', 1],
  ['src/pages/memorias/[id]/recado.astro', 1],
  ['src/pages/memorias/[id]/sugerir.astro', 1],
  ['src/pages/memorias/[id]/fotos.astro', 1],
];

describe('a barra de ações', () => {
  it('é a mesma peça da barra de navegação, com a linha de estado colada em cima', () => {
    expect(barra).toMatch(/<Barra tipo="acoes" rotulo="Ações do formulário" class="barra-de-acoes">\s*<slot name="estado" \/>\s*<div class:list=\{\['acoes', 'barra-de-acoes__botoes', classe\]\}>/);
  });
  it('fica presa embaixo pela regra da barra que flutua, e a tela de formulário não mostra a barra de navegação', () => {
    expect(barra).not.toMatch(/flutuante=\{false\}/);
    expect(pagina).toMatch(/<Visual [^>]*barra=\{false\}>/);
    expect(css).not.toMatch(/\.barra-de-acoes \{[^}]*position: fixed/);
  });
  it('o campo com foco e o fim da página nunca ficam atrás dela', () => {
    expect(css).toMatch(/html:has\(\.pagina-de-formulario \.barra-de-acoes\) \{\s*--barra-de-acoes: 4\.5rem;\s*scroll-padding-bottom: calc\(var\(--barra-de-acoes\)/);
    expect(pagina).toMatch(/new ResizeObserver\(\(\) => document\.documentElement\.style\.setProperty\('--barra-de-acoes'/);
  });
  it('sem script, ela fica no fim do formulário, no lugar dela', () => {
    expect(pagina).toMatch(/<noscript>[\s\S]*\.pagina-de-formulario \.barra-de-acoes \{ position: static !important;[\s\S]*<\/noscript>/);
  });
  it.each(COM_A_BARRA)('%s usa a barra, com o mesmo “Voltar” à esquerda', (caminho, quantas) => {
    const fonte = ler(caminho);
    const barras = [...fonte.matchAll(/<BarraDeAcoes[^>]*>([\s\S]*?)<\/BarraDeAcoes>/g)];
    expect(barras.length).toBe(quantas);
    for (const [, dentro] of barras) {
      // "Voltar" vem antes de qualquer outra ação, e se chama só "Voltar"
      const primeiraAcao = dentro.replace(/<LinhaDeEstado[^>]*\/>/, '').match(/<(a|button)\b[^>]*>([^<]*)<\/\1>/);
      expect(primeiraAcao?.[2].trim()).toBe('Voltar');
    }
  });
  it('a linha de estado da memória nova mora na barra, e não mais no alto', () => {
    const nova = ler('src/pages/nova.astro');
    expect(nova).not.toContain('lugar="alto"');
    expect(nova).toContain('<LinhaDeEstado slot="estado" lugar="acoes" escondida />');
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
