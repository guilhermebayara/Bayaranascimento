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

    for (const id of ['marco-espera', 'marco-lixeira']) {
      sql("INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao) VALUES (?, 'Memória do marco', 1994, 'outro', 'gui', 'publicada')", id);
      sql("INSERT INTO capitulo_memorias VALUES ('natais', ?)", id);
      sql("INSERT INTO fotos (memoria_id, chave, enviada_por) VALUES (?, ?, 'gui')", id, `2026/${id}-reserva.jpg`);
    }
    sql(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao, so_para_nucleos)
      VALUES ('marco-espera', 'lucio', 'lucio', 'Relato em espera', 'publicada', '["bracarense"]')`);
    sql(`INSERT INTO fotos (memoria_id, relato_id, chave, principal, enviada_por)
      VALUES ('marco-espera', ?, '2026/marco-espera-principal.jpg', 1, 'lucio')`, exemplo.ultimoRelato());
    sql(`INSERT INTO fotos (memoria_id, chave, principal, enviada_por, removida_em)
      VALUES ('marco-lixeira', '2026/marco-lixeira-principal.jpg', 1, 'gui', '2026-12-04 12:00:00')`);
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
  it('preserva a primeira foto do relato em espera para quem pode vê-la', async () => {
    const gui = await comparar('gui', 'natais');
    expect(gui.find((m) => m.id === 'marco-espera')?.fotos[0]?.chave).toBe('2026/marco-espera-reserva.jpg');
    const lucio = await comparar('lucio', 'natais');
    expect(lucio.find((m) => m.id === 'marco-espera')?.fotos[0]?.chave).toBe('2026/marco-espera-principal.jpg');
  });

  it('preserva a foto de reserva quando a principal está na lixeira', async () => {
    const marcos = await comparar('gui', 'natais');
    expect(marcos.find((m) => m.id === 'marco-lixeira')?.fotos[0]?.chave).toBe('2026/marco-lixeira-reserva.jpg');
  });

  it('preserva o marco restrito no capítulo só para quem pode ver a memória', async () => {
    expect((await comparar('gui', 'natais')).some((m) => m.id === 'zz-restrita')).toBe(false);
    expect((await comparar('lucio', 'natais')).some((m) => m.id === 'zz-restrita')).toBe(true);
  });
});
