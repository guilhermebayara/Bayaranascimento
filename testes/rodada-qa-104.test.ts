// Contratos da interface e da documentação conferidos na primeira rodada da 1.0.4.
import { expect, it, vi } from 'vitest';
import { ligarMenus } from '../src/lib/cliente/menus';

import espelho from '../src/pages/admin/espelho.astro?raw';
import moverFoto from '../src/pages/memorias/[id]/mover-foto.astro?raw';
import quemEstava from '../src/components/QuemEstava.astro?raw';
import excluir from '../src/pages/pessoas/[id]/excluir.astro?raw';
import carta from '../src/pages/admin/carta.astro?raw';
import site from '../docs/regras/site.md?raw';
import visual from '../docs/visual.md?raw';

it('o espelho informa que usa retratos de exemplo', () => {
  expect(espelho).toContain('retratos e memórias de exemplo');
});
it('a busca de destino já nasce no lugar, com as opções para quem usa sem script', () => {
  expect(moverFoto).toContain('data-busca-de-memoria data-so-com-script');
  expect(moverFoto).toMatch(/data-busca=\{paraBuscar\(m\)\}[^>]*data-so-sem-script[^>]*hidden/);
});

it('a seleção de pessoas começa com os atalhos e a lista recolhida', () => {
  expect(quemEstava).not.toContain('data-todos open');
  expect(quemEstava).toMatch(/data-lista-marcados>\s*\{/);
  expect(quemEstava).toMatch(/data-lista-sugestoes>\s*\{/);
});

it('só um clique global é registrado ao ligar regiões de menus repetidas', () => {
  const menu = { dataset: {}, querySelector: () => ({}), addEventListener: vi.fn() };
  const doc = { querySelectorAll: () => [menu], addEventListener: vi.fn() };
  vi.stubGlobal('document', doc);
  try {
    ligarMenus();
    ligarMenus();
    expect(doc.addEventListener.mock.calls.filter(([tipo]) => tipo === 'click')).toHaveLength(1);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('a confirmação singular e a dica da saudação têm o texto da tela', () => {
  expect(excluir).not.toContain(" As \${memorias === 1 ? 'memória'");
  expect(carta).toContain("“{saudacao('Elizete')}”");
});

it('as regras de versão e navegação acompanham o site publicado', () => {
  expect(site).not.toMatch(/versão atual é \*\*1\.0\.0/);
  expect(visual).not.toContain('No celular, o menu é uma sanfona');
  expect(visual).not.toContain('No cartão Você, a linha da página diz "Verso, o sistema visual"');
  expect(visual.match(/\*\*A página \`\/sobre\`\*\*/g)).toHaveLength(1);
});
