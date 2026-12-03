import { beforeAll, expect, it, vi } from 'vitest';
import { criarD1, temSqlite } from './apoio/d1';
import { acrescentarEscondido } from './apoio/casos-escondidos';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: { list: async () => ({ objects: [], truncated: false }) } }));
vi.mock('cloudflare:workers', () => ({ env }));
const disponivel = await temSqlite();
beforeAll(async () => {
  if (!disponivel) return;
  const banco = await criarD1();
  env.DB = banco;
  await (await import('../src/lib/servidor/banco')).prepararBanco();
  acrescentarEscondido(banco.sqlite, 'gui');
  banco.sqlite.prepare("UPDATE relatos SET so_para_nucleos = '[]' WHERE por = 'zz-pessoa'").run();
});

for (const quem of ['gui', 'giovanna', 'elizete', 'lucas-magno']) {
  it.skipIf(!disponivel)(`Pessoa e Pessoas de ${quem}: as mesmas fichas, memórias e contagens`, async () => {
    const repo = await import('../src/lib/servidor/repositorio');
    const { montarPaginaDaPessoa } = await import('../src/lib/servidor/pagina-da-pessoa');
    const u = (await (await import('../src/lib/servidor/acesso')).usuarioDaPessoa(quem))!;
    const todas = await repo.listarMemorias(u, { comRascunhos: true });
    const visiveis = new Set((await repo.listarIntegrantesQueVe(u)).map(p => p.id));
    const antes = (id: string) => todas.filter(m => m.integrantes.includes(id));
    for (const { id } of [...await repo.listarIntegrantes(), { id: 'inexistente' }]) {
      const pagina = await montarPaginaDaPessoa(u, id, false);
      expect(Boolean(pagina), id).toBe(visiveis.has(id));
      if (pagina) expect(pagina.todasComEla, id).toEqual(antes(id).reverse());
    }
    const antigas = (ids: string[]) => new Map(ids.flatMap(id => {
      const n = antes(id).filter(m => m.situacao === 'publicada').length;
      return n ? [[id, n] as const] : [];
    }));
    for (const ids of [[...visiveis], ...[...visiveis].map(id => [id]), []]) {
      expect(await repo.contarMemoriasPorPessoa(u, ids)).toEqual(antigas(ids));
    }
  }, 30_000);
}
