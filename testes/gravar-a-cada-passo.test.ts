// Gravar a cada passo (MEM-24; respostas 1A e 5A do Gui à crítica dos formulários, 30/11/2026), com a rota de
// verdade (src/pages/api/memorias.ts) sobre o banco SQLite em memória com o acervo de exemplo. Prende os pontos
// 1 e 2 da lista fechada da revisão de outra família (docs/historico/briefs/formularios.md): o rascunho que nasce na
// primeira etapa é visto só por quem escreve, em toda lista, conta e busca, e nenhuma contagem o denuncia; e as
// gravações intermediárias nunca ampliam nem restringem quem vê por tabela. E a etapa seguinte não cria de novo
// a pessoa cadastrada pelo nome nem as mensagens que já têm id.
import { describe, expect, it, vi } from 'vitest';
import { temSqlite, type D1DeTeste } from './apoio/d1';

const comSqlite = await temSqlite();

const env = vi.hoisted(() => ({ AMBIENTE: 'previa' as string, DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));
env.FOTOS = { list: async () => ({ objects: [], truncated: false }), delete: async () => undefined, put: async () => undefined, get: async () => null, head: async () => null };

describe.skipIf(!comSqlite)('gravar a cada passo (MEM-24)', async () => {
  const { criarD1 } = await import('./apoio/d1');
  const banco: D1DeTeste = await criarD1();
  env.DB = banco;
  const { prepararBanco } = await import('../src/lib/servidor/banco');
  await prepararBanco();
  const repo = await import('../src/lib/servidor/repositorio');
  const memorias = await import('../src/pages/api/memorias');
  type Usuario = import('../src/lib/servidor/permissoes').Usuario;
  const tipos = await repo.listarTipos();
  const linha = <T>(texto: string, ...valores: (string | number | null)[]) => banco.sqlite.prepare(texto).get(...valores) as T;
  const usuarioDe = (pessoa: string): Usuario => {
    const i = linha<{ nome: string; admin: number }>('SELECT nome, admin FROM integrantes WHERE id = ?', pessoa);
    const nucleos = (banco.sqlite.prepare(`SELECT nucleo_id FROM nucleo_membros WHERE integrante_id = ? AND papel = 'membro'`).all(pessoa) as { nucleo_id: string }[]).map((n) => n.nucleo_id);
    return { pessoa, nome: i.nome, admin: Boolean(i.admin), nucleos };
  };
  const [gui, giovanna, elizete] = ['gui', 'giovanna', 'elizete'].map(usuarioDe);
  const etapa = async (quem: Usuario, corpo: Record<string, unknown>) => {
    const request = new Request('http://localhost/api/memorias', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' }, body: JSON.stringify(corpo) });
    const resposta = await (memorias.POST as unknown as (c: unknown) => Promise<Response>)({ request, locals: { usuario: quem, tipos } });
    return { status: resposta.status, corpo: (await resposta.json()) as Record<string, any> };
  };
  // A primeira etapa, como a página manda: só o título e o tipo, com o que o formulário traz de partida
  const primeiraEtapa = { titulo: 'MEM-24: almoço que só eu vejo', tipo: 'festa', situacao: 'rascunho', pessoas: [], novasPessoas: [], nucleos: [], visibilidade: 'todos', fotos: [], fotosMostradas: [] };

  it('ponto 1: o rascunho da primeira etapa só existe para quem escreve, em lista, conta, busca e contagem', async () => {
    const antes = await Promise.all([giovanna, elizete].map(async (u) => [(await repo.listarMemorias(u)).length, [...(await repo.contarMemoriasPorTipo(u)).entries()].sort()]));
    const r = await etapa(gui, { ...primeiraEtapa, envio: 'p1' });
    expect(r.status).toBe(201);
    expect(r.corpo).toMatchObject({ situacao: 'rascunho', url: `/nova?id=${r.corpo.id}` });
    const id = r.corpo.id as string;
    // Quem escreve vê, em rascunho
    expect((await repo.obterMemoria(gui, id))?.situacao).toBe('rascunho');
    // Os outros não: nem a memória, nem a lista, nem a conta por tipo, nem a busca pelo título
    for (const [n, u] of [giovanna, elizete].entries()) {
      expect(await repo.obterMemoria(u, id)).toBeUndefined();
      expect((await repo.listarMemorias(u)).some((m) => m.id === id)).toBe(false);
      expect([(await repo.listarMemorias(u)).length, [...(await repo.contarMemoriasPorTipo(u)).entries()].sort()]).toEqual(antes[n]);
    }
    // A etapa seguinte, de outra pessoa com o mesmo id, recebe o mesmo que para uma memória que não existe
    const deOutra = await etapa(giovanna, { ...primeiraEtapa, id, versao: r.corpo.versao, envio: 'p1-outra' });
    expect(deOutra).toEqual({ status: 404, corpo: { erro: 'Memória não encontrada.' } });
  });

  it('ponto 2: as etapas não levam o público, e só quem criou o escolhe, num pedido próprio (Gui, 1º/12)', async () => {
    const r = await etapa(gui, { ...primeiraEtapa, titulo: 'MEM-24: público das etapas', envio: 'p2' });
    const id = r.corpo.id as string;
    let versao = r.corpo.versao as number;
    const publico = () => [linha<{ v: string }>('SELECT visibilidade AS v FROM memorias WHERE id = ?', id).v, (banco.sqlite.prepare('SELECT nucleo_id AS n FROM memoria_nucleos WHERE memoria_id = ? ORDER BY n').all(id) as { n: string }[]).map((x) => x.n)];
    expect(publico()).toEqual(['todos', []]);
    // As etapas do meio não mexem no público, mesmo que tragam um (a aba de antes): nada muda por tabela
    for (const envio of ['p2-a', 'p2-b']) {
      const e = await etapa(gui, { ...primeiraEtapa, titulo: 'MEM-24: público das etapas', id, ano: 2003, versao, visibilidade: 'nucleos', nucleos: [gui.nucleos[0]!], envio });
      expect(e.status).toBe(200);
      versao = e.corpo.versao as number;
    }
    expect(publico()).toEqual(['todos', []]);
    // Na etapa "Quem vê", quem criou escolhe: a escolha grava na hora, num pedido próprio
    const familia = gui.nucleos[0]!;
    const escolha = { escolha: 'publico', id, versao, visibilidade: 'nucleos', nucleos: [familia], envio: 'p2-c' };
    expect((await etapa(gui, escolha)).status).toBe(200);
    expect(publico()).toEqual(['nucleos', [familia]]);
    // O mesmo pedido repetido não grava de novo nem muda nada, e devolve a versão que a escolha gravou
    const copia = banco.sqlite.prepare('SELECT versao, atualizada_em FROM memorias WHERE id = ?').get(id);
    const repetida = await etapa(gui, escolha);
    expect(repetida.corpo).toMatchObject({ repetido: true, versao: versao + 1 });
    expect(banco.sqlite.prepare('SELECT versao, atualizada_em FROM memorias WHERE id = ?').get(id)).toEqual(copia);
    expect(publico()).toEqual(['nucleos', [familia]]);
  });

  it('a pessoa cadastrada pelo nome e as mensagens do relato não são criadas de novo na etapa seguinte', async () => {
    const nome = 'Tia Passo A Passo';
    const contar = (texto: string, ...v: string[]) => linha<{ n: number }>(`SELECT COUNT(*) AS n FROM ${texto}`, ...v).n;
    const primeira = await etapa(elizete, { ...primeiraEtapa, titulo: 'MEM-24: ids devolvidos', pessoas: ['nova:0'], novasPessoas: [{ nome }], envio: 'p3' });
    expect(primeira.status).toBe(201);
    const id = primeira.corpo.id as string;
    const [tia] = primeira.corpo.pessoas as string[];
    expect(tia).toMatch(/^tia-passo-a-passo/);
    expect(contar('integrantes WHERE nome = ?', nome)).toBe(1);
    // A etapa seguinte manda a pessoa pelo id que voltou, com o relato
    const relato = (mensagens: Record<string, unknown>[]) => ({ por: 'elizete', texto: mensagens.map((m) => m.texto).join('\n\n'), mensagens });
    const segunda = await etapa(elizete, { ...primeiraEtapa, titulo: 'MEM-24: ids devolvidos', id, versao: primeira.corpo.versao, pessoas: [tia], relato: relato([{ tipo: 'texto', texto: 'Um.' }]), envio: 'p3-b' });
    const [um] = segunda.corpo.mensagens as { id: number }[];
    expect(um!.id).toBeGreaterThan(0);
    const terceira = await etapa(elizete, { ...primeiraEtapa, titulo: 'MEM-24: ids devolvidos', id, versao: segunda.corpo.versao, pessoas: [tia], relato: relato([{ id: um!.id, tipo: 'texto', texto: 'Um.' }, { tipo: 'texto', texto: 'Dois.' }]), envio: 'p3-c' });
    expect((terceira.corpo.mensagens as { id: number }[]).map((m) => m.id)[0]).toBe(um!.id);
    expect(contar('integrantes WHERE nome = ?', nome)).toBe(1);
    expect(contar('relato_mensagens WHERE relato_id IN (SELECT id FROM relatos WHERE memoria_id = ?)', id)).toBe(2);
    expect(linha<{ m: string }>(`SELECT group_concat(integrante_id) AS m FROM memoria_integrantes WHERE memoria_id = ?`, id).m).toBe(tia);
  });
});
