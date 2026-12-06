// Quem não administra cadastra um parente (MEM-68, decisão D2 do Gui, 6/12/2026), a linha "Acessos" de Cuidar do
// acervo na página real (D1) e o recado no lugar onde a página para (T2). Com as rotas e as páginas de verdade,
// sobre o banco SQLite em memória (testes/apoio/d1.ts) com o acervo de exemplo.
// - D2, no servidor: quem cadastrou a pessoa nova liga ela a alguém da família dele; com alguém de fora, o pedido é
//   recusado com o recado de sempre e o banco sai igual. O administrador passa nos dois.
// - D2, na página: o passo guiado "Da família" aparece também para quem cadastrou sem administrar, e "Parentes de
//   fora das famílias" só quando a pessoa já tem algum laço.
import { describe, expect, it, vi } from 'vitest';
import { temSqlite, type D1DeTeste } from './apoio/d1';
import { podeAbrirLacosDeArvore, type Usuario } from '../src/lib/servidor/permissoes';
import { mostraParentesDeFora } from '../src/lib/familias';

const comSqlite = await temSqlite();
const env = vi.hoisted(() => ({ AMBIENTE: 'previa' as string, DB: undefined as unknown, FOTOS: undefined as unknown, ACESSOS: undefined as string | undefined }));
vi.mock('cloudflare:workers', () => ({ env }));
env.FOTOS = { list: async () => ({ objects: [], truncated: false }), delete: async () => undefined, put: async () => undefined, get: async () => null, head: async () => null };

describe('D2: as regras puras', () => {
  const elizete: Usuario = { pessoa: 'elizete', nome: 'Elizete', admin: false, nucleos: ['bayara-nascimento'] };
  const semFamilia: Usuario = { ...elizete, pessoa: 'visita', nucleos: [] };
  const nova = { id: 'nova', nucleos: [], parenteDe: [], criadoPor: 'elizete' };

  it('a página abre os laços de árvore para quem cadastrou a pessoa, se for de alguma família', () => {
    expect(podeAbrirLacosDeArvore(elizete, nova)).toBe(true);
    expect(podeAbrirLacosDeArvore(elizete, { ...nova, criadoPor: 'gui' })).toBe(false);
    expect(podeAbrirLacosDeArvore(semFamilia, { ...nova, criadoPor: 'visita' })).toBe(false);
    expect(podeAbrirLacosDeArvore({ ...elizete, admin: true }, { ...nova, criadoPor: 'gui' })).toBe(true);
    expect(podeAbrirLacosDeArvore(elizete, { id: 'vo-bela', nucleos: [], parenteDe: ['bayara-nascimento'], criadoPor: 'gui' })).toBe(true);
  });

  it('"Parentes de fora das famílias" só aparece quando a pessoa já tem um laço que a deixa de fora', () => {
    expect(mostraParentesDeFora({ deFora: true, resumidos: 0, outrosLacos: 0 })).toBe(false);
    expect(mostraParentesDeFora({ deFora: true, resumidos: 0, outrosLacos: 1 })).toBe(true);
    expect(mostraParentesDeFora({ deFora: false, resumidos: 0, outrosLacos: 3 })).toBe(false);
    expect(mostraParentesDeFora({ deFora: false, resumidos: 2, outrosLacos: 0 })).toBe(true);
  });
});

describe.skipIf(!comSqlite)('D2, D1 e T2 nas rotas e nas páginas', async () => {
  const { criarD1 } = await import('./apoio/d1');
  const banco: D1DeTeste = await criarD1();
  env.DB = banco;
  const { prepararBanco } = await import('../src/lib/servidor/banco');
  await prepararBanco();
  const repo = await import('../src/lib/servidor/repositorio');
  const lacos = await import('../src/pages/api/lacos');
  const { paginaAstro } = await import('./apoio/pagina-astro');
  const tipos = await repo.listarTipos();

  const sql = (texto: string, ...valores: (string | number | null)[]) => banco.sqlite.prepare(texto).run(...valores);
  const linha = <T>(texto: string, ...valores: (string | number | null)[]) => banco.sqlite.prepare(texto).get(...valores) as T;
  const usuarioDe = (pessoa: string): Usuario => {
    const i = linha<{ nome: string; admin: number }>('SELECT nome, admin FROM integrantes WHERE id = ?', pessoa);
    const nucleos = (banco.sqlite.prepare(`SELECT nucleo_id FROM nucleo_membros WHERE integrante_id = ? AND papel = 'membro'`).all(pessoa) as { nucleo_id: string }[]).map((n) => n.nucleo_id);
    return { pessoa, nome: i.nome, admin: Boolean(i.admin), nucleos };
  };
  const elizete = usuarioDe('elizete');
  const gui = usuarioDe('gui');
  const tabelas = (banco.sqlite.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`).all() as { name: string }[]).map((t) => t.name);
  const impressao = () => JSON.stringify(tabelas.map((t) => [t, banco.sqlite.prepare(`SELECT * FROM "${t}"`).all()]));

  // A pessoa que a Elizete acabou de cadastrar: ainda sem família e sem laço nenhum
  sql(`INSERT INTO integrantes (id, nome, tipo, tratamento, criado_por) VALUES ('t-prima-nova', 'Prima Nova', 'pessoa', 'ela', 'elizete')`);
  // E uma pessoa cadastrada pelo Gui, também sem família, que a Elizete não cadastrou
  sql(`INSERT INTO integrantes (id, nome, tipo, tratamento, criado_por) VALUES ('t-do-gui', 'Conhecida do Gui', 'pessoa', 'ela', 'gui')`);

  const pedir = async (quem: Usuario, campos: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(campos)) f.set(k, v);
    const request = new Request('http://localhost/api/lacos', { method: 'POST', headers: { Origin: 'http://localhost' }, body: f });
    const r = await lacos.POST({ request, locals: { usuario: quem, tipos } } as never);
    return new URL(r.headers.get('Location') ?? '', 'http://localhost');
  };
  const filhoDe = (filho: string, responsavel: string) => ({ acao: 'filiacao-salvar', filho, responsavel, qualidade: 'biologica', volta: `/pessoas/${filho}/editar?no=pais#grupo-pais` });

  it('a família das pessoas do exemplo que os testes usam', () => {
    expect(elizete).toMatchObject({ admin: false, nucleos: ['bayara-nascimento'] });
    expect(gui.admin).toBe(true);
    expect(usuarioDe('lucio').nucleos).not.toContain('bayara-nascimento');
  });

  it('quem não administra liga a pessoa que cadastrou a alguém da família dele', async () => {
    const destino = await pedir(elizete, filhoDe('t-prima-nova', 'aguilar'));
    expect(destino.searchParams.get('erro')).toBeNull();
    expect(destino.searchParams.get('ok')).toMatch(/^Laço salvo\./);
    expect(destino.searchParams.get('no')).toBe('pais');
    expect(destino.hash).toBe('#grupo-pais');
    expect(linha(`SELECT 1 AS sim FROM filiacoes WHERE filho_id = 't-prima-nova' AND responsavel_id = 'aguilar'`)).toEqual({ sim: 1 });
  });

  it('com alguém de fora da família dele, o pedido é recusado com o recado de sempre, e o banco sai igual', async () => {
    const antes = impressao();
    const destino = await pedir(elizete, filhoDe('t-do-gui', 'lucio'));
    expect(destino.searchParams.get('erro')).toBe('Só quem é de um núcleo em comum com as pessoas envolvidas pode mudar esse laço.');
    expect(impressao()).toBe(antes);
  });

  it('nem um nome novo passa: a pessoa nova sem família, com outra sem família, é recusada e não fica cadastrada', async () => {
    const antes = impressao();
    const destino = await pedir(elizete, { acao: 'adicionar', sujeito: 't-do-gui', laco: 'filho-de', nomeNovo: 'Mãe Inventada', qualidade: 'biologica', volta: '/pessoas/t-do-gui/editar' });
    expect(destino.searchParams.get('erro')).toBe('Só quem é de um núcleo em comum com as pessoas envolvidas pode mudar esse laço.');
    expect(impressao()).toBe(antes);
  });

  it('o administrador liga a pessoa a alguém de qualquer família', async () => {
    const destino = await pedir(gui, filhoDe('t-do-gui', 'lucio'));
    expect(destino.searchParams.get('erro')).toBeNull();
    expect(linha(`SELECT 1 AS sim FROM filiacoes WHERE filho_id = 't-do-gui' AND responsavel_id = 'lucio'`)).toEqual({ sim: 1 });
  });

  describe('a página de edição da pessoa', async () => {
    const pagina = await paginaAstro('src/pages/pessoas/[id]/editar.astro', env);
    const ver = (quem: Usuario, id: string, busca = '') =>
      pagina.render({ params: { id }, locals: { usuario: quem, tipos }, request: new Request(`http://localhost/pessoas/${id}/editar${busca}`) });

    it('logo depois do cadastro, quem cadastrou sem administrar vê o passo "Da família"', async () => {
      sql(`INSERT INTO integrantes (id, nome, tipo, tratamento, criado_por) VALUES ('t-recem', 'Recém Chegada', 'pessoa', 'ela', 'elizete')`);
      const html = await ver(elizete, 't-recem', '?novo=1');
      expect(html).toContain('id="guia"');
      expect(html).toContain('Da família');
      // Sem laço nenhum ainda: "Parentes de fora das famílias" fica de fora
      expect(html).not.toContain('Parentes de fora das famílias');
    });

    it('quem não cadastrou a pessoa e não divide família com ela não vê os laços de árvore', async () => {
      sql(`INSERT INTO integrantes (id, nome, tipo, tratamento, criado_por) VALUES ('t-outra-recem', 'Outra Recém', 'pessoa', 'ela', 'giovanna')`);
      const html = await ver(elizete, 't-outra-recem', '?novo=1');
      expect(html).not.toContain('id="guia"');
      expect(html).not.toContain('id="grupo-pais"');
    });

    it('com um laço que a deixa de fora das famílias, "Parentes de fora das famílias" aparece', async () => {
      // Mãe e filha, as duas de fora das famílias: o laço gravado direto no banco, sem a sugestão de família da rota
      sql(`INSERT INTO integrantes (id, nome, tipo, tratamento, criado_por) VALUES ('t-de-fora', 'Filha de Fora', 'pessoa', 'ela', 'gui'), ('t-mae-de-fora', 'Mãe de Fora', 'pessoa', 'ela', 'gui')`);
      sql(`INSERT INTO filiacoes (filho_id, responsavel_id, qualidade) VALUES ('t-de-fora', 't-mae-de-fora', 'biologica')`);
      const html = await ver(gui, 't-de-fora');
      expect(html).toContain('Parentes de fora das famílias');
    });

    it('o recado do laço adicionado aparece dentro do grupo, onde a página para, e não no alto', async () => {
      const recado = 'Laço salvo. Prima Nova entrou na família Bayara Nascimento.';
      const html = await ver(elizete, 't-prima-nova', `?no=pais&ok=${encodeURIComponent(recado)}`);
      const grupo = html.indexOf('id="grupo-pais"');
      const proximo = html.indexOf('id="grupo-', grupo + 1);
      const onde = html.indexOf(recado);
      expect(grupo).toBeGreaterThan(-1);
      expect(onde).toBeGreaterThan(grupo);
      if (proximo > -1) expect(onde).toBeLessThan(proximo);
      expect(html.split(recado).length - 1).toBe(1);
    });

    // Revisão MEM-69, defeito 2: a página só oferece o que o servidor aceita
    it('"Trocar pelo caminho completo" só aparece para quem a rota deixa trocar', async () => {
      // A tia, cadastrada pela Elizete, e a amiga, pelo Gui, as duas sem família. O Gui ligou as duas pela árvore e
      // por um atalho: para a Elizete, que não divide família com a amiga, a rota recusa a troca
      sql(`INSERT INTO integrantes (id, nome, tipo, tratamento, criado_por) VALUES ('t-tia-qa', 'Tia Teste', 'pessoa', 'ela', 'elizete'), ('t-amiga-qa', 'Amiga Do Gui', 'pessoa', 'ela', 'gui')`);
      sql(`INSERT INTO filiacoes (filho_id, responsavel_id, qualidade) VALUES ('t-tia-qa', 't-amiga-qa', 'biologica')`);
      sql(`INSERT INTO lacos_resumidos (a_id, b_id, papel, criado_por) VALUES ('t-amiga-qa', 't-tia-qa', 'filho', 'gui')`);
      const doGui = await ver(gui, 't-tia-qa');
      expect(doGui).toContain('value="resumido-remover"');
      const daElizete = await ver(elizete, 't-tia-qa');
      expect(daElizete).toContain('Parentes de fora das famílias');
      expect(daElizete).not.toContain('value="resumido-remover"');
      // E a rota, de fato, recusa o pedido da Elizete
      const id = linha<{ id: number }>(`SELECT id FROM lacos_resumidos WHERE a_id = 't-amiga-qa' AND b_id = 't-tia-qa'`).id;
      const destino = await pedir(elizete, { acao: 'resumido-remover', id: String(id), volta: '/pessoas/t-tia-qa/editar' });
      expect(destino.searchParams.get('erro')).toBe('Só quem cadastrou este laço ou os administradores podem removê-lo.');
    });

    it('"Ver o histórico" segue a conta da página do histórico: some quando ela responderia 404', async () => {
      const historico = await paginaAstro('src/pages/pessoas/[id]/historico.astro', env);
      const verHistorico = (quem: Usuario, id: string) => historico.response({ params: { id }, locals: { usuario: quem, tipos }, request: new Request(`http://localhost/pessoas/${id}/historico`) });
      // Quem a Elizete pode cuidar: o link aparece, e o histórico abre
      expect(await ver(elizete, 't-prima-nova')).toContain('Ver o histórico');
      expect((await verHistorico(elizete, 't-prima-nova')).status).toBe(200);
      // O Lucas Magno acessa o site. Como se a Elizete o tivesse cadastrado e ele estivesse sem família: a porta
      // do cadastro abre, mas a ficha é só dele e dos administradores, e o histórico responde 404
      const membros = banco.sqlite.prepare(`SELECT * FROM nucleo_membros WHERE integrante_id = 'lucas-magno'`).all() as Record<string, string | number | null>[];
      const criadoPor = linha<{ criado_por: string | null }>(`SELECT criado_por FROM integrantes WHERE id = 'lucas-magno'`).criado_por;
      sql(`UPDATE integrantes SET criado_por = 'elizete' WHERE id = 'lucas-magno'`);
      sql(`DELETE FROM nucleo_membros WHERE integrante_id = 'lucas-magno'`);
      try {
        expect((await verHistorico(elizete, 'lucas-magno')).status).toBe(404);
        expect(await ver(elizete, 'lucas-magno')).not.toContain('Ver o histórico');
        expect(await ver(gui, 'lucas-magno')).toContain('Ver o histórico');
      } finally {
        for (const m of membros) {
          const colunas = Object.keys(m);
          sql(`INSERT INTO nucleo_membros (${colunas.join(', ')}) VALUES (${colunas.map(() => '?').join(', ')})`, ...colunas.map((c) => m[c]));
        }
        sql(`UPDATE integrantes SET criado_por = ? WHERE id = 'lucas-magno'`, criadoPor);
      }
    });

    it('um "no" que não existe na página não some com o recado: ele volta para o alto', async () => {
      const html = await ver(elizete, 't-prima-nova', `?no=inventado&ok=${encodeURIComponent('Laço salvo.')}`);
      expect(html).toContain('Laço salvo.');
    });
  });

  describe('a linha "Acessos" na página real de /admin', async () => {
    const pagina = await paginaAstro('src/pages/admin/index.astro', env);
    const pedirAdmin = (quem: Usuario) => pagina.response({ locals: { usuario: quem, tipos }, request: new Request('http://localhost/admin') });
    const EMAILS = ['gui.teste@exemplo.com', 'elizete.teste@exemplo.com', 'sumiu.teste@exemplo.com'];

    it('para o administrador: quantos e-mails, o id que não existe e a pendência, sem e-mail nenhum', async () => {
      env.ACESSOS = JSON.stringify({ [EMAILS[0]]: 'gui', [EMAILS[1]]: 'elizete', [EMAILS[2]]: 'tia-que-nao-existe' });
      try {
        const html = await (await pedirAdmin(gui)).text();
        expect(html).toContain('id="acessos"');
        expect(html).toContain('3 e-mails');
        expect(html).toContain('2 ligados · 1 id não existe');
        expect(html).toContain('tia-que-nao-existe');
        expect(html).toContain('Conferir os acessos');
        // "Acessos" e "Já entraram" na mesma célula da fileira, cada um com o próprio cartão (Gui, 6/12)
        const dupla = /<li class="acervo__dupla"[^>]*>([\s\S]*?)<\/li>/.exec(html)?.[1] ?? '';
        expect(dupla).toMatch(/href="#acessos" data-abrir-cartao="acessos"[\s\S]*href="#ja-entraram" data-abrir-cartao="ja-entraram"/);
        expect(html.match(/<li class="acervo__dupla"/g)).toHaveLength(1);
        for (const email of EMAILS) expect(html).not.toContain(email);
        expect(html).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.-]+/);
      } finally {
        env.ACESSOS = undefined;
      }
    });

    it('o segredo que não lê aparece como erro, com o que fazer', async () => {
      env.ACESSOS = `{"${EMAILS[0]}":"gui",}`;
      const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      try {
        const html = await (await pedirAdmin(gui)).text();
        expect(html).toContain('Com erro');
        expect(html).toContain('O segredo ACESSOS não lê');
        expect(html).toContain('Conferir os acessos');
        expect(html).not.toContain(EMAILS[0]);
      } finally {
        env.ACESSOS = undefined;
        log.mockRestore();
      }
    });

    it('quem não administra recebe 404, sem nada da linha "Acessos"', async () => {
      env.ACESSOS = JSON.stringify({ [EMAILS[0]]: 'gui', [EMAILS[2]]: 'tia-que-nao-existe' });
      try {
        const resposta = await pedirAdmin(elizete);
        expect(resposta.status).toBe(404);
        const html = await resposta.text();
        for (const trecho of ['id="acessos"', 'segredo ACESSOS', 'tia-que-nao-existe', 'e-mails', 'Conferir os acessos']) expect(html).not.toContain(trecho);
      } finally {
        env.ACESSOS = undefined;
      }
    });
  });

  describe('o id da pessoa na página dela', async () => {
    const pagina = await paginaAstro('src/pages/pessoas/[id]/index.astro', env);
    const ver = (quem: Usuario) => pagina.render({ params: { id: 'aguilar' }, locals: { usuario: quem, tipos }, request: new Request('http://localhost/pessoas/aguilar') });

    it('aparece só para quem administra, pronto para copiar', async () => {
      const doAdmin = await ver(gui);
      expect(doAdmin).toContain('Id no acervo');
      expect(doAdmin).toMatch(/data-id-da-pessoa[^>]*>aguilar</);
      const deQuemNaoAdministra = await ver(elizete);
      expect(deQuemNaoAdministra).not.toContain('Id no acervo');
      expect(deQuemNaoAdministra).not.toContain('data-copiar-id');
    });
  });
});
