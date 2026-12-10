// O histórico de mover foto no HTML real (segunda revisão do Codex no PR 291, ponto 5): depois de mover uma foto,
// quem perde o acesso à outra memória, ou a vê ir para a lixeira, não recebe o título, o id nem o endereço dela,
// nem no texto, nem nos atributos, nem na aba. Sobre o banco SQLite em memória com o acervo de exemplo.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { criarD1, temSqlite } from './apoio/d1';
import { paginaAstro } from './apoio/pagina-astro';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: { list: async () => ({ objects: [], truncated: false }), delete: async () => {}, get: async () => null, head: async () => null } }));
vi.mock('cloudflare:workers', () => ({ env }));

describe.skipIf(!(await temSqlite()))('o histórico de mover foto, no HTML real', async () => {
  const d1 = await criarD1();
  env.DB = d1;
  const { prepararBanco } = await import('../src/lib/servidor/banco');
  const repo = await import('../src/lib/servidor/repositorio');
  type Usuario = import('../src/lib/servidor/permissoes').Usuario;
  const sql = (texto: string, ...valores: (string | number | null)[]) => d1.sqlite.prepare(texto).run(...valores);
  const linha = <T>(texto: string, ...valores: (string | number | null)[]) => d1.sqlite.prepare(texto).get(...valores) as T;
  const usuarioDe = (pessoa: string): Usuario => {
    const i = linha<{ nome: string; admin: number }>('SELECT nome, admin FROM integrantes WHERE id = ?', pessoa);
    const nucleos = (d1.sqlite.prepare(`SELECT nucleo_id FROM nucleo_membros WHERE integrante_id = ? AND papel = 'membro'`).all(pessoa) as { nucleo_id: string }[]).map((n) => n.nucleo_id);
    return { pessoa, nome: i.nome, admin: Boolean(i.admin), nucleos };
  };
  beforeAll(async () => {
    await prepararBanco();
  });

  const historico = async (id: string, usuario: Usuario) => {
    const pagina = await paginaAstro('src/pages/memorias/[id]/historico.astro', env);
    return (await pagina.render({ params: { id }, locals: { usuario, tipos: await repo.listarTipos() }, request: new Request(`http://localhost/memorias/${id}/historico`) })) as string;
  };

  it('quem perde o acesso à outra memória lê “outra memória”, sem título, id nem endereço; quem vê lê o título com o link', async () => {
    const gui = usuarioDe('gui');
    const elizete = usuarioDe('elizete');
    // Duas memórias do Gui abertas a todos, sem a Elizete em nenhuma, e uma foto que pode sair da primeira
    const doGui = (excluir: string[] = []) =>
      linha<{ id: string; titulo: string }>(
        `SELECT m.id, m.titulo FROM memorias m WHERE m.situacao = 'publicada' AND m.excluida_em IS NULL AND m.criada_por = 'gui' AND m.visibilidade = 'todos'
           AND NOT EXISTS (SELECT 1 FROM memoria_integrantes x WHERE x.memoria_id = m.id AND x.integrante_id = 'elizete')
           AND m.id NOT IN (SELECT value FROM json_each(?)) ORDER BY m.id LIMIT 1`,
        JSON.stringify(excluir),
      );
    const origem = linha<{ id: string }>(
      `SELECT m.id FROM memorias m JOIN fotos f ON f.memoria_id = m.id AND f.removida_em IS NULL AND f.relato_id IS NULL
         WHERE m.situacao = 'publicada' AND m.excluida_em IS NULL AND m.criada_por = 'gui' AND m.visibilidade = 'todos'
           AND NOT EXISTS (SELECT 1 FROM memoria_integrantes x WHERE x.memoria_id = m.id AND x.integrante_id = 'elizete') ORDER BY m.id LIMIT 1`,
    ).id;
    const destino = doGui([origem]);
    const foto = linha<{ id: number }>('SELECT id FROM fotos WHERE memoria_id = ? AND removida_em IS NULL AND relato_id IS NULL ORDER BY ordem LIMIT 1', origem).id;
    const versao = (id: string) => linha<{ v: number }>('SELECT versao AS v FROM memorias WHERE id = ?', id).v;
    expect(await repo.moverFoto(foto, { id: origem, versao: versao(origem) }, { id: destino.id, versao: versao(destino.id) }, 'gui')).toBe(true);

    // Antes: a Elizete vê as duas e lê o título do destino, com o link
    const visto = await historico(origem, elizete);
    expect(visto).toContain('Fotos que mudaram de memória');
    expect(visto).toContain(`href="/memorias/${destino.id}"`);
    expect(visto).toContain(`“${destino.titulo}”`);

    const naoContaODestino = (html: string) => {
      expect(html).toContain('Uma foto foi para outra memória');
      expect(html).not.toContain(destino.id);
      expect(html).not.toContain(destino.titulo);
      expect(html).not.toContain(`/memorias/${destino.id}`);
      // A aba leva o título da memória aberta, não o da outra
      expect(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '').not.toContain(destino.titulo);
    };

    // O destino passa a ser só de uma família de que a Elizete não é membro, e alguém dessa família continua vendo
    const { id: familia, membro } = linha<{ id: string; membro: string }>(
      `SELECT nucleo_id AS id, integrante_id AS membro FROM nucleo_membros WHERE papel = 'membro'
         AND nucleo_id NOT IN (SELECT nucleo_id FROM nucleo_membros WHERE integrante_id = 'elizete' AND papel = 'membro') ORDER BY nucleo_id, integrante_id LIMIT 1`,
    );
    sql(`UPDATE memorias SET visibilidade = 'nucleos' WHERE id = ?`, destino.id);
    sql('INSERT OR IGNORE INTO memoria_nucleos (memoria_id, nucleo_id) VALUES (?, ?)', destino.id, familia);
    const antigas = d1.sqlite.prepare('SELECT nucleo_id FROM memoria_nucleos WHERE memoria_id = ? AND nucleo_id <> ?').all(destino.id, familia) as { nucleo_id: string }[];
    sql('DELETE FROM memoria_nucleos WHERE memoria_id = ? AND nucleo_id <> ?', destino.id, familia);
    try {
      expect(await repo.obterMemoria(elizete, destino.id)).toBeUndefined();
      naoContaODestino(await historico(origem, elizete));
      // Quem é dessa família continua lendo o título
      expect(await historico(origem, usuarioDe(membro))).toContain(`href="/memorias/${destino.id}"`);
    } finally {
      sql(`UPDATE memorias SET visibilidade = 'todos' WHERE id = ?`, destino.id);
      sql('DELETE FROM memoria_nucleos WHERE memoria_id = ?', destino.id);
      for (const a of antigas) sql('INSERT INTO memoria_nucleos (memoria_id, nucleo_id) VALUES (?, ?)', destino.id, a.nucleo_id);
    }

    // O destino foi para a lixeira: ninguém lê o título por aqui, nem quem o criou
    sql(`UPDATE memorias SET excluida_em = datetime('now'), excluida_por = 'gui' WHERE id = ?`, destino.id);
    try {
      naoContaODestino(await historico(origem, elizete));
      naoContaODestino(await historico(origem, gui));
    } finally {
      sql('UPDATE memorias SET excluida_em = NULL, excluida_por = NULL WHERE id = ?', destino.id);
    }
  });
});
