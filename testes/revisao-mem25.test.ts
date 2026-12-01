// As correções antes do merge da MEM-24 (revisão MEM-25, 1º/12/2026; relatório em
// docs/historico/qa/2026-12-01-revisao-mem24.md, na branch da revisão). Cada caso reproduz o caminho do relatório:
// - ponto 4: o id da pessoa nova associado ao nome que foi mandado, e não ao que está no campo na resposta;
// - ponto 3: quem está contando, só da autora ("só eu vejo"), entra na conferência de publicar, com as três escolhas;
// - ponto 6: o administrador que corrige só os dados não repõe o título que quem criou acabou de corrigir;
// - ponto 7: a foto presa a um relato em rascunho não vale pela memória, na leitura e no lote da ficha.
// O ponto 2 (a etapa fora de ordem) está em testes/pedido-recusado.test.ts, com a impressão do banco inteiro.
import { describe, expect, it, vi } from 'vitest';
import { associarIds, type PessoaResolvida } from '../src/lib/cliente/pessoas-novas';
import { temSqlite, type D1DeTeste } from './apoio/d1';

const fs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fs)) as { readFileSync: (caminho: string, codificacao: string) => string };
const comSqlite = await temSqlite();

const env = vi.hoisted(() => ({ AMBIENTE: 'previa' as string, DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));
env.FOTOS = { list: async () => ({ objects: [], truncated: false }), delete: async () => undefined, put: async () => undefined, get: async () => null, head: async () => null };

describe('ponto 4: o id da pessoa nova vale para o nome que foi mandado', () => {
  type Linha = { valor: string };
  it('o nome editado durante a espera fica sem o id; o nome parado ganha o id', () => {
    const a: Linha = { valor: 'Nome A' };
    const b: Linha = { valor: 'Nome C' };
    const resolvidas = new WeakMap<Linha, PessoaResolvida>();
    // As duas etapas foram com "Nome A" e "Nome C"; durante a espera, a pessoa mudou a primeira para "Nome B"
    const enviadas = [{ linha: a, nome: 'Nome A' }, { linha: b, nome: 'Nome C' }];
    a.valor = 'Nome B';
    associarIds(enviadas, ['id-do-nome-a', 'id-do-nome-c'], (l) => l.valor, resolvidas);
    // Antes da correção: { id: 'id-do-nome-a', nome: 'Nome B' }, e a próxima etapa mandava "Nome B" como a pessoa A
    expect(resolvidas.get(a)).toBeUndefined();
    expect(resolvidas.get(b)).toEqual({ id: 'id-do-nome-c', nome: 'Nome C' });
    // O espaço em volta, que o pedido tira, não conta como mudança
    const c: Linha = { valor: '  Nome D ' };
    associarIds([{ linha: c, nome: 'Nome D' }], ['id-do-nome-d'], (l) => l.valor, resolvidas);
    expect(resolvidas.get(c)).toEqual({ id: 'id-do-nome-d', nome: 'Nome D' });
  });

  it('a nova memória usa a associação, e guarda na intenção o nome que mandou', () => {
    const nova = readFileSync('src/pages/nova.astro', 'utf8');
    expect(nova).toContain("associarIds(intencao.novas, resultado.pessoas, (l) => l.querySelector<HTMLInputElement>('[data-nome]')!.value, resolvidas);");
    expect(nova).toContain('novas.push({ linha: l, nome });');
    // Quem está contando só vira a pessoa quando o id ainda vale para o nome do campo
    expect(nova).toContain('if (ja && ja.nome === nome) {');
  });
});

describe.skipIf(!comSqlite)('pontos 3, 6 e 7, com as rotas e o banco', async () => {
  const { criarD1 } = await import('./apoio/d1');
  const banco: D1DeTeste = await criarD1();
  env.DB = banco;
  const { prepararBanco } = await import('../src/lib/servidor/banco');
  await prepararBanco();
  const repo = await import('../src/lib/servidor/repositorio');
  const memorias = await import('../src/pages/api/memorias');
  type Usuario = import('../src/lib/servidor/permissoes').Usuario;
  const tipos = await repo.listarTipos();
  const tipo = tipos[0]!.id;
  const sql = (texto: string, ...valores: (string | number | null)[]) => banco.sqlite.prepare(texto).run(...valores);
  const linha = <T>(texto: string, ...valores: (string | number | null)[]) => banco.sqlite.prepare(texto).get(...valores) as T;
  const usuarioDe = (pessoa: string): Usuario => {
    const i = linha<{ nome: string; admin: number }>('SELECT nome, admin FROM integrantes WHERE id = ?', pessoa);
    const nucleos = (banco.sqlite.prepare(`SELECT nucleo_id FROM nucleo_membros WHERE integrante_id = ? AND papel = 'membro'`).all(pessoa) as { nucleo_id: string }[]).map((n) => n.nucleo_id);
    return { pessoa, nome: i.nome, admin: Boolean(i.admin), nucleos };
  };
  const [gui, elizete, giovanna] = ['gui', 'elizete', 'giovanna'].map(usuarioDe);
  const salvar = async (quem: Usuario, corpo: Record<string, unknown>) => {
    const request = new Request('http://localhost/api/memorias', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' }, body: JSON.stringify(corpo) });
    const resposta = await (memorias.POST as unknown as (c: unknown) => Promise<Response>)({ request, locals: { usuario: quem, tipos } });
    return { status: resposta.status, corpo: (await resposta.json()) as Record<string, any> };
  };
  /** Faz o que outra pessoa grava entre a leitura da rota e o lote dela, uma vez */
  const antesDoLote = async <T>(fazer: () => void, pedido: () => Promise<T>): Promise<T> => {
    const lote = banco.batch.bind(banco);
    let feito = false;
    banco.batch = async (comandos) => {
      if (!feito && comandos.some((c) => /INSERT INTO versoes|INSERT INTO memorias/.test(c.sql))) {
        feito = true;
        fazer();
      }
      return lote(comandos);
    };
    try {
      return await pedido();
    } finally {
      banco.batch = lote;
    }
  };

  // Uma pessoa que só existe num laço "só eu vejo" do Gui (como em testes/pessoa-privada.test.ts)
  sql(`INSERT INTO integrantes (id, nome, criado_por) VALUES ('m25-secreta', 'Dona Contadora', 'gui')`);
  sql(`INSERT INTO lacos_coracao (dono_id, pessoa_id, nome, privado) VALUES ('gui', 'm25-secreta', 'amiga', 1)`);
  const privado = () => linha<{ privado: number }>(`SELECT privado FROM lacos_coracao WHERE dono_id = 'gui' AND pessoa_id = 'm25-secreta'`).privado;
  const relatoDaSecreta = (id: string) => linha<{ situacao: string } | undefined>(`SELECT situacao FROM relatos WHERE memoria_id = ? AND por = 'm25-secreta'`, id);

  describe('ponto 3: quem está contando, só da autora, entra na conferência de publicar', () => {
    const ficha = (titulo: string) => ({
      titulo, ano: 2001, tipo, situacao: 'publicada', pessoas: ['gui'], visibilidade: 'todos', nucleos: [],
      relato: { por: 'm25-secreta', texto: 'Eu lembro.', mensagens: [{ tipo: 'texto', texto: 'Eu lembro.' }] },
    });

    it('sem escolha, publicar é recusado com o nome de quem conta, sem gravar nada', async () => {
      const r = await salvar(gui, { ...ficha('MEM-25 quem conta, sem escolha'), envio: 'm25-3a' });
      // Antes da correção: 201, e a memória ia ao ar com o relato creditado à pessoa do laço privado
      expect(r.status).toBe(409);
      expect(r.corpo).toMatchObject({ codigo: 'pessoa-privada', pessoas: [{ id: 'm25-secreta', nome: 'Dona Contadora' }] });
      expect(linha<{ n: number }>(`SELECT COUNT(*) AS n FROM memorias WHERE titulo = 'MEM-25 quem conta, sem escolha'`).n).toBe(0);
      expect(privado()).toBe(1);
    });

    it('"Publicar sem citar" publica a memória e deixa o relato dela em rascunho, só com quem escreve', async () => {
      const r = await salvar(gui, { ...ficha('MEM-25 quem conta, sem citar'), pessoasPrivadas: 'sem-citar', envio: 'm25-3b' });
      expect(r.status).toBe(201);
      expect(r.corpo.situacao).toBe('publicada');
      expect(relatoDaSecreta(r.corpo.id)?.situacao).toBe('rascunho');
      expect(privado()).toBe(1);
      // Para os outros, o relato não existe
      expect((await repo.listarRelatos(giovanna, r.corpo.id)).some((x) => x.por === 'm25-secreta')).toBe(false);
    });

    it('"Continuar em rascunho" guarda tudo em rascunho, e "Abrir para todos" abre o laço e publica com o relato', async () => {
      const rascunho = await salvar(gui, { ...ficha('MEM-25 quem conta, rascunho'), situacao: 'rascunho', envio: 'm25-3c' });
      expect(rascunho.corpo.situacao).toBe('rascunho');
      expect(relatoDaSecreta(rascunho.corpo.id)?.situacao).toBe('rascunho');
      expect(privado()).toBe(1);
      const aberta = await salvar(gui, { ...ficha('MEM-25 quem conta, abrir'), pessoasPrivadas: 'abrir', envio: 'm25-3d' });
      expect(aberta.status).toBe(201);
      expect(relatoDaSecreta(aberta.corpo.id)?.situacao).toBe('publicada');
      expect(privado()).toBe(0);
    });
  });

  describe('ponto 6: o administrador que corrige só os dados grava só as colunas que pode mudar', () => {
    it('o título que quem criou corrigiu entre a leitura e o lote do administrador fica', async () => {
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao, visibilidade) VALUES ('m25-adm', 'Título antigo', 2002, ?, 'elizete', 'publicada', 'todos')`, tipo);
      sql(`INSERT INTO fotos (memoria_id, chave, legenda, principal, ordem, enviada_por) VALUES ('m25-adm', 'teste/m25-adm.jpg', 'Legenda antiga', 1, 0, 'elizete')`);
      const foto = linha<{ id: number }>(`SELECT id FROM fotos WHERE chave = 'teste/m25-adm.jpg'`).id;
      // O Gui é administrador, não criou e não está nela: corrige só os dados. A página manda o que ela leu
      const pedido = { id: 'm25-adm', titulo: 'Título antigo', ano: 2002, tipo, situacao: 'publicada', lugar: 'Ouro Preto', visibilidade: 'todos', nucleos: [], pessoas: [], fotos: [{ id: foto, legenda: 'Legenda antiga', principal: true }], fotosMostradas: [foto], envio: 'm25-6' };
      const r = await antesDoLote(
        () => {
          sql(`UPDATE memorias SET titulo = 'Título corrigido pela autora' WHERE id = 'm25-adm'`);
          sql(`UPDATE fotos SET legenda = 'Legenda corrigida pela autora' WHERE id = ?`, foto);
        },
        () => salvar(gui, pedido),
      );
      expect(r.status).toBe(200);
      const depois = linha<{ titulo: string; lugar: string }>(`SELECT titulo, lugar FROM memorias WHERE id = 'm25-adm'`);
      // Antes da correção: o título voltava a "Título antigo", e a legenda também
      expect(depois).toEqual({ titulo: 'Título corrigido pela autora', lugar: 'Ouro Preto' });
      expect(linha<{ legenda: string }>('SELECT legenda FROM fotos WHERE id = ?', foto).legenda).toBe('Legenda corrigida pela autora');
    });
  });

  describe('ponto 7: a foto presa a um relato em rascunho não vale pela memória', () => {
    it('na leitura: a foto com memória e com o relato ainda em rascunho não é entregue pela memória', async () => {
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao, visibilidade) VALUES ('m25-foto', 'Foto de rascunho', 2003, ?, 'elizete', 'publicada', 'todos')`, tipo);
      sql(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao) VALUES ('m25-foto', 'giovanna', 'giovanna', 'Ainda escrevendo.', 'rascunho')`);
      const relato = linha<{ id: number }>(`SELECT id FROM relatos WHERE memoria_id = 'm25-foto' AND por = 'giovanna'`).id;
      // O estado que a corrida do relatório deixa: a foto com memória e presa ao relato em rascunho
      sql(`INSERT INTO fotos (memoria_id, relato_id, chave, principal, ordem, enviada_por) VALUES ('m25-foto', ?, 'teste/m25-rascunho.jpg', 0, 0, 'giovanna')`, relato);
      // Antes da correção, quem vê a memória recebia a foto do rascunho de outra pessoa
      expect(await repo.acessoAFoto(gui, 'teste/m25-rascunho.jpg')).toBeNull();
      expect(await repo.acessoAFoto(elizete, 'teste/m25-rascunho.jpg')).toBeNull();
      // Publicado o relato, a foto vale pela memória, como sempre
      sql(`UPDATE relatos SET situacao = 'publicada' WHERE id = ?`, relato);
      expect(await repo.acessoAFoto(gui, 'teste/m25-rascunho.jpg')).not.toBeNull();
    });

    it('no lote da ficha: a foto que um relato em rascunho prendeu depois da leitura não entra na memória', async () => {
      sql(`INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao, visibilidade) VALUES ('m25-outra', 'Outra memória', 2004, ?, 'elizete', 'publicada', 'todos')`, tipo);
      sql(`INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao) VALUES ('m25-outra', 'elizete', 'elizete', 'Rascunho.', 'rascunho')`);
      const relato = linha<{ id: number }>(`SELECT id FROM relatos WHERE memoria_id = 'm25-outra' AND por = 'elizete'`).id;
      sql(`INSERT INTO fotos (chave, principal, ordem, enviada_por) VALUES ('teste/m25-solta.jpg', 0, 0, 'elizete')`);
      const foto = linha<{ id: number }>(`SELECT id FROM fotos WHERE chave = 'teste/m25-solta.jpg'`).id;
      const pedido = { titulo: 'MEM-25 foto na corrida', ano: 2004, tipo, situacao: 'publicada', visibilidade: 'todos', nucleos: [], fotos: [{ id: foto, principal: true }], fotosMostradas: [], envio: 'm25-7' };
      // Entre a leitura da ficha e o lote, o relato em rascunho prende a foto
      const r = await antesDoLote(() => sql('UPDATE fotos SET relato_id = ? WHERE id = ?', relato, foto), () => salvar(elizete, pedido));
      // Antes da correção: 201, e a foto ficava com a memória nova e com o relato em rascunho ao mesmo tempo
      expect(r).toEqual({ status: 400, corpo: { erro: 'Uma das fotos não foi encontrada. Tente enviar de novo.' } });
      expect(linha<{ memoria_id: string | null; relato_id: number }>('SELECT memoria_id, relato_id FROM fotos WHERE id = ?', foto)).toEqual({ memoria_id: null, relato_id: relato });
      expect(linha<{ n: number }>(`SELECT COUNT(*) AS n FROM memorias WHERE titulo = 'MEM-25 foto na corrida'`).n).toBe(0);
    });
  });
});
