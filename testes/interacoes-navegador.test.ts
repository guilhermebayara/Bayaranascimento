import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const NODE_MODULE = 'node:module';
const base = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.INTERACOES_SERVIDOR;

describe.skipIf(!base)('interações no navegador', () => {
  let navegador: any;

  beforeAll(async () => {
    const endereco = new URL(base!);
    if (endereco.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(endereco.hostname)) {
      throw new Error('As interações usam o servidor local com o acervo de exemplo.');
    }
    const { createRequire } = await import(/* @vite-ignore */ NODE_MODULE);
    const { chromium } = createRequire(import.meta.url)('playwright');
    navegador = await chromium.launch();
  }, 30_000);
  afterAll(async () => navegador?.close());

  it('a lupa abre a folha no Explorar, e os dois controles ficam fora da TV e da página da própria busca', async () => {
    const pagina = await navegador.newPage({ viewport: { width: 1280, height: 800 } });
    try {
      await pagina.goto(new URL('/explorar', base).href);
      const lupa = pagina.getByRole('link', { name: 'Procurar', exact: true });
      const folha = pagina.getByRole('dialog', { name: 'Procurar nas memórias', includeHidden: true });
      expect(await lupa.isVisible()).toBe(true);
      await lupa.click();
      await folha.waitFor({ state: 'visible' });

      for (const caminho of ['/explorar?ver=tv', '/explorar?ver=tv&sala=1']) {
        expect((await pagina.goto(new URL(caminho, base).href))?.status()).toBe(200);
        expect(await pagina.locator('[data-passo]').count()).toBeGreaterThan(0);
        expect(await pagina.getByRole('link', { name: 'Procurar', exact: true, includeHidden: true }).count()).toBe(0);
        expect(await folha.count()).toBe(0);
      }

      expect((await pagina.goto(new URL('/busca', base).href))?.status()).toBe(200);
      expect(await folha.count()).toBe(0);
    } finally {
      await pagina.close();
    }
  }, 30_000);
});
