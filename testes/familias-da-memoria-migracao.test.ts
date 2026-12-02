// As famílias da memória sugeridas por quem estava (MEM-41, Gui, 2/12/2026): a migração 120 soma, uma vez, às
// memórias abertas a todos (publicadas e rascunhos) as famílias de quem estava nelas, como membro ou como
// parente. Memória restrita nunca muda: somar uma família a ela abriria a memória. Roda sobre o SQLite de
// verdade (testes/apoio/d1.ts).
import { describe, expect, it, vi } from 'vitest';
import { temSqlite, type D1DeTeste } from './apoio/d1';

const comSqlite = await temSqlite();
const env = vi.hoisted(() => ({ AMBIENTE: 'previa' as string, DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));

const MIGRACAO = '120-familias-de-quem-estava';

describe.skipIf(!comSqlite)('migração 120: as famílias de quem estava', async () => {
  const { criarD1 } = await import('./apoio/d1');
  const { MIGRACOES } = await import('../src/lib/servidor/banco');
  const anterior = MIGRACOES[MIGRACOES.findIndex((m) => m.id === MIGRACAO) - 1]?.id;

  const bancoAteAAnterior = async (): Promise<D1DeTeste> => {
    const banco = await criarD1();
    for (const m of MIGRACOES) {
      if (m.id === MIGRACAO) break;
      for (const sql of m.sql) banco.sqlite.exec(sql);
    }
    return banco;
  };
  const aplicar = (banco: D1DeTeste) => {
    for (const sql of MIGRACOES.find((m) => m.id === MIGRACAO)!.sql) banco.sqlite.exec(sql);
  };
  const familias = (banco: D1DeTeste, memoria: string) =>
    (banco.sqlite.prepare('SELECT nucleo_id FROM memoria_nucleos WHERE memoria_id = ? ORDER BY nucleo_id').all(memoria) as { nucleo_id: string }[]).map((r) => r.nucleo_id);

  /**
   * Três famílias. A Vó Bela é parente da Bayara; o Chico é parente da Bayara Bracarense; o Magno é membro da
   * Bracarense e da Bayara Bracarense; o amigo não é de família nenhuma; o primo está na lixeira.
   */
  const montar = async () => {
    const banco = await bancoAteAAnterior();
    const s = (sql: string) => banco.sqlite.exec(sql);
    s(`INSERT OR IGNORE INTO nucleos (id, nome) VALUES ('bayara', 'Bayara Nascimento'), ('bb', 'Bayara Bracarense'), ('bracarense', 'Bracarense')`);
    s(`INSERT OR IGNORE INTO integrantes (id, nome) VALUES ('gui', 'Gui'), ('magno', 'Magno'), ('vo-bela', 'Vó Bela'), ('chico', 'Chico'), ('amigo', 'Amigo'), ('primo', 'Primo')`);
    s(`UPDATE integrantes SET excluida_em = '2026-11-30 10:00:00' WHERE id = 'primo'`);
    s(`DELETE FROM nucleo_membros`);
    s(`INSERT INTO nucleo_membros (nucleo_id, integrante_id, papel) VALUES
      ('bayara', 'gui', 'membro'), ('bracarense', 'magno', 'membro'), ('bb', 'magno', 'membro'),
      ('bayara', 'vo-bela', 'parente'), ('bb', 'chico', 'parente'), ('bracarense', 'primo', 'parente')`);
    const memoria = (id: string, visibilidade: string, situacao: string, nucleos: string[], pessoas: string[]) => {
      banco.sqlite.prepare(`INSERT INTO memorias (id, titulo, ano, tipo, visibilidade, situacao, criada_por) VALUES (?, ?, 2000, 'festa', ?, ?, 'gui')`).run(id, id, visibilidade, situacao);
      for (const n of nucleos) banco.sqlite.prepare('INSERT INTO memoria_nucleos (memoria_id, nucleo_id) VALUES (?, ?)').run(id, n);
      for (const p of pessoas) banco.sqlite.prepare('INSERT INTO memoria_integrantes (memoria_id, integrante_id) VALUES (?, ?)').run(id, p);
    };
    // O Natal que o Gui registrou com o Magno ficou só em Bayara
    memoria('natal', 'todos', 'publicada', ['bayara'], ['gui', 'magno']);
    memoria('com-a-vo', 'todos', 'publicada', [], ['vo-bela', 'chico']);
    memoria('so-amigo', 'todos', 'publicada', ['bayara'], ['amigo']);
    memoria('rascunho', 'todos', 'rascunho', [], ['magno']);
    memoria('restrita', 'nucleos', 'publicada', ['bayara'], ['gui', 'magno', 'chico']);
    memoria('restrita-rascunho', 'nucleos', 'rascunho', ['bayara'], ['magno']);
    memoria('com-o-primo', 'todos', 'publicada', [], ['primo']);
    return banco;
  };

  it('vem logo depois da última migração que já existia', () => {
    expect(anterior).toBe('119-reacoes-na-mensagem');
  });

  it('a memória aberta a todos ganha as famílias de quem estava, como membro e como parente, somadas às que já tinha', async () => {
    const banco = await montar();
    aplicar(banco);
    expect(familias(banco, 'natal')).toEqual(['bayara', 'bb', 'bracarense']);
    expect(familias(banco, 'com-a-vo')).toEqual(['bayara', 'bb']);
  });

  it('quem não é de família nenhuma não traz nenhuma, e nada do que já estava sai', async () => {
    const banco = await montar();
    aplicar(banco);
    expect(familias(banco, 'so-amigo')).toEqual(['bayara']);
  });

  it('o rascunho aberto a todos também ganha (a regra 2 vale para ele: é aberto a todos)', async () => {
    const banco = await montar();
    aplicar(banco);
    expect(familias(banco, 'rascunho')).toEqual(['bb', 'bracarense']);
  });

  it('a memória restrita nunca muda, publicada ou rascunho', async () => {
    const banco = await montar();
    aplicar(banco);
    expect(familias(banco, 'restrita')).toEqual(['bayara']);
    expect(familias(banco, 'restrita-rascunho')).toEqual(['bayara']);
  });

  it('quem está na lixeira não traz família', async () => {
    const banco = await montar();
    aplicar(banco);
    expect(familias(banco, 'com-o-primo')).toEqual([]);
  });

  it('rodar de novo não muda nada (idempotente)', async () => {
    const banco = await montar();
    aplicar(banco);
    const tudo = () => banco.sqlite.prepare('SELECT memoria_id, nucleo_id FROM memoria_nucleos ORDER BY memoria_id, nucleo_id').all();
    const depois = tudo();
    aplicar(banco);
    expect(tudo()).toEqual(depois);
  });

  it('só toca em memoria_nucleos e só acrescenta', () => {
    const sql = MIGRACOES.find((m) => m.id === MIGRACAO)!.sql;
    expect(sql).toHaveLength(1);
    expect(sql[0]).toMatch(/^\s*INSERT OR IGNORE INTO memoria_nucleos/);
    expect(sql[0]).toContain("m.visibilidade = 'todos'");
    expect(sql[0]).not.toMatch(/DELETE|UPDATE/);
  });
});
