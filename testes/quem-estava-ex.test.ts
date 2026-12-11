// "Quem estava?" sem o ex discreto ou fora de quem escolheu (QA do Codex, A2, 9/12/2026; docs/regras/integrantes.md,
// "Em Pessoas e em “Quem estava”"). O seletor da nova memória e de "Editar memória" segue a busca: para quem
// escolheu, o discreto e o fora não aparecem para marcar, nem pelo nome, nem nas sugestões, nem na lista inteira.
// Para uma terceira pessoa, nada muda. Quem já estava marcado continua na memória depois de salvar, e a lista
// publicada continua como a regra diz (o discreto com a tarja, o fora fora).
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { criarD1, temSqlite, type D1DeTeste } from './apoio/d1';
import { paginaAstro } from './apoio/pagina-astro';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa' as string, DB: undefined as unknown, FOTOS: { list: async () => ({ objects: [], truncated: false }), delete: async () => {}, put: async () => undefined, get: async () => null, head: async () => null }, ACESSOS: '{}' }));
vi.mock('cloudflare:workers', () => ({ env }));

describe.skipIf(!(await temSqlite()))('“Quem estava?” sem o ex discreto ou fora de quem escolheu', async () => {
  const banco: D1DeTeste = await criarD1();
  env.DB = banco;
  const { prepararBanco } = await import('../src/lib/servidor/banco');
  const repo = await import('../src/lib/servidor/repositorio');
  const { lerEdicaoDaMemoria } = await import('../src/lib/servidor/edicao-da-memoria');
  const rota = await import('../src/pages/api/memorias');
  type Usuario = import('../src/lib/servidor/permissoes').Usuario;

  const sql = (texto: string, ...v: (string | number | null)[]) => banco.sqlite.prepare(texto).run(...v);
  const linha = <T>(texto: string, ...v: (string | number | null)[]) => banco.sqlite.prepare(texto).get(...v) as T;
  const usuarioDe = (pessoa: string): Usuario => {
    const i = linha<{ nome: string; admin: number }>('SELECT nome, admin FROM integrantes WHERE id = ?', pessoa);
    const nucleos = (banco.sqlite.prepare(`SELECT nucleo_id FROM nucleo_membros WHERE integrante_id = ? AND papel = 'membro'`).all(pessoa) as { nucleo_id: string }[]).map((n) => n.nucleo_id);
    return { pessoa, nome: i.nome, admin: Boolean(i.admin), nucleos };
  };
  let gui: Usuario, magno: Usuario, giovanna: Usuario;
  let tipos: Awaited<ReturnType<typeof repo.listarTipos>>;
  let memoria = '';

  const ex = (dono: string, pessoa: string, nome: string, modo: 'discreto' | 'fora') => {
    sql(`INSERT INTO integrantes (id, nome, tratamento, criado_por) VALUES (?, ?, 'ele', ?)`, pessoa, nome, dono);
    const casal = sql(`INSERT INTO casais (a_id, b_id, visibilidade, criado_por) VALUES (?, ?, 'todos', ?)`, dono, pessoa, dono).lastInsertRowid;
    sql(`INSERT INTO casal_fases (casal_id, tipo, ordem) VALUES (?, 'namoro', 0), (?, 'separacao', 1)`, Number(casal), Number(casal));
    sql(`INSERT INTO ex_para_mim (dono_id, pessoa_id, modo) VALUES (?, ?, ?)`, dono, pessoa, modo);
  };
  const pedir = async (quem: Usuario, corpo: Record<string, unknown>) => {
    const request = new Request('http://localhost/api/memorias', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' }, body: JSON.stringify(corpo) });
    const r = await rota.POST({ request, locals: { usuario: quem, tipos } } as never);
    return { status: r.status, corpo: (await r.json()) as Record<string, unknown> };
  };
  const integrantesDaMemoria = (id: string) =>
    (banco.sqlite.prepare('SELECT integrante_id FROM memoria_integrantes WHERE memoria_id = ? ORDER BY integrante_id').all(id) as { integrante_id: string }[]).map((l) => l.integrante_id);
  /** O que o seletor oferece no HTML: as caixas da lista inteira e os nomes do JSON que a busca e as sugestões usam */
  const doSeletor = (html: string) => {
    const bloco = html.match(/<fieldset class="quem-estava"[\s\S]*?<\/fieldset>/)?.[0] ?? '';
    const caixas = [...bloco.matchAll(/name="pessoas" value="([^"]+)"/g)].map((m) => m[1]!);
    const dados = JSON.parse(bloco.match(/data-dados-pessoas[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? '{}') as { nomes: Record<string, string>; busca: Record<string, string>; proximos: Record<string, string[]> };
    return { bloco, caixas, dados };
  };
  const renderizar = async (arquivo: string, usuario: Usuario, endereco: string, params: Record<string, string> = {}) => {
    const pagina = await paginaAstro(arquivo, env);
    return (await pagina.render({ params, locals: { usuario, tipos }, request: new Request(`http://localhost${endereco}`) })) as string;
  };

  beforeAll(async () => {
    await prepararBanco();
    [gui, magno, giovanna] = ['gui', 'lucas-magno', 'giovanna'].map(usuarioDe) as [Usuario, Usuario, Usuario];
    tipos = await repo.listarTipos();
    // O Gui deixou o Rui discreto; o Magno deixou o Saulo fora. Nenhum dos dois é pai de ninguém, então o fora vale
    ex('gui', 't-qe-rui', 'Rui Quemestava', 'discreto');
    ex('lucas-magno', 't-qe-saulo', 'Saulo Quemestava', 'fora');
    // Uma memória da Giovanna com os dois marcados, que os três veem
    const r = await pedir(giovanna, { titulo: 'Almoço com os dois exes', ano: 2015, tipo: 'causo', pessoas: ['giovanna', 't-qe-rui', 't-qe-saulo'] });
    expect(r.status).toBe(201);
    memoria = r.corpo.id as string;
  });

  it('a lista de quem se pode marcar tira o ex de quem escolheu, e só dele', async () => {
    const ids = async (u: Usuario) => new Set((await repo.listarIntegrantesParaMarcar(u)).map((i) => i.id));
    const [doGui, doMagno, daGiovanna] = [await ids(gui), await ids(magno), await ids(giovanna)];
    expect(doGui.has('t-qe-rui')).toBe(false);
    expect(doGui.has('t-qe-saulo')).toBe(true);
    expect(doMagno.has('t-qe-saulo')).toBe(false);
    expect(doMagno.has('t-qe-rui')).toBe(true);
    expect(daGiovanna.has('t-qe-rui')).toBe(true);
    expect(daGiovanna.has('t-qe-saulo')).toBe(true);
    // A pessoa continua vista: só o seletor deixa de oferecê-la
    expect((await repo.listarIntegrantesQueVe(gui)).some((i) => i.id === 't-qe-rui')).toBe(true);
  });

  it('“Editar memória”: o ex não vem marcado, nem na lista, nem nas sugestões de quem está perto', async () => {
    const doGui = (await lerEdicaoDaMemoria(gui, memoria, tipos))!;
    if (doGui.semPermissao) throw new Error('o Gui administra e pode editar');
    expect(doGui.integrantes.some((i) => i.id === 't-qe-rui')).toBe(false);
    expect(doGui.marcados).not.toContain('t-qe-rui');
    expect(doGui.marcados).toContain('t-qe-saulo');
    expect(doGui.gruposDePessoas.flatMap((g) => g.ids)).not.toContain('t-qe-rui');
    expect(Object.values(doGui.proximos).flat()).not.toContain('t-qe-rui');
    expect(Object.keys(doGui.proximos)).not.toContain('t-qe-rui');
  });

  it('no HTML da nova memória e de “Editar memória”, o nome e o id do ex não chegam ao seletor de quem escolheu', async () => {
    for (const [u, escondido, nome, visivel] of [[gui, 't-qe-rui', 'Rui Quemestava', 't-qe-saulo'], [magno, 't-qe-saulo', 'Saulo Quemestava', 't-qe-rui']] as const) {
      for (const html of [await renderizar('src/pages/nova.astro', u, '/nova'), await renderizar('src/pages/memorias/[id]/editar.astro', u, `/memorias/${memoria}/editar`, { id: memoria })]) {
        const { bloco, caixas, dados } = doSeletor(html);
        expect(bloco, u.pessoa).not.toBe('');
        expect(caixas, u.pessoa).not.toContain(escondido);
        expect(Object.keys(dados.nomes), u.pessoa).not.toContain(escondido);
        expect(Object.keys(dados.busca), u.pessoa).not.toContain(escondido);
        expect(Object.values(dados.proximos).flat(), u.pessoa).not.toContain(escondido);
        expect(bloco, u.pessoa).not.toContain(nome);
        // O outro ex, que não é dele, continua marcável como qualquer pessoa
        expect(caixas, u.pessoa).toContain(visivel);
      }
    }
    // A terceira pessoa vê os dois no seletor, como antes
    const daGiovanna = doSeletor(await renderizar('src/pages/nova.astro', giovanna, '/nova'));
    expect(daGiovanna.caixas).toEqual(expect.arrayContaining(['t-qe-rui', 't-qe-saulo']));
    expect(daGiovanna.dados.nomes['t-qe-rui']).toBe('Rui Quemestava');
  });

  it('o rascunho com o ex já marcado: o id não vai às famílias da página, e o resumo não diz que ficou sem quem estava (revisão do PR 292, pontos 1 e 4)', async () => {
    const r = await pedir(gui, { titulo: 'Rascunho só com o Rui', ano: 2016, tipo: 'causo', situacao: 'rascunho', pessoas: ['t-qe-rui'] });
    expect(r.status).toBe(201);
    const html = await renderizar('src/pages/nova.astro', gui, `/nova?id=${r.corpo.id as string}`);
    // Fora do seletor, o nome pode aparecer onde a regra deixa (como em “Quem está contando”, para quem não acessa)
    const { bloco } = doSeletor(html);
    expect(bloco).not.toContain('t-qe-rui');
    expect(bloco).not.toContain('Rui Quemestava');
    const familias = JSON.parse(html.match(/data-familias-pessoas[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? '{}') as Record<string, string[]>;
    expect(Object.keys(familias).length).toBeGreaterThan(0);
    expect(Object.keys(familias)).not.toContain('t-qe-rui');
    expect(html).toMatch(/data-pessoas-escondidas="1"/);
    const { oQueFicouSem } = await import('../src/lib/frase-da-memoria');
    const vazio = { titulo: 'x', lugar: '', pessoas: [], fotos: 0, relato: false, capitulos: [], soFamilias: null };
    expect(oQueFicouSem({ ...vazio, pessoasEscondidas: 1 }, { pessoas: 2 }).map((f) => f.parte)).not.toContain('pessoas');
    expect(oQueFicouSem(vazio, { pessoas: 2 }).map((f) => f.parte)).toContain('pessoas');
    // E a busca que não acha ninguém diz o que é verdade para todos: ninguém para marcar, sem afirmar que não está no acervo
    const cliente = await import('node:fs').then((fs) => fs.readFileSync('src/lib/cliente/quem-estava.ts', 'utf8'));
    expect(cliente).toContain("'Ninguém com esse nome para marcar.'");
    expect(cliente).not.toContain('no acervo.');
  });

  it('“?com=” não marca o ex de quem escolheu', async () => {
    const { bloco } = doSeletor(await renderizar('src/pages/nova.astro', gui, '/nova?com=t-qe-rui'));
    expect(bloco).not.toContain('t-qe-rui');
  });

  it('salvar a edição sem o ex no formulário mantém a marca que já estava na memória', async () => {
    const antes = integrantesDaMemoria(memoria);
    expect(antes).toEqual(['giovanna', 't-qe-rui', 't-qe-saulo']);
    // O Gui manda o que o formulário dele tem: sem o Rui, e tirando o Saulo, que ele vê e pode desmarcar
    expect((await pedir(gui, { id: memoria, titulo: 'Almoço com os dois exes', ano: 2015, tipo: 'causo', pessoas: ['giovanna'] })).status).toBe(200);
    expect(integrantesDaMemoria(memoria)).toEqual(['giovanna', 't-qe-rui']);
    // O Saulo, fora para o Magno, volta a ser marcado pelo Gui e continua quando o Magno salva
    expect((await pedir(gui, { id: memoria, titulo: 'Almoço com os dois exes', ano: 2015, tipo: 'causo', pessoas: ['giovanna', 't-qe-saulo'] })).status).toBe(200);
    // (o formulário do Magno tem o Rui, que ele vê, e não tem o Saulo)
    expect((await pedir(magno, { id: memoria, titulo: 'Almoço com os dois exes', ano: 2015, tipo: 'causo', pessoas: ['giovanna', 't-qe-rui'] })).status).toBe(200);
    expect(integrantesDaMemoria(memoria)).toEqual(['giovanna', 't-qe-rui', 't-qe-saulo']);
    // Para a terceira pessoa, desmarcar continua desmarcando
    expect((await pedir(giovanna, { id: memoria, titulo: 'Almoço com os dois exes', ano: 2015, tipo: 'causo', pessoas: ['giovanna', 't-qe-saulo'] })).status).toBe(200);
    expect(integrantesDaMemoria(memoria)).toEqual(['giovanna', 't-qe-saulo']);
  });

  it('a ficha aberta antes de a escolha do ex mudar é recusada com “abra de novo”, sem apagar a marca (revisão do PR 292, ponto 3)', async () => {
    expect((await pedir(giovanna, { id: memoria, titulo: 'Almoço com os dois exes', ano: 2015, tipo: 'causo', pessoas: ['giovanna', 't-qe-rui', 't-qe-saulo'] })).status).toBe(200);
    // O Gui abre a edição com o Rui discreto: o sinal vai no campo escondido, sem o id
    const html = await renderizar('src/pages/memorias/[id]/editar.astro', gui, `/memorias/${memoria}/editar`, { id: memoria });
    const sinal = html.match(/name="exesNaAbertura" value="([^"]*)"/)?.[1];
    expect(sinal).toMatch(/^[0-9a-f]{24}$/);
    expect(doSeletor(html).bloco).not.toContain('t-qe-rui');
    // Em outra aba, ele muda o Rui para “Presente”; a primeira ficha, salva depois, é recusada e nada muda
    sql(`DELETE FROM ex_para_mim WHERE dono_id = 'gui' AND pessoa_id = 't-qe-rui'`);
    try {
      const antes = integrantesDaMemoria(memoria);
      const r = await pedir(gui, { id: memoria, titulo: 'Almoço com os dois exes', ano: 2015, tipo: 'causo', pessoas: ['giovanna', 't-qe-saulo'], exesNaAbertura: sinal });
      expect(r.status).toBe(409);
      expect(r.corpo.erro).toBe('Você mudou como um ex aparece para você enquanto editava. Abra a página de novo para continuar.');
      expect(integrantesDaMemoria(memoria)).toEqual(antes);
      // A ficha aberta de novo traz o sinal sem ninguém e o Rui à vista; desmarcar agora desmarca
      const deNovo = await renderizar('src/pages/memorias/[id]/editar.astro', gui, `/memorias/${memoria}/editar`, { id: memoria });
      expect(deNovo).toContain('name="exesNaAbertura" value="nenhum"');
      expect(doSeletor(deNovo).caixas).toContain('t-qe-rui');
      expect((await pedir(gui, { id: memoria, titulo: 'Almoço com os dois exes', ano: 2015, tipo: 'causo', pessoas: ['giovanna', 't-qe-saulo'], exesNaAbertura: 'nenhum' })).status).toBe(200);
      expect(integrantesDaMemoria(memoria)).toEqual(['giovanna', 't-qe-saulo']);
      // O caminho inverso: aberta com o Rui à vista, e ele vira discreto antes de salvar
      expect((await pedir(giovanna, { id: memoria, titulo: 'Almoço com os dois exes', ano: 2015, tipo: 'causo', pessoas: ['giovanna', 't-qe-rui', 't-qe-saulo'] })).status).toBe(200);
    } finally {
      sql(`INSERT OR REPLACE INTO ex_para_mim (dono_id, pessoa_id, modo) VALUES ('gui', 't-qe-rui', 'discreto')`);
    }
    const r = await pedir(gui, { id: memoria, titulo: 'Almoço com os dois exes', ano: 2015, tipo: 'causo', pessoas: ['giovanna', 't-qe-saulo'], exesNaAbertura: 'nenhum' });
    expect(r.status).toBe(409);
    expect(integrantesDaMemoria(memoria)).toEqual(['giovanna', 't-qe-rui', 't-qe-saulo']);
    // Com o sinal de agora, salva e mantém a marca escondida
    expect((await pedir(gui, { id: memoria, titulo: 'Almoço com os dois exes', ano: 2015, tipo: 'causo', pessoas: ['giovanna', 't-qe-saulo'], exesNaAbertura: sinal })).status).toBe(200);
    expect(integrantesDaMemoria(memoria)).toEqual(['giovanna', 't-qe-rui', 't-qe-saulo']);
  });

  it('o rascunho também leva o sinal, e o capítulo não', async () => {
    expect(await renderizar('src/pages/nova.astro', gui, '/nova')).toMatch(/name="exesNaAbertura" value="[0-9a-f]{24}"/);
    expect(await renderizar('src/pages/nova.astro', giovanna, '/nova')).toContain('name="exesNaAbertura" value="nenhum"');
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('src/components/FichaDoCapitulo.astro', 'utf8')).not.toContain('sinalDosExes');
    for (const pagina of ['src/pages/nova.astro', 'src/pages/memorias/[id]/editar.astro']) {
      expect(readFileSync(pagina, 'utf8')).toContain("exesNaAbertura: dados.get('exesNaAbertura') === null ? undefined : String(dados.get('exesNaAbertura')),");
    }
  });

  it.each([['gui', 'Rui Quemestava', 't-qe-rui'], ['lucas-magno', 'Saulo Quemestava', 't-qe-saulo']])('cadastra o homônimo do ex para %s', async (eu, nome, ex) => {
    const pedido = { envio: 'cadastro-homonimo', titulo: 'Com um homônimo', ano: 2010, tipo: 'causo', pessoas: ['nova:0'], novasPessoas: [{ nome }] };
    const r = await pedir(usuarioDe(eu), pedido);
    expect(r.status).toBe(201);
    const [marcado] = integrantesDaMemoria(String(r.corpo.id));
    expect(marcado).not.toBe(ex);
    const repetido = await pedir(usuarioDe(eu), pedido);
    expect(repetido.corpo.pessoas).toEqual([marcado]);
    expect(linha('SELECT nome FROM integrantes WHERE id = ?', marcado)).toEqual({ nome });
  });

  it('na sugestão o fora sai das duas escolhas e o discreto já marcado fica', async () => {
    const sugerir = (u: Usuario, id: string) => renderizar('src/pages/memorias/[id]/sugerir.astro', u, '/memorias/' + id + '/sugerir', { id });
    const m = await pedir(giovanna, { titulo: 'Sem os exes', ano: 2010, tipo: 'causo', pessoas: ['giovanna'] });
    expect(await sugerir(gui, String(m.corpo.id))).not.toContain('value="t-qe-rui"');
    expect(await sugerir(magno, String(m.corpo.id))).not.toContain('value="t-qe-saulo"');
    expect(await sugerir(magno, memoria)).not.toContain('value="t-qe-saulo"');
    expect(await sugerir(gui, memoria)).toContain('value="t-qe-rui"');
  });

  it('em “Alguém não estava?”, o discreto aparece borrado com a tarja e continua marcável (Gui, 10/12)', async () => {
    const sugerir = (u: Usuario) => renderizar('src/pages/memorias/[id]/sugerir.astro', u, '/memorias/' + memoria + '/sugerir', { id: memoria });
    const opcao = (html: string, id: string) => html.match(new RegExp(`<label class="opcao"[^>]*>\\s*<input type="checkbox" name="saem" value="${id}"[\\s\\S]*?</label>`))?.[0] ?? '';
    const doGui = opcao(await sugerir(gui), 't-qe-rui');
    // Marcável, com o nome só no pedaço borrado (fora do leitor de tela), a tarja por cima e a frase do leitor
    expect(doGui).toContain('name="saem" value="t-qe-rui"');
    expect(doGui).toContain('opcao__discreto');
    expect(doGui).toMatch(/<span class="opcao__discreto" aria-hidden="true"[^>]*>\s*<span class="discreto__nome"[^>]*>Rui Quemestava<\/span>\s*<span class="discreto__tarja"[^>]*>assunto encerrado</);
    expect(doGui).toContain('Alguém que você deixou discreto');
    expect(doGui.replace(/<span class="discreto__nome"[\s\S]*?<\/span>/, '')).not.toContain('Rui Quemestava');
    // Para quem não escolheu (o Magno; a Giovanna criou a memória e corrige direto), o nome aparece como sempre
    const doMagno = opcao(await sugerir(magno), 't-qe-rui');
    expect(doMagno).toContain('Rui Quemestava');
    expect(doMagno).not.toContain('opcao__discreto');
    // E a sugestão de retirar o discreto passa pela rota
    const { POST } = await import('../src/pages/api/sugestoes');
    const dados = new FormData();
    for (const [k, v] of [['acao', 'sugerir-dados'], ['memoria', memoria], ['saem', 't-qe-rui']]) dados.append(k, v!);
    const request = new Request('http://localhost/api/sugestoes', { method: 'POST', headers: { Origin: 'http://localhost' }, body: dados });
    await POST({ request, locals: { usuario: gui, tipos } } as never);
    const s = linha<{ proposta: string }>("SELECT proposta FROM sugestoes WHERE memoria_id = ? AND de = 'gui' ORDER BY id DESC", memoria);
    expect(JSON.parse(s.proposta)).toEqual({ saem: ['t-qe-rui'] });
  });

  it('o filtro de pessoa no modo TV do Explorar respeita a preferência de quem abriu', async () => {
    const { ordemDoModoTv } = await import('../src/lib/servidor/tv');
    const parametros = new URLSearchParams({ ver: 'tv', pessoa: 't-qe-saulo' });
    expect((await ordemDoModoTv(magno, parametros, tipos)).filtros.pessoas).toEqual([]);
    expect((await ordemDoModoTv(giovanna, parametros, tipos)).filtros.pessoas).toEqual(['t-qe-saulo']);
  });

  it('o pacote e o capítulo respeitam a escolha individual sobre o ex', async () => {
    const { montarPacote } = await import('../src/lib/servidor/lista-leve');
    const pacote = await montarPacote(gui);
    expect(pacote.pessoas.some(p => p.id === 't-qe-rui')).toBe(false);
    expect(pacote.pessoas.some(p => p.nome === 'Alguém que você deixou discreto')).toBe(true);
    expect((await montarPacote(magno)).pessoas.some(p => p.id === 't-qe-saulo')).toBe(false);
    expect((await montarPacote(giovanna)).pessoas.find(p => p.id === 't-qe-rui')?.nome).toBe('Rui Quemestava');
    sql("INSERT OR IGNORE INTO capitulo_memorias (capitulo_id, memoria_id) VALUES ('natais', ?)", memoria);
    const pagina = (u: Usuario) => renderizar('src/pages/capitulos/[id]/index.astro', u, '/capitulos/natais', { id: 'natais' });
    expect(await pagina(magno)).not.toContain('Saulo Quemestava');
    const html = await pagina(gui);
    expect(html).not.toContain('href="/pessoas/t-qe-rui"');
    expect(html).toContain('Alguém que você deixou discreto');
  });

  it('a lista publicada continua como a regra diz: o discreto com a tarja, o fora fora', async () => {
    expect((await pedir(giovanna, { id: memoria, titulo: 'Almoço com os dois exes', ano: 2015, tipo: 'causo', pessoas: ['giovanna', 't-qe-rui', 't-qe-saulo'] })).status).toBe(200);
    const quemEstava = (html: string) => html.match(/id="quem-estava"[\s\S]*?<\/section>/)?.[0] ?? '';
    const doGui = quemEstava(await renderizar('src/pages/memorias/[id].astro', gui, `/memorias/${memoria}`, { id: memoria }));
    expect(doGui).toContain('discreto__nome');
    expect(doGui).not.toContain('href="/pessoas/t-qe-rui"');
    const doMagno = quemEstava(await renderizar('src/pages/memorias/[id].astro', magno, `/memorias/${memoria}`, { id: memoria }));
    expect(doMagno).not.toContain('Saulo Quemestava');
    expect(doMagno).toContain('Rui Quemestava');
  });
});
