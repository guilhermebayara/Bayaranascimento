// Conferências no código dos formulários, para defeitos achados no QA de 15/11/2026 não voltarem.
import { describe, expect, it } from 'vitest';

const fontes: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../src/**/*.{astro,ts}', { query: '?raw', import: 'default', eager: true })).map(([k, v]) => [k.replace('../', ''), v]),
);

const fonte = (caminho: string) => fontes[caminho] ?? '';

describe('formulários', () => {
  it('"Adicionar laço" só cadastra a pessoa nova depois que o laço passa nas validações', () => {
    // Antes, um laço recusado deixava a pessoa cadastrada, e a nova tentativa dizia que ela já existia
    const lacos = fonte('src/pages/api/lacos.ts');
    expect(lacos.match(/criarIntegrante\(/g)).toHaveLength(1);
    expect(lacos).toMatch(/const cadastrarPendente = async \(\) => \{\s*if \(pendente\) await criarIntegrante\(/);
    for (const salvar of ['salvarLacoDoCoracao(', 'salvarFiliacao(', 'salvarCasal(']) {
      expect(lacos, salvar).toMatch(new RegExp(`await cadastrarPendente\\(\\);\\s*(try \\{\\s*)?await ${salvar.replace('(', '\\(')}`));
    }
  });

  it('o rascunho volta com o relato registrado para outra pessoa', () => {
    // Antes, só voltava o relato da própria pessoa, e o da Vó Bela ficava em rascunho depois de publicar
    const nova = fonte('src/pages/nova.astro');
    expect(nova).toMatch(/filter\(\(r\) => r\.registradoPor === usuario\.pessoa\)/);
    expect(nova).toMatch(/selected=\{meuRelato\?\.por === p\.id\}/);
  });

  it('nenhuma rolagem animada ignora o movimento reduzido', () => {
    for (const [caminho, texto] of Object.entries(fontes)) {
      if (!texto.includes("'smooth'")) continue;
      expect(texto, caminho).toContain('prefers-reduced-motion: reduce');
    }
  });

  it('a busca de pessoas ignora acentos', () => {
    // O filtro da memória virou a busca de "Quem estava?" (QA de UX, 16/11/2026)
    expect(fonte('src/lib/cliente/quem-estava.ts')).toMatch(/normalize\('NFD'\)/);
    expect(fonte('src/lib/cliente/busca-pessoa.ts')).toMatch(/normalize\('NFD'\)/);
  });
});

describe('árvore na tela', () => {
  // Decisões do Gui (16/11/2026)
  const cliente = fonte('src/lib/cliente/arvore.ts');
  const pagina = fonte('src/pages/arvore.astro');

  it('nenhum filtro esconde de quem a árvore parte', () => {
    expect(cliente).toMatch(/const protegerCentro = \(\) => \{[\s\S]*?estado\.bichos = true;[\s\S]*?estado\.outros = true;/);
    expect(cliente.match(/protegerCentro\(\);/g)!.length).toBeGreaterThanOrEqual(3);
  });

  it('"Partir de" só oferece quem tem laço de árvore', () => {
    expect(pagina).toMatch(/ordenados\.filter\(\(i\) => comLaco\.has\(i\.id\)\)/);
    expect(cliente).toContain('partir.hidden = estado.centro === p.id || !partivel.has(p.id)');
    expect((fonte('src/pages/pessoas/[id]/index.astro') + fonte('src/lib/servidor/pagina-da-pessoa.ts'))).toMatch(/\{p\.temLacoDeArvore && \(\s*<p class="vizinhanca__ir">\s*<a [^>]*href=\{`\/arvore\?centro=/);
  });

  it('o cartão do ramo aberto fica por cima da árvore e abaixo do painel', () => {
    expect(cliente).toContain('camadaDosRamos.append(cartao)');
    // A camada dos ramos vem logo depois da árvore. O painel do mapa vem antes das duas, para o
    // teclado chegar primeiro à busca e aos ajustes; quem fica por cima é o z-index (2 dos ramos,
    // 3 do painel), em arvore.css e mapa.css, conferido em testes/visual.test.ts.
    expect(pagina.indexOf('data-camada-ramos')).toBeGreaterThan(pagina.indexOf('data-camada>'));
    expect(pagina.indexOf('<aside class="pm"')).toBeLessThan(pagina.indexOf('data-camada>'));
  });
});

describe('formulários sem JavaScript e depois de um erro', () => {
  // Achados do QA de 15/11/2026, corrigidos a pedido do Gui (16/11)
  it('o que foi digitado volta quando o servidor recusa', () => {
    // Mora na página de formulário do visual novo, que todas as telas de formulário usam
    const base = fonte('src/components/formularios/Pagina.astro');
    expect(base).toContain("import { guardarFormularios } from '../../lib/cliente/guardar-formulario';");
    const guardar = fonte('src/lib/cliente/guardar-formulario.ts');
    expect(guardar).toContain("searchParams.has('erro')");
    expect(guardar).toContain('sessionStorage');
  });

  it('sem JavaScript, somem os botões que dependem dele e aparecem os blocos que ele mostraria', () => {
    const base = fonte('src/components/formularios/Pagina.astro');
    expect(base).toMatch(/<noscript>[\s\S]*\[data-etapa-continuar\][\s\S]*display: none[\s\S]*\[data-para\]\[hidden\], \[data-so-epoca\]\[hidden\], \[data-so-periodo\]\[hidden\], \[data-depende\]\[hidden\] \{ display: block/);
  });

  it('nova memória e relato gravam só em JSON; sem script, a página traz o recado no lugar do que grava (4A, MEM-24)', () => {
    // Antes (QA de 15/11/2026), sem script os dois eram formulário comum. Com a resposta 4A do Gui à crítica dos
    // formulários (30/11/2026), há um caminho só de gravação: o formulário e a caixa nascem escondidos, com o
    // recado "O site ainda não terminou de carregar.", e o script os mostra
    const nova = fonte('src/pages/nova.astro');
    expect(nova).toContain('<form class="formulario em-frase" data-formulario-memoria data-id={memoria?.id ?? \'\'} data-versao={memoria?.versao} novalidate hidden data-espera-o-script>');
    expect(nova).toContain('<SemScript />');
    // "Editar memória" (MEM-43): sem script, a ficha se lê inteira, e a barra do "Salvar" nasce escondida, com o recado
    const editar = fonte('src/pages/memorias/[id]/editar.astro');
    expect(editar).toMatch(/<SemScript \/>\s*<div class="editar__barra" hidden data-espera-o-script data-barra-do-salvar>/);
    expect(editar).not.toMatch(/action="\/api\/memorias"/);
    expect(nova).not.toMatch(/action="\/api\/memorias"/);
    const janela = fonte('src/components/conversa/Janela.astro');
    expect(janela).not.toContain("action: '/api/relatos'");
    expect(janela).not.toContain('name="acrescentar"');
    expect(janela).toContain('<div class="janela__escrever" data-escrever data-modo="voz" data-espera-o-script hidden>');
    expect(janela).toContain('{aoVivo && <SemScript />}');
    expect(fonte('src/components/formularios/SemScript.astro')).toContain('data-recado-sem-script');
    expect(fonte('src/lib/cliente/sem-script.ts')).toContain("for (const recado of raiz.querySelectorAll('[data-recado-sem-script]')) recado.remove();");
    for (const api of ['src/pages/api/memorias.ts', 'src/pages/api/relatos.ts']) {
      expect(fonte(api), api).toContain("if (!(request.headers.get('Content-Type') ?? '').includes('application/json')) return erro(400, 'Envio inválido.');");
      expect(fonte(api), api).not.toContain('request.formData()');
    }
    // O pedido em JSON sem a lista de fotos (a página de antes) não mexe nas fotos que a memória tem (Y3 do PR #160, D7)
    expect(fonte('src/pages/api/memorias.ts')).toContain('const pedidas = pedido.fotos ?? (anterior?.fotos ?? []).map(');
  });
});
