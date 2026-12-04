import { beforeAll, describe, expect, it, vi } from 'vitest';
import { at, texto } from '../src/lib/explorar-html';
import { abrirBancoDeExemplo } from './apoio/banco-de-exemplo';
import { acrescentarEscondido } from './apoio/casos-escondidos';
import { temSqlite } from './apoio/d1';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));

const textoAnterior = (valor: unknown) => String(valor ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function atributoAnterior(nome: string, valor: unknown) {
  if (valor === undefined || valor === null || valor === false) return '';
  if (valor === true) return ` ${nome}`;
  return ` ${nome}="${String(valor).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}"`;
}

function comparar(valores: unknown[]) {
  for (const valor of valores) {
    expect(texto(valor)).toBe(textoAnterior(valor));
    expect(at('data-exemplo', valor)).toBe(atributoAnterior('data-exemplo', valor));
  }
}

describe.skipIf(!(await temSqlite()))('Textos e atributos dos cartões saem iguais', () => {
  let exemplo: Awaited<ReturnType<typeof abrirBancoDeExemplo>>;
  beforeAll(async () => {
    exemplo = await abrirBancoDeExemplo(env);
    acrescentarEscondido(exemplo.banco.sqlite, 'gui');
    exemplo.sql(`UPDATE memorias SET titulo = 'Festa & "fotos" <em casa>' WHERE id = 'zz-restrita'`);
  });
  it.each(['gui', 'giovanna', 'elizete', 'lucas-magno'])('preserva os trechos HTML do acervo de %s', async (pessoa) => {
    const memorias = await exemplo.repo.listarMemorias(exemplo.usuarioDe(pessoa));
    comparar(memorias.flatMap((m) => [m.id, m.titulo, m.lugar, m.ano, ...m.fotos.flatMap((f) => [f.chave, f.legenda])]));
  });
  it('preserva os nomes oferecidos a quem não vê um laço privado', async () => {
    const integrantes = await exemplo.repo.listarIntegrantesQueVe(exemplo.usuarioDe('gui'));
    expect(integrantes.some((i) => i.id === 'zz-pessoa')).toBe(false);
    comparar(integrantes.flatMap((i) => [i.nome, i.apelido, i.retrato]));
  });
  it('preserva a aspa simples no texto e no atributo entre aspas duplas', () => {
    const valor = `Copo d'água & "fotos"`;
    comparar([valor]);
    expect(texto(valor)).toBe(`Copo d'água &amp; "fotos"`);
    expect(at('data-exemplo', valor)).toBe(` data-exemplo="Copo d'água &amp; &quot;fotos&quot;"`);
  });

  it('preserva o título com caracteres especiais da memória restrita', async () => {
    const { repo, usuarioDe } = exemplo;
    expect(await repo.obterMemoria(usuarioDe('gui'), 'zz-restrita')).toBeUndefined();
    const memoria = await repo.obterMemoria(usuarioDe('lucio'), 'zz-restrita');
    expect(memoria).toBeDefined();
    comparar([memoria!.titulo, '"&<>&amp;', null, undefined, false, true, 0, '']);
  });
});
