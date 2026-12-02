// A memória como conversa de WhatsApp (MEM-36): as migrações 117 a 119 sobre o banco SQLite de verdade
// (testes/apoio/d1.ts). A 117 grava as mensagens dos relatos que não tinham nenhuma, na mesma conta de
// mensagensDerivadas (src/lib/conversa.ts); a 118 traz as marcas de editada e apagada; a 119 passa as reações de
// relato para a primeira mensagem dele, sem ninguém perder reação.
import { describe, expect, it, vi } from 'vitest';
import { mensagensDerivadas } from '../src/lib/conversa';
import { temSqlite, type D1DeTeste } from './apoio/d1';

const comSqlite = await temSqlite();
const env = vi.hoisted(() => ({ AMBIENTE: 'previa' as string, DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));

describe.skipIf(!comSqlite)('migrações da conversa (117 a 119)', async () => {
  const { criarD1 } = await import('./apoio/d1');
  const { MIGRACOES, SQL_DAS_MENSAGENS_QUE_FALTAM } = await import('../src/lib/servidor/banco');
  /** Um banco com as migrações até a 116, para montar o que existia antes */
  const bancoAte = async (ultima: string): Promise<D1DeTeste> => {
    const banco = await criarD1();
    for (const m of MIGRACOES) {
      for (const sql of m.sql) banco.sqlite.exec(sql);
      if (m.id === ultima) break;
    }
    return banco;
  };
  const aplicar = (banco: D1DeTeste, id: string) => {
    for (const sql of MIGRACOES.find((m) => m.id === id)!.sql) banco.sqlite.exec(sql);
  };

  const textos = [
    'Um parágrafo só.',
    'Primeiro.\n\nSegundo.',
    'Com linha de dentro\nque continua.\n\n\n\nE outro depois de várias linhas.',
    '  espaços em volta  \n   \n  depois da linha só de espaços  ',
    'Windows\r\n\r\nquebra\r\ncom\r\n\r\nretorno',
    '\n\ncomeça em branco\n\n',
    'tab\t\n\t\nno meio',
    'espaço duro \n \ndepois',
    '',
    '   ',
  ];

  it('a 117 deriva os parágrafos como mensagensDerivadas, texto por texto', async () => {
    const banco = await bancoAte('116-indice-da-busca');
    banco.sqlite.exec(`INSERT INTO memorias (id, titulo, ano, tipo, visibilidade, situacao, criada_por) VALUES ('m', 'M', 2000, 'festa', 'todos', 'publicada', 'gui')`);
    textos.forEach((texto, n) => {
      banco.sqlite.prepare(`INSERT INTO integrantes (id, nome) VALUES (?, ?)`).run(`p${n}`, `P${n}`);
      banco.sqlite.prepare(`INSERT INTO relatos (id, memoria_id, por, registrado_por, texto, situacao, publicado_em) VALUES (?, 'm', ?, 'gui', ?, 'publicada', '2020-01-0${(n % 9) + 1} 10:00:00')`).run(n + 1, `p${n}`, texto);
    });
    aplicar(banco, '117-mensagens-de-todos-os-relatos');
    textos.forEach((texto, n) => {
      const gravadas = banco.sqlite.prepare(`SELECT tipo, texto, ordem FROM relato_mensagens WHERE relato_id = ? ORDER BY ordem`).all(n + 1) as { tipo: string; texto: string; ordem: number }[];
      expect(gravadas.map((g) => g.texto), JSON.stringify(texto)).toEqual(mensagensDerivadas(texto, [], []).map((m) => m.texto));
      expect(gravadas.map((g) => g.ordem)).toEqual(gravadas.map((_, i) => i));
    });
  });

  it('a 117 põe os áudios antes, as fotos no fim e a hora da publicação (ou da criação), e não mexe em quem já tinha mensagem', async () => {
    const banco = await bancoAte('116-indice-da-busca');
    const s = banco.sqlite;
    s.exec(`INSERT INTO memorias (id, titulo, ano, tipo, visibilidade, situacao, criada_por) VALUES ('m', 'M', 2000, 'festa', 'todos', 'publicada', 'gui')`);
    s.exec(`INSERT INTO relatos (id, memoria_id, por, registrado_por, texto, situacao, criado_em, publicado_em) VALUES (1, 'm', 'gui', 'gui', 'A.\n\nB.', 'publicada', '2020-01-01 09:00:00', '2020-01-02 10:00:00')`);
    s.exec(`INSERT INTO relatos (id, memoria_id, por, registrado_por, texto, situacao, criado_em) VALUES (2, 'm', 'elizete', 'elizete', 'Rascunho.', 'rascunho', '2020-03-03 08:00:00')`);
    s.exec(`INSERT INTO relatos (id, memoria_id, por, registrado_por, texto, situacao, publicado_em) VALUES (3, 'm', 'aguilar', 'aguilar', 'Já tinha.', 'publicada', '2020-01-05 10:00:00')`);
    s.exec(`INSERT INTO relato_mensagens (relato_id, ordem, tipo, texto, enviada_em) VALUES (3, 0, 'texto', 'Já tinha, gravada.', '2020-01-05 10:00:00')`);
    s.exec(`INSERT INTO audios (id, relato_id, memoria_id, chave, tipo, tamanho, ordem, enviado_por) VALUES (20, 1, 'm', 'a2', 'audio/mp4', 1, 1, 'gui'), (21, 1, 'm', 'a1', 'audio/mp4', 1, 0, 'gui')`);
    s.exec(`INSERT INTO audios (id, relato_id, memoria_id, chave, tipo, tamanho, ordem, enviado_por, removido_em) VALUES (22, 1, 'm', 'a3', 'audio/mp4', 1, 2, 'gui', '2020-01-01')`);
    s.exec(`INSERT INTO fotos (id, memoria_id, chave, ordem, enviada_por, relato_id) VALUES (30, 'm', 'f1', 0, 'gui', 1)`);
    s.exec(`INSERT INTO fotos (id, memoria_id, chave, ordem, enviada_por, relato_id, removida_em) VALUES (31, 'm', 'f2', 1, 'gui', 1, '2020-01-01')`);
    aplicar(banco, '117-mensagens-de-todos-os-relatos');
    const de = (id: number) => s.prepare(`SELECT ordem, tipo, texto, audio_id, foto_id, enviada_em FROM relato_mensagens WHERE relato_id = ? ORDER BY ordem`).all(id);
    expect(de(1)).toEqual([
      { ordem: 0, tipo: 'audio', texto: null, audio_id: 21, foto_id: null, enviada_em: '2020-01-02 10:00:00' },
      { ordem: 1, tipo: 'audio', texto: null, audio_id: 20, foto_id: null, enviada_em: '2020-01-02 10:00:00' },
      { ordem: 2, tipo: 'texto', texto: 'A.', audio_id: null, foto_id: null, enviada_em: '2020-01-02 10:00:00' },
      { ordem: 3, tipo: 'texto', texto: 'B.', audio_id: null, foto_id: null, enviada_em: '2020-01-02 10:00:00' },
      { ordem: 4, tipo: 'foto', texto: null, audio_id: null, foto_id: 30, enviada_em: '2020-01-02 10:00:00' },
    ]);
    // O rascunho também ganha as mensagens, com a hora da criação, e continua rascunho
    expect(de(2)).toEqual([{ ordem: 0, tipo: 'texto', texto: 'Rascunho.', audio_id: null, foto_id: null, enviada_em: '2020-03-03 08:00:00' }]);
    expect(s.prepare(`SELECT situacao FROM relatos WHERE id = 2`).get()).toEqual({ situacao: 'rascunho' });
    expect(de(3)).toEqual([{ ordem: 0, tipo: 'texto', texto: 'Já tinha, gravada.', audio_id: null, foto_id: null, enviada_em: '2020-01-05 10:00:00' }]);
    // Rodar de novo (a semente das prévias) não duplica nada
    const antes = s.prepare('SELECT COUNT(*) AS n FROM relato_mensagens').get();
    s.exec(SQL_DAS_MENSAGENS_QUE_FALTAM);
    expect(s.prepare('SELECT COUNT(*) AS n FROM relato_mensagens').get()).toEqual(antes);
  });

  it('a 118 traz as marcas vazias, e a 119 passa a reação do relato para a primeira mensagem, sem perder nenhuma', async () => {
    const banco = await bancoAte('116-indice-da-busca');
    const s = banco.sqlite;
    s.exec(`INSERT INTO memorias (id, titulo, ano, tipo, visibilidade, situacao, criada_por) VALUES ('m', 'M', 2000, 'festa', 'todos', 'publicada', 'gui')`);
    s.exec(`INSERT INTO relatos (id, memoria_id, por, registrado_por, texto, situacao, publicado_em) VALUES (1, 'm', 'gui', 'gui', 'A.\n\nB.', 'publicada', '2020-01-02 10:00:00')`);
    s.exec(`INSERT INTO relatos (id, memoria_id, por, registrado_por, texto, situacao, publicado_em) VALUES (2, 'm', 'aguilar', 'aguilar', '', 'publicada', '2020-01-02 10:00:00')`);
    s.exec(`INSERT INTO reacoes (memoria_id, alvo, alvo_id, pessoa, simbolo) VALUES
      ('m', 'memoria', 0, 'elizete', 'coracao'), ('m', 'foto', 9, 'elizete', 'riso'),
      ('m', 'relato', 1, 'elizete', 'coracao'), ('m', 'relato', 1, 'elizete', 'saudade'), ('m', 'relato', 1, 'aguilar', 'estava'),
      ('m', 'relato', 2, 'elizete', 'coracao'), ('m', 'relato', -7, 'elizete', 'coracao')`);
    for (const id of ['117-mensagens-de-todos-os-relatos', '118-mensagem-editada-e-apagada', '119-reacoes-na-mensagem']) aplicar(banco, id);
    expect(s.prepare(`SELECT COUNT(*) AS n FROM relato_mensagens WHERE editada_em IS NOT NULL OR apagada_em IS NOT NULL OR apagada_por IS NOT NULL`).get()).toEqual({ n: 0 });
    const primeira = (s.prepare(`SELECT id FROM relato_mensagens WHERE relato_id = 1 ORDER BY ordem LIMIT 1`).get() as { id: number }).id;
    expect(s.prepare(`SELECT alvo, alvo_id, pessoa, simbolo FROM reacoes ORDER BY id`).all()).toEqual([
      { alvo: 'memoria', alvo_id: 0, pessoa: 'elizete', simbolo: 'coracao' },
      { alvo: 'foto', alvo_id: 9, pessoa: 'elizete', simbolo: 'riso' },
      { alvo: 'mensagem', alvo_id: primeira, pessoa: 'elizete', simbolo: 'coracao' },
      { alvo: 'mensagem', alvo_id: primeira, pessoa: 'elizete', simbolo: 'saudade' },
      { alvo: 'mensagem', alvo_id: primeira, pessoa: 'aguilar', simbolo: 'estava' },
    ]);
    // O alvo 'relato' deixa de existir
    expect(() => s.exec(`INSERT INTO reacoes (memoria_id, alvo, alvo_id, pessoa, simbolo) VALUES ('m', 'relato', 1, 'gui', 'coracao')`)).toThrow(/CHECK/);
  });
});
