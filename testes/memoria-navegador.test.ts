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
});
