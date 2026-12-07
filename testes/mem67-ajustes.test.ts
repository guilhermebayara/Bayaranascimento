// MEM-67, ajustes da QA de UX de 6/12/2026 (docs/ux/fluxos.md, fluxos 4 e 5), no HTML real das páginas, sobre o
// banco SQLite em memória com o acervo de exemplo:
// - T3: a página do capítulo mostra o recado que chega pelo endereço (?ok= e ?erro=);
// - D6: no capítulo reunido ainda vazio, "Escolher memórias" é o botão cheio e "Nova memória neste capítulo" fica
//   como ação leve; com memórias, volta a ser como antes;
// - T4: a busca da edição do capítulo acha também por quem estava e pelo lugar, sem levar o nome de quem a pessoa
//   não vê;
// - T5: o atalho da tela inicial nasce com o nome curto "Memórias".
// O rótulo depois de publicar um rascunho (A3) é conferido no navegador, em testes/formularios-navegador.test.ts.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { criarD1, temSqlite } from './apoio/d1';
import { paginaAstro } from './apoio/pagina-astro';
import { achaNaBusca, textoDaBusca } from '../src/lib/capitulos';
import { FONTES_DO_SITE } from '../src/lib/visual';

const env = vi.hoisted(() => ({ AMBIENTE: 'previa', DB: undefined as unknown, FOTOS: { list: async () => ({ objects: [], truncated: false }), delete: async () => {}, get: async () => null, head: async () => null } }));
vi.mock('cloudflare:workers', () => ({ env }));

describe('MEM-67: a busca da edição do capítulo', () => {
  it('acha pelo nome de quem estava e pelo lugar, sem acento nem maiúscula, e cada palavra pode vir de uma parte', () => {
    const linha = `Almoço de domingo 1998 ${textoDaBusca(['Isabel', 'Vó Bela', 'Elizete'], 'Belo Horizonte')}`;
    expect(achaNaBusca(linha, 'vo bela')).toBe(true);
    expect(achaNaBusca(linha, 'belo horizonte')).toBe(true);
    expect(achaNaBusca(linha, 'almoco elizete')).toBe(true);
    expect(achaNaBusca(linha, 'sabara')).toBe(false);
  });
  it('o nome de quem a pessoa não vê chega vazio e fica de fora', () => {
    expect(textoDaBusca([undefined, 'Elizete'], null)).toBe('Elizete');
    expect(textoDaBusca([], null)).toBe('');
  });
});

describe('MEM-67: o nome curto do atalho na tela inicial', () => {
  it('o manifesto diz “Memórias”, abre no navegador e aponta para os ícones da serifa em uso', () => {
    const manifesto = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as { short_name: string; display: string; icons: { src: string }[] };
    expect(manifesto.short_name).toBe('Memórias');
    expect(manifesto.display).toBe('browser');
    for (const icone of manifesto.icons) {
      expect(icone.src.startsWith(`/icones/${FONTES_DO_SITE.serifa}/`)).toBe(true);
      expect(() => readFileSync(`public${icone.src}`)).not.toThrow();
    }
  });
});

describe.skipIf(!(await temSqlite()))('MEM-67: o capítulo, no HTML real', async () => {
  const d1 = await criarD1();
  env.DB = d1;
  const { prepararBanco } = await import('../src/lib/servidor/banco');
  const repo = await import('../src/lib/servidor/repositorio');
  const gui = { pessoa: 'gui', nome: 'Gui', admin: true, nucleos: ['bayara-nascimento'] };
  const elizete = { pessoa: 'elizete', nome: 'Elizete', admin: false, nucleos: ['bayara-nascimento'] };
  beforeAll(async () => {
    await prepararBanco();
  });

  const renderizar = async (arquivo: string, id: string, usuario: typeof gui, busca = '') => {
    const pagina = await paginaAstro(arquivo, env);
    return pagina.render({ params: { id }, locals: { usuario, tipos: await repo.listarTipos() }, request: new Request(`http://localhost/capitulos/${id}${busca}`) }) as Promise<string>;
  };
  const doCapitulo = (id: string, usuario: typeof gui, busca = '') => renderizar('src/pages/capitulos/[id]/index.astro', id, usuario, busca);
  /** As ações do alto da página do capítulo, na ordem, com o que cada uma é (botão cheio ou ação de texto) */
  const acoes = (html: string) =>
    [...(html.match(/<p class="capitulo__acoes"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '').matchAll(/<a class="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map(([, classe, miolo]) => `${classe!.split(' ')[0]}: ${miolo!.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()}`);

  it('T3: “Capítulo criado.”, “Salvo.” e a recusa da rota aparecem no alto, na faixa de recados', async () => {
    const criado = await doCapitulo('natais', gui, `?ok=${encodeURIComponent('Capítulo criado. Agora é só colocar as memórias nele.')}`);
    expect(criado).toMatch(/<div class="miolo capitulo__recado" data-recados[^>]*>\s*<p class="recado"[^>]*role="status"[^>]*>\s*Capítulo criado\. Agora é só colocar as memórias nele\.\s*<\/p>/);
    expect(await doCapitulo('natais', gui, '?ok=Salvo.')).toMatch(/role="status"[^>]*>\s*Salvo\.\s*<\/p>/);
    expect(await doCapitulo('natais', elizete, `?erro=${encodeURIComponent('Só os administradores excluem capítulos.')}`)).toMatch(/recado--erro[^>]*role="alert"[^>]*>\s*Só os administradores excluem capítulos\.\s*<\/p>/);
    // Sem recado, a faixa existe vazia e escondida, para o formulário no lugar achá-la
    const sem = await doCapitulo('natais', gui);
    expect(sem).not.toContain('capitulo__recado');
    expect(sem).toMatch(/<p data-recados hidden/);
  });

  it('D6: no reunido vazio, “Escolher memórias” é o botão cheio e “Contar uma memória neste capítulo”, ação leve', async () => {
    d1.sqlite.exec('SAVEPOINT vazio');
    try {
      d1.sqlite.prepare("INSERT INTO capitulos (id, titulo, modo, criado_por) VALUES ('mem67-vazio', 'Viagens com a Vó Bela', 'reunido', 'elizete')").run();
      for (const usuario of [elizete, gui]) {
        const html = await doCapitulo('mem67-vazio', usuario);
        expect(acoes(html)).toEqual(['botao: Escolher memórias', 'acao: Contar uma memória neste capítulo']);
        expect(html).toContain('href="/capitulos/mem67-vazio/editar"');
        expect(html).toContain('Este capítulo ainda não tem memórias. Use “Escolher memórias”, no alto, para escolher.');
      }
    } finally {
      d1.sqlite.exec('ROLLBACK TO vazio; RELEASE vazio');
    }
  });

  it('D6: com memórias, volta a ser como antes: o botão cheio é o de contar', async () => {
    const html = await doCapitulo('natais', gui);
    expect(acoes(html).slice(0, 2)).toEqual(['botao: Contar uma memória neste capítulo', 'acao: Escolher memórias e editar']);
  });

  it('T4: cada memória da edição leva quem estava e o lugar, e nunca o nome de quem a pessoa não vê', async () => {
    d1.sqlite.exec('SAVEPOINT busca');
    try {
      // Uma pessoa que só existe num laço do coração privado do Gui: a Elizete não a vê
      d1.sqlite.prepare("INSERT INTO integrantes (id, nome, tipo) VALUES ('mem67-privada', 'Pessoa Privada', 'pessoa')").run();
      d1.sqlite.prepare("INSERT INTO lacos_coracao (dono_id, pessoa_id, nome, privado) VALUES ('gui', 'mem67-privada', 'Amiga', 1)").run();
      d1.sqlite.prepare("INSERT INTO memorias (id, titulo, ano, tipo, criada_por, situacao, lugar) VALUES ('mem67-viagem', 'Estrada de terra', 1987, 'outro', 'elizete', 'publicada', 'Serra do Cipó')").run();
      for (const pessoa of ['elizete', 'vo-bela', 'mem67-privada']) d1.sqlite.prepare("INSERT INTO memoria_integrantes (memoria_id, integrante_id) VALUES ('mem67-viagem', ?)").run(pessoa);
      const html = await renderizar('src/pages/capitulos/[id]/editar.astro', 'natais', elizete);
      const linha = html.match(/<label class="marcar" data-busca="([^"]*)"[^>]*>\s*<input[^>]*value="mem67-viagem"/);
      expect(linha).not.toBeNull();
      const busca = linha![1]!;
      expect(busca).toContain('Elizete');
      expect(busca).toContain('Vó Bela');
      expect(busca).toContain('Serra do Cipó');
      expect(busca).not.toContain('Privada');
      expect(html).toContain('placeholder="Título, ano, pessoa ou lugar"');
    } finally {
      d1.sqlite.exec('ROLLBACK TO busca; RELEASE busca');
    }
  });
});
