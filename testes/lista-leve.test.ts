// A lista leve do Explorar (sessão D2, 03/12/2026; docs/regras/explorar.md, "A lista leve").
//
// A página do Explorar manda ao celular as memórias que a pessoa vê, projetadas por paraOLeitor, para ele
// filtrar, ordenar e trocar a forma de ver sem pedir a página. Este teste monta o banco de verdade com o acervo
// de exemplo e os casos escondidos (testes/apoio/casos-escondidos.ts) de cada leitor e confere, leitor por
// leitor:
// - que a lista leve traz, memória por memória, o mesmo que a tela do Explorar mostrava antes dela (listarMemorias
//   com os rascunhos, contextoDoExplorar, listarIntegrantesQueVe, os capítulos e os temas que a pessoa vê);
// - que nada do que a pessoa não vê chega ao texto que vai na página, nem como conta;
// - que o texto da página só tem os campos da lista;
// - que o pacote guardado no cache é de uma pessoa só e deixa de valer a cada gravação no acervo.
import { describe, expect, it, vi } from 'vitest';
import { temSqlite, type D1DeTeste } from './apoio/d1';
import { acrescentarEscondido } from './apoio/casos-escondidos';

const comSqlite = await temSqlite();

const env = vi.hoisted(() => ({ AMBIENTE: 'previa' as string, DB: undefined as unknown, FOTOS: undefined as unknown, ACESSOS: '{}' as string }));
vi.mock('cloudflare:workers', () => ({ env }));
env.FOTOS = { list: async () => ({ objects: [], truncated: false }), delete: async () => undefined, put: async () => undefined, get: async () => null, head: async () => null };

/** Tudo o que os casos escondidos põem no banco e que nenhum leitor pode receber, nem como nome nem como id. */
const ESCONDIDOS = [
  'zz-restrita',
  'zz-rascunho',
  'zz-lixeira',
  'Escondida',
  'Texto escondido',
  'zz-pessoa',
  'Laço escondido',
  'zz-tema',
  'Tema escondido',
  'zz-cap',
  'Capítulo escondido',
  'Na lixeira',
  'Relato escondido',
  'Rascunho escondido',
  'Escondido',
  'zz-foto-do-relato',
  'zz-voz',
  'retratos/zz',
];

// O Lúcio fica de fora: os casos escondidos põem a memória restrita na família dele (ele é quem a vê)
const LEITORES = ['gui', 'giovanna', 'elizete', 'lucas-magno'];

describe.skipIf(!comSqlite)('a lista leve do Explorar', async () => {
  type Usuario = import('../src/lib/servidor/permissoes').Usuario;

  /**
   * Um banco novo, com o acervo de exemplo e o que `quem` não pode ver, e os módulos do site carregados de novo
   * para ele (a preparação do banco é uma por módulo).
   */
  async function bancoDe(quem: string) {
    vi.resetModules();
    const { criarD1 } = await import('./apoio/d1');
    const banco: D1DeTeste = await criarD1();
    env.DB = banco;
    const { prepararBanco } = await import('../src/lib/servidor/banco');
    await prepararBanco();
    acrescentarEscondido(banco.sqlite, quem);
    return {
      banco,
      repo: await import('../src/lib/servidor/repositorio'),
      contextoDoExplorar: (await import('../src/lib/servidor/explorar')).contextoDoExplorar,
      leve: await import('../src/lib/servidor/lista-leve'),
      memoriaDoCapitulo: (await import('../src/lib/capitulos')).memoriaDoCapitulo,
      montarTelaDoExplorar: (await import('../src/lib/explorar-tela')).montarTelaDoExplorar,
    };
  }
  const usuarioDe = (banco: D1DeTeste, pessoa: string): Usuario => {
    const i = banco.sqlite.prepare('SELECT nome, admin FROM integrantes WHERE id = ?').get(pessoa) as { nome: string; admin: number };
    const nucleos = (banco.sqlite.prepare(`SELECT nucleo_id FROM nucleo_membros WHERE integrante_id = ? AND papel = 'membro'`).all(pessoa) as { nucleo_id: string }[]).map((n) => n.nucleo_id);
    return { pessoa, nome: i.nome, admin: Boolean(i.admin), nucleos };
  };

  for (const quem of LEITORES) {
    it(`${quem}: a lista leve traz o mesmo que a tela mostrava, e nada do que não vê`, async () => {
      const { banco, repo, contextoDoExplorar, leve, memoriaDoCapitulo, montarTelaDoExplorar } = await bancoDe(quem);
      const usuario = usuarioDe(banco, quem);
      const tipos = await repo.listarTipos();

      // O que a tela do Explorar usava antes da lista leve
      const antes = await repo.listarMemorias(usuario, { comRascunhos: true });
      const contexto = await contextoDoExplorar(usuario, antes);
      const [pessoas, capitulos, temas] = await Promise.all([repo.listarIntegrantesQueVe(usuario), repo.listarCapitulos(usuario), repo.listarTemasVisiveis(usuario)]);
      const pessoaVista = new Set(pessoas.map((p) => p.id));
      const capituloVisto = new Set(capitulos.map((c) => c.id));
      const temaVisto = new Set(temas.map((t) => t.id));

      const pacote = await leve.montarPacote(usuario);
      // As mesmas memórias, na mesma ordem
      expect(pacote.memorias.map((m) => m.id)).toEqual(antes.map((m) => m.id));
      expect(pacote.memorias.length).toBeGreaterThan(20);
      for (const [n, m] of antes.entries()) {
        const l = pacote.memorias[n]!;
        const daMemoria = m.fotos.filter((f) => f.relatoId === null);
        const chave = daMemoria.find((f) => f.principal) ?? daMemoria[0];
        expect(l, m.id).toEqual({
          id: m.id,
          titulo: m.titulo,
          ano: m.ano,
          mes: m.mes,
          dia: m.dia,
          aproximada: m.aproximada,
          lugar: m.lugar,
          tipo: m.tipo,
          tipoOutro: m.tipoOutro,
          fotoChave: chave ? { chave: chave.chave, legenda: chave.legenda, copias: chave.copias } : null,
          // Os nomes da tela saíam de listarIntegrantesQueVe: quem não está lá não tinha nome nem chega agora
          integrantes: m.integrantes.filter((id) => pessoaVista.has(id)),
          capitulos: m.capitulos.filter((id) => capituloVisto.has(id)),
          temas: m.temas.filter((id) => temaVisto.has(id)),
          situacao: m.situacao,
          nucleos: m.nucleos,
          restrita: m.visibilidade === 'nucleos',
          exemplo: Boolean(m.exemplo),
          criadaEm: m.criadaEm,
          relatos: m.relatos,
          fotos: m.fotos.slice(0, 3).map((f) => ({ chave: f.chave, legenda: f.legenda, copias: f.copias })),
          quantasFotos: m.fotos.length,
          comAudio: contexto.comAudio.has(m.id),
          contei: Boolean(contexto.contaram.get(m.id)?.has(quem)),
          capitulosDaLinha: capitulos.filter((c) => memoriaDoCapitulo(m, c)).map((c) => c.id),
          capitulosDoFiltro: capitulos.filter((c) => contexto.doCapitulo(m.id, c.id)).map((c) => c.id),
        });
      }
      // Os nomes: as pessoas, os capítulos e os temas que a pessoa vê, e as famílias todas
      expect(pacote.pessoas.map((p) => p.id)).toEqual(pessoas.map((p) => p.id));
      expect(pacote.capitulos.map((c) => c.id)).toEqual(capitulos.map((c) => c.id));
      expect(pacote.temas.map((t) => t.id)).toEqual(temas.map((t) => t.id));

      // Nada do que ela não vê chega ao texto da página, com a busca ou sem ela
      // A busca acha só entre as memórias da lista: a palavra dos casos escondidos não traz nenhum deles
      const busca = await leve.buscaDoPacote(usuario, tipos, 'escondido', pacote);
      const naLista = new Set(pacote.memorias.map((m) => m.id));
      for (const a of busca.achados) expect(naLista.has(a.id), a.id).toBe(true);
      expect(busca.achados.filter((a) => a.id.startsWith('zz-'))).toEqual([]);
      const texto = leve.textoParaOCelular({ pacote, tipos, busca });
      for (const escondido of ESCONDIDOS) expect(texto, escondido).not.toContain(escondido);
      // Nem o relato que espera o sim de uma família, nem o rascunho de relato de outra pessoa: a conta de
      // relatos de cada memória é a dos relatos publicados que ela vê
      const relatosVistos = banco.sqlite.prepare(`SELECT COUNT(*) AS n FROM relatos WHERE situacao = 'publicada'`).get() as { n: number };
      expect(pacote.memorias.reduce((soma, m) => soma + m.relatos, 0)).toBeLessThan(relatosVistos.n);

      // A tela montada da lista leve, inteira, também não tem nada escondido
      const tela = montarTelaDoExplorar({ pacote, tipos, parametros: new URLSearchParams() })!;
      for (const escondido of ESCONDIDOS) expect(tela.html, escondido).not.toContain(escondido);
    });
  }

  it('o texto da página só tem os campos da lista leve', async () => {
    const { banco, repo, leve } = await bancoDe('gui');
    const usuario = usuarioDe(banco, 'gui');
    const tipos = await repo.listarTipos();
    const pacote = await leve.montarPacote(usuario);
    const dados = JSON.parse(leve.textoParaOCelular({ pacote, tipos, busca: await leve.buscaDoPacote(usuario, tipos, 'natal', pacote) })) as Record<string, unknown>;
    const chaves = (o: unknown) => Object.keys(o as object).sort();
    const todasAsChaves = (lista: unknown[]) => [...new Set(lista.flatMap(chaves))].sort();
    expect(chaves(dados)).toEqual(['busca', 'pacote', 'tipos']);
    const p = dados.pacote as Record<string, unknown[]>;
    expect(chaves(p)).toEqual(['capitulos', 'eu', 'memorias', 'nucleos', 'pessoas', 'temas']);
    expect(todasAsChaves(p.memorias!)).toEqual(
      ['ano', 'aproximada', 'capitulos', 'capitulosDaLinha', 'capitulosDoFiltro', 'comAudio', 'contei', 'criadaEm', 'dia', 'exemplo', 'fotoChave', 'fotos', 'id', 'integrantes', 'lugar', 'mes', 'nucleos', 'quantasFotos', 'relatos', 'restrita', 'situacao', 'temas', 'tipo', 'tipoOutro', 'titulo'].sort(),
    );
    const fotos = (p.memorias as { fotos: unknown[]; fotoChave: unknown }[]).flatMap((m) => [...m.fotos, ...(m.fotoChave ? [m.fotoChave] : [])]);
    expect(todasAsChaves(fotos)).toEqual(['chave', 'copias', 'legenda']);
    expect(Math.max(...(p.memorias as { fotos: unknown[] }[]).map((m) => m.fotos.length))).toBeLessThanOrEqual(3);
    // As pessoas sem o que mais o integrante tem (nascimento, retrato, laços): só o nome e o que é para quem olha
    for (const chave of todasAsChaves(p.pessoas!)) expect(['apelido', 'id', 'nome', 'parentesco']).toContain(chave);
    // Os capítulos sem de quem é cada um (as pessoas e as famílias) nem quem criou
    expect(todasAsChaves(p.capitulos!)).toEqual(['deTodos', 'dentroDe', 'fim', 'id', 'inicio', 'modo', 'titulo']);
    expect(todasAsChaves(p.temas!)).toEqual(['id', 'nome']);
    expect(todasAsChaves(p.nucleos!)).toEqual(['id', 'nome', 'sobrenomes']);
    expect(todasAsChaves(dados.tipos as unknown[])).toEqual(['cor', 'corDaPaleta', 'icone', 'id', 'rotulo']);
    const busca = dados.busca as { q: string; achados: Record<string, unknown>[] };
    expect(chaves(busca)).toEqual(['achados', 'q']);
    expect(todasAsChaves(busca.achados)).toEqual(['id', 'motivos']);
    // Um "<" no meio de um título não fecha o <script> da página
    expect(leve.textoParaOCelular({ pacote: { ...pacote, memorias: [{ ...pacote.memorias[0]!, titulo: '</script><b>' }] }, tipos })).not.toContain('</script>');
  });

  it('o Explorar conserva q e desenha só as memórias que a busca encontrou para quem olha', async () => {
    const { banco, repo, leve, montarTelaDoExplorar } = await bancoDe('giovanna');
    const usuario = usuarioDe(banco, 'giovanna');
    const tipos = await repo.listarTipos();
    const pacote = await leve.montarPacote(usuario);
    const q = 'apartamento novo';
    const busca = await leve.buscaDoPacote(usuario, tipos, q, pacote);
    const parametros = new URLSearchParams({ q });
    const tela = montarTelaDoExplorar({ pacote, tipos, parametros, busca });
    expect(tela?.html).toContain('href="/memorias/2024-ceia-so-nossa"');
    expect(tela?.html).not.toContain('href="/memorias/1992-chegada-do-gui"');
  });

  it('a tela desenhada em partes é a mesma desenhada de uma vez', async () => {
    const { banco, repo, leve, montarTelaDoExplorar } = await bancoDe('gui');
    const usuario = usuarioDe(banco, 'gui');
    const tipos = await repo.listarTipos();
    const pacote = await leve.montarPacote(usuario);
    for (const endereco of ['', 'ver=lista', 'ver=mural', 'ordem=antigas', 'ordem=contadas', 'ordem=entraram', 'ordem=contadas&ver=lista', 'nucleo=bracarense', 'de=1990&ate=1999', 'ver=mural&ordem=entraram']) {
      const parametros = new URLSearchParams(endereco);
      const inteira = montarTelaDoExplorar({ pacote, tipos, parametros })!;
      const emPartes = montarTelaDoExplorar({ pacote, tipos, parametros, primeira: 3 })!;
      expect(emPartes.fim, endereco).toBe(false);
      let html = emPartes.html;
      while (!emPartes.fim) {
        const parte = emPartes.seguir();
        // Na linha, o fecho vai depois do trilho: o celular o tira da parte e põe no fim (explorar-leve.ts)
        const fecho = /<footer class="linha__fecho[\s\S]*$/.exec(parte.html)?.[0] ?? '';
        const semFecho = fecho ? parte.html.slice(0, -fecho.length) : parte.html;
        html = juntar(html, semFecho, fecho, parte.onde);
      }
      expect(emPartes.desenhadas, endereco).toBe(inteira.desenhadas);
      const [a, b] = [semPartes(html), semPartes(inteira.html)];
      let i = 0;
      while (i < a.length && a[i] === b[i]) i++;
      expect(a.slice(Math.max(0, i - 200), i + 300), endereco).toBe(b.slice(Math.max(0, i - 200), i + 300));
    }
    // O fim de cada parte é sempre o fim de um ano: o ano não se corta
    const linha = montarTelaDoExplorar({ pacote, tipos, parametros: new URLSearchParams(), primeira: 1 })!;
    const anoDaUltima = linha.anos[linha.desenhadas - 1];
    expect(linha.anos[linha.desenhadas]).not.toBe(anoDaUltima);
  });

  it.each(LEITORES)('%s: o mural inteiro e o sorteio preservam as fotos autorizadas de cada memória', async quem => {
    const { banco, repo, leve, montarTelaDoExplorar } = await bancoDe(quem);
    const { SEM_FILTRO } = await import('../src/lib/explorar');
    const u = usuarioDe(banco, quem);
    const tipos = await repo.listarTipos();
    const d = banco.sqlite;
    d.exec(`
      INSERT INTO memorias (id,titulo,ano,tipo,visibilidade,situacao,criada_por) VALUES
        ('mural-legado','Foto de rascunho',2000,'outro','todos','publicada','gui'),
        ('mural-espera','Relato em espera',2000,'outro','todos','publicada','gui'),
        ('mural-fotos','Álbum do mural',2000,'outro','todos','publicada','gui');
      INSERT INTO relatos (memoria_id,por,registrado_por,texto,situacao,so_para_nucleos) VALUES
        ('mural-legado','elizete','elizete','Rascunho','rascunho',NULL),
        ('mural-espera','giovanna','gui','Espera','publicada','[]');
      INSERT INTO fotos (memoria_id,relato_id,chave,enviada_por)
        SELECT memoria_id,id,memoria_id||'.jpg',registrado_por FROM relatos WHERE memoria_id IN ('mural-legado','mural-espera');
    `);
    for (let i = 1; i <= 5; i++) {
      d.prepare("INSERT INTO fotos (memoria_id,chave,ordem,enviada_por) VALUES ('mural-fotos',?,?,'gui')").run(`album-${i}.jpg`, i);
    }

    // Regra anterior do mural e do sorteio com o filtro "com foto", sem outros filtros.
    const leituraAnterior = async () => (await repo.listarMemorias(u)).map(m => ({
      id: m.id, fotos: m.fotos.map(({ chave, legenda, copias }) => ({ chave, legenda, copias })),
    }));
    const antes = await leituraAnterior();
    const esperadas = antes.map(m => m.id === 'mural-legado' ? { ...m, fotos: [] } : m);
    await comCacheFalso(async guardados => {
      const leveAntes = await leve.pacoteDoExplorar(u, ORIGEM);
      const mural = await leve.pacoteDoExplorar(u, ORIGEM, true);
      expect(guardados.size).toBe(2);
      expect(mural.memorias.filter(m => m.situacao === 'publicada').map(({id, fotos}) => ({id, fotos}))).toEqual(esperadas);
      expect(mural.memorias.find(m => m.id === 'mural-espera')!.quantasFotos).toBe(quem === 'gui' ? 1 : 0);
      expect(mural.memorias.find(m => m.id === 'mural-fotos')!.fotos).toHaveLength(5);
      expect(leve.textoParaOCelular({ pacote: mural, tipos })).toBe(leve.textoParaOCelular({ pacote: leveAntes, tipos }));
      const parametros = new URLSearchParams('ver=mural&fotos=todas');
      const html = montarTelaDoExplorar({ pacote: mural, tipos, parametros, todasAsFotos: true })!.html;
      expect(html).not.toContain('mural-legado.jpg');
      expect(html).toContain('album-5.jpg');
      const sorteio = await repo.escolherMemoriaAoAcaso(u, { ...SEM_FILTRO, comFoto: true }, [], { id: null, outra: false, anterior: null });
      expect(sorteio.candidatas.sort()).toEqual(esperadas.filter(m => m.fotos.length).map(m => m.id).sort());

      d.exec("UPDATE fotos SET legenda='Quinta foto' WHERE chave='album-5.jpg'");
      const atualizado = await leve.pacoteDoExplorar(u, ORIGEM, true);
      expect(atualizado.memorias.find(m => m.id === 'mural-fotos')!.fotos[4]!.legenda).toBe('Quinta foto');
    });
  });

  // Revisão MEM-47, "Fora da lista": abrir ou recarregar o mural com todas as fotos, com o script ligado
  it('com o cookie, o mural com todas as fotos vem inteiro do servidor, igual à troca', async () => {
    const { banco, repo, leve, montarTelaDoExplorar } = await bancoDe('gui');
    const { regiaoEmPartes, PRIMEIRA_PARTE } = await import('../src/lib/explorar-tela');
    const usuario = usuarioDe(banco, 'gui');
    const tipos = await repo.listarTipos();
    const pacote = await leve.montarPacote(usuario, true);
    const parametros = new URLSearchParams('ver=mural&fotos=todas');
    const desenhar = (troca: boolean) => {
      const emPartes = regiaoEmPartes({ cookie: '1', troca, todasAsFotos: true });
      return montarTelaDoExplorar({ pacote, tipos, parametros, primeira: emPartes ? PRIMEIRA_PARTE : undefined, todasAsFotos: true })!;
    };
    const aoAbrir = desenhar(false);
    const naTroca = desenhar(true);
    expect(pacote.memorias.length).toBeGreaterThan(PRIMEIRA_PARTE);
    expect(aoAbrir.html).not.toContain('data-em-partes');
    expect(aoAbrir.fim).toBe(true);
    expect(aoAbrir.desenhadas).toBe(naTroca.desenhadas);
    expect(aoAbrir.html).toBe(naTroca.html);
    // As outras formas, com o cookie, continuam em partes; a troca e quem não tem o script recebem tudo
    expect(regiaoEmPartes({ cookie: '1', troca: false, todasAsFotos: false })).toBe(true);
    expect(regiaoEmPartes({ cookie: '1', troca: true, todasAsFotos: false })).toBe(false);
    expect(regiaoEmPartes({ cookie: undefined, troca: false, todasAsFotos: false })).toBe(false);
    // E a página decide por regiaoEmPartes, com as fotos todas
    const pagina = Object.values(import.meta.glob<string>('../src/pages/explorar.astro', { query: '?raw', import: 'default', eager: true }))[0]!;
    expect(pagina).toMatch(/const emPartes = regiaoEmPartes\(\{[^}]*todasAsFotos \}\);/);
  });

  it('a linha sem nenhuma memória nos filtros mostra o vazio, com “Limpar filtros”, em cada forma de ver', async () => {
    const { banco, repo, leve, montarTelaDoExplorar } = await bancoDe('gui');
    const usuario = usuarioDe(banco, 'gui');
    const tipos = await repo.listarTipos();
    const pacote = await leve.montarPacote(usuario);
    for (const endereco of ['de=2030', 'de=2030&ver=lista', 'de=2030&ver=mural']) {
      const tela = montarTelaDoExplorar({ pacote, tipos, parametros: new URLSearchParams(endereco) })!;
      expect(tela.html, endereco).toContain('Nenhuma memória passa nesses filtros.');
      expect(tela.html, endereco).toContain('>Limpar filtros</a>');
      expect(tela.fim, endereco).toBe(true);
    }
    const linha = montarTelaDoExplorar({ pacote, tipos, parametros: new URLSearchParams('de=2030') })!;
    expect(linha.html).toContain('data-sem-memorias');
  });

  it('o pacote guardado no cache é de uma pessoa só e deixa de valer a cada gravação no acervo', async () => {
    const { banco, leve } = await bancoDe('gui');
    const guardados = new Map<string, string>();
    const cache = {
      match: async (pedido: Request) => (guardados.has(pedido.url) ? new Response(guardados.get(pedido.url)) : undefined),
      put: async (pedido: Request, resposta: Response) => void guardados.set(pedido.url, await resposta.text()),
    };
    const global = globalThis as { caches?: unknown };
    const antes = global.caches;
    global.caches = { default: cache };
    try {
      const gui = usuarioDe(banco, 'gui');
      const lucio = usuarioDe(banco, 'lucio');
      const doGui = await leve.pacoteDoExplorar(gui, 'https://homologa.memorias.bayara.com.br');
      expect(guardados.size).toBe(1);
      const [chave] = [...guardados.keys()];
      // A chave: o endereço do site, a versão do código, um resumo da pessoa (sem o nome dela) e a marca do acervo
      expect(chave).toMatch(/^https:\/\/homologa\.memorias\.bayara\.com\.br\/__lista-leve\/[^/]+\/[0-9a-f]{64}\/\d+$/);
      expect(chave).not.toContain('gui');
      // A mesma pessoa, sem gravação no meio: vem do cache, igual
      expect(await leve.pacoteDoExplorar(gui, 'https://homologa.memorias.bayara.com.br')).toEqual(doGui);
      expect(guardados.size).toBe(1);
      // Outra pessoa: outra chave, o pacote dela
      const doLucio = await leve.pacoteDoExplorar(lucio, 'https://homologa.memorias.bayara.com.br');
      expect(guardados.size).toBe(2);
      expect(doLucio.eu).toBe('lucio');
      expect(doLucio.memorias.map((m) => m.id)).toContain('zz-restrita');
      expect(doGui.memorias.map((m) => m.id)).not.toContain('zz-restrita');
      // Outro site (uma prévia): outra chave
      await leve.pacoteDoExplorar(gui, 'https://tst-x.memorias.bayara.com.br');
      expect(guardados.size).toBe(3);
      // Uma gravação no acervo sobe a marca: o pacote é montado de novo, com a mudança
      banco.sqlite.prepare(`UPDATE memorias SET titulo = 'Título novo' WHERE id = ?`).run(doGui.memorias[0]!.id);
      const depois = await leve.pacoteDoExplorar(gui, 'https://homologa.memorias.bayara.com.br');
      expect(depois.memorias[0]!.titulo).toBe('Título novo');
      expect(guardados.size).toBe(4);
      // Quem vê o quê também: a Elizete passa a ser da família do Lúcio, e o pacote dela muda na hora
      const elizete = usuarioDe(banco, 'elizete');
      const antesDaFamilia = await leve.pacoteDoExplorar(elizete, 'https://homologa.memorias.bayara.com.br');
      const familiaDoLucio = (banco.sqlite.prepare(`SELECT nucleo_id FROM memoria_nucleos WHERE memoria_id = 'zz-restrita'`).get() as { nucleo_id: string }).nucleo_id;
      if (!elizete.nucleos.includes(familiaDoLucio)) {
        expect(antesDaFamilia.memorias.map((m) => m.id)).not.toContain('zz-restrita');
        banco.sqlite.prepare(`INSERT INTO nucleo_membros (nucleo_id, integrante_id, papel) VALUES (?, 'elizete', 'membro')`).run(familiaDoLucio);
        const depoisDaFamilia = await leve.pacoteDoExplorar(usuarioDe(banco, 'elizete'), 'https://homologa.memorias.bayara.com.br');
        expect(depoisDaFamilia.memorias.map((m) => m.id)).toContain('zz-restrita');
      }
    } finally {
      global.caches = antes;
    }
  });

  // Achado A da revisão MEM-47: o pacote guardado nunca é mais velho que a marca da chave dele
  it('os cartões do Início guardados equivalem à leitura anterior, por pessoa, visita, dia e carta', async () => {
    const { banco, repo } = await bancoDe('gui');
    banco.sqlite.prepare("UPDATE relatos SET so_para_nucleos = '[]' WHERE por = 'zz-pessoa'").run();
    const { cartoesDoInicio } = await import('../src/lib/servidor/inicio-guardado');
    await comCacheFalso(async guardados => {
      for (const quem of LEITORES) {
        const usuario = usuarioDe(banco, quem);
        for (const dia of [24, 25]) for (const desde of [null, '2026-12-01 10:00:00']) for (const soCarta of [true, false]) {
          const hoje = { ano: 2026, mes: 12, dia };
          const antes = await repo.memoriasDoInicio(usuario, desde, hoje, { soCarta });
          const ler = () => cartoesDoInicio(usuario, 'https://teste.invalid', desde, hoje, soCarta);
          const n = guardados.size;
          expect(await ler()).toEqual(antes);
          expect(await ler()).toEqual(antes);
          expect(guardados.size).toBe(n + 1);
        }
      }
      const u = usuarioDe(banco, 'gui');
      const hoje = { ano: 2026, mes: 12, dia: 25 };
      const antes = await cartoesDoInicio(u, 'https://teste.invalid', null, hoje, false);
      const foto = antes.fotos[0]!;
      banco.sqlite.prepare("UPDATE memorias SET excluida_em = '2026-12-24' WHERE id = ?").run(foto.id);
      const depois = await cartoesDoInicio(u, 'https://teste.invalid', null, hoje, false);
      expect(depois.fotos.map(m => m.id)).not.toContain(foto.id);
      expect(depois).toEqual(await repo.memoriasDoInicio(u, null, hoje));
    });
  });

  it('fechar um laço durante o aquecimento muda a própria resposta e impede guardar o resultado', async () => {
    const { banco, repo, leve } = await bancoDe('lucas-magno');
    const fecharOLaco = pessoaDeUmLaco(banco);
    const { abrirLeiturasPorMarca } = await import('../src/lib/servidor/guardado-por-marca');
    const { noPedido, definirPessoaDoPedido, guardarApelidosDoPedido } = await import('../src/lib/servidor/ambiente');
    const u = usuarioDe(banco, 'lucas-magno');
    await comCacheFalso(async guardados => {
      await noPedido(new Request('https://teste.invalid/explorar'), async () => {
        definirPessoaDoPedido(u.pessoa);
        await abrirLeiturasPorMarca('pacote');
        await repo.aquecerOPedido(u.pessoa, 'pagina', { apelidos: true });
        guardarApelidosDoPedido(await repo.listarMeusApelidos(u.pessoa));
        fecharOLaco();
        banco.sqlite.prepare('INSERT OR REPLACE INTO apelidos_meus (dono_id, pessoa_id, apelido) VALUES (?, ?, ?)').run(u.pessoa, 'gui', 'Apelido atualizado');
        const pacote = await leve.pacoteDoExplorar(u, 'https://teste.invalid');
        expect(pacote.pessoas.map(p => p.id)).not.toContain('zz-laco');
        expect(pacote.pessoas.find(p => p.id === 'gui')?.apelido).toBe('Apelido atualizado');
        expect(guardados.size).toBe(0);
      });
    });
  });

  /** Um cache do data center de mentira, em memória, enquanto `fazer` roda. */
  async function comCacheFalso(fazer: (guardados: Map<string, string>) => Promise<void>) {
    const guardados = new Map<string, string>();
    const cache = {
      match: async (pedido: Request) => (guardados.has(pedido.url) ? new Response(guardados.get(pedido.url)) : undefined),
      put: async (pedido: Request, resposta: Response) => void guardados.set(pedido.url, await resposta.text()),
    };
    const global = globalThis as { caches?: unknown };
    const antes = global.caches;
    global.caches = { default: cache };
    try {
      await fazer(guardados);
    } finally {
      global.caches = antes;
    }
  }
  const ORIGEM = 'https://homologa.memorias.bayara.com.br';

  /** O Explorar como o site pede: um pedido, a pessoa dele, o aquecimento do começo e o pacote. `noMeio` roda entre o aquecimento e o pacote. */
  async function abrirOExplorar(quem: string, usuario: Usuario, noMeio: () => void = () => undefined) {
    const { noPedido, definirPessoaDoPedido } = await import('../src/lib/servidor/ambiente');
    const repo = await import('../src/lib/servidor/repositorio');
    const leve = await import('../src/lib/servidor/lista-leve');
    return noPedido(new Request(`${ORIGEM}/explorar`), async () => {
      definirPessoaDoPedido(quem);
      await repo.aquecerOPedido(quem, 'pagina', { apelidos: true });
      noMeio();
      return leve.pacoteDoExplorar(usuario, ORIGEM);
    });
  }

  /** Uma pessoa que só existe num laço do coração aberto do Gui: quem não é o Gui a vê enquanto o laço é aberto. */
  function pessoaDeUmLaco(banco: D1DeTeste) {
    banco.sqlite.prepare(`INSERT INTO integrantes (id, nome, tipo, tratamento) VALUES ('zz-laco', 'Pessoa do Laço', 'pessoa', 'ela')`).run();
    banco.sqlite.prepare(`INSERT INTO lacos_coracao (dono_id, pessoa_id, nome, papel, proximidade, privado) VALUES ('gui', 'zz-laco', 'Pessoa do Laço', 'primo', 1, 0)`).run();
    return () => banco.sqlite.prepare(`UPDATE lacos_coracao SET privado = 1 WHERE pessoa_id = 'zz-laco'`).run();
  }

  it('uma gravação entre o aquecimento do pedido e a marca não deixa o pacote antigo sob a marca nova', async () => {
    const { banco } = await bancoDe('lucas-magno');
    const fecharOLaco = pessoaDeUmLaco(banco);
    const lucas = usuarioDe(banco, 'lucas-magno');
    const marca = () => (banco.sqlite.prepare('SELECT valor - fora_do_pacote AS valor FROM marca_da_copia WHERE id = 1').get() as { valor: number }).valor;
    await comCacheFalso(async (guardados) => {
      // Antes: o Lucas vê a pessoa do laço aberto
      expect((await abrirOExplorar('lucas-magno', lucas)).pessoas.map((p) => p.id)).toContain('zz-laco');
      // O Gui fecha o laço enquanto o pedido do Lucas está entre o aquecimento (que já leu os laços) e a marca
      const pacote = await abrirOExplorar('lucas-magno', lucas, fecharOLaco);
      expect(pacote.pessoas.map((p) => p.id)).not.toContain('zz-laco');
      // O que ficou guardado sob a marca nova já é sem a pessoa
      const sobAMarcaNova = [...guardados].filter(([chave]) => chave.endsWith(`/${marca()}`));
      expect(sobAMarcaNova).toHaveLength(1);
      expect(sobAMarcaNova[0]![1]).not.toContain('zz-laco');
      // E o pedido seguinte, que acha o guardado, também
      expect((await abrirOExplorar('lucas-magno', lucas)).pessoas.map((p) => p.id)).not.toContain('zz-laco');
    });
  });

  it('com o cache já cheio e a mesma chave, o que a pessoa deixa de ver some no primeiro pedido seguinte', async () => {
    const { banco } = await bancoDe('lucas-magno');
    const fecharOLaco = pessoaDeUmLaco(banco);
    const lucas = usuarioDe(banco, 'lucas-magno');
    // Uma memória aberta a todos, que vai ficar só da família Bayara Nascimento (o Lucas não é dela)
    const aberta = (banco.sqlite.prepare(`SELECT id FROM memorias WHERE situacao = 'publicada' AND visibilidade = 'todos' AND excluida_em IS NULL AND id NOT LIKE 'zz-%' ORDER BY id LIMIT 1`).get() as { id: string }).id;
    expect(lucas.nucleos).not.toContain('bayara-nascimento');
    await comCacheFalso(async (guardados) => {
      const antes = await abrirOExplorar('lucas-magno', lucas);
      expect(antes.memorias.map((m) => m.id)).toContain(aberta);
      expect(antes.pessoas.map((p) => p.id)).toContain('zz-laco');
      // O cache cheio: o mesmo pedido acha o guardado
      expect(await abrirOExplorar('lucas-magno', lucas)).toEqual(antes);
      const chaves = guardados.size;
      // Restringir a memória: a mesma pessoa, as mesmas famílias e o mesmo papel (a mesma chave, fora a marca)
      banco.sqlite.prepare(`UPDATE memorias SET visibilidade = 'nucleos' WHERE id = ?`).run(aberta);
      banco.sqlite.prepare(`DELETE FROM memoria_nucleos WHERE memoria_id = ?`).run(aberta);
      banco.sqlite.prepare(`INSERT INTO memoria_nucleos (memoria_id, nucleo_id) VALUES (?, 'bayara-nascimento')`).run(aberta);
      const depoisDaMemoria = await abrirOExplorar('lucas-magno', usuarioDe(banco, 'lucas-magno'));
      expect(depoisDaMemoria.memorias.map((m) => m.id)).not.toContain(aberta);
      expect(guardados.size).toBe(chaves + 1);
      // Fechar o laço
      fecharOLaco();
      const depoisDoLaco = await abrirOExplorar('lucas-magno', usuarioDe(banco, 'lucas-magno'));
      expect(depoisDoLaco.pessoas.map((p) => p.id)).not.toContain('zz-laco');
      expect(guardados.size).toBe(chaves + 2);
    });
  });
});

/**
 * Junta uma parte ao html desenhado, como o celular (src/lib/cliente/explorar-leve.ts): os anos no fim do trilho
 * (linha), do mural ou da lista; os itens, fora da ordem do tempo, no fim do bloco corrido; e o fecho da linha logo
 * depois do trilho.
 */
function juntar(html: string, parte: string, fecho: string, onde: 'anos' | 'itens'): string {
  const abertura =
    onde === 'itens'
      ? html.includes('data-trilho')
        ? '<div class="ano__itens"'
        : '<ul class="lista__linhas"'
      : html.includes('data-trilho')
        ? '<div class="linha__trilho"'
        : html.includes('data-mural')
          ? '<ul class="mural'
          : '<div class="lista ';
  const fimDoPai = posicaoDoFimDo(html, abertura, onde === 'itens');
  const com = html.slice(0, fimDoPai) + parte + html.slice(fimDoPai);
  if (!fecho) return com;
  const depoisDoTrilho = posicaoDoFimDo(com, '<div class="linha__trilho"') + '</div>'.length;
  return com.slice(0, depoisDoTrilho) + fecho + com.slice(depoisDoTrilho);
}

/** Onde fecha o elemento que abre em `abertura` (o primeiro, ou o último): o índice do "</tag>" que o fecha. */
function posicaoDoFimDo(html: string, abertura: string, ultimo = false): number {
  const inicio = ultimo ? html.lastIndexOf(abertura) : html.indexOf(abertura);
  const tag = /^<(\w+)/.exec(abertura)![1]!;
  const re = new RegExp(`<${tag}\\b|</${tag}>`, 'g');
  re.lastIndex = inicio;
  let nivel = 0;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    nivel += m[0].startsWith('</') ? -1 : 1;
    if (nivel === 0) return m.index;
  }
  throw new Error(`sem o fim de ${abertura}`);
}

/** O html sem a marca de "em partes" (a região inteira não a tem). */
const semPartes = (html: string) => html.replace(' data-em-partes', '');

// Achado B da revisão MEM-47: o capítulo de cima, quando a pessoa não o vê, não chega no `dentroDe` do de dentro
describe.skipIf(!comSqlite)('o capítulo dentro de um restrito, na lista leve', () => {
  it('o Lucas Magno recebe o capítulo menor sem o id do maior, restrito à família Bayara Nascimento', async () => {
    vi.resetModules();
    const { criarD1 } = await import('./apoio/d1');
    const banco: D1DeTeste = await criarD1();
    env.DB = banco;
    await (await import('../src/lib/servidor/banco')).prepararBanco();
    const sql = (texto: string, ...valores: (string | null)[]) => banco.sqlite.prepare(texto).run(...valores);
    // Dois capítulos reunidos abertos, o menor dentro do maior; só o maior restrito à família Bayara Nascimento
    sql(`INSERT INTO capitulos (id, titulo, modo, pai_id, visibilidade, criado_por) VALUES ('zz-maior', 'Capítulo escondido', 'reunido', NULL, 'nucleos', 'gui')`);
    sql(`INSERT INTO capitulo_nucleos (capitulo_id, nucleo_id) VALUES ('zz-maior', 'bayara-nascimento')`);
    sql(`INSERT INTO capitulos (id, titulo, modo, pai_id, visibilidade, criado_por) VALUES ('zz-menor', 'Capítulo de dentro', 'reunido', 'zz-maior', 'todos', 'gui')`);
    const memoria = (banco.sqlite.prepare(`SELECT id FROM memorias WHERE situacao = 'publicada' AND visibilidade = 'todos' AND excluida_em IS NULL ORDER BY id LIMIT 1`).get() as { id: string }).id;
    sql(`INSERT INTO capitulo_memorias (capitulo_id, memoria_id) VALUES ('zz-menor', ?)`, memoria);
    const leve = await import('../src/lib/servidor/lista-leve');
    const usuario = (pessoa: string) => {
      const i = banco.sqlite.prepare('SELECT nome, admin FROM integrantes WHERE id = ?').get(pessoa) as { nome: string; admin: number };
      const nucleos = (banco.sqlite.prepare(`SELECT nucleo_id FROM nucleo_membros WHERE integrante_id = ? AND papel = 'membro'`).all(pessoa) as { nucleo_id: string }[]).map((n) => n.nucleo_id);
      return { pessoa, nome: i.nome, admin: Boolean(i.admin), nucleos };
    };
    const lucas = usuario('lucas-magno');
    expect(lucas.nucleos).not.toContain('bayara-nascimento');
    const doLucas = await leve.montarPacote(lucas);
    expect(doLucas.capitulos.map((c) => c.id)).not.toContain('zz-maior');
    expect(doLucas.capitulos.find((c) => c.id === 'zz-menor')?.dentroDe).toBeNull();
    expect(JSON.stringify(doLucas)).not.toContain('zz-maior');
    // A memória continua no capítulo menor, como na página do capítulo
    expect(doLucas.memorias.find((m) => m.id === memoria)?.capitulos).toContain('zz-menor');
    // Quem vê o maior recebe o vínculo
    const doGui = await leve.montarPacote(usuario('gui'));
    expect(doGui.capitulos.find((c) => c.id === 'zz-menor')?.dentroDe).toBe('zz-maior');
  });
});

// Achado A da revisão MEM-47: o cache do data center, por pessoa e pela marca, passa só por guardadoPorMarca
// (src/lib/servidor/guardado-por-marca.ts), que lê a marca antes da montagem e faz a montagem ler o banco de
// novo. Um cache novo por pessoa (o do Início, na MEM-48) usa a mesma peça, sem repetir o defeito.
describe('o cache do data center', () => {
  const fontes = import.meta.glob<string>('../src/**/*.{astro,ts}', { query: '?raw', import: 'default', eager: true });
  it('só guardado-por-marca.ts usa o cache do data center', () => {
    const usam = Object.entries(fontes)
      .filter(([, texto]) => /\bcaches\b/.test(texto.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')))
      .map(([arquivo]) => arquivo.replace('../', ''));
    expect(usam).toEqual(['src/lib/servidor/guardado-por-marca.ts']);
  });
});
