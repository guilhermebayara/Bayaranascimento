// Lacunas da revisão MEM-47: a troca de pessoa chega à chave do pacote e um relato
// escondido muda a posição exata em “Mais contadas” apenas para quem não o vê.
import { describe, expect, it, vi } from 'vitest';
import { temSqlite, type D1DeTeste } from './apoio/d1';

const comSqlite = await temSqlite();
const env = vi.hoisted(() => ({
  AMBIENTE: 'previa' as string, DB: undefined as unknown, FOTOS: undefined as unknown,
  ACESSOS: '{}' as string, ACCESS_TEAM_DOMAIN: 'time-de-teste.cloudflareaccess.com', ACCESS_AUD: 'aud-de-teste',
}));
vi.mock('cloudflare:workers', () => ({ env }));
vi.mock('astro:middleware', () => ({ defineMiddleware: <T>(f: T) => f }));
env.FOTOS = { list: async () => ({ objects: [], truncated: false }), delete: async () => undefined, put: async () => undefined, get: async () => null, head: async () => null };

describe.skipIf(!comSqlite)('lacunas da MEM-47', async () => {
  type Usuario = import('../src/lib/servidor/permissoes').Usuario;

  async function bancoNovo() {
    vi.resetModules();
    env.AMBIENTE = 'previa';
    const { criarD1 } = await import('./apoio/d1');
    const banco: D1DeTeste = await criarD1();
    env.DB = banco;
    const { prepararBanco } = await import('../src/lib/servidor/banco');
    await prepararBanco();
    return banco;
  }

  function usuarioDe(banco: D1DeTeste, pessoa: string): Usuario {
    const i = banco.sqlite.prepare('SELECT nome, admin FROM integrantes WHERE id = ?').get(pessoa) as { nome: string; admin: number };
    const nucleos = (banco.sqlite.prepare("SELECT nucleo_id FROM nucleo_membros WHERE integrante_id = ? AND papel = 'membro'").all(pessoa) as { nucleo_id: string }[]).map((n) => n.nucleo_id);
    return { pessoa, nome: i.nome, admin: Boolean(i.admin), nucleos };
  }

  function cacheFalso() {
    const guardados = new Map<string, string>();
    const cache = {
      match: async (pedido: Request) => guardados.has(pedido.url) ? new Response(guardados.get(pedido.url)) : undefined,
      put: async (pedido: Request, resposta: Response) => void guardados.set(pedido.url, await resposta.text()),
    };
    const global = globalThis as { caches?: unknown };
    const anterior = global.caches;
    global.caches = { default: cache };
    return { guardados, restaurar: () => { global.caches = anterior; } };
  }

  it('/como escolhe a pessoa pelo cookie, e o middleware leva a escolha à lista leve e à chave guardada', async () => {
    await bancoNovo();
    vi.stubEnv('DEV', false);
    const { guardados, restaurar } = cacheFalso();
    try {
      const { onRequest } = await import('../src/middleware');
      const rota = await import('../src/pages/como/[id]');
      const leve = await import('../src/lib/servidor/lista-leve');
      const origem = 'https://tst-mem47.memorias.bayara.com.br';
      const contexto = (caminho: string, cookie = '') => {
        const request = new Request(`${origem}${caminho}`, { headers: cookie ? { Cookie: cookie } : {} });
        return { request, url: new URL(request.url), params: { id: 'giovanna' }, locals: {} as { usuario: Usuario }, isPrerendered: false, rewrite: () => new Response('Não encontrado', { status: 404 }) };
      };
      const troca = contexto('/como/giovanna?volta=/explorar');
      const resposta = await onRequest(troca as never, () => rota.GET(troca as never));
      expect(resposta.status).toBe(303);
      expect(resposta.headers.get('Location')).toBe('/explorar');
      const cookie = resposta.headers.get('Set-Cookie')!.split(';')[0]!;
      expect(cookie).toBe('como=giovanna');

      const abrir = async (cookieDoPedido: string) => {
        const c = contexto('/explorar', cookieDoPedido);
        return onRequest(c as never, async () => {
          const pacote = await leve.pacoteDoExplorar(c.locals.usuario, origem);
          return Response.json({ eu: pacote.eu, ids: pacote.memorias.map((m) => m.id) });
        });
      };
      const giovanna = await (await abrir(cookie)).json() as { eu: string; ids: string[] };
      expect(giovanna.eu).toBe('giovanna');
      expect(guardados.size).toBe(1);
      const chaveDaGiovanna = [...guardados.keys()][0]!;
      const gui = await (await abrir('')).json() as { eu: string; ids: string[] };
      expect(gui.eu).toBe('gui');
      expect(guardados.size).toBe(2);
      expect([...guardados.keys()][1]).not.toBe(chaveDaGiovanna);
      expect(giovanna.ids.length).toBeGreaterThan(0);
      expect(gui.ids.length).toBeGreaterThan(0);
    } finally { restaurar(); vi.unstubAllEnvs(); }
  });

  it('na produção, /como responde 404, o cookie antigo é ignorado e ACESSOS define a pessoa e a chave', async () => {
    await bancoNovo();
    vi.stubEnv('DEV', false);
    env.AMBIENTE = 'producao';
    const emailGui = ['gui', 'exemplo.invalid'].join('@');
    const emailGiovanna = ['giovanna', 'exemplo.invalid'].join('@');
    env.ACESSOS = JSON.stringify({ [emailGui]: 'gui', [emailGiovanna]: 'giovanna' });
    const { guardados, restaurar } = cacheFalso();
    const anteriorFetch = globalThis.fetch;
    try {
      const par = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
      const chave = await crypto.subtle.exportKey('jwk', par.publicKey);
      vi.stubGlobal('fetch', async () => Response.json({ keys: [{ ...chave, kid: 'mem47' }] }));
      const b64 = (valor: string | ArrayBuffer) => Buffer.from(typeof valor === 'string' ? valor : new Uint8Array(valor)).toString('base64url');
      const token = async (email: string) => {
        const texto = `${b64(JSON.stringify({ alg: 'RS256', kid: 'mem47' }))}.${b64(JSON.stringify({ email, exp: Math.floor(Date.now() / 1000) + 600, iss: `https://${env.ACCESS_TEAM_DOMAIN}`, aud: [env.ACCESS_AUD] }))}`;
        const assinatura = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', par.privateKey, new TextEncoder().encode(texto));
        return `${texto}.${b64(assinatura)}`;
      };
      const { onRequest } = await import('../src/middleware');
      const rota = await import('../src/pages/como/[id]');
      const leve = await import('../src/lib/servidor/lista-leve');
      const origem = 'https://memorias.exemplo.invalid';
      const abrir = async (caminho: string, email: string) => {
        const request = new Request(`${origem}${caminho}`, { headers: { Cookie: 'como=giovanna', 'Cf-Access-Jwt-Assertion': await token(email) } });
        const c = { request, url: new URL(request.url), params: { id: 'giovanna' }, locals: {} as { usuario: Usuario }, isPrerendered: false, rewrite: () => new Response('Não encontrado', { status: 404 }) };
        return onRequest(c as never, () => caminho.startsWith('/como/')
          ? rota.GET(c as never)
          : leve.pacoteDoExplorar(c.locals.usuario, origem).then((pacote) => Response.json({ eu: pacote.eu, ids: pacote.memorias.map((m) => m.id) })));
      };
      expect((await abrir('/como/giovanna', emailGui)).status).toBe(404);
      const doGui = await (await abrir('/explorar', emailGui)).json() as { eu: string; ids: string[] };
      expect(doGui.eu).toBe('gui');
      const chaveDoGui = [...guardados.keys()][0]!;
      const daGiovanna = await (await abrir('/explorar', emailGiovanna)).json() as { eu: string; ids: string[] };
      expect(daGiovanna.eu).toBe('giovanna');
      expect([...guardados.keys()][1]).not.toBe(chaveDoGui);
      expect(doGui.ids.length).toBeGreaterThan(0);
      expect(daGiovanna.ids.length).toBeGreaterThan(0);
    } finally {
      restaurar(); globalThis.fetch = anteriorFetch; env.AMBIENTE = 'previa'; env.ACESSOS = '{}'; vi.unstubAllEnvs();
    }
  });

  it('um relato em espera rebaixa a memória em Mais contadas só para quem deixou de vê-lo', async () => {
    const banco = await bancoNovo();
    const tipo = (banco.sqlite.prepare('SELECT id FROM tipos LIMIT 1').get() as { id: string }).id;
    const inserirMemoria = (id: string, dia: number) => banco.sqlite.prepare("INSERT INTO memorias (id, titulo, ano, mes, dia, tipo, criada_por, situacao, visibilidade) VALUES (?, ?, 2098, 12, ?, ?, 'gui', 'publicada', 'todos')").run(id, id, dia, tipo);
    inserirMemoria('mem47-com-espera', 2);
    inserirMemoria('mem47-sem-espera', 1);
    const relato = (memoria: string, por: string, escondido = false) => banco.sqlite.prepare("INSERT INTO relatos (memoria_id, por, registrado_por, texto, situacao, so_para_nucleos) VALUES (?, ?, ?, 'Um relato.', 'publicada', ?)").run(memoria, por, por, escondido ? '[]' : null);
    relato('mem47-com-espera', 'gui');
    relato('mem47-com-espera', 'elizete', true);
    relato('mem47-sem-espera', 'gui');
    relato('mem47-sem-espera', 'giovanna');
    const { montarPacote } = await import('../src/lib/servidor/lista-leve');
    const { listarTipos } = await import('../src/lib/servidor/repositorio');
    const { montarTelaDoExplorar } = await import('../src/lib/explorar-tela');
    const tipos = await listarTipos();
    const ordem = async (pessoa: string) => {
      const pacote = await montarPacote(usuarioDe(banco, pessoa));
      const tela = montarTelaDoExplorar({ pacote, tipos, parametros: new URLSearchParams('de=2098&ate=2098&ordem=contadas') })!;
      return { ids: tela.ids.filter((id) => id.startsWith('mem47-')), contas: Object.fromEntries(pacote.memorias.filter((m) => m.id.startsWith('mem47-')).map((m) => [m.id, m.relatos])) };
    };
    expect(await ordem('gui')).toEqual({ ids: ['mem47-sem-espera', 'mem47-com-espera'], contas: { 'mem47-com-espera': 1, 'mem47-sem-espera': 2 } });
    expect(await ordem('elizete')).toEqual({ ids: ['mem47-com-espera', 'mem47-sem-espera'], contas: { 'mem47-com-espera': 2, 'mem47-sem-espera': 2 } });
  });
});
