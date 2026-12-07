// As famílias da memória (MEM-41, Gui, 2/12/2026; docs/regras/formularios.md, "Famílias da memória"). Numa
// memória aberta a todos, as famílias são a etiqueta que acha a memória no filtro: cada pessoa que entra em "Quem
// estava?" traz as dela, como membro ou como parente, e qualquer família pode ser marcada. Soma, nunca tira: tirar
// uma pessoa não tira família, e a marca feita à mão fica. Numa memória restrita, as famílias são quem vê: só as de
// quem criou, e nada entra sozinho. Testado com as rotas de verdade sobre o banco SQLite em memória.
import { describe, expect, it, vi } from 'vitest';
import { foraDoIndiceDaBusca } from './apoio/indice-da-busca';
import { temSqlite, type D1DeTeste } from './apoio/d1';

const comSqlite = await temSqlite();
const env = vi.hoisted(() => ({ AMBIENTE: 'previa' as string, DB: undefined as unknown, FOTOS: undefined as unknown }));
vi.mock('cloudflare:workers', () => ({ env }));
vi.mock('astro:middleware', () => ({ defineMiddleware: <T>(f: T) => f }));
env.FOTOS = { list: async () => ({ objects: [], truncated: false }), delete: async () => undefined, put: async () => undefined, get: async () => null, head: async () => null };

describe.skipIf(!comSqlite)('as famílias da memória', async () => {
  const { criarD1 } = await import('./apoio/d1');
  const banco: D1DeTeste = await criarD1();
  env.DB = banco;
  const { prepararBanco } = await import('../src/lib/servidor/banco');
  await prepararBanco();
  const memorias = await import('../src/pages/api/memorias');
  const reacoes = await import('../src/pages/api/reacoes');
  const sugestoes = await import('../src/pages/api/sugestoes');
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
  const magno = usuarioDe('lucas-magno');
  const giovanna = usuarioDe('giovanna');
  const lucio = usuarioDe('lucio');

  const salvar = async (quem: Usuario, corpo: Record<string, unknown>) => {
    const request = new Request('http://localhost/api/memorias', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' }, body: JSON.stringify(corpo) });
    const resposta = await memorias.POST({ request, locals: { usuario: quem, tipos } } as unknown as Parameters<typeof memorias.POST>[0]);
    return { status: resposta.status, corpo: (await resposta.json()) as Record<string, unknown> };
  };
  const formulario = async (rota: { POST: (contexto: never) => Promise<Response> | Response }, caminho: string, quem: Usuario, campos: Record<string, string>) => {
    const dados = new FormData();
    for (const [k, v] of Object.entries(campos)) dados.set(k, v);
    const request = new Request(`http://localhost${caminho}`, { method: 'POST', headers: { Origin: 'http://localhost' }, body: dados });
    const resposta = await rota.POST({ request, locals: { usuario: quem, tipos } } as never);
    return new URL(resposta.headers.get('Location') ?? '/', 'http://localhost').searchParams;
  };
  const familias = (id: string) => (banco.sqlite.prepare('SELECT nucleo_id AS n FROM memoria_nucleos WHERE memoria_id = ? ORDER BY n').all(id) as { n: string }[]).map((x) => x.n);
  const visibilidade = (id: string) => linha<{ v: string }>('SELECT visibilidade AS v FROM memorias WHERE id = ?', id).v;
  const versao = (id: string) => linha<{ v: number }>('SELECT versao AS v FROM memorias WHERE id = ?', id).v;
  const tabelas = () => (banco.sqlite.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'marca_da_copia' ORDER BY name`).all() as { name: string }[]).map((t) => t.name).filter(foraDoIndiceDaBusca);
  const impressao = () => JSON.stringify(tabelas().map((t) => [t, banco.sqlite.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()]));

  const TODAS = ['bayara-bracarense', 'bayara-nascimento', 'bracarense'];
  let n = 0;
  const ficha = (titulo: string, extra: Record<string, unknown> = {}) => ({ titulo, ano: 2020, tipo, situacao: 'publicada', envio: `${titulo} ${++n}`, ...extra });

  it('na criação, cada pessoa de "Quem estava" traz as famílias dela, como membro e como parente; quem não tem família não traz nenhuma', async () => {
    // O Natal que o Gui registra com o Magno fica em Bayara, Bayara Bracarense e Bracarense
    const natal = await salvar(gui, ficha('MEM-41 Natal com o Magno', { pessoas: ['gui', 'lucas-magno'] }));
    expect(natal.status).toBe(201);
    expect(familias(natal.corpo.id as string)).toEqual(TODAS);
    // A Vó Bela é parente da Bayara; o Chico, da Bayara Bracarense; o amigo, de nenhuma
    const vo = await salvar(gui, ficha('MEM-41 Com a Vó Bela e o Chico', { pessoas: ['vo-bela', 'chico', 'nova:0'], novasPessoas: [{ nome: 'Amigo da escola MEM-41' }] }));
    expect(familias(vo.corpo.id as string)).toEqual(['bayara-bracarense', 'bayara-nascimento']);
    const amigo = await salvar(gui, ficha('MEM-41 Só o amigo', { pessoas: ['nova:0'], novasPessoas: [{ nome: 'Amigo da escola MEM-41' }] }));
    expect(familias(amigo.corpo.id as string)).toEqual([]);
  });

  it('no rascunho, a etapa que acrescenta alguém soma as famílias dele, e a escolha feita à mão fica', async () => {
    const criado = await salvar(gui, { titulo: 'MEM-41 Rascunho', ano: 2020, tipo, situacao: 'rascunho', envio: 'MEM-41 rascunho criação' });
    const id = criado.corpo.id as string;
    expect(familias(id)).toEqual([]);
    const etapa = await salvar(gui, { id, titulo: 'MEM-41 Rascunho', ano: 2020, tipo, situacao: 'rascunho', pessoas: ['vo-bela'], versao: versao(id), envio: 'MEM-41 rascunho etapa 1' });
    expect(etapa.status).toBe(200);
    expect(familias(id)).toEqual(['bayara-nascimento']);
    // O Gui tira a Bayara à mão, e marca a Bracarense, de que não é membro: a etiqueta aceita qualquer família
    const escolha = await salvar(gui, { escolha: 'publico', id, versao: versao(id), visibilidade: 'todos', nucleos: ['bracarense'], envio: 'MEM-41 rascunho escolha' });
    expect(escolha.status).toBe(200);
    expect(familias(id)).toEqual(['bracarense']);
    // A etapa seguinte, sem gente nova, não devolve a Bayara
    await salvar(gui, { id, titulo: 'MEM-41 Rascunho', ano: 2020, tipo, situacao: 'rascunho', pessoas: ['vo-bela'], lugar: 'Caeté', versao: versao(id), envio: 'MEM-41 rascunho etapa 2' });
    expect(familias(id)).toEqual(['bracarense']);
    // Quem entra depois traz a família de novo
    await salvar(gui, { id, titulo: 'MEM-41 Rascunho', ano: 2020, tipo, situacao: 'rascunho', pessoas: ['vo-bela', 'aguilar'], versao: versao(id), envio: 'MEM-41 rascunho etapa 3' });
    expect(familias(id)).toEqual(['bayara-nascimento', 'bracarense']);
    // Publicar não leva o público e não tira nada
    await salvar(gui, { id, titulo: 'MEM-41 Rascunho', ano: 2020, tipo, situacao: 'publicada', pessoas: ['vo-bela', 'aguilar'], envio: 'MEM-41 rascunho publicar' });
    expect(familias(id)).toEqual(['bayara-nascimento', 'bracarense']);
  });

  it('na correção, quem entra traz as famílias, quem sai não leva nenhuma, e a lista mandada à mão vale para o resto', async () => {
    const criada = await salvar(gui, ficha('MEM-41 Correção', { pessoas: ['gui', 'lucio'] }));
    const id = criada.corpo.id as string;
    expect(familias(id)).toEqual(['bayara-nascimento', 'bracarense']);
    // O Lúcio, citado (e não administrador), acrescenta o Chico sem mexer nas famílias: a Bayara Bracarense entra
    expect(lucio.admin).toBe(false);
    await salvar(lucio, ficha('MEM-41 Correção', { id, pessoas: ['gui', 'lucio', 'chico'] }));
    expect(familias(id)).toEqual(TODAS);
    // Tirar as pessoas não tira família
    await salvar(gui, ficha('MEM-41 Correção', { id, pessoas: [] }));
    expect(familias(id)).toEqual(TODAS);
    // O Gui manda a lista à mão, só com a Bayara, sem gente nova: o que ele desmarcou fica desmarcado
    await salvar(gui, ficha('MEM-41 Correção', { id, pessoas: [], visibilidade: 'todos', nucleos: ['bayara-nascimento'] }));
    expect(familias(id)).toEqual(['bayara-nascimento']);
    // Revisão MEM-42, ponto 3: quem entra no mesmo pedido traz as famílias dele, com ou sem lista à mão. O Lúcio
    // entra e a lista manda só a Bayara: a Bracarense volta, e a Bayara Bracarense, desmarcada à mão, fica de fora
    await salvar(gui, ficha('MEM-41 Correção', { id, pessoas: ['lucio'], visibilidade: 'todos', nucleos: ['bayara-nascimento'] }));
    expect(familias(id)).toEqual(['bayara-nascimento', 'bracarense']);
  });

  it('revisão MEM-42: o pedido só com a visibilidade, sem a lista, soma as famílias de quem estava', async () => {
    const criada = await salvar(gui, ficha('MEM-42 Só a visibilidade', { pessoas: ['lucas-magno'], visibilidade: 'todos' }));
    expect(criada.status).toBe(201);
    expect(familias(criada.corpo.id as string)).toEqual(['bayara-bracarense', 'bracarense']);
    const correcao = await salvar(gui, ficha('MEM-42 Só a visibilidade', { id: criada.corpo.id, pessoas: ['lucas-magno', 'vo-bela'], visibilidade: 'todos' }));
    expect(correcao.status).toBe(200);
    expect(familias(criada.corpo.id as string)).toEqual(TODAS);
  });

  it('revisão MEM-42: a lista à mão com alguém acrescentado pelo nome, que já estava no acervo, soma a família dele', async () => {
    const criada = await salvar(gui, ficha('MEM-42 Pelo nome', { pessoas: ['gui'] }));
    const id = criada.corpo.id as string;
    const nome = linha<{ nome: string }>(`SELECT nome FROM integrantes WHERE id = 'lucio'`).nome;
    // A tela só soma pelas caixas; o nome escrito reaproveita o cadastro do Lúcio no servidor
    const salvo = await salvar(gui, ficha('MEM-42 Pelo nome', { id, pessoas: ['gui', 'nova:0'], novasPessoas: [{ nome }], visibilidade: 'todos', nucleos: ['bayara-nascimento'] }));
    expect(salvo.status).toBe(200);
    expect(salvo.corpo.pessoas).toEqual(['lucio']);
    expect(familias(id)).toEqual(['bayara-nascimento', 'bracarense']);
  });

  it('revisão MEM-42: o pedido que restringe a memória no mesmo lote não soma nada', async () => {
    const criada = await salvar(gui, ficha('MEM-42 Restringe e acrescenta', { pessoas: ['gui'] }));
    const id = criada.corpo.id as string;
    const salvo = await salvar(gui, ficha('MEM-42 Restringe e acrescenta', { id, pessoas: ['gui', 'lucas-magno', 'chico'], visibilidade: 'nucleos', nucleos: ['bayara-nascimento'] }));
    expect(salvo.status).toBe(200);
    expect([visibilidade(id), familias(id)]).toEqual(['nucleos', ['bayara-nascimento']]);
  });

  it('revisão MEM-42: a família de fora que já estava numa memória restrita pode ficar, e não entra outra', async () => {
    // Uma memória antiga do Gui, restrita à Bayara e à Bracarense (de antes, ou de quando ele era das duas)
    const criada = await salvar(gui, ficha('MEM-42 Restrita antiga', { pessoas: ['gui'], visibilidade: 'nucleos', nucleos: ['bayara-nascimento'] }));
    const id = criada.corpo.id as string;
    banco.sqlite.prepare(`INSERT INTO memoria_nucleos (memoria_id, nucleo_id) VALUES (?, 'bracarense')`).run(id);
    // Salvar mantendo as duas passa, e não muda nada no público
    const mantida = await salvar(gui, ficha('MEM-42 Restrita antiga', { id, pessoas: ['gui'], lugar: 'Caeté', visibilidade: 'nucleos', nucleos: ['bayara-nascimento', 'bracarense'] }));
    expect(mantida.status).toBe(200);
    expect(familias(id)).toEqual(['bayara-nascimento', 'bracarense']);
    // Tirar a de fora também passa (restringe mais)
    expect((await salvar(gui, ficha('MEM-42 Restrita antiga', { id, pessoas: ['gui'], visibilidade: 'nucleos', nucleos: ['bayara-nascimento'] }))).status).toBe(200);
    expect(familias(id)).toEqual(['bayara-nascimento']);
    // Depois de sair, ela não volta: já não estava
    const antes = impressao();
    expect((await salvar(gui, ficha('MEM-42 Restrita antiga', { id, pessoas: ['gui'], visibilidade: 'nucleos', nucleos: ['bayara-nascimento', 'bracarense'] }))).status).toBe(400);
    expect(impressao()).toBe(antes);
  });

  it('revisão MEM-42 (borda, Gui, 7/12): a correção da restrita a duas famílias, de quem hoje é de uma só, mostra as duas', async () => {
    const { lerEdicaoDaMemoria } = await import('../src/lib/servidor/edicao-da-memoria');
    expect(gui.nucleos).toEqual(['bayara-nascimento']);
    const criada = await salvar(gui, ficha('MEM-42 Duas famílias na tela', { pessoas: ['gui'], visibilidade: 'nucleos', nucleos: ['bayara-nascimento'] }));
    const id = criada.corpo.id as string;
    // Só a família dele: a tela diz "Só a família Bayara Nascimento", sem lista
    expect((await lerEdicaoDaMemoria(gui, id, tipos))?.familiaUnica?.id).toBe('bayara-nascimento');
    // A antiga, também da Bracarense: a tela mostra a lista com as duas, e não um público menor que o gravado
    banco.sqlite.prepare(`INSERT INTO memoria_nucleos (memoria_id, nucleo_id) VALUES (?, 'bracarense')`).run(id);
    const edicao = await lerEdicaoDaMemoria(gui, id, tipos);
    expect(edicao?.familiaUnica).toBeUndefined();
    expect(edicao?.memoria.nucleos).toEqual(['bayara-nascimento', 'bracarense']);
    // O rascunho e a memória nova usam a mesma conta
    const nova = (await import('node:fs')).readFileSync(new URL('../src/pages/nova.astro', import.meta.url), 'utf8');
    expect(nova).toContain('const idDaUnica = deQuemCriou.size === 1 ? [...deQuemCriou][0] : undefined;');
  });

  it('quem é citado marca qualquer família na etiqueta, também uma de que não é membro', async () => {
    const criada = await salvar(gui, ficha('MEM-41 Citado marca', { pessoas: ['lucio'] }));
    const id = criada.corpo.id as string;
    const corrigida = await salvar(lucio, ficha('MEM-41 Citado marca', { id, pessoas: ['lucio'], visibilidade: 'todos', nucleos: ['bayara-nascimento', 'bayara-bracarense'] }));
    expect(corrigida.status).toBe(200);
    expect(visibilidade(id)).toBe('todos');
    expect(familias(id)).toEqual(['bayara-bracarense', 'bayara-nascimento']);
  });

  it('a correção dos dados por um administrador soma as famílias de quem entrou, como efeito de "Quem estava"', async () => {
    const criada = await salvar(gui, ficha('MEM-41 Admin', { pessoas: ['vo-bela'] }));
    const id = criada.corpo.id as string;
    expect(familias(id)).toEqual(['bayara-nascimento']);
    // A Giovanna não criou nem está na memória: corrige só os dados
    const corrigida = await salvar(giovanna, ficha('MEM-41 Admin', { id, pessoas: ['vo-bela', 'lucio'] }));
    expect(corrigida.status).toBe(200);
    expect(familias(id)).toEqual(['bayara-nascimento', 'bracarense']);
    // Ela continua sem poder mexer nas famílias
    const antes = impressao();
    expect((await salvar(giovanna, ficha('MEM-41 Admin', { id, pessoas: ['vo-bela', 'lucio'], visibilidade: 'todos', nucleos: ['bayara-nascimento'] }))).status).toBe(403);
    expect(impressao()).toBe(antes);
  });

  it('entrar em "Quem estava" e aceitar uma sugestão também somam', async () => {
    const criada = await salvar(gui, ficha('MEM-41 Entrar', { pessoas: ['vo-bela'] }));
    const id = criada.corpo.id as string;
    banco.sqlite.prepare(`INSERT INTO reacoes (memoria_id, alvo, alvo_id, pessoa, simbolo) VALUES (?, 'memoria', 0, 'lucio', 'estava')`).run(id);
    expect((await formulario(reacoes, '/api/reacoes', lucio, { memoria: id, acao: 'entrar' })).get('ok')).toBe('Você entrou em Quem estava.');
    expect(familias(id)).toEqual(['bayara-nascimento', 'bracarense']);
    // A Giovanna sugere o Chico; o Gui aceita
    await formulario(sugestoes, '/api/sugestoes', giovanna, { memoria: id, acao: 'sugerir-dados', entram: 'chico' });
    const sugestao = linha<{ id: number } | undefined>(`SELECT id FROM sugestoes WHERE memoria_id = ? AND situacao = 'aberta'`, id);
    expect(sugestao).toBeDefined();
    await formulario(sugestoes, '/api/sugestoes', gui, { memoria: id, acao: 'aceitar', sugestao: String(sugestao!.id) });
    expect(familias(id)).toEqual(TODAS);
  });

  it('a memória restrita nunca ganha família por quem entra, em nenhum caminho', async () => {
    const criada = await salvar(gui, ficha('MEM-41 Restrita', { pessoas: ['gui'], visibilidade: 'nucleos', nucleos: ['bayara-nascimento'] }));
    const id = criada.corpo.id as string;
    expect(familias(id)).toEqual(['bayara-nascimento']);
    await salvar(gui, ficha('MEM-41 Restrita', { id, pessoas: ['gui', 'lucas-magno', 'chico'] }));
    expect(visibilidade(id)).toBe('nucleos');
    expect(familias(id)).toEqual(['bayara-nascimento']);
    // A memória restrita criada já com gente de outras famílias também fica só com a lista escolhida
    const outra = await salvar(gui, ficha('MEM-41 Restrita com o Magno', { pessoas: ['lucas-magno'], visibilidade: 'nucleos', nucleos: ['bayara-nascimento'] }));
    expect(familias(outra.corpo.id as string)).toEqual(['bayara-nascimento']);
  });

  it('restringir: só entre as famílias de quem criou; as outras da etiqueta não viram acesso', async () => {
    const criada = await salvar(gui, ficha('MEM-41 Restringir', { pessoas: ['gui', 'lucas-magno'] }));
    const id = criada.corpo.id as string;
    expect(familias(id)).toEqual(TODAS);
    const antes = impressao();
    // O pedido forjado que restringe a uma família de que o Gui não é membro é recusado, sem mudar nada
    for (const nucleos of [['bracarense'], ['bayara-nascimento', 'bracarense'], ['bayara-bracarense', 'bayara-nascimento', 'bracarense']]) {
      expect(await salvar(gui, ficha('MEM-41 Restringir', { id, pessoas: ['gui', 'lucas-magno'], visibilidade: 'nucleos', nucleos }))).toEqual({ status: 400, corpo: { erro: 'Você só pode restringir a memória a famílias de que faz parte.' } });
    }
    // Sem a lista, o pedido usaria a etiqueta como acesso: também recusado
    expect((await salvar(gui, ficha('MEM-41 Restringir', { id, pessoas: ['gui', 'lucas-magno'], visibilidade: 'nucleos' }))).status).toBe(400);
    expect(impressao()).toBe(antes);
    // Só com a família dele, passa
    const restrita = await salvar(gui, ficha('MEM-41 Restringir', { id, pessoas: ['gui', 'lucas-magno'], visibilidade: 'nucleos', nucleos: ['bayara-nascimento'] }));
    expect(restrita.status).toBe(200);
    expect([visibilidade(id), familias(id)]).toEqual(['nucleos', ['bayara-nascimento']]);
    // Voltar a toda a família com a etiqueta inteira
    await salvar(gui, ficha('MEM-41 Restringir', { id, pessoas: ['gui', 'lucas-magno'], visibilidade: 'todos', nucleos: TODAS }));
    expect([visibilidade(id), familias(id)]).toEqual(['todos', TODAS]);
  });

  it('o Magno, de duas famílias, restringe a qualquer uma das dele, e não à Bayara', async () => {
    const criada = await salvar(magno, ficha('MEM-41 Do Magno', { pessoas: ['lucas-magno', 'gui'] }));
    const id = criada.corpo.id as string;
    expect((await salvar(magno, ficha('MEM-41 Do Magno', { id, pessoas: ['lucas-magno', 'gui'], visibilidade: 'nucleos', nucleos: ['bracarense', 'bayara-nascimento'] }))).status).toBe(400);
    const ok = await salvar(magno, ficha('MEM-41 Do Magno', { id, pessoas: ['lucas-magno', 'gui'], visibilidade: 'nucleos', nucleos: ['bracarense', 'bayara-bracarense'] }));
    expect(ok.status).toBe(200);
    expect(familias(id)).toEqual(['bayara-bracarense', 'bracarense']);
  });

  it('no rascunho, a escolha que restringe a uma família de fora é recusada, e a etiqueta aceita qualquer uma', async () => {
    const criado = await salvar(gui, { titulo: 'MEM-41 Escolha', ano: 2020, tipo, situacao: 'rascunho', pessoas: ['lucas-magno'], envio: 'MEM-41 escolha criação' });
    const id = criado.corpo.id as string;
    expect(familias(id)).toEqual(['bayara-bracarense', 'bracarense']);
    const antes = impressao();
    expect((await salvar(gui, { escolha: 'publico', id, versao: versao(id), visibilidade: 'nucleos', nucleos: ['bayara-nascimento', 'bracarense'], envio: 'MEM-41 escolha forjada' })).status).toBe(400);
    expect((await salvar(gui, { escolha: 'publico', id, versao: versao(id), visibilidade: 'todos', nucleos: ['nao-existe'], envio: 'MEM-41 escolha inexistente' })).status).toBe(400);
    expect(impressao()).toBe(antes);
    expect((await salvar(gui, { escolha: 'publico', id, versao: versao(id), visibilidade: 'nucleos', nucleos: ['bayara-nascimento'], envio: 'MEM-41 escolha boa' })).status).toBe(200);
    expect(familias(id)).toEqual(['bayara-nascimento']);
  });
});
