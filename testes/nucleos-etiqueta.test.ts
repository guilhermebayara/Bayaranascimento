// A etiqueta nunca faz papel de acesso na conversa (achado da MEM-41, 2/12; Gui, 7/12: corrigir agora;
// docs/regras/ampliar.md, "O relato que nasce depois de a memória abrir espera"). Numa memória aberta a todos, as
// famílias da memória são só a etiqueta do filtro do Explorar. A rota do relato aceitava a chave "nucleos:" com
// qualquer família da etiqueta, e o relato nascia esperando só por ela. Agora a família da memória só vale na chave
// quando a memória está restrita (aí as famílias são quem vê); numa aberta, a etiqueta é recusada como qualquer
// família de fora. O resto da regra fica: "todos", as famílias de quem escreve e os públicos do histórico.
// Testado com as rotas de verdade sobre o banco SQLite em memória.
import { describe, expect, it, vi } from 'vitest';
import { foraDoIndiceDaBusca } from './apoio/indice-da-busca';
import { temSqlite, type ComandoDeTeste, type D1DeTeste } from './apoio/d1';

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
  const reacoes = await import('../src/pages/api/reacoes');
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

  // A revisão de outra família do PR #241 (Codex, 7/12): a memória que muda no meio da leitura ou antes do lote, o
  // envio já usado e o relato registrado por outra pessoa
  const loteOriginal = banco.batch.bind(banco);
  let porta: { sql: RegExp; durante: () => Promise<unknown> } | null = null;
  banco.batch = async (comandos: ComandoDeTeste[]) => {
    if (porta && comandos.some((c) => porta!.sql.test(c.sql))) {
      const p = porta;
      porta = null;
      await p.durante();
    }
    return loteOriginal(comandos);
  };
  /** As famílias de completar: o segundo passo da leitura da memória, depois da linha */
  const NA_LEITURA = /SELECT memoria_id, nucleo_id FROM memoria_nucleos/;
  const formulario = async (rota: { POST: (contexto: never) => Promise<Response> | Response }, caminho: string, quem: Usuario, campos: Record<string, string>) => {
    const dados = new FormData();
    for (const [k, v] of Object.entries(campos)) dados.set(k, v);
    const request = new Request(`http://localhost/api/${caminho}`, { method: 'POST', headers: { Origin: 'http://localhost' }, body: dados });
    const resposta = await rota.POST({ request, locals: { usuario: quem, tipos } } as never);
    return new URL(resposta.headers.get('Location') ?? '/', 'http://localhost').searchParams;
  };
  const versaoDe = (id: string) => linha<{ v: number }>('SELECT versao AS v FROM memorias WHERE id = ?', id).v;
  /** Uma memória da Giovanna restrita às duas famílias dela, e a ficha para abri-la com a Bracarense na etiqueta */
  async function restritaQueAbre(titulo: string) {
    const ficha = { titulo, ano: 2020, tipo, situacao: 'publicada', pessoas: [] as string[] };
    const criada = await pedir(memorias, 'memorias', giovanna, { ...ficha, visibilidade: 'nucleos', nucleos: ['bayara-bracarense', 'bayara-nascimento'], envio: `${titulo} ${++n}` });
    const id = criada.corpo.id as string;
    const abrir = () => pedir(memorias, 'memorias', giovanna, { ...ficha, id, versao: versaoDe(id), fotosMostradas: [], visibilidade: 'todos', nucleos: ['bayara-bracarense', 'bayara-nascimento', 'bracarense'], envio: `${titulo} ${++n}` });
    return { id, abrir };
  }
  const publicosNoHistorico = (id: string) =>
    (banco.sqlite.prepare(`SELECT json_extract(dados, '$.visibilidade') AS v, json_extract(dados, '$.nucleos') AS n FROM versoes WHERE tipo = 'memoria' AND item_id = ?`).all(id) as { v: string; n: string }[]).map((r) =>
      r.v === 'todos' ? 'todos' : `nucleos:${(JSON.parse(r.n) as string[]).sort().join(',')}`,
    );

  it('a memória aberta no meio da leitura de quem entra em "Quem estava" não deixa no histórico a etiqueta como público', async () => {
    const { id, abrir } = await restritaQueAbre('Aberta no meio da leitura');
    expect(gui.nucleos).toEqual(['bayara-nascimento']);
    expect((await formulario(reacoes, 'reacoes', gui, { memoria: id, acao: 'reagir', alvo: 'memoria', simbolo: 'estava' })).get('erro')).toBeNull();
    // O Gui lê a linha da memória ainda restrita; antes de ler as famílias, a Giovanna abre e marca a Bracarense
    porta = { sql: NA_LEITURA, durante: async () => expect((await abrir()).status).toBe(200) };
    expect((await formulario(reacoes, 'reacoes', gui, { memoria: id, acao: 'entrar' })).get('ok')).toBe('Você entrou em Quem estava.');
    expect(porta).toBeNull();
    // O histórico tem só os públicos que a memória teve de verdade: a restrita às duas e a aberta
    expect(new Set(publicosNoHistorico(id))).toEqual(new Set(['nucleos:bayara-bracarense,bayara-nascimento', 'todos']));
    // E a chave com a Bracarense, que só esteve na etiqueta, continua recusada
    const antes = impressao();
    const r = await escrever(elizete, id, 'nucleos:bayara-bracarense,bayara-nascimento,bracarense');
    expect([r.status, r.corpo.erro]).toEqual([400, 'Envio inválido.']);
    expect(impressao()).toBe(antes);
  });

  it('a memória aberta no meio da leitura do relato: a chave com a família que virou etiqueta é recusada', async () => {
    const { id, abrir } = await restritaQueAbre('Aberta na leitura do relato');
    porta = { sql: NA_LEITURA, durante: async () => expect((await abrir()).status).toBe(200) };
    const r = await escrever(elizete, id, 'nucleos:bayara-bracarense');
    expect(porta).toBeNull();
    expect([r.status, r.corpo.erro]).toEqual([400, 'Envio inválido.']);
    expect(soPara(id, 'elizete')).toBeUndefined();
  });

  it('a memória aberta entre a conferência e o lote do relato: o lote volta, a conta é refeita e a chave é recusada', async () => {
    const { id, abrir } = await restritaQueAbre('Aberta antes do lote');
    porta = { sql: /INSERT INTO relatos/, durante: async () => expect((await abrir()).status).toBe(200) };
    const r = await escrever(elizete, id, 'nucleos:bayara-bracarense');
    expect(porta).toBeNull();
    expect([r.status, r.corpo.erro]).toEqual([400, 'Envio inválido.']);
    expect(soPara(id, 'elizete')).toBeUndefined();
  });

  it('o código do envio já usado não faz a chave da etiqueta passar', async () => {
    const id = await abertaComEtiqueta('Etiqueta e envio usado');
    const primeiro = await pedir(relatos, 'relatos', elizete, { memoria: id, por: 'elizete', texto: 'O primeiro.', publico: 'todos', envio: 'etiqueta-envio-usado' });
    expect(primeiro.status).toBe(201);
    const antes = impressao();
    for (const texto of ['O primeiro.', 'Outro texto.']) {
      const r = await pedir(relatos, 'relatos', elizete, { memoria: id, por: 'elizete', texto, publico: 'nucleos:bracarense', envio: 'etiqueta-envio-usado' });
      expect([r.status, r.corpo.erro], texto).toEqual([400, 'Envio inválido.']);
    }
    expect(impressao()).toBe(antes);
    expect(soPara(id, 'elizete')).toBeNull();
  });

  it('quem registra por outra pessoa também não usa a etiqueta: valem as famílias de quem envia', async () => {
    const id = await abertaComEtiqueta('Etiqueta e relato por outra pessoa');
    const antes = impressao();
    const r = await pedir(relatos, 'relatos', elizete, { memoria: id, por: 'vo-bela', texto: 'Pela Vó Bela.', publico: 'nucleos:bracarense' });
    expect([r.status, r.corpo.erro]).toEqual([400, 'Envio inválido.']);
    expect(impressao()).toBe(antes);
    const daFamilia = await pedir(relatos, 'relatos', elizete, { memoria: id, por: 'vo-bela', texto: 'Pela Vó Bela.', publico: 'nucleos:bayara-nascimento' });
    expect(daFamilia.status).toBe(201);
    expect(soPara(id, 'vo-bela')).toBe('["bayara-nascimento"]');
  });
});
