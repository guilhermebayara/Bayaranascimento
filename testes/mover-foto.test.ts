// "Mover para outra memória" (E9 da QA de UX de 6/12/2026; Gui, 7/12). A rota e o lote estão em
// testes/pedido-recusado.test.ts ("/api/mover-foto"); aqui, a regra de quem pode e as telas.
import { describe, expect, it } from 'vitest';
import { podeMoverFoto, type Usuario } from '../src/lib/servidor/permissoes';

const fs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fs)) as { readFileSync: (caminho: URL, codificacao: string) => string };
const ler = (arquivo: string) => readFileSync(new URL(`../${arquivo}`, import.meta.url), 'utf8');

const quem = (pessoa: string, admin = false): Usuario => ({ pessoa, nome: pessoa, admin, nucleos: ['bayara'] });
const memoria = (id: string, criadaPor: string, integrantes: string[] = [], situacao: 'publicada' | 'rascunho' = 'publicada') => ({
  id,
  situacao,
  visibilidade: 'todos' as const,
  criadaPor,
  nucleos: [],
  integrantes,
});
const foto = (enviadaPor: string, relatoId: number | null = null) => ({ enviadaPor, relatoId });

describe('quem move uma foto para outra memória', () => {
  const a = memoria('a', 'ana', ['bia']);
  const b = memoria('b', 'ana');

  it('quem criou, ou quem estava, e enviou a foto move para outra memória que também corrige', () => {
    expect(podeMoverFoto(quem('ana'), foto('ana'), a, b).ok).toBe(true);
    expect(podeMoverFoto(quem('bia'), foto('bia'), a, memoria('c', 'bia')).ok).toBe(true);
  });

  it('quem estava não move a foto de outra pessoa; o administrador que está na memória move', () => {
    expect(podeMoverFoto(quem('bia'), foto('ana'), a, memoria('c', 'bia'))).toEqual({ ok: false, motivo: 'Só quem enviou a foto e os administradores podem movê-la.' });
    expect(podeMoverFoto(quem('bia', true), foto('ana'), a, memoria('c', 'bia')).ok).toBe(true);
  });

  it('o administrador que só corrige os dados não move, nem de uma memória nem para ela', () => {
    expect(podeMoverFoto(quem('gui', true), foto('ana'), a, memoria('c', 'gui')).ok).toBe(false);
    expect(podeMoverFoto(quem('ana'), foto('ana'), a, memoria('c', 'gui', ['ana'])).ok).toBe(true);
    expect(podeMoverFoto(quem('ana', true), foto('ana'), a, memoria('c', 'gui'))).toEqual({ ok: false, motivo: 'Você só pode mover a foto para uma memória que você pode corrigir.' });
  });

  it('a foto de relato, a mesma memória e o rascunho ficam de fora', () => {
    expect(podeMoverFoto(quem('ana'), foto('ana', 7), a, b)).toEqual({ ok: false, motivo: 'A foto que veio com um relato fica com o relato.' });
    expect(podeMoverFoto(quem('ana'), foto('ana'), a, a)).toEqual({ ok: false, motivo: 'Escolha outra memória.' });
    expect(podeMoverFoto(quem('ana'), foto('ana'), a, memoria('r', 'ana', [], 'rascunho')).ok).toBe(false);
    expect(podeMoverFoto(quem('ana'), foto('ana'), memoria('r', 'ana', [], 'rascunho'), b).ok).toBe(false);
  });

  it('quem não vê o destino não move para ele', () => {
    const restrita = { ...memoria('d', 'ana'), visibilidade: 'nucleos' as const, nucleos: ['outra'] };
    expect(podeMoverFoto(quem('bia'), foto('bia'), a, restrita).ok).toBe(false);
  });
});

describe('as telas', () => {
  it('“Mover para outra memória” fica ao lado de “Tirar foto”, só para quem pode, e pede para salvar antes', () => {
    const editar = ler('src/pages/memorias/[id]/editar.astro');
    expect(editar).toMatch(/\{foto\.podeMover && \([^]*?data-levar-foto>\s*Mover para outra memória/);
    expect(editar).toContain('linha.repouso(\'pendente\', LINHA.salveAntesDeMover);');
    expect(ler('src/lib/servidor/edicao-da-memoria.ts')).toContain('podeMover: podeMoverFoto(usuario, f, memoria).ok');
  });

  it('a página só lista as memórias para onde a foto pode ir, e diz quem passa a ver', () => {
    const pagina = ler('src/pages/memorias/[id]/mover-foto.astro');
    expect(pagina).toContain('.filter((m) => podeMoverFoto(usuario, foto, origem, m).ok)');
    expect(pagina).toContain('Ela passa a ser vista por quem vê essa memória.');
    expect(pagina).toContain('<form method="post" action="/api/mover-foto"');
  });
});
