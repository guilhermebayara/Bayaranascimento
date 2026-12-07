// A etiqueta nunca faz papel de acesso na conversa (achado da MEM-41, 2/12; Gui, 7/12: corrigir agora;
// docs/regras/ampliar.md, "O relato que nasce depois de a memória abrir espera"). Numa memória aberta a todos, as
// famílias da memória são só a etiqueta do filtro do Explorar. A rota do relato aceitava a chave "nucleos:" com
// qualquer família da etiqueta, e o relato nascia esperando só por ela. Agora a família da memória só vale na chave
// quando a memória está restrita (aí as famílias são quem vê); numa aberta, a etiqueta é recusada como qualquer
// família de fora. O resto da regra fica: "todos", as famílias de quem escreve e os públicos do histórico.
// Testado com as rotas de verdade sobre o banco SQLite em memória.
import { describe, expect, it, vi } from 'vitest';
import { foraDoIndiceDaBusca } from './apoio/indice-da-busca';
import { temSqlite, type D1DeTeste } from './apoio/d1';

const comSqlite = await temSqlite();
const env = vi.hoisted(() => ({ AMBIENTE: 'previa' as string, DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));
vi.mock('astro:middleware', () => ({ defineMiddleware: <T>(f: T) => f }));
env.FOTOS = { list: async () => ({ objects: [], truncated: false }), delete: async () => undefined, put: async () => undefined, get: async () => null, head: async () => null };

describe.skipIf(!comSqlite)('a etiqueta da memória na chave do público do relato', async () => {
  const { criarD1 } = await import('./apoio/d1');
  const banco: D1DeTeste = await criarD1();
  env.DB = banco;
  const { prepararBanco } = await import('../src/lib/servidor/banco');
  await prepararBanco();
  const memorias = await import('../src/pages/api/memorias');
  const relatos = await import('../src/pages/api/relatos');
  type Usuario = import('../src/lib/servidor/permissoes').Usuario;

  const linha = <T>(texto: string, ...valores: (string | number | null)[]) => banco.sqlite.prepare(texto).get(...valores) as T;
  const usuarioDe = (pessoa: string): Usuario => {
    const i = linha<{ nome: string; admin: number }>('SELECT nome, admin FROM integrantes WHERE id = ?', pessoa);
    const nucleos = (banco.sqlite.prepare(`SELECT nucleo_id FROM nucleo_membros WHERE integrante_id = ? AND papel = 'membro'`).all(pessoa) as { nucleo_id: string }[]).map((n) => n.nucleo_id);
    return { pessoa, nome: i.nome, admin: Boolean(i.admin), nucleos };
  };
  const tipos = (banco.sqlite.prepare('SELECT id FROM tipos').all() as { id: string }[]).map((t) => ({ id: t.id }));
  const tipo = tipos[0].id;
  const gui = usuarioDe('gui');
  const elizete = usuarioDe('elizete');
  const giovanna = usuarioDe('giovanna');

  const pedir = async (rota: { POST: (contexto: never) => Promise<Response> | Response }, caminho: string, quem: Usuario, corpo: Record<string, unknown>) => {
    const request = new Request(`http://localhost/api/${caminho}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' }, body: JSON.stringify(corpo) });
    const resposta = await rota.POST({ request, locals: { usuario: quem, tipos } } as never);
    return { status: resposta.status, corpo: (await resposta.json()) as Record<string, unknown> };
  };
  const escrever = (quem: Usuario, memoria: string, publico: string) => pedir(relatos, 'relatos', quem, { memoria, por: quem.pessoa, texto: 'O meu relato.', publico });
  const familias = (id: string) => (banco.sqlite.prepare('SELECT nucleo_id AS n FROM memoria_nucleos WHERE memoria_id = ? ORDER BY n').all(id) as { n: string }[]).map((x) => x.n);
  const soPara = (id: string, por: string) => linha<{ so: string | null } | undefined>('SELECT so_para_nucleos AS so FROM relatos WHERE memoria_id = ? AND por = ?', id, por)?.so;
  const tabelas = () => (banco.sqlite.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'marca_da_copia' ORDER BY name`).all() as { name: string }[]).map((t) => t.name).filter(foraDoIndiceDaBusca);
  const impressao = () => JSON.stringify(tabelas().map((t) => [t, banco.sqlite.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()]));

  /** Uma memória do Gui aberta a todos desde sempre, com a Bracarense e a Bayara Bracarense marcadas à mão na etiqueta */
  let n = 0;
  async function abertaComEtiqueta(titulo: string): Promise<string> {
    const r = await pedir(memorias, 'memorias', gui, { titulo, ano: 2020, tipo, situacao: 'publicada', pessoas: [], visibilidade: 'todos', nucleos: ['bayara-bracarense', 'bracarense'], envio: `${titulo} ${++n}` });
    expect(r.status).toBe(201);
    const id = r.corpo.id as string;
    expect(familias(id)).toEqual(['bayara-bracarense', 'bracarense']);
    return id;
  }

  it('numa memória aberta a todos, a família da etiqueta que não é de quem escreve é recusada, sem gravar nada', async () => {
    const id = await abertaComEtiqueta('Etiqueta não é acesso');
    expect(elizete.nucleos).toEqual(['bayara-nascimento']);
    const antes = impressao();
    for (const publico of ['nucleos:bracarense', 'nucleos:bayara-bracarense', 'nucleos:bayara-bracarense,bracarense', 'nucleos:bayara-nascimento,bracarense']) {
      const r = await escrever(elizete, id, publico);
      expect([r.status, r.corpo.erro], publico).toEqual([400, 'Envio inválido.']);
      expect(impressao() === antes, publico).toBe(true);
    }
  });

  it('na mesma memória, a página certa ("todos") grava, e o relato acompanha a memória', async () => {
    const id = await abertaComEtiqueta('Etiqueta e a página certa');
    const r = await escrever(elizete, id, 'todos');
    expect(r.status).toBe(201);
    expect(soPara(id, 'elizete')).toBeNull();
  });

  it('o resto da regra fica como era: a família de quem escreve continua aceita numa memória aberta', async () => {
    const id = await abertaComEtiqueta('Etiqueta e a família de quem escreve');
    const r = await escrever(elizete, id, 'nucleos:bayara-nascimento');
    expect(r.status).toBe(201);
    expect(soPara(id, 'elizete')).toBe('["bayara-nascimento"]');
  });

  it('numa memória restrita, as famílias são quem vê, e uma delas continua aceita na chave', async () => {
    // A Giovanna restringe às duas famílias dela; a Elizete, só da Bayara Nascimento, vê e escreve
    expect(giovanna.nucleos.sort()).toEqual(['bayara-bracarense', 'bayara-nascimento']);
    const r = await pedir(memorias, 'memorias', giovanna, { titulo: 'Restrita a duas', ano: 2020, tipo, situacao: 'publicada', pessoas: [], visibilidade: 'nucleos', nucleos: ['bayara-bracarense', 'bayara-nascimento'], envio: `restrita ${++n}` });
    expect(r.status).toBe(201);
    const id = r.corpo.id as string;
    const relato = await escrever(elizete, id, 'nucleos:bayara-bracarense');
    expect(relato.status).toBe(201);
    expect(soPara(id, 'elizete')).toBe('["bayara-bracarense"]');
  });

  it('o público que a memória já teve continua valendo, mesmo com uma família que hoje é só etiqueta', async () => {
    // A Giovanna restringe à Bayara Nascimento e à Bayara Bracarense e depois abre, com as duas na etiqueta: a página de antes da abertura vale
    const ficha = { titulo: 'Restrita e aberta', ano: 2020, tipo, situacao: 'publicada', pessoas: [] };
    const criada = await pedir(memorias, 'memorias', giovanna, { ...ficha, visibilidade: 'nucleos', nucleos: ['bayara-bracarense', 'bayara-nascimento'], envio: `historia ${++n}` });
    const id = criada.corpo.id as string;
    const versao = linha<{ v: number }>('SELECT versao AS v FROM memorias WHERE id = ?', id).v;
    expect((await pedir(memorias, 'memorias', giovanna, { ...ficha, id, versao, fotosMostradas: [], visibilidade: 'todos', nucleos: ['bayara-bracarense', 'bayara-nascimento'], envio: `historia ${++n}` })).status).toBe(200);
    const r = await escrever(elizete, id, 'nucleos:bayara-bracarense,bayara-nascimento');
    expect(r.status).toBe(201);
    expect(soPara(id, 'elizete')).toBe('["bayara-bracarense","bayara-nascimento"]');
    // Só a Bayara Bracarense, que a memória nunca teve sozinha e que hoje é etiqueta, é recusada
    const outra = await abertaComEtiqueta('Etiqueta sem história');
    const antes = impressao();
    for (const [memoria, publico] of [[id, 'nucleos:bayara-bracarense'], [outra, 'nucleos:bayara-bracarense']]) {
      const forjado = await escrever(elizete, memoria, publico);
      expect([forjado.status, forjado.corpo.erro]).toEqual([400, 'Envio inválido.']);
    }
    expect(impressao()).toBe(antes);
  });
});
