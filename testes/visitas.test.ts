// As visitas com o Divã (Gui, 10/12; docs/regras/site.md, "As visitas"). O Divã nunca grava o endereço do Memórias,
// que carrega nomes (/pessoas/elizete, /lacos/elizete/gui): grava o modelo da rota, que o <html> leva em
// data-sa-pagina. Este teste percorre as rotas de src/pages e confere que toda página sai com o modelo da própria
// rota, tirado do padrão do Astro (Astro.routePattern), e nunca com o endereço montado.
import { describe, expect, it } from 'vitest';
import { AVISO_DAS_VISITAS, CATRACA_DO_DIVA } from '../src/lib/visitas';

const paginas = import.meta.glob<string>('../src/pages/**/*.astro', { query: '?raw', import: 'default', eager: true });
const fontes = import.meta.glob<string>(['../src/**/*.astro', '../src/**/*.ts'], { query: '?raw', import: 'default', eager: true });
const layout = fontes['../src/layouts/Visual.astro']!;
const formulario = fontes['../src/components/formularios/Pagina.astro']!;

/** O padrão de rota que o Astro tira do arquivo: a pasta vira o caminho, index some, [id] fica como está */
const modeloDoArquivo = (arquivo: string) => {
  const caminho = arquivo.replace('../src/pages', '').replace(/\.astro$/, '').replace(/\/index$/, '');
  return caminho === '' ? '/' : caminho;
};

// As páginas que não montam o esqueleto e por isso não carregam a Catraca nem mandam nada, cada uma com o porquê
const SEM_ESQUELETO: Record<string, string> = {
  '../src/pages/tudo.astro': 'só redireciona para /explorar',
  '../src/pages/busca/resultado.astro': 'pedaço da busca, pedido por script dentro de uma página que já mandou',
  '../src/pages/explorar/palco.astro': 'pedaço do modo TV, pedido por script dentro de /explorar, que já mandou',
};

// Os modelos que o site tem hoje. O Divã só aceita os da lista deste site (o arquivo dos modelos no repositório analise);
// modelo fora dela é gravado como "/". Se este teste falhar porque uma rota apareceu ou mudou, ajuste a lista e
// avise o Gui no PR: ele acrescenta o modelo no Divã.
const MODELOS = [
  '/',
  '/404',
  '/admin',
  '/admin/arvore',
  '/admin/carta',
  '/admin/carta/previa',
  '/admin/copias-das-fotos',
  '/admin/duplicados',
  '/admin/duplicados/juntar',
  '/admin/espelho',
  '/admin/exclusoes',
  '/admin/familias',
  '/admin/fotos-soltas',
  '/admin/tipos',
  '/admin/transcricao',
  '/arvore',
  '/avisos',
  '/busca',
  '/capitulos',
  '/capitulos/[id]',
  '/capitulos/[id]/editar',
  '/capitulos/[id]/excluir',
  '/capitulos/novo',
  '/carta',
  '/circulo',
  '/conta',
  '/explorar',
  '/familia',
  '/lacos/[a]/[b]',
  '/lixeira',
  '/memorias/[id]',
  '/memorias/[id]/compartilhar',
  '/memorias/[id]/editar',
  '/memorias/[id]/excluir',
  '/memorias/[id]/fotos',
  '/memorias/[id]/historico',
  '/memorias/[id]/mover-foto',
  '/memorias/[id]/recado',
  '/memorias/[id]/relato',
  '/memorias/[id]/sugerir',
  '/memorias/[id]/sugestoes',
  '/nova',
  '/pessoas',
  '/pessoas/[id]',
  '/pessoas/[id]/editar',
  '/pessoas/[id]/excluir',
  '/pessoas/[id]/historico',
  '/pessoas/nova',
  '/sistema',
  '/sobre',
  '/temas/[id]',
];

describe('as visitas com o Divã', () => {
  it('o esqueleto leva no <html> o padrão da rota do Astro, e nada montado', () => {
    const html = layout.match(/<html lang[^>]*>/)![0];
    expect(html).toContain('data-sa-pagina={modeloDaPagina}');
    expect(layout).toMatch(/const modeloDaPagina = Astro\.routePattern;/);
    // Nenhum outro lugar escreve o atributo: nenhuma página troca o modelo pelo endereço
    for (const [arquivo, texto] of Object.entries(fontes)) {
      if (arquivo === '../src/layouts/Visual.astro') continue;
      expect(texto, arquivo).not.toContain('data-sa-pagina');
    }
    expect(layout.match(/data-sa-pagina/g)).toHaveLength(1);
  });

  it('a Catraca vai no <head> do esqueleto, adiada e sem data-outbound', () => {
    expect(CATRACA_DO_DIVA).toBe('https://diva.bayara.design/catraca.js');
    const head = layout.slice(layout.indexOf('<head>'), layout.indexOf('</head>'));
    const tag = head.match(/<script\b[^>]*src=\{CATRACA_DO_DIVA\}[^>]*>/)?.[0];
    expect(tag).toBeDefined();
    expect(tag).toMatch(/\bis:inline\b/);
    expect(tag).toMatch(/\bdefer\b/);
    expect(tag).not.toContain('data-outbound');
    expect(layout).not.toContain('data-outbound');
  });

  it('toda página monta o esqueleto, direto ou pela página de formulário, fora as que só servem pedaços', () => {
    expect(formulario).toMatch(/import Visual from '\.\.\/\.\.\/layouts\/Visual\.astro'/);
    for (const [arquivo, texto] of Object.entries(paginas)) {
      const monta = /import (Visual|Pagina) from '[./]+(layouts\/Visual|components\/formularios\/Pagina)\.astro'/.test(texto);
      if (arquivo in SEM_ESQUELETO) expect(monta, arquivo).toBe(false);
      else expect(monta, arquivo).toBe(true);
    }
    for (const arquivo of Object.keys(SEM_ESQUELETO)) expect(paginas[arquivo], arquivo).toBeDefined();
  });

  it('os modelos das rotas são os da lista, só com o padrão: nenhum nome, nenhum id', () => {
    const modelos = Object.keys(paginas)
      .filter((a) => !(a in SEM_ESQUELETO))
      .map(modeloDoArquivo)
      .sort();
    expect(modelos).toEqual([...MODELOS].sort());
    // Cada trecho do modelo é fixo do código ou um parâmetro entre colchetes
    for (const m of modelos) for (const trecho of m.split('/').filter(Boolean)) expect(trecho).toMatch(/^(\[[a-z]+\]|[a-z0-9-]+)$/);
  });

  it('a página Sobre traz o aviso, com o conteúdo que o Gui decidiu', () => {
    expect(AVISO_DAS_VISITAS).toContain('sem cookies');
    expect(AVISO_DAS_VISITAS).toContain('nunca o nome de quem aparece nela');
    expect(AVISO_DAS_VISITAS).toContain('uma vez por dia sem saber quem é');
    const sobre = paginas['../src/pages/sobre.astro']!;
    expect(sobre).toContain('{AVISO_DAS_VISITAS}');
  });
});
