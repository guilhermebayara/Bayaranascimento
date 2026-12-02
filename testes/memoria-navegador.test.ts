// A memória como lugar de ler e contar, no navegador (MEM-30; escolha do Gui de 1º/12/2026).
//
// Precisa do servidor local no ar, com o acervo de exemplo, e do Playwright instalado na máquina:
//   npm run dev -- --port 4400
//   FORMULARIOS_SERVIDOR=http://localhost:4400 NODE_PATH=$(npm root -g) npx vitest run testes/memoria-navegador.test.ts
// Sem FORMULARIOS_SERVIDOR, o arquivo inteiro é pulado (o build do Cloudflare não tem servidor nem navegador).
// O caso que grava manda uma mensagem e a apaga no fim, pela própria janela.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// O projeto não tem os tipos do Node: os módulos entram assim para o tsc não acusar o import (como em apoio/d1.ts)
const NODE_MODULE = 'node:module';

const B = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.FORMULARIOS_SERVIDOR;

/* eslint-disable @typescript-eslint/no-explicit-any */
type Pagina = any;

describe.skipIf(!B)('a memória como lugar de ler e contar, no navegador (MEM-30)', () => {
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

  it('escolha 6: a mensagem nova de quem já publicou entra na voz dela, sem recarregar', async () => {
    const p = await abrir('giovanna', '/memorias/2025-natal');
    const lugar = p.locator('[data-contar]');
    expect(await lugar.getAttribute('data-estado')).toBe('publicado');
    const voz = p.locator(`#relato-${await lugar.getAttribute('data-relato')}`);
    // Um sinal na janela: se a página recarregar, ele some
    await p.evaluate(() => ((window as any).mesmaPagina = true));
    const antes = await voz.locator('.voz__mensagens > .msg').count();
    const texto = `Mensagem do teste de navegador ${Date.now()}`;
    await lugar.locator('[data-campo]').fill(texto);
    await lugar.locator('[data-campo]').press('Enter');
    // Entra na voz na hora, antes mesmo de a gravação responder, e fica lá depois de guardada
    await expect.poll(() => voz.locator('.voz__mensagens > .msg').last().textContent()).toContain(texto);
    await expect.poll(() => voz.locator('.voz__mensagens > .msg').last().getAttribute('data-id')).toMatch(/^\d+$/);
    expect(await voz.locator('.voz__mensagens > .msg').count()).toBe(antes + 1);
    expect(await p.evaluate(() => (window as any).mesmaPagina)).toBe(true);
    // Na janela do pé, as mensagens ficam recolhidas: estão na voz, acima
    expect(await lugar.locator('.janela__mensagens').isVisible()).toBe(false);
    // Escolha 4: depois de publicado, a linha diz só o texto, sem ação
    const linha = lugar.locator('[data-linha-de-estado]');
    await expect.poll(() => linha.textContent()).toContain('Na memória · cada mensagem entra na hora');
    expect(await linha.locator('a, button:visible').count()).toBe(0);

    // E apagar pela janela tira da voz, também sem recarregar
    await lugar.locator('[data-mostrar-as-minhas]').click();
    const minha = lugar.locator('.janela__mensagens [data-msg]').filter({ hasText: texto });
    await minha.locator('.msg__menu summary').click();
    await minha.locator('[data-apagar]').click();
    await expect.poll(() => voz.locator('.voz__mensagens > .msg').count()).toBe(antes);
    expect(await voz.textContent()).not.toContain(texto);
    expect(await p.evaluate(() => (window as any).mesmaPagina)).toBe(true);
    // Recarregada, a página mostra o mesmo: nada ficou gravado
    await p.reload();
    expect(await p.locator(`#relato-${await lugar.getAttribute('data-relato')}`).textContent()).not.toContain(texto);
  }, 90_000);

  it('o relato que coube inteiro na abertura: a voz de quem olha está à vista desde a chegada, e a mensagem nova entra nela', async () => {
    const p = await abrir('giovanna', '/memorias/2001-carro-quebrou');
    const lugar = p.locator('[data-contar]');
    const relato = await lugar.getAttribute('data-relato');
    const voz = p.locator(`#relato-${relato}`);
    // MEM-33 (Gui, 1º/12): a voz aparece desde o início, mesmo repetindo o texto da abertura, e a linha da caixa já aponta para ela
    expect(await voz.isVisible()).toBe(true);
    expect(await voz.locator('.voz__mensagens > .msg').count()).toBeGreaterThan(0);
    expect(await lugar.locator('[data-ja]').textContent()).toContain('na sua voz, acima');
    expect(await lugar.locator(`[data-ja] a[href="#relato-${relato}"]`).count()).toBe(1);
    const texto = `Mensagem do teste de navegador ${Date.now()}`;
    await lugar.locator('[data-campo]').fill(texto);
    await lugar.locator('[data-campo]').press('Enter');
    await expect.poll(() => voz.textContent()).toContain(texto);
    expect(await voz.isVisible()).toBe(true);
    expect(await lugar.locator('[data-ja]').textContent()).toContain('na sua voz, acima');
    // Volta como estava: apaga a mensagem pela janela
    await expect.poll(() => voz.locator('.voz__mensagens > .msg').last().getAttribute('data-id')).toMatch(/^\d+$/);
    await lugar.locator('[data-mostrar-as-minhas]').click();
    const minha = lugar.locator('.janela__mensagens [data-msg]').filter({ hasText: texto });
    await minha.locator('.msg__menu summary').click();
    await minha.locator('[data-apagar]').click();
    await expect.poll(() => voz.textContent()).not.toContain(texto);
    await expect.poll(() => lugar.locator('[data-linha-de-estado]').textContent()).toContain('Na memória');
  }, 90_000);

  it('revisão MEM-31: a aba esquecida, com a conversa de antes, recebe o recado e não apaga a mensagem da outra', async () => {
    const abaA = await abrir('giovanna', '/memorias/2025-natal');
    const abaB = await abrir('giovanna', '/memorias/2025-natal');
    const lugarA = abaA.locator('[data-contar]');
    const lugarB = abaB.locator('[data-contar]');
    const relato = await lugarA.getAttribute('data-relato');
    const textoA = `Da primeira aba ${Date.now()}`;
    const textoB = `Da aba esquecida ${Date.now()}`;
    // A primeira aba manda e termina de gravar
    await lugarA.locator('[data-campo]').fill(textoA);
    await lugarA.locator('[data-campo]').press('Enter');
    await expect.poll(() => abaA.locator(`#relato-${relato} .voz__mensagens > .msg`).last().getAttribute('data-id')).toMatch(/^\d+$/);
    // A segunda, aberta antes, manda depois: recebe o recado de hoje, e a mensagem dela fica tracejada, sem ir
    await lugarB.locator('[data-campo]').fill(textoB);
    await lugarB.locator('[data-campo]').press('Enter');
    await expect.poll(() => lugarB.locator('[data-linha-de-estado]').textContent()).toContain('Esta memória mudou enquanto você editava. Abra de novo para ver como ficou.');
    // O espelho da voz se refaz no quadro seguinte: espera o tracejado no balão da mensagem desta aba (revisão MEM-32)
    const daAbaB = abaB.locator(`#relato-${relato} .voz__mensagens > .msg`).filter({ hasText: textoB });
    await expect.poll(() => daAbaB.getAttribute('data-nao-guardada')).not.toBeNull();
    // Recarregada, a página tem a mensagem da primeira aba, e a da segunda não foi gravada
    await abaB.reload();
    const voz = abaB.locator(`#relato-${relato}`);
    expect(await voz.textContent()).toContain(textoA);
    expect(await voz.textContent()).not.toContain(textoB);
    // E a primeira aba continua mandando em sequência: apaga a mensagem de teste pela janela
    await lugarA.locator('[data-mostrar-as-minhas]').click();
    const minha = lugarA.locator('.janela__mensagens [data-msg]').filter({ hasText: textoA });
    await minha.locator('.msg__menu summary').click();
    await minha.locator('[data-apagar]').click();
    await expect.poll(() => abaA.locator(`#relato-${relato}`).textContent()).not.toContain(textoA);
    await expect.poll(() => lugarA.locator('[data-linha-de-estado]').textContent()).toContain('Na memória');
    await abaA.reload();
    expect(await abaA.locator(`#relato-${relato}`).textContent()).not.toContain(textoA);
  }, 90_000);

  it('escolha 3: "Citar um trecho no meu relato" mostra "Citar" na voz e leva a citação para a caixa, sem sair da página', async () => {
    const p = await abrir('lucas-magno', '/memorias/2025-natal');
    // Sem escolher pelo menu, nenhum "Citar" à vista
    expect(await p.locator('.vozes .msg__citar:visible').count()).toBe(0);
    const voz = p.locator('.vozes .voz').filter({ has: p.locator('[data-escolher-trecho]') }).first();
    await voz.locator('.menu-acoes__botao').click();
    await voz.locator('[data-escolher-trecho]').click();
    const citar = voz.locator('.msg__citar:visible').first();
    expect(await citar.evaluate((b: Element) => b === document.activeElement)).toBe(true);
    await citar.click();
    const citando = p.locator('[data-contar] [data-citando]');
    expect(await citando.isVisible()).toBe(true);
    expect(p.url()).toBe(B + '/memorias/2025-natal');
  }, 60_000);

  it('escolha 8: a dica do Enter some no toque e fica no computador', async () => {
    const toque = await abrir('lucas-magno', '/memorias/2025-natal', 'toque');
    expect(await toque.locator('[data-contar] [data-dica]').isVisible()).toBe(false);
    const mouse = await abrir('lucas-magno', '/memorias/2025-natal');
    expect(await mouse.locator('[data-contar] [data-dica]').isVisible()).toBe(true);
  }, 60_000);

  it('sem script, o lugar de contar traz o recado de que o site não terminou de carregar, e a leitura fica inteira', async () => {
    const p = await abrir('lucas-magno', '/memorias/2025-natal', 'sem-script');
    expect(await p.locator('[data-contar] .sem-script').isVisible()).toBe(true);
    expect(await p.locator('[data-contar] [data-escrever]').isVisible()).toBe(false);
    expect(await p.locator('.vozes .voz').count()).toBeGreaterThan(1);
  }, 60_000);

  it('a página do relato sem ?por= leva ao lugar de contar, com a caixa à vista', async () => {
    const p = await abrir('lucas-magno', '/memorias/2025-natal/relato');
    expect(p.url()).toBe(B + '/memorias/2025-natal#contar');
    await expect.poll(() => p.locator('[data-contar] [data-campo]').isVisible()).toBe(true);
  }, 60_000);
});
