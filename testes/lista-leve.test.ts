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
