import { beforeAll, describe, expect, it, vi } from 'vitest';
import { lerPassar } from '../src/lib/explorar';
import { posicaoNaOrdem, vizinhasNaOrdem } from '../src/lib/sala';
import { abrirBancoDeExemplo } from './apoio/banco-de-exemplo';
import { acrescentarEscondido } from './apoio/casos-escondidos';
import { temSqlite } from './apoio/d1';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));

describe.skipIf(!(await temSqlite()))('Entrada da TV com leitura de uma memória só', () => {
  let exemplo: Awaited<ReturnType<typeof abrirBancoDeExemplo>>;
  beforeAll(async () => {
    exemplo = await abrirBancoDeExemplo(env);
    acrescentarEscondido(exemplo.banco.sqlite, 'gui');
  });

  async function comparar(pessoa: string, busca: string) {
    const usuario = exemplo.usuarioDe(pessoa);
    const tipos = await exemplo.repo.listarTipos();
    const parametros = new URLSearchParams(busca);
    const { ordemDaTvSemFiltros, ordemDoModoTv, palcoDaTv } = await import('../src/lib/servidor/tv');
    const { memorias, ...anterior } = await ordemDoModoTv(usuario, parametros, tipos);
    const nova = await ordemDaTvSemFiltros(usuario, parametros);
    expect(nova).toEqual(anterior);
    const pedida = parametros.get('m');
    const id = pedida && anterior.ordem.includes(pedida) ? pedida : anterior.ordem[0];
    const vizinhas = vizinhasNaOrdem(anterior.ordem, id, lerPassar(parametros).tempo !== null);
    const entrada = { usuario, parametros, id, filtros: anterior.filtros,
      antes: vizinhas.antes, depois: vizinhas.depois, posicao: posicaoNaOrdem(anterior.ordem, id) };
    const palcoAnterior = () => palcoDaTv({ ...entrada, memoria: memorias.find((m) => m.id === id) });
    expect(await palcoDaTv(entrada)).toEqual(await palcoAnterior());
    return anterior.ordem;
  }

  it.each(['gui', 'giovanna', 'elizete', 'lucas-magno'])('preserva a ordem e o palco para %s', async (pessoa) => {
    for (const busca of ['ver=tv&m=1994-natal-na-vo-vivica', 'ver=tv&ordem=antigas', 'ver=tv&ordem=entraram', 'ver=tv&sala=1&carta=1']) {
      await comparar(pessoa, busca);
    }
  });
  it('preserva o palco com relato de quem só existe em laço privado', async () => {
    expect((await exemplo.repo.pessoasQueONaoVe(exemplo.usuarioDe('gui'))).has('zz-pessoa')).toBe(true);
    const { memoriaAberta } = await import('./apoio/casos-escondidos');
    await comparar('gui', `ver=tv&m=${memoriaAberta(exemplo.banco.sqlite)}`);
  });
  it('preserva a ordem quando a memória pedida é restrita, inclusive na sala', async () => {
    expect(await comparar('gui', 'ver=tv&m=zz-restrita')).not.toContain('zz-restrita');
    expect(await comparar('lucio', 'ver=tv&m=zz-restrita')).toContain('zz-restrita');
    expect(await comparar('lucio', 'ver=tv&sala=1&m=zz-restrita')).not.toContain('zz-restrita');
  });
  it('usa a montagem completa quando filtros ou a ordem precisam dos anexos', async () => {
    const { ordemDaTvSemFiltros } = await import('../src/lib/servidor/tv');
    for (const busca of ['ordem=contadas', 'tema=natal', 'q=vó', 'foto=1']) {
      expect(await ordemDaTvSemFiltros(exemplo.usuarioDe('gui'), new URLSearchParams(busca))).toBeUndefined();
    }
  });
});
