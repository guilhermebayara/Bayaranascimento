// MEM-72, coesão (Gui, 6/12; achados E1, E2, E8 e E10 da QA de UX, docs/ux/fluxos.md), no HTML real das páginas e
// nas fontes:
// - D3: na página da pessoa, duas portas para a mesma página de edição, "Editar a ficha" (#ficha) e "Editar laços"
//   (#lacos); quem não pode mudar a ficha fica só com a porta dos laços; no celular o índice da edição sai;
// - D5: as décadas de "Quando foi?" numa grade de 5 colunas que quebra linha, com "Antes de 1900" em duas;
// - D7: "Contar uma memória" em toda entrada; "Contar" só na barra do celular; "Nova memória" só no formulário.
// A grade das décadas em 390 px é conferida no navegador, em testes/formularios-navegador.test.ts.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { criarD1, temSqlite } from './apoio/d1';
import { paginaAstro } from './apoio/pagina-astro';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: { list: async () => ({ objects: [], truncated: false }), delete: async () => {}, get: async () => null, head: async () => null } }));
vi.mock('cloudflare:workers', () => ({ env }));

const ler = (arquivo: string) => readFileSync(arquivo, 'utf8');
/** O CSS sem comentários, para a regra valer pelo que faz, e não pelo que diz */
const css = ler('src/visual/telas/formulario.css').replace(/\/\*[\s\S]*?\*\//g, '');

describe('D3: o índice da edição da pessoa só no computador', () => {
  it('fora de media query, o índice não aparece; a partir de 62rem, volta a ser a grade', () => {
    const fora = css.slice(0, css.indexOf('@media (min-width: 62rem) {\n  .pagina-de-formulario .indice-lacos'));
    expect(fora).toMatch(/\.pagina-de-formulario \.indice-lacos \{\s*display: none;/);
    expect(css).toMatch(/@media \(min-width: 62rem\) \{\s*\.pagina-de-formulario \.indice-lacos \{\s*display: grid;\s*\}/);
  });
});

describe('D5: as décadas em grade', () => {
  it('cinco colunas que quebram linha em toda tela, sem fila que rola de lado', () => {
    expect(css).toMatch(/\.pagina-de-formulario \.grade-data__decadas \{\s*display: grid;\s*grid-template-columns: repeat\(5, minmax\(0, 1fr\)\);/);
    expect(css).not.toMatch(/\.grade-data__decadas \{[^}]*overflow-x/);
    expect(css).toMatch(/\.grade-data__decadas\[role='group'\] button\[data-antes\] \{\s*grid-column: span 2;/);
    expect(ler('src/pages/nova.astro')).toMatch(/const b = botao\('Antes de 1900'[\s\S]{0,200}b\.dataset\.antes = ''/);
  });
});

describe('D7: um nome para a ação de contar', () => {
  const fontes = ['src/pages/pessoas/[id]/index.astro', 'src/pages/capitulos/[id]/index.astro', 'src/pages/nova.astro', 'src/lib/explorar-html.ts', 'src/layouts/Visual.astro', 'src/pages/conta.astro', 'src/pages/capitulos/[id]/editar.astro'];
  it('nenhuma entrada diz “Nova memória …” nem “Registrar … memória”', () => {
    for (const f of fontes) {
      const sem = ler(f).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(sem, f).not.toMatch(/>\s*Nova memória|Nova memória com|Nova memória neste|Registrar (uma|outra) memória/);
    }
  });
  it('a confirmação diz “Contar outra memória”, e “Nova memória” fica no rótulo do formulário', () => {
    const nova = ler('src/pages/nova.astro');
    expect(nova).toMatch(/<a class="botao botao--leve" href="\/nova">Contar outra memória<\/a>/);
    expect(nova).toMatch(/const ROTULO_DA_NOVA = 'Nova memória';/);
  });
  it('“Contar” só na barra do celular', () => {
    expect(ler('src/components/navegacao/BarraDeNavegacao.astro')).toMatch(/palavra="Contar"/);
  });
});

describe.skipIf(!(await temSqlite()))('MEM-72: a página da pessoa, no HTML real', async () => {
  const d1 = await criarD1();
  env.DB = d1;
  const { prepararBanco } = await import('../src/lib/servidor/banco');
  const repo = await import('../src/lib/servidor/repositorio');
  const gui = { pessoa: 'gui', nome: 'Gui', admin: true, nucleos: ['bayara-nascimento'] };
  beforeAll(async () => {
    await prepararBanco();
  });

  const daPessoa = async (id: string, usuario: typeof gui) => {
    const pagina = await paginaAstro('src/pages/pessoas/[id]/index.astro', env);
    return pagina.render({ params: { id }, locals: { usuario, tipos: await repo.listarTipos() }, request: new Request(`http://localhost/pessoas/${id}`) }) as Promise<string>;
  };
  /** As ações do alto da página da pessoa, na ordem, com o endereço de cada uma */
  const acoes = (html: string) =>
    [...(html.match(/<div class="verbete__acoes"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '').matchAll(/<a class="([^"]+)" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map(([, classe, href, miolo]) => `${classe!.split(' ')[0]}: ${miolo!.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()} → ${href}`);

  it('D3 e D7: quem pode mudar a ficha vê as duas portas, depois de “Contar uma memória com”', async () => {
    const html = await daPessoa('vo-bela', gui);
    expect(acoes(html).slice(0, 3)).toEqual(['botao: Contar uma memória com Vó Bela → /nova?com=vo-bela', 'acao: Editar a ficha → /pessoas/vo-bela/editar#ficha', 'acao: Editar laços → /pessoas/vo-bela/editar#lacos']);
    expect(html).not.toContain('Editar página e laços');
  });
  it('D3: quem não pode mudar a ficha nem os laços fica só com “Adicionar laço”, que entra nos laços', async () => {
    const elizete = { pessoa: 'elizete', nome: 'Elizete', admin: false, nucleos: ['bayara-nascimento'] };
    const html = await daPessoa('chico', elizete);
    expect(acoes(html).slice(1, 2)).toEqual(['acao: Adicionar laço → /pessoas/chico/editar#lacos']);
    expect(html).not.toContain('Editar a ficha');
  });
  it('a própria página: “Contar uma memória com você”', async () => {
    expect(acoes(await daPessoa('gui', gui))[0]).toBe('botao: Contar uma memória com você → /nova?com=gui');
  });
});
