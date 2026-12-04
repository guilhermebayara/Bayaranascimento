import { beforeAll, describe, expect, it, vi } from 'vitest';
import { sqlVeMemoria } from '../src/lib/servidor/quem-ve';
import type { Usuario } from '../src/lib/servidor/permissoes';
import { abrirBancoDeExemplo } from './apoio/banco-de-exemplo';
import { acrescentarEscondido, memoriaAberta } from './apoio/casos-escondidos';
import { temSqlite } from './apoio/d1';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));

describe.skipIf(!(await temSqlite()))('Temas visíveis com a primeira memória que a pessoa vê', () => {
  let exemplo: Awaited<ReturnType<typeof abrirBancoDeExemplo>>;
  beforeAll(async () => {
    exemplo = await abrirBancoDeExemplo(env);
    const { banco, sql } = exemplo;
    acrescentarEscondido(banco.sqlite, 'gui');
    for (const [id, nome] of [['so-restrita', 'Só da memória restrita'], ['so-capitulo', 'Só do capítulo'], ['so-rascunho', 'Só do rascunho'], ['com-laco-privado', 'Com laço privado']]) {
      sql('INSERT INTO temas (id, nome) VALUES (?, ?)', id, nome);
    }
    sql("INSERT INTO tema_capitulos VALUES ('so-capitulo', 'natais')");
    sql("INSERT INTO tema_memorias VALUES ('so-restrita', 'zz-restrita'), ('so-rascunho', 'zz-rascunho')");
    sql("INSERT INTO tema_memorias VALUES ('com-laco-privado', ?)", memoriaAberta(banco.sqlite));
  });

  async function temasAnteriores(usuario: Usuario) {
    const { banco, repo } = exemplo;
    const dasMemorias = banco.sqlite.prepare(`SELECT DISTINCT tm.tema_id AS id FROM tema_memorias tm
      JOIN memorias m ON m.id = tm.memoria_id WHERE ${sqlVeMemoria()}`).all(usuario.pessoa) as { id: string }[];
    const capitulos = await repo.listarCapitulos(usuario);
    const visiveis = new Set([...dasMemorias.map((t) => t.id), ...capitulos.flatMap((c) => c.temas)]);
    return (await repo.listarTemas()).filter((t) => visiveis.has(t.id));
  }

  async function conferir(pessoa: string) {
    const usuario = exemplo.usuarioDe(pessoa);
    const temas = await exemplo.repo.listarTemasVisiveis(usuario);
    expect(temas).toEqual(await temasAnteriores(usuario));
    return temas.map((t) => t.id);
  }

  it.each(['gui', 'giovanna', 'elizete', 'lucas-magno'])('preserva a lista e a ordem para %s', async (pessoa) => {
    const temas = await conferir(pessoa);
    expect(temas).toContain('so-capitulo');
    expect(temas.includes('so-rascunho')).toBe(pessoa === 'giovanna');
  });
  it('preserva o tema da memória pública com um relato de laço privado', async () => {
    expect((await exemplo.repo.pessoasQueONaoVe(exemplo.usuarioDe('gui'))).has('zz-pessoa')).toBe(true);
    expect(await conferir('gui')).toContain('com-laco-privado');
  });
  it('preserva o tema de uso exclusivo de uma memória restrita', async () => {
    expect(await conferir('gui')).not.toContain('so-restrita');
    expect(await conferir('lucio')).toContain('so-restrita');
  });
});
