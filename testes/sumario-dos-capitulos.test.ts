import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ehEpoca, resumoDoCapitulo, type Capitulo } from '../src/lib/capitulos';
import { coresDosCapitulos } from '../src/lib/linha-capitulos';
import type { Usuario } from '../src/lib/servidor/permissoes';
import { abrirBancoDeExemplo } from './apoio/banco-de-exemplo';
import { acrescentarEscondido } from './apoio/casos-escondidos';
import { temSqlite } from './apoio/d1';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));

describe.skipIf(!(await temSqlite()))('O sumário da MEM-59 devolve as mesmas contas, períodos e cores', () => {
  let exemplo: Awaited<ReturnType<typeof abrirBancoDeExemplo>>;
  beforeAll(async () => {
    exemplo = await abrirBancoDeExemplo(env);
    acrescentarEscondido(exemplo.banco.sqlite, 'gui');
    // O índice de Natal exercita um filho, uma época e um capítulo que o Gui não vê.
    for (const id of ['natais', 'natais-na-vo-vivica', 'os-anos-90', 'zz-cap']) {
      exemplo.sql("INSERT OR IGNORE INTO tema_capitulos VALUES ('natal', ?)", id);
    }
    exemplo.sql("INSERT OR IGNORE INTO capitulo_pessoas VALUES ('zz-cap', 'zz-pessoa')");
  });

  async function indiceDoTemaAnterior(usuario: Usuario, todos: Capitulo[], capitulos: Capitulo[]) {
    const memorias = await exemplo.repo.listarMemorias(usuario);
    const cores = coresDosCapitulos([...memorias].reverse(), todos.map((c) => ({ ...c, deTodos: ehEpoca(c) })));
    return capitulos.map((c) => ({ id: c.id, ...resumoDoCapitulo(c, todos, memorias), cor: cores.get(c.id) }));
  }

  async function comparar(usuario: Usuario) {
    const { sumarioAnterior } = await import('./apoio/sumario-anterior');
    const todos = await exemplo.repo.listarCapitulos(usuario);
    const respondeu = await exemplo.repo.sumarioDosCapitulos(usuario, todos);
    expect(respondeu).toEqual(await sumarioAnterior(usuario, todos));
    expect(await exemplo.repo.sumarioDosCapitulos(usuario, [])).toEqual(await sumarioAnterior(usuario, []));
    const capitulos = todos.filter((c) => c.temas.includes('natal'));
    const indice = capitulos.map((c) => {
      const { memorias, periodo, ordem } = respondeu.resumos.get(c.id)!;
      return { id: c.id, memorias, periodo, ordem, cor: respondeu.cores.get(c.id) };
    });
    expect(indice).toEqual(await indiceDoTemaAnterior(usuario, todos, capitulos));
    return respondeu;
  }

  it.each(['gui', 'giovanna', 'elizete', 'lucas-magno'])('preserva a resposta para %s', async (pessoa) => {
    await comparar(exemplo.usuarioDe(pessoa));
  });

  it('preserva a resposta com pessoa que só existe em laço privado', async () => {
    const gui = exemplo.usuarioDe('gui');
    expect((await exemplo.repo.pessoasQueONaoVe(gui)).has('zz-pessoa')).toBe(true);
    expect((await comparar(gui)).resumos.has('zz-cap')).toBe(false);
  });

  it('preserva a conta de Natais para quem vê a memória restrita e para quem fica de fora', async () => {
    const gui = exemplo.usuarioDe('gui');
    const lucio = exemplo.usuarioDe('lucio');
    expect(await exemplo.repo.obterMemoria(gui, 'zz-restrita')).toBeUndefined();
    expect(await exemplo.repo.obterMemoria(lucio, 'zz-restrita')).toBeDefined();
    await comparar(gui);
    await comparar(lucio);
  });
});
