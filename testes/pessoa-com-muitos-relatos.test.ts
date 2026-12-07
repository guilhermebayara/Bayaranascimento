// A página da pessoa com mais de 100 relatos (achado da MEM-70, 6/12): as consultas das mensagens, dos áudios e das
// fotos dos relatos mandavam um valor por relato, e a D1 recusa mais de 100 valores num comando; a página dava 500.
// O banco de teste recusa como a D1 (testes/apoio/d1.ts), e a página é a real, com 130 relatos do Gui.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { criarD1, temSqlite } from './apoio/d1';
import { paginaAstro } from './apoio/pagina-astro';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: { list: async () => ({ objects: [], truncated: false }), delete: async () => {}, get: async () => null, head: async () => null } }));
vi.mock('cloudflare:workers', () => ({ env }));

const RELATOS = 130;

describe.skipIf(!(await temSqlite()))('a página da pessoa com mais de 100 relatos', async () => {
  const d1 = await criarD1();
  env.DB = d1;
  const { prepararBanco } = await import('../src/lib/servidor/banco');
  const repo = await import('../src/lib/servidor/repositorio');
  const gui = { pessoa: 'gui', nome: 'Gui', admin: true, nucleos: ['bayara-nascimento'] };

  beforeAll(async () => {
    await prepararBanco();
    const s = d1.sqlite;
    // Uma memória aberta a todos, copiada RELATOS vezes, cada cópia com um relato do Gui
    const modelo = s.prepare(`SELECT id FROM memorias WHERE situacao = 'publicada' AND excluida_em IS NULL AND visibilidade = 'todos' ORDER BY id LIMIT 1`).get() as { id: string };
    const colunas = (s.prepare(`SELECT name FROM pragma_table_info('memorias')`).all() as { name: string }[]).map((c) => c.name);
    const copia = s.prepare(`INSERT INTO memorias (${colunas.join(', ')}) SELECT ${colunas.map((c) => (c === 'id' ? '?' : c === 'titulo' ? `'Memória ' || ?` : c)).join(', ')} FROM memorias WHERE id = ?`);
    const relato = s.prepare(`INSERT INTO relatos (memoria_id, por, registrado_por, texto) VALUES (?, 'gui', 'gui', ?)`);
    for (let n = 0; n < RELATOS; n++) {
      copia.run(`muitos-${n}`, String(n), modelo.id);
      relato.run(`muitos-${n}`, `Relato ${n} do Gui.`);
    }
  });

  it(`os ${RELATOS} relatos chegam às consultas das mensagens`, async () => {
    const relatos = await repo.listarRelatosDe(gui, 'gui');
    expect(relatos.length).toBeGreaterThan(RELATOS);
    const mensagens = await repo.listarMensagensDosRelatos(relatos);
    expect(mensagens.size).toBe(relatos.length);
    expect(mensagens.get(relatos.find((r) => r.texto === 'Relato 7 do Gui.')!.id)?.map((m) => m.texto)).toEqual(['Relato 7 do Gui.']);
  });

  it('a página abre, com o relato da cópia mais antiga', async () => {
    const pagina = await paginaAstro('src/pages/pessoas/[id]/index.astro', env);
    const resposta = (await pagina.response({ params: { id: 'gui' }, locals: { usuario: gui, tipos: await repo.listarTipos() }, request: new Request('http://localhost/pessoas/gui') })) as Response;
    expect(resposta.status).toBe(200);
    expect(await resposta.text()).toContain('Relato 0 do Gui.');
  });
});
