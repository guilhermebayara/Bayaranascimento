// Revisão MEM-63, achados 5 e 8, no navegador: a conversa não perde o texto que falhou e não cancela a espera de outra
// pessoa. O texto que não foi gravado fica na aba, por quem registra, memória e pessoa em cujo nome se escreve, até a
// gravação confirmar. Um texto por outra pessoa, sem rede, não cancela a espera do anterior.
//
// Precisa do servidor local no ar, com o acervo de exemplo, e do Playwright instalado na máquina:
//   npm run dev -- --port 4321
//   MEM63_SERVIDOR=http://localhost:4321 NODE_PATH=$(npm root -g) npx vitest run testes/mem63-navegador.test.ts
// Sem MEM63_SERVIDOR, o arquivo inteiro é pulado, como a revisao-z2-navegador. Os casos gravam no banco local
// mensagens que começam por "MEM63".
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const NODE_MODULE = 'node:module';
const B = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.MEM63_SERVIDOR;
const MEMORIA = '2026-jantar-de-casamento';

/* eslint-disable @typescript-eslint/no-explicit-any */
describe.skipIf(!B)('MEM-63 no navegador: o texto que não foi gravado', () => {
  let navegador: any;
  const abertos: any[] = [];
  beforeAll(async () => {
    const { createRequire } = (await import(/* @vite-ignore */ NODE_MODULE)) as { createRequire(de: string): (modulo: string) => any };
    navegador = await createRequire(import.meta.url)('playwright').chromium.launch();
  }, 60_000);
  afterAll(async () => {
    for (const c of abertos) await c.close().catch(() => undefined);
    await navegador?.close();
  });

  /** O Gui, com os envios da conversa anotados e o 502 que o teste liga e desliga */
  async function doGui() {
    const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 } });
    abertos.push(ctx);
    await ctx.addCookies([{ name: 'como', value: 'gui', url: B }]);
    const pagina = await ctx.newPage();
    const estado = { modo: 'ok' as 'ok' | '502', envios: [] as { por: string; novas: string[] }[] };
    await pagina.route('**/api/relatos', async (rota: any) => {
      if (rota.request().method() !== 'POST') return rota.continue();
      const corpo = JSON.parse(rota.request().postData());
      estado.envios.push({ por: corpo.por, novas: (corpo.mensagens ?? []).filter((m: any) => !m.id).map((m: any) => m.texto) });
      if (estado.modo === '502') return rota.fulfill({ status: 502, contentType: 'application/json', body: '{}' });
      return rota.continue();
    });
    const escrever = async (texto: string) => {
      await pagina.fill('[data-papo] textarea', texto);
      await pagina.keyboard.press('Enter');
    };
    /** Os balões com a marca: quem, se foi gravado e o sinal */
    const baloes = (marca: string) =>
      pagina.evaluate(
        (m: string) => [...document.querySelectorAll<HTMLElement>('[data-msg]')].filter((li) => li.textContent?.includes(m)).map((li) => ({ por: li.dataset.por, gravada: Boolean(li.dataset.id), sinal: li.querySelector<HTMLElement>('[data-sinal]')?.dataset.sinal ?? null, texto: li.querySelector('[data-texto]')?.textContent })),
        marca,
      );
    const aba = () => pagina.evaluate(() => Object.keys(sessionStorage).sort());
    return { ctx, pagina, estado, escrever, baloes, aba };
  }

  it('o texto que recebeu 502 continua depois de recarregar, e a cópia só sai da aba quando é gravado', async () => {
    const gui = await doGui();
    await gui.pagina.goto(`${B}/memorias/${MEMORIA}`);
    const marca = `MEM63 502 ${Date.now()}`;
    gui.estado.modo = '502';
    await gui.escrever(marca);
    await gui.pagina.waitForTimeout(800);
    expect(await gui.aba()).toEqual([`conversa-pendente:dono=gui:${MEMORIA}:gui:/memorias/${MEMORIA}`]);
    gui.estado.modo = 'ok';
    await gui.pagina.reload();
    await gui.pagina.waitForTimeout(500);
    expect(await gui.baloes(marca)).toEqual([{ por: 'gui', gravada: false, sinal: 'falhou', texto: marca }]);
    // Recarregar de novo não perde nada: a cópia continua até gravar
    await gui.pagina.reload();
    await gui.pagina.waitForTimeout(500);
    expect(await gui.baloes(marca)).toHaveLength(1);
    const antes = gui.estado.envios.length;
    await gui.pagina.locator('[data-msg]:has([data-sinal="falhou"]) [data-tentar]').first().click();
    await gui.pagina.waitForTimeout(1500);
    expect(gui.estado.envios.slice(antes)).toEqual([{ por: 'gui', novas: [marca] }]);
    expect((await gui.baloes(marca))[0]).toMatchObject({ gravada: true, sinal: 'enviada' });
    expect(await gui.aba()).toEqual([]);
  }, 60_000);

  it('sem rede, o texto por outra pessoa não cancela a espera do anterior: os dois vão quando a rede volta', async () => {
    const gui = await doGui();
    await gui.pagina.goto(`${B}/memorias/${MEMORIA}`);
    const marca = `MEM63 rede ${Date.now()}`;
    await gui.ctx.setOffline(true);
    await gui.escrever(`${marca} pelo Gui`);
    await gui.pagina.waitForTimeout(500);
    await gui.pagina.evaluate(() => document.querySelector<HTMLButtonElement>('[data-folha-por] [data-por="aguilar"]')!.click());
    await gui.escrever(`${marca} pelo Aguilar`);
    await gui.pagina.waitForTimeout(500);
    expect(await gui.aba()).toEqual([`conversa-pendente:dono=gui:${MEMORIA}:aguilar:/memorias/${MEMORIA}`, `conversa-pendente:dono=gui:${MEMORIA}:gui:/memorias/${MEMORIA}`]);
    const antes = gui.estado.envios.length;
    await gui.ctx.setOffline(false);
    await gui.pagina.evaluate(() => dispatchEvent(new Event('online')));
    await gui.pagina.waitForTimeout(2500);
    expect(gui.estado.envios.slice(antes)).toEqual(expect.arrayContaining([{ por: 'gui', novas: [`${marca} pelo Gui`] }, { por: 'aguilar', novas: [`${marca} pelo Aguilar`] }]));
    await gui.pagina.reload();
    await gui.pagina.waitForTimeout(500);
    expect((await gui.baloes(marca)).map((b) => [b.por, b.gravada])).toEqual([
      ['gui', true],
      ['aguilar', true],
    ]);
    expect(await gui.aba()).toEqual([]);
  }, 60_000);

  it('a Giovanna, na mesma aba, não recebe o texto que o Gui deixou', async () => {
    const gui = await doGui();
    await gui.pagina.goto(`${B}/memorias/${MEMORIA}`);
    const marca = `MEM63 dono ${Date.now()}`;
    gui.estado.modo = '502';
    await gui.escrever(marca);
    await gui.pagina.waitForTimeout(800);
    // A troca de pessoa no topo, na mesma aba
    await gui.ctx.addCookies([{ name: 'como', value: 'giovanna', url: B }]);
    await gui.pagina.reload();
    await gui.pagina.waitForTimeout(500);
    expect(await gui.baloes(marca)).toEqual([]);
    expect(await gui.aba()).toEqual([]);
  }, 60_000);
});
