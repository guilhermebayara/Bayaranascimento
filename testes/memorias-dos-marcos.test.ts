import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Capitulo } from '../src/lib/capitulos';
import type { Usuario } from '../src/lib/servidor/permissoes';
import { abrirBancoDeExemplo } from './apoio/banco-de-exemplo';
import { acrescentarEscondido, memoriaAberta } from './apoio/casos-escondidos';
import { temSqlite } from './apoio/d1';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));

describe.skipIf(!(await temSqlite()))('Os marcos mantêm a primeira foto e as ligações da memória', () => {
  let exemplo: Awaited<ReturnType<typeof abrirBancoDeExemplo>>;
  let aberta: string;
  beforeAll(async () => {
    exemplo = await abrirBancoDeExemplo(env);
    const { banco, sql } = exemplo;
    acrescentarEscondido(banco.sqlite, 'gui');
    aberta = memoriaAberta(banco.sqlite);
    sql("INSERT OR IGNORE INTO capitulo_memorias VALUES ('natais', ?)", aberta);
    sql("UPDATE fotos SET principal = 0 WHERE memoria_id = ?", aberta);
    sql("UPDATE fotos SET principal = 1 WHERE chave = '2026/zz-foto-do-relato.jpg'");
  });

  async function marcosAnteriores(usuario: Usuario, capitulo: Capitulo, capitulos: Capitulo[]) {
    return (await exemplo.repo.memoriasDoCapitulo(usuario, capitulo, capitulos)).map((m) => ({
      id: m.id, ano: m.ano, mes: m.mes, dia: m.dia, aproximada: m.aproximada, lugar: m.lugar, titulo: m.titulo, tipo: m.tipo,
      integrantes: m.integrantes, capitulos: m.capitulos, fotos: m.fotos.slice(0, 1).map(({ chave, legenda, copias }) => ({ chave, legenda, copias })),
    }));
  }

  async function comparar(pessoa: string, id: string) {
    const { usuarioDe, repo } = exemplo;
    const usuario = usuarioDe(pessoa);
    const capitulos = await repo.listarCapitulos(usuario);
    const capitulo = capitulos.find((c) => c.id === id)!;
    const marcos = await repo.memoriasDosMarcos(usuario, capitulo, capitulos);
    expect(marcos).toEqual(await marcosAnteriores(usuario, capitulo, capitulos));
    return marcos;
  }

  it.each(['gui', 'giovanna', 'elizete', 'lucas-magno'])('preserva marcos, fotos, nomes, datas e ordem para %s', async (pessoa) => {
    for (const id of ['natais', 'os-anos-90', 'infancia-da-giovanna']) {
      await comparar(pessoa, id);
    }
  });
  it('preserva a primeira foto quando a do relato de um laço privado ficaria na frente', async () => {
    const chave = '2026/zz-foto-do-relato.jpg';
    expect((await comparar('gui', 'natais')).find((m) => m.id === aberta)?.fotos[0]?.chave).not.toBe(chave);
    expect((await comparar('giovanna', 'natais')).find((m) => m.id === aberta)?.fotos[0]?.chave).toBe(chave);
  });
  it('preserva o marco restrito no capítulo só para quem pode ver a memória', async () => {
    expect((await comparar('gui', 'natais')).some((m) => m.id === 'zz-restrita')).toBe(false);
    expect((await comparar('lucio', 'natais')).some((m) => m.id === 'zz-restrita')).toBe(true);
  });
});
