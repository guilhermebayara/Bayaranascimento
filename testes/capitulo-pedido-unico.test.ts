// O pedido único da edição do capítulo (MEM-23, resposta 3 do Gui no conceito dos formulários, 30/11/2026):
// as memórias que entram e saem do capítulo reunido e "Sobre o capítulo" vão num pedido só e são gravadas num
// lote só (src/pages/api/capitulos.ts). Cada caso tem no título o ponto da lista fechada da revisão de outra
// família (o prompt da MEM-23), para a revisão achar a prova. Testado com a rota de verdade sobre o banco
// SQLite em memória (testes/apoio/d1.ts), com o acervo de exemplo.
import { describe, expect, it, vi } from 'vitest';
import { foraDoIndiceDaBusca } from './apoio/indice-da-busca';
import { temSqlite, type D1DeTeste } from './apoio/d1';

const comSqlite = await temSqlite();

const env = vi.hoisted(() => ({ AMBIENTE: 'previa' as string, DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));
vi.mock('astro:middleware', () => ({ defineMiddleware: <T>(f: T) => f }));
env.FOTOS = { list: async () => ({ objects: [], truncated: false }), delete: async () => undefined, put: async () => undefined, get: async () => null, head: async () => null };

describe.skipIf(!comSqlite)('o pedido único da edição do capítulo (MEM-23)', async () => {
  const { criarD1 } = await import('./apoio/d1');
  const banco: D1DeTeste = await criarD1();
  env.DB = banco;
  const { prepararBanco } = await import('../src/lib/servidor/banco');
  await prepararBanco();
  const capitulos = await import('../src/pages/api/capitulos');
  const { listarMemorias } = await import('../src/lib/servidor/repositorio');
  const { podeEditarMemoria } = await import('../src/lib/servidor/permissoes');
  type Usuario = import('../src/lib/servidor/permissoes').Usuario;

  const sql = (texto: string, ...valores: (string | number | null)[]) => banco.sqlite.prepare(texto).run(...valores);
  const linha = <T>(texto: string, ...valores: (string | number | null)[]) => banco.sqlite.prepare(texto).get(...valores) as T;
  const usuarioDe = (pessoa: string): Usuario => {
    const i = linha<{ nome: string; admin: number }>('SELECT nome, admin FROM integrantes WHERE id = ?', pessoa);
    const nucleos = (banco.sqlite.prepare(`SELECT nucleo_id FROM nucleo_membros WHERE integrante_id = ? AND papel = 'membro'`).all(pessoa) as { nucleo_id: string }[]).map((n) => n.nucleo_id);
    return { pessoa, nome: i.nome, admin: Boolean(i.admin), nucleos };
  };
  const gui = usuarioDe('gui');
  const giovanna = usuarioDe('giovanna');
  const elizete = usuarioDe('elizete');

  /** A impressão do banco inteiro: todas as linhas de todas as tabelas, em ordem */
  const impressao = () => {
    const tabelas = (banco.sqlite.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'marca_da_copia' ORDER BY name`).all() as { name: string }[]).map((t) => t.name).filter(foraDoIndiceDaBusca);
    return JSON.stringify(tabelas.map((t) => [t, banco.sqlite.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()]));
  };
  const doCapitulo = (id: string) => (banco.sqlite.prepare('SELECT memoria_id FROM capitulo_memorias WHERE capitulo_id = ? ORDER BY memoria_id').all(id) as { memoria_id: string }[]).map((m) => m.memoria_id);
  const fichaNoBanco = (id: string) => linha<Record<string, unknown>>('SELECT titulo, abertura, modo, inicio_ano, fim_ano, pai_id, visibilidade, criado_por FROM capitulos WHERE id = ?', id);

  /** Os lotes que escrevem, mandados ao banco durante um pedido (as leituras também podem ir em lote) */
  let lotes = 0;
  const batchDeVerdade = banco.batch.bind(banco);
  banco.batch = async (comandos) => {
    if (comandos.some((c) => /^\s*(INSERT|UPDATE|DELETE)\b/i.test(c.sql))) lotes++;
    return batchDeVerdade(comandos);
  };

  /** O formulário da edição, como o navegador manda: pares, para as caixas de mesmo nome irem todas */
  const pedir = async (quem: Usuario, campos: [string, string][]) => {
    const dados = new FormData();
    for (const [k, v] of campos) dados.append(k, v);
    const request = new Request('http://localhost/api/capitulos', { method: 'POST', headers: { Origin: 'http://localhost' }, body: dados });
    lotes = 0;
    const resposta = await capitulos.POST({ request, locals: { usuario: quem } } as never);
    const destino = new URL(resposta.headers.get('Location') ?? '/', 'http://localhost');
    return { status: resposta.status, caminho: destino.pathname, ok: destino.searchParams.get('ok'), erro: destino.searchParams.get('erro'), lotes };
  };

  /** "Sobre o capítulo" como a página manda hoje, com o que estiver em `mudar` por cima */
  const fichaDe = (id: string, mudar: Record<string, string | string[]> = {}): [string, string][] => {
    const c = fichaNoBanco(id);
    const nucleos = (banco.sqlite.prepare('SELECT nucleo_id FROM capitulo_nucleos WHERE capitulo_id = ?').all(id) as { nucleo_id: string }[]).map((n) => n.nucleo_id);
    const temas = (banco.sqlite.prepare('SELECT t.nome FROM tema_capitulos tc JOIN temas t ON t.id = tc.tema_id WHERE tc.capitulo_id = ?').all(id) as { nome: string }[]).map((t) => t.nome).join(', ');
    const campos: Record<string, string | string[]> = { titulo: String(c.titulo), modo: c.modo === 'reunido' ? 'reunido' : 'epoca', abertura: String(c.abertura ?? ''), temas, visibilidade: String(c.visibilidade), nucleos, ...(c.inicio_ano ? { inicioAno: String(c.inicio_ano) } : {}), ...(c.fim_ano ? { fimAno: String(c.fim_ano) } : {}), ...mudar };
    return Object.entries(campos).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x] as [string, string]) : [[k, v] as [string, string]]));
  };
  /** A parte das memórias: a marca e as caixas marcadas */
  const memoriasNoPedido = (marcadas: string[]): [string, string][] => [['memoriasNoPedido', '1'], ...marcadas.map((m) => ['memorias', m] as [string, string])];
  const base = (id: string): [string, string][] => [['acao', 'salvar'], ['id', id]];

  /** As memórias que a pessoa pode corrigir e as que ela vê sem poder corrigir */
  const separar = async (quem: Usuario) => {
    const vistas = await listarMemorias(quem);
    return { minhas: vistas.filter((m) => podeEditarMemoria(quem, m).ok).map((m) => m.id), outras: vistas.filter((m) => !podeEditarMemoria(quem, m).ok).map((m) => m.id) };
  };

  it('as duas partes juntas: a ficha e as memórias gravam num lote só, com o recado "Salvo."', async () => {
    const { minhas } = await separar(gui);
    const dentro = doCapitulo('natais');
    const entra = minhas.find((m) => !dentro.includes(m))!;
    const sai = dentro.find((m) => minhas.includes(m))!;
    const marcadas = [...dentro.filter((m) => m !== sai && minhas.includes(m)), entra];
    const r = await pedir(gui, [...base('natais'), ...memoriasNoPedido(marcadas), ...fichaDe('natais', { titulo: 'Natais da família' })]);
    expect([r.status, r.caminho, r.ok, r.erro]).toEqual([303, '/capitulos/natais', 'Salvo.', null]);
    expect(r.lotes).toBe(1);
    expect(fichaNoBanco('natais').titulo).toBe('Natais da família');
    expect(doCapitulo('natais')).toContain(entra);
    expect(doCapitulo('natais')).not.toContain(sai);
    // Volta como estava, para os outros casos
    await pedir(gui, [...base('natais'), ...memoriasNoPedido(dentro.filter((m) => minhas.includes(m))), ...fichaDe('natais', { titulo: 'Natais' })]);
    expect(doCapitulo('natais')).toEqual(dentro);
  });

  describe('ponto 1: quem não pode editar o capítulo grava só as memórias dele', () => {
    it('ponto 1: a Elizete, que não criou e não é administradora, coloca e tira as memórias dela, e "Sobre o capítulo" fica como estava', async () => {
      const { minhas } = await separar(elizete);
      const dentro = doCapitulo('natais');
      const ficha = JSON.stringify(fichaNoBanco('natais'));
      const entra = minhas.find((m) => !dentro.includes(m))!;
      const sai = dentro.find((m) => minhas.includes(m))!;
      expect(entra && sai).toBeTruthy();
      const r = await pedir(elizete, [...base('natais'), ...memoriasNoPedido([...dentro.filter((m) => m !== sai && minhas.includes(m)), entra])]);
      expect([r.status, r.caminho, r.ok, r.erro]).toEqual([303, '/capitulos/natais', 'Salvo.', null]);
      expect(doCapitulo('natais')).toContain(entra);
      expect(doCapitulo('natais')).not.toContain(sai);
      expect(JSON.stringify(fichaNoBanco('natais'))).toBe(ficha);
      // Volta como estava
      await pedir(elizete, [...base('natais'), ...memoriasNoPedido(dentro.filter((m) => minhas.includes(m)))]);
      expect(doCapitulo('natais')).toEqual(dentro);
    });

    it.each([
      ['título', [['titulo', 'Natais da Elizete']]],
      ['quem pode ver', [['visibilidade', 'nucleos'], ['nucleos', 'bayara-nascimento']]],
      ['um campo da ficha só, com o mesmo valor de hoje', [['titulo', 'Natais']]],
      ['a ficha inteira', null],
    ] as const)('ponto 1: o pedido forjado dela com campo da ficha (%s) é recusado inteiro, também nas memórias, e o banco fica igual', async (_, campos) => {
      const { minhas } = await separar(elizete);
      const dentro = doCapitulo('natais');
      const entra = minhas.find((m) => !dentro.includes(m))!;
      const antes = impressao();
      const ficha = campos ? (campos as readonly (readonly [string, string])[]).map(([k, v]) => [k, v] as [string, string]) : fichaDe('natais', { titulo: 'Natais da Elizete' });
      const r = await pedir(elizete, [...base('natais'), ...memoriasNoPedido([...dentro.filter((m) => minhas.includes(m)), entra]), ...ficha]);
      expect([r.status, r.caminho, r.ok]).toEqual([303, '/capitulos/natais', null]);
      expect(r.erro).toBe('Só quem criou o capítulo e os administradores podem alterá-lo.');
      expect(r.lotes).toBe(0);
      expect(impressao()).toBe(antes);
    });
  });

  describe('ponto 2: só entram e saem as memórias que a pessoa pode corrigir', () => {
    it('ponto 2: a memória de outra pessoa, marcada ou desmarcada por pedido forjado, fica como estava, e a resposta é a mesma de uma memória que não existe', async () => {
      const { minhas, outras } = await separar(elizete);
      expect(outras.length).toBeGreaterThan(1);
      // Uma que ela vê e não corrige, já no capítulo (o pedido dela a deixa de fora: desmarcar), e outra fora (marcar)
      const [dentroAlheia, foraAlheia] = outras;
      sql('INSERT OR IGNORE INTO capitulo_memorias (capitulo_id, memoria_id) VALUES (?, ?)', 'natais', dentroAlheia!);
      sql('DELETE FROM capitulo_memorias WHERE capitulo_id = ? AND memoria_id = ?', 'natais', foraAlheia!);
      const delas = doCapitulo('natais').filter((m) => minhas.includes(m));
      const antes = impressao();
      const comAlheia = await pedir(elizete, [...base('natais'), ...memoriasNoPedido([...delas, foraAlheia!])]);
      const comInventada = await pedir(elizete, [...base('natais'), ...memoriasNoPedido([...delas, 'memoria-que-nao-existe'])]);
      // A mesma resposta nos dois: nada revela se a memória existe
      expect(comAlheia).toEqual(comInventada);
      expect([comAlheia.ok, comAlheia.erro]).toEqual(['Salvo.', null]);
      // Nada mudou: a alheia de dentro continua, a de fora não entrou, e as dela ficaram como estavam
      expect(impressao()).toBe(antes);
      expect(doCapitulo('natais')).toContain(dentroAlheia);
      expect(doCapitulo('natais')).not.toContain(foraAlheia);
      sql('DELETE FROM capitulo_memorias WHERE capitulo_id = ? AND memoria_id = ?', 'natais', dentroAlheia!);
    });

    it('ponto 2: a memória que a pessoa nem vê, forjada no pedido de quem edita o capítulo, também não entra', async () => {
      const escondida = linha<{ id: string }>(`SELECT id FROM memorias WHERE id NOT IN (${(await listarMemorias(elizete)).map(() => '?').join(',')}) LIMIT 1`, ...(await listarMemorias(elizete)).map((m) => m.id))?.id;
      expect(escondida).toBeTruthy();
      const { minhas } = await separar(elizete);
      const delas = doCapitulo('natais').filter((m) => minhas.includes(m));
      const antes = impressao();
      const r = await pedir(elizete, [...base('natais'), ...memoriasNoPedido([...delas, escondida!])]);
      expect([r.ok, r.erro]).toEqual(['Salvo.', null]);
      expect(impressao()).toBe(antes);
    });
  });

  describe('ponto 3: quando a ficha é recusada, as memórias também não gravam', () => {
    it.each([
      ['sem título', { titulo: '' }, 'Dê um título ao capítulo.'],
      ['período inválido', { modo: 'periodo', inicioAno: '2020', inicioMes: '2', inicioDia: '31', pessoas: 'gui' }, null],
      ['aninhamento além de dois níveis', { dentroDe: 'viagens-de-familia' }, 'Este capítulo já tem capítulos dentro dele, então não pode entrar em outro.'],
      ['família que a pessoa não pode marcar', { visibilidade: 'nucleos', nucleos: ['familia-inventada'] }, 'Você só pode marcar famílias de que faz parte.'],
    ] as const)('ponto 3: %s', async (_, mudar, recado) => {
      const { minhas } = await separar(gui);
      const dentro = doCapitulo('natais');
      const entra = minhas.find((m) => !dentro.includes(m))!;
      const antes = impressao();
      const r = await pedir(gui, [...base('natais'), ...memoriasNoPedido([...dentro.filter((m) => minhas.includes(m)), entra]), ...fichaDe('natais', mudar as Record<string, string | string[]>)]);
      expect([r.status, r.caminho, r.ok]).toEqual([303, '/capitulos/natais/editar', null]);
      if (recado) expect(r.erro).toBe(recado);
      else expect(r.erro).toBeTruthy();
      expect(r.lotes).toBe(0);
      expect(impressao()).toBe(antes);
    });
  });

  describe('ponto 4: "Quem pode ver" só muda por quem criou', () => {
    it('ponto 4: a Giovanna, administradora que não criou "Natais", não muda quem vê, nem junto das memórias; o banco fica igual', async () => {
      const { minhas } = await separar(giovanna);
      const dentro = doCapitulo('natais');
      const entra = minhas.find((m) => !dentro.includes(m))!;
      const marcadas = [...dentro.filter((m) => minhas.includes(m)), entra];
      expect(fichaNoBanco('natais').visibilidade).toBe('todos');
      const antes = impressao();
      for (const mudar of [{ visibilidade: 'nucleos', nucleos: ['bayara-nascimento'] }, { visibilidade: 'nucleos', nucleos: ['bayara-bracarense'] }]) {
        const r = await pedir(giovanna, [...base('natais'), ...memoriasNoPedido(marcadas), ...fichaDe('natais', mudar)]);
        expect([r.caminho, r.ok, r.erro]).toEqual(['/capitulos/natais/editar', null, 'Só quem criou muda quem pode ver.']);
      }
      expect(impressao()).toBe(antes);
      // Com quem vê como estava, ela salva o resto e as memórias
      const r = await pedir(giovanna, [...base('natais'), ...memoriasNoPedido(marcadas), ...fichaDe('natais', { abertura: 'Pela Giovanna.' })]);
      expect([r.ok, r.erro]).toEqual(['Salvo.', null]);
      expect(fichaNoBanco('natais')).toMatchObject({ abertura: 'Pela Giovanna.', visibilidade: 'todos', criado_por: 'gui' });
      expect(doCapitulo('natais')).toContain(entra);
    });

    it('ponto 4: as pessoas marcadas no período que quem edita não vê continuam (os escondidos)', async () => {
      // A Dona Secreta só existe num laço do coração "só eu vejo" do Gui: a Giovanna não a vê
      sql(`INSERT INTO integrantes (id, nome, criado_por) VALUES ('mem23-secreta', 'Dona Secreta da MEM-23', 'gui')`);
      sql(`INSERT INTO lacos_coracao (dono_id, pessoa_id, nome, privado) VALUES ('gui', 'mem23-secreta', 'amiga', 1)`);
      const criado = await pedir(gui, [['acao', 'salvar'], ['titulo', 'MEM-23: período com segredo'], ['modo', 'periodo'], ['inicioAno', '2010'], ['pessoas', 'mem23-secreta'], ['pessoas', 'giovanna'], ['visibilidade', 'todos']]);
      expect(criado.erro).toBeNull();
      const id = criado.caminho.split('/').pop()!;
      const pessoas = () => (banco.sqlite.prepare('SELECT integrante_id FROM capitulo_pessoas WHERE capitulo_id = ? ORDER BY integrante_id').all(id) as { integrante_id: string }[]).map((p) => p.integrante_id);
      expect(pessoas()).toEqual(['giovanna', 'mem23-secreta']);
      // A Giovanna salva o período: ela não vê a Dona Secreta, que não vai no pedido dela, e a Dona Secreta continua
      const r = await pedir(giovanna, [...base(id), ['titulo', 'MEM-23: período com segredo'], ['modo', 'periodo'], ['inicioAno', '2011'], ['pessoas', 'giovanna'], ['visibilidade', 'todos']]);
      expect([r.ok, r.erro]).toEqual(['Salvo.', null]);
      expect(fichaNoBanco(id).inicio_ano).toBe(2011);
      expect(pessoas()).toEqual(['giovanna', 'mem23-secreta']);
    });
  });

  describe('ponto 5: capítulo por período ou época não recebe memórias à mão', () => {
    it('ponto 5: memórias mandadas para uma época são recusadas, com ou sem a ficha, e o banco fica igual', async () => {
      const { minhas } = await separar(gui);
      const antes = impressao();
      for (const ficha of [[], fichaDe('os-anos-90')]) {
        const r = await pedir(gui, [...base('os-anos-90'), ...memoriasNoPedido([minhas[0]!]), ...ficha]);
        expect([r.caminho, r.ok, r.erro]).toEqual(['/capitulos/os-anos-90/editar', null, 'Só capítulos reunidos recebem memórias à mão.']);
        expect(r.lotes).toBe(0);
      }
      // Também só com a marca, sem nenhuma caixa: a parte das memórias não vale para a época
      expect((await pedir(gui, [...base('os-anos-90'), ['memoriasNoPedido', '1']])).erro).toBe('Só capítulos reunidos recebem memórias à mão.');
      expect(impressao()).toBe(antes);
    });

    it('ponto 5: o capítulo reunido que vira época no mesmo pedido não recebe a mudança das memórias; sem mudança nelas, a ficha grava', async () => {
      const { minhas } = await separar(gui);
      const dentro = doCapitulo('natais');
      const entra = minhas.find((m) => !dentro.includes(m))!;
      const comoEsta = dentro.filter((m) => minhas.includes(m));
      const antes = impressao();
      const r = await pedir(gui, [...base('natais'), ...memoriasNoPedido([...comoEsta, entra]), ...fichaDe('natais', { modo: 'epoca', inicioAno: '1990' })]);
      expect([r.ok, r.erro]).toEqual([null, 'Só capítulos reunidos recebem memórias à mão.']);
      expect(impressao()).toBe(antes);
      // A página desliga a lista quando o modo deixa de ser reunido; sem script, a lista vai como estava, e passa
      const semMudar = await pedir(gui, [...base('natais'), ...memoriasNoPedido(comoEsta), ...fichaDe('natais', { modo: 'epoca', inicioAno: '1990' })]);
      expect([semMudar.ok, semMudar.erro]).toEqual(['Salvo.', null]);
      expect(fichaNoBanco('natais').modo).toBe('epoca');
      // Volta a ser reunido, para não mexer nos outros arquivos
      await pedir(gui, [...base('natais'), ...fichaDe('natais', { modo: 'reunido' })]);
      expect(fichaNoBanco('natais').modo).toBe('reunido');
    });
  });

  it('a ação "memorias", do pedido à parte, saiu: a página aberta antes da mudança recebe o recado de recarregar, sem gravar', async () => {
    const antes = impressao();
    const r = await pedir(gui, [['acao', 'memorias'], ['id', 'natais']]);
    expect(r.erro).toBe('Esta página foi aberta antes de uma mudança no site. Recarregue a página para continuar.');
    expect(impressao()).toBe(antes);
  });
});
