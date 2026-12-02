// A memória como conversa de WhatsApp, no navegador (MEM-36; escolha do Gui de 2/12/2026). Substitui o teste da
// MEM-30, que conferia as vozes e o lugar de contar.
//
// Precisa do servidor local no ar, com o acervo de exemplo, e do Playwright instalado na máquina:
//   npm run dev -- --port 4400
//   FORMULARIOS_SERVIDOR=http://localhost:4400 NODE_PATH=$(npm root -g) npx vitest run testes/memoria-navegador.test.ts
// Sem FORMULARIOS_SERVIDOR, o arquivo inteiro é pulado (o build do Cloudflare não tem servidor nem navegador).
// Os casos que gravam mandam mensagens e as apagam no fim, pela própria conversa: no banco, fica o lugar delas
// ("Você apagou esta mensagem"), como no WhatsApp.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// O projeto não tem os tipos do Node: os módulos entram assim para o tsc não acusar o import (como em apoio/d1.ts)
const NODE_MODULE = 'node:module';

const B = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.FORMULARIOS_SERVIDOR;

/* eslint-disable @typescript-eslint/no-explicit-any */
type Pagina = any;

describe.skipIf(!B)('a memória como conversa de WhatsApp, no navegador (MEM-36)', () => {
  let navegador: any;
  const abertos: any[] = [];

  beforeAll(async () => {
    const { createRequire } = (await import(/* @vite-ignore */ NODE_MODULE)) as { createRequire(de: string): (modulo: string) => any };
    const { chromium } = createRequire(import.meta.url)('playwright');
    navegador = await chromium.launch();
  }, 60_000);
  afterAll(async () => {
    for (const c of abertos) await c.close().catch(() => undefined);
    await navegador?.close();
  });

  async function abrir(pessoa: string, caminho: string, jeito: 'mouse' | 'toque' | 'sem-script' = 'mouse'): Promise<Pagina> {
    const ctx = await navegador.newContext(jeito === 'toque' ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 900 }, javaScriptEnabled: jeito !== 'sem-script' });
    abertos.push(ctx);
    await ctx.addCookies([{ name: 'como', value: pessoa, url: B }]);
    const pagina = await ctx.newPage();
    await pagina.goto(B + caminho);
    return pagina;
  }

  // O banco do servidor local, só para ler, pela Local Explorer do Wrangler (/cdn-cgi/local/explorer), que só existe no
  // computador. Em outro endereço, a conferência no banco fica de fora (undefined)
  const consultarLocal = async (sql: string): Promise<Record<string, unknown>[] | undefined> => {
    if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(B!.replace(/\/$/, ''))) return undefined;
    const api = `${B!.replace(/\/$/, '')}/cdn-cgi/local/explorer/api`;
    const bancos = (await (await fetch(`${api}/d1/database`)).json()).result as { name: string; uuid: string }[];
    const banco = bancos.find((b) => b.name === 'DB');
    if (!banco) return undefined;
    const resposta = await fetch(`${api}/d1/database/${banco.uuid}/raw`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sql, params: [] }) });
    const [r] = (await resposta.json()).result as { results: { columns: string[]; rows: unknown[][] } }[];
    return r.results.rows.map((l) => Object.fromEntries(r.results.columns.map((c, i) => [c, l[i]])));
  };
  const M = '/memorias/2023-chico-chega';
  const ultimo = (p: Pagina) => p.locator('[data-fio] [data-msg]').last();
  const enviarTexto = async (p: Pagina, texto: string) => {
    await p.locator('[data-campo]').fill(texto);
    await p.locator('[data-campo]').press('Enter');
    await expect.poll(() => ultimo(p).getAttribute('data-id'), { timeout: 15_000 }).toMatch(/^\d+$/);
  };
  const apagar = async (p: Pagina, balao: Pagina) => {
    await balao.locator('[data-acoes]').click();
    await p.locator('[data-folha-acoes] [data-fazer="apagar"]').click();
    expect(await p.locator('[data-folha-apagar]').textContent()).toContain('Apagar esta mensagem?');
    await p.locator('[data-apagar-de-vez]').click();
    await expect.poll(() => balao.textContent()).toContain('Você apagou esta mensagem');
  };

  it('a mensagem entra na conversa na hora, sem recarregar, e apagar deixa o lugar dela, também depois de recarregar', async () => {
    const p = await abrir('giovanna', M);
    await p.evaluate(() => ((window as any).mesmaPagina = true));
    const texto = `Mensagem do teste de navegador ${Date.now()}`;
    await enviarTexto(p, texto);
    const balao = ultimo(p);
    expect(await balao.textContent()).toContain(texto);
    expect(await balao.getAttribute('class')).toContain('balao--meu');
    expect(await balao.locator('[data-sinal]').getAttribute('data-sinal')).toBe('enviada');
    expect(await p.evaluate(() => (window as any).mesmaPagina)).toBe(true);
    const id = await balao.getAttribute('data-id');
    await apagar(p, balao);
    expect(await p.evaluate(() => (window as any).mesmaPagina)).toBe(true);
    await p.reload();
    const depois = p.locator(`#mensagem-${id}`);
    expect(await depois.textContent()).toContain('Você apagou esta mensagem');
    expect(await depois.textContent()).not.toContain(texto);
    // Para os outros, "Esta mensagem foi apagada"
    const lucas = await abrir('lucas-magno', M);
    expect(await lucas.locator(`#mensagem-${id}`).textContent()).toContain('Esta mensagem foi apagada');
  }, 90_000);

  it('responder: a faixa colada na caixa, e a mensagem enviada leva a citação, que leva à mensagem citada', async () => {
    const p = await abrir('giovanna', M);
    const doLucas = p.locator('[data-fio] [data-msg][data-por="lucas-magno"]').first();
    await doLucas.hover();
    await doLucas.locator('[data-acoes]').click();
    await p.locator('[data-folha-acoes] [data-fazer="responder"]').click();
    expect(await p.locator('[data-faixa]').isVisible()).toBe(true);
    expect(await p.locator('[data-faixa-titulo]').textContent()).toBe('Lucas Magno');
    await enviarTexto(p, `Resposta do teste ${Date.now()}`);
    const resposta = ultimo(p);
    expect(await resposta.getAttribute('data-cita-id')).toBe(await doLucas.getAttribute('data-id'));
    expect(await p.locator('[data-faixa]').isVisible()).toBe(false);
    await p.reload();
    const recarregada = ultimo(p);
    expect(await recarregada.locator('.balao__cita').textContent()).toContain('Lucas Magno');
    await apagar(p, recarregada);
  }, 90_000);

  it('revisão MEM-31: a aba esquecida, com a conversa de antes, recebe o recado e não apaga a mensagem da outra', async () => {
    const [a, b] = [await abrir('giovanna', M), await abrir('giovanna', M)];
    const texto = `Da primeira aba ${Date.now()}`;
    await enviarTexto(a, texto);
    await b.locator('[data-campo]').fill('Da aba esquecida.');
    await b.locator('[data-campo]').press('Enter');
    await expect.poll(() => b.locator('[data-estado]').textContent(), { timeout: 15_000 }).toContain('Esta memória mudou enquanto você editava.');
    const c = await abrir('giovanna', M);
    expect(await c.locator('[data-fio]').textContent()).toContain(texto);
    expect(await c.locator('[data-fio]').textContent()).not.toContain('Da aba esquecida.');
    await apagar(c, ultimo(c));
  }, 90_000);

  it('pelo teclado: a seta das ações recebe o foco, Enter abre a folha, Esc fecha e devolve o foco; o botão da caixa tem nome', async () => {
    const p = await abrir('giovanna', M);
    const seta = p.locator('[data-fio] [data-msg][data-por="lucas-magno"] [data-acoes]').first();
    await seta.focus();
    expect(await seta.isVisible()).toBe(true);
    await p.keyboard.press('Enter');
    await expect.poll(() => p.locator('[data-folha-acoes]').evaluate((d: HTMLDialogElement) => d.open)).toBe(true);
    await p.keyboard.press('Escape');
    await expect.poll(() => p.locator('[data-folha-acoes]').evaluate((d: HTMLDialogElement) => d.open)).toBe(false);
    expect(await p.evaluate(() => document.activeElement?.matches('[data-acoes]') ?? false)).toBe(true);
    expect(await p.locator('[data-botao]').getAttribute('aria-label')).toBe('Gravar áudio');
    await p.locator('[data-campo]').fill('a');
    expect(await p.locator('[data-botao]').getAttribute('aria-label')).toBe('Enviar');
  }, 60_000);

  it('no toque, a caixa fica no fim da conversa, sem peça presa na borda da tela', async () => {
    const p = await abrir('giovanna', M, 'toque');
    for (const peca of ['[data-caixa]', '[data-pe]', '.papo__quadro']) {
      expect(await p.locator(peca).first().evaluate((el: Element) => getComputedStyle(el).position), peca).not.toMatch(/sticky|fixed/);
    }
  }, 60_000);

  it('sem script, a leitura fica inteira e, no lugar da caixa, o recado de que o site não terminou de carregar', async () => {
    const p = await abrir('giovanna', M, 'sem-script');
    expect(await p.locator('[data-fio] [data-msg]').count()).toBeGreaterThan(0);
    expect(await p.locator('[data-pe]').textContent()).toContain('O site ainda não terminou de carregar.');
    expect(await p.locator('[data-caixa]').isVisible()).toBe(false);
  }, 60_000);

  it('a página do relato sem ?por= leva à caixa da conversa, e com ?por= de quem pode, à faixa "Escrevendo por"', async () => {
    const p = await abrir('giovanna', '/memorias/2025-natal/relato');
    expect(new URL(p.url()).hash).toBe('#contar');
    expect(await p.locator('[data-caixa]').isVisible()).toBe(true);
    const por = await abrir('elizete', '/memorias/2025-natal/relato?por=vo-vivica');
    expect(new URL(por.url()).searchParams.get('por')).toBe('vo-vivica');
    expect(await por.locator('[data-por-faixa]').isVisible()).toBe(true);
    expect(await por.locator('[data-por-faixa]').textContent()).toContain('Escrevendo por');
  }, 60_000);

  // --- A revisão MEM-37: os achados de uso que a construção corrigiu ----------------------------------------
  it('achado A: editar uma mensagem guardada do rascunho de antes conserva a privacidade', async () => {
    const caminho = '/memorias/2025-natal';
    const elizete = await abrir('elizete', caminho);
    const guardada = elizete.locator('[data-fio] [data-guardada]').first();
    await guardada.locator('[data-acoes]').click();
    await elizete.locator('[data-fazer="editar"]').click();
    await elizete.locator('[data-campo]').fill('Edição local ainda privada');
    const resposta = elizete.waitForResponse((r: any) => r.url().endsWith('/api/relatos'));
    await elizete.locator('[data-campo]').press('Enter');
    const corpo = await (await resposta).json();
    expect(corpo.situacao).toBe('rascunho');
    // Continua guardada, só para ela, com "Enviar agora" à vista
    expect(await elizete.locator('[data-fio] [data-guardada]').first().textContent()).toContain('Edição local ainda privada');
    expect(await elizete.locator('[data-enviar-guardadas]').isVisible()).toBe(true);
    const gui = await abrir('gui', caminho);
    expect(await gui.locator('[data-fio]').textContent()).not.toContain('Edição local ainda privada');
  }, 90_000);

  it('achado B: "Apagar para todos" com outro envio em andamento grava a exclusão, e o lugar só aparece depois de gravado', async () => {
    // O Lucas manda uma mensagem pela Vó Bela, volta a escrever por ele e, com o envio dele atrasado, apaga a da Vó Bela
    const p = await abrir('lucas-magno', `${M}?por=vo-bela`);
    const daVo = `Pela Vó Bela, para apagar ${Date.now()}`;
    await enviarTexto(p, daVo);
    const idDaVo = await ultimo(p).getAttribute('data-id');
    const balaoDaVo = p.locator(`#mensagem-${idDaVo}`);
    await p.locator('[data-por-fechar]').click();
    const pedidos: string[] = [];
    let atrasar = true;
    await p.route('**/api/relatos', async (rota: any) => {
      pedidos.push(JSON.parse(rota.request().postData()).por);
      if (atrasar) {
        atrasar = false;
        await new Promise((r) => setTimeout(r, 2500));
      }
      await rota.continue();
    });
    const doLucas = `Do Lucas, enquanto apaga ${Date.now()}`;
    await p.locator('[data-campo]').fill(doLucas);
    await p.locator('[data-campo]').press('Enter');
    await balaoDaVo.locator('[data-acoes]').click();
    await p.locator('[data-folha-acoes] [data-fazer="apagar"]').click();
    await p.locator('[data-apagar-de-vez]').click();
    // Enquanto o primeiro envio não volta, a exclusão espera: o relógio, sem "Você apagou"
    expect(await balaoDaVo.textContent()).not.toContain('Você apagou esta mensagem');
    expect(await balaoDaVo.locator('[data-sinal]').getAttribute('data-sinal')).toBe('indo');
    await expect.poll(() => balaoDaVo.textContent(), { timeout: 15_000 }).toContain('Você apagou esta mensagem');
    expect(pedidos).toEqual(['lucas-magno', 'vo-bela']);
    await p.reload();
    // Era a única mensagem da Vó Bela: o relato sem mensagem ativa sai da conversa (revisão MEM-38, B1), e no banco a
    // linha continua, com a marca de apagada e o texto nulo
    expect(await p.locator(`#mensagem-${idDaVo}`).count()).toBe(0);
    expect(await p.locator('[data-fio]').textContent()).not.toContain(daVo);
    const linha = await consultarLocal(`SELECT texto, apagada_em IS NOT NULL AS apagada FROM relato_mensagens WHERE id = ${Number(idDaVo)}`);
    if (linha) expect(linha).toEqual([{ texto: null, apagada: 1 }]);
    const idDoLucas = await p.locator('[data-fio] [data-msg]').filter({ hasText: doLucas }).getAttribute('data-id');
    await apagar(p, p.locator(`#mensagem-${idDoLucas}`));
  }, 90_000);

  it('achado C: ao apagar, a citação dela some na hora dos balões já desenhados, e o alto acompanha quem entra e quem sai', async () => {
    // A Giovanna manda uma mensagem, e o Lucas responde citando ela
    const daGiovanna = await abrir('giovanna', M);
    await enviarTexto(daGiovanna, `Para o Lucas citar ${Date.now()}`);
    const citada = await ultimo(daGiovanna).getAttribute('data-id');
    const lucas = await abrir('lucas-magno', M);
    await lucas.locator(`#mensagem-${citada} [data-acoes]`).click();
    await lucas.locator('[data-folha-acoes] [data-fazer="responder"]').click();
    await enviarTexto(lucas, `A resposta do Lucas ${Date.now()}`);
    const idDaResposta = await ultimo(lucas).getAttribute('data-id');
    // A Giovanna abre a conversa com a resposta já desenhada e apaga a mensagem citada
    const p = await abrir('giovanna', M);
    expect(await p.locator(`[data-ir-para="${citada}"]`).count()).toBe(1);
    await apagar(p, p.locator(`#mensagem-${citada}`));
    expect(await p.locator(`[data-ir-para="${citada}"]`).count()).toBe(0);
    expect(await p.locator(`[data-cita-id="${citada}"]`).count()).toBe(0);
    await apagar(lucas, lucas.locator(`#mensagem-${idDaResposta}`));
    // O alto: o Lucas Magno ainda não contou no Natal de 2025; entra com a primeira mensagem e sai ao apagar a última
    const natal = await abrir('lucas-magno', '/memorias/2025-natal');
    const alto = natal.locator('[data-na-conversa]');
    expect(await alto.textContent()).not.toContain('Você');
    await enviarTexto(natal, `A primeira do Lucas ${Date.now()}`);
    await expect.poll(() => alto.textContent()).toMatch(/^Você/);
    await apagar(natal, ultimo(natal));
    await expect.poll(() => alto.textContent()).not.toContain('Você');
  }, 90_000);

  it('achado O: a mensagem recusada por 409 fica com o recado e "Tentar de novo", que relê a conversa e manda de novo, sem perder o texto', async () => {
    const [a, b] = [await abrir('giovanna', M), await abrir('giovanna', M)];
    const daPrimeira = `Da primeira aba, O ${Date.now()}`;
    await enviarTexto(a, daPrimeira);
    const daEsquecida = `Da aba esquecida, O ${Date.now()}`;
    await b.locator('[data-campo]').fill(daEsquecida);
    await b.locator('[data-campo]').press('Enter');
    const recusada = ultimo(b);
    await expect.poll(() => recusada.locator('[data-tentar]').isVisible(), { timeout: 15_000 }).toBe(true);
    expect(await b.locator('[data-estado]').textContent()).toContain('Esta memória mudou enquanto você editava.');
    expect(await recusada.textContent()).toContain(daEsquecida);
    await recusada.locator('[data-tentar]').click();
    // Relida, a conversa traz a mensagem da outra aba, e a da aba esquecida vai e grava
    await expect.poll(() => ultimo(b).getAttribute('data-id'), { timeout: 15_000 }).toMatch(/^\d+$/);
    expect(await ultimo(b).textContent()).toContain(daEsquecida);
    expect(await b.locator('[data-fio]').textContent()).toContain(daPrimeira);
    const c = await abrir('giovanna', M);
    const fio = await c.locator('[data-fio]').textContent();
    expect(fio).toContain(daPrimeira);
    expect(fio).toContain(daEsquecida);
    for (const t of [daEsquecida, daPrimeira]) {
      const id = await c.locator('[data-fio] [data-msg]').filter({ hasText: t }).getAttribute('data-id');
      await apagar(c, c.locator(`#mensagem-${id}`));
    }
  }, 90_000);
});
