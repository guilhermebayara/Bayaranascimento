// "Editar memória" no navegador (MEM-43, Gui, 2/12/2026): a ordem das fotos mudada só pelo teclado e salva num pedido
// só, e a barra de ações presa embaixo da janela (MEM-50, parte 2) sem cobrir o campo com foco nem o fim da página.
// Da revisão MEM-44: o cadastro de pessoa nova pela tela de editar e a lista travada, que não se arrasta.
// A barra própria da MEM-43 ([data-barra-do-salvar]) saiu na MEM-50; o arquivo seguiu esperando por ela até a QA
// de 7/12, quando passou a esperar a barra de ações (.editar__barra, que o script mostra, e .barra-de-acoes).
//
// Precisa do servidor local no ar e do Playwright instalado na máquina:
//   npm run dev -- --port 4400
//   FORMULARIOS_SERVIDOR=http://localhost:4400 NODE_PATH=$(npm root -g) npx vitest run testes/editar-memoria-navegador.test.ts
// Sem FORMULARIOS_SERVIDOR, o arquivo inteiro é pulado (o build do Cloudflare não tem servidor nem navegador).
// Os casos gravam no banco local: memórias com o título começando por "Editar navegador".
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// O projeto não tem os tipos do Node: os módulos entram assim para o tsc não acusar o import (como em apoio/d1.ts)
const NODE_MODULE = 'node:module';

const B = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.FORMULARIOS_SERVIDOR;

/* eslint-disable @typescript-eslint/no-explicit-any */
describe.skipIf(!B)('"Editar memória" no navegador (MEM-43)', () => {
  let navegador: any;
  let lerArquivo: (caminho: string) => Uint8Array;
  const abertos: any[] = [];
  const serie = Date.now() % 100000;

  beforeAll(async () => {
    const { createRequire } = (await import(/* @vite-ignore */ NODE_MODULE)) as { createRequire(de: string): (modulo: string) => any };
    const requerer = createRequire(import.meta.url);
    navegador = await requerer('playwright').chromium.launch();
    lerArquivo = requerer('node:fs').readFileSync;
  }, 60_000);
  afterAll(async () => {
    for (const c of abertos) await c.close().catch(() => undefined);
    await navegador?.close();
  });

  /** O computador com mouse: 1280 px, sem toque */
  async function comoNoComputador(pessoa: string) {
    const ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    abertos.push(ctx);
    await ctx.addCookies([{ name: 'como', value: pessoa, url: B }]);
    return ctx;
  }

  /** Uma memória publicada do Gui com três fotos de exemplo, a primeira na linha do tempo */
  async function memoriaComTresFotos(ctx: any, titulo: string) {
    const fotos: number[] = [];
    for (const nome of ['chico-1', 'chico-2', 'chico-3']) {
      const r = await ctx.request.post(`${B}/api/fotos`, { headers: { Origin: B! }, multipart: { foto: { name: `${nome}.jpg`, mimeType: 'image/jpeg', buffer: lerArquivo(`exemplos/fotos/${nome}.jpg`) } } });
      expect(r.status()).toBe(201);
      fotos.push((await r.json()).id);
    }
    const r = await ctx.request.post(`${B}/api/memorias`, {
      headers: { Origin: B!, 'Content-Type': 'application/json' },
      data: {
        titulo, ano: 2013, tipo: 'viagem', situacao: 'publicada', pessoas: ['gui'],
        fotosMostradas: fotos, fotos: fotos.map((id, n) => ({ id, principal: n === 0 })), envio: `${titulo} criação`,
      },
    });
    expect(r.status()).toBe(201);
    return { id: (await r.json()).id as string, fotos };
  }

  /** A barra de ações aparece quando o script da página está ligado (data-espera-o-script) */
  const BARRA_PRONTA = '.editar__barra:not([hidden]) .barra-de-acoes';

  const ordemNaTela = async (p: any) => (await p.locator('[data-fotos-da-memoria] [data-foto]').evaluateAll((li: HTMLElement[]) => li.map((l) => Number(l.dataset.fotoId)))) as number[];

  it('só pelo teclado, as fotos mudam de ordem e de principal, e "Salvar" grava tudo num pedido', async () => {
    const ctx = await comoNoComputador('gui');
    const { id, fotos } = await memoriaComTresFotos(ctx, `Editar navegador: ordem ${serie}`);
    const p = await ctx.newPage();
    await p.goto(`${B}/memorias/${id}/editar`);
    await p.locator(BARRA_PRONTA).waitFor();
    expect(await ordemNaTela(p)).toEqual(fotos);

    // A primeira abre a memória e fica no alto: ela não tem "Subir" nem "Descer"
    expect(await p.locator(`[data-foto-id="${fotos[0]}"]`).getAttribute('data-e-a-principal')).toBe('');
    expect(await p.locator(`[data-foto-id="${fotos[0]}"] [data-mover="-1"]`).isVisible()).toBe(false);
    // O foco chega ao "Subir" da terceira foto, e Enter a leva para cima: o foco anda junto com a foto
    const terceira = p.locator(`[data-foto-id="${fotos[2]}"]`);
    await terceira.locator('[data-mover="-1"]').focus();
    await p.keyboard.press('Enter');
    expect(await ordemNaTela(p)).toEqual([fotos[0], fotos[2], fotos[1]]);
    expect(await p.evaluate(() => document.activeElement?.closest('[data-foto]')?.getAttribute('data-foto-id'))).toBe(String(fotos[2]));
    // Ela não passa à frente da principal: o "Subir" fica apagado, e o foco passa para o "Descer"
    expect(await terceira.locator('[data-mover="-1"]').isDisabled()).toBe(true);
    expect(await p.evaluate(() => document.activeElement?.getAttribute('data-mover'))).toBe('1');
    await expect.poll(() => p.locator('[data-voz-das-fotos]').textContent()).toMatch(/^Foto 2 de 3/);
    // Pelo teclado, a segunda foto vira a da linha do tempo e sobe para o alto, com o foco no rádio dela
    const segunda = p.locator(`[data-foto-id="${fotos[1]}"]`);
    await segunda.locator('[data-principal]').focus();
    await p.keyboard.press('Space');
    expect(await ordemNaTela(p)).toEqual([fotos[1], fotos[0], fotos[2]]);
    expect(await p.evaluate(() => document.activeElement?.closest('[data-foto]')?.getAttribute('data-foto-id'))).toBe(String(fotos[1]));
    // E a terceira sobe de novo, para logo depois da principal
    await terceira.locator('[data-mover="-1"]').focus();
    await p.keyboard.press('Enter');
    expect(await ordemNaTela(p)).toEqual([fotos[1], fotos[2], fotos[0]]);

    // "Salvar" pelo teclado: um pedido só, com a ordem nova, a principal e a versão lida
    const pedidos: any[] = [];
    p.on('request', (r: any) => new URL(r.url()).pathname === '/api/memorias' && pedidos.push(r.postDataJSON()));
    await p.locator('[data-salvar]').focus();
    await Promise.all([p.waitForURL(new RegExp(`/memorias/${id}\\?ok=`)), p.keyboard.press('Enter')]);
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0].fotos.map((f: { id: number; principal: boolean }) => [f.id, f.principal])).toEqual([[fotos[1], true], [fotos[2], false], [fotos[0], false]]);
    expect(typeof pedidos[0].versao).toBe('number');

    // Reaberta, a tela mostra o que foi gravado
    const reaberta = await ctx.newPage();
    await reaberta.goto(`${B}/memorias/${id}/editar`);
    expect(await ordemNaTela(reaberta)).toEqual([fotos[1], fotos[2], fotos[0]]);
    expect(await reaberta.locator(`[data-foto-id="${fotos[1]}"] [data-principal]`).isChecked()).toBe(true);
  }, 120_000);

  it('com o mouse, a barra de ações presa embaixo nunca cobre o campo com foco nem o fim da página', async () => {
    const ctx = await comoNoComputador('gui');
    const { id } = await memoriaComTresFotos(ctx, `Editar navegador: barra ${serie}`);
    const p = await ctx.newPage();
    await p.goto(`${B}/memorias/${id}/editar`);
    const barra = p.locator('.barra-de-acoes');
    await p.locator(BARRA_PRONTA).waitFor();
    expect(await barra.evaluate((b: HTMLElement) => getComputedStyle(b).position)).toBe('fixed');
    // Tab por todos os campos, do título até "Salvar": nenhum fica atrás da barra
    await p.locator('input[name="titulo"]').focus();
    for (let i = 0; i < 200; i++) {
      const foco = await p.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const b = document.querySelector<HTMLElement>('.barra-de-acoes')!;
        const r = el.getBoundingClientRect();
        return { dentro: b.contains(el), baixo: r.bottom, topoDaBarra: b.getBoundingClientRect().top, salvar: el.matches('[data-salvar]'), visivel: r.height > 0 };
      });
      if (foco.salvar) break;
      if (!foco.dentro && foco.visivel) expect(foco.baixo, `campo ${i}`).toBeLessThanOrEqual(foco.topoDaBarra + 1);
      await p.keyboard.press('Tab');
    }
    expect(await p.evaluate(() => (document.activeElement as HTMLElement).matches('[data-salvar]'))).toBe(true);
    // No fim da página, "Quem pode ver?" termina acima da barra: ela não cobre nada
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const fim = await p.evaluate(() => {
      const ultimo = document.querySelector<HTMLElement>('#quem-pode-ver')!.getBoundingClientRect();
      return { ultimoBaixo: ultimo.bottom, topoDaBarra: document.querySelector<HTMLElement>('.barra-de-acoes')!.getBoundingClientRect().top };
    });
    expect(fim.ultimoBaixo).toBeLessThanOrEqual(fim.topoDaBarra + 1);
  }, 120_000);

  // Revisão MEM-44: o botão aparecia e não fazia nada. Agora é a mesma peça da nova memória
  it('"Adicionar alguém que não está no acervo" cadastra a pessoa nova pela tela de editar', async () => {
    const ctx = await comoNoComputador('gui');
    const { id } = await memoriaComTresFotos(ctx, `Editar navegador: pessoa nova ${serie}`);
    const p = await ctx.newPage();
    await p.goto(`${B}/memorias/${id}/editar`);
    await p.locator(BARRA_PRONTA).waitFor();
    await p.locator('[data-adicionar-pessoa]').click();
    const linha = p.locator('[data-nova-pessoa]');
    expect(await linha.count()).toBe(1);
    // A linha nasce com o foco no nome, como na nova memória
    expect(await p.evaluate(() => document.activeElement?.matches('[data-nova-pessoa] [data-nome]'))).toBe(true);
    const nome = `Tia Editada ${serie}`;
    await p.keyboard.type(nome);
    await linha.locator('[data-tratamento-novo][value="ela"]').check({ force: true });

    const pedidos: any[] = [];
    p.on('request', (r: any) => new URL(r.url()).pathname === '/api/memorias' && pedidos.push(r.postDataJSON()));
    await Promise.all([p.waitForURL(new RegExp(`/memorias/${id}\\?ok=`)), p.locator('[data-salvar]').click()]);
    expect(pedidos[0].novasPessoas).toEqual([{ nome, tratamento: 'ela' }]);

    // Reaberta, a pessoa nova está no acervo e marcada em "Quem estava?"
    const reaberta = await ctx.newPage();
    await reaberta.goto(`${B}/memorias/${id}/editar`);
    const marcada = reaberta.locator('[data-quem-estava] input[type="checkbox"]:checked');
    const nomes = await marcada.evaluateAll((cs: HTMLInputElement[]) => cs.map((c) => c.closest('label')?.textContent?.trim() ?? ''));
    expect(nomes.some((n: string) => n.includes(nome))).toBe(true);
  }, 120_000);

  // Revisão MEM-44: o administrador que só corrige os dados não muda a ordem, nem arrastando com o mouse
  it('na lista travada, arrastar com o mouse não muda a ordem das fotos', async () => {
    const gui = await comoNoComputador('gui');
    const { id, fotos } = await memoriaComTresFotos(gui, `Editar navegador: travada ${serie}`);
    const magno = await comoNoComputador('lucas-magno');
    const p = await magno.newPage();
    await p.goto(`${B}/memorias/${id}/editar`);
    await p.locator(BARRA_PRONTA).waitFor();
    expect(await p.locator('[data-fotos-da-memoria]').getAttribute('data-travadas')).toBe('');
    // Arrasta a terceira foto para cima da segunda, pelo meio da foto (as duas na tela, para o mouse alcançar)
    await p.locator(`[data-foto-id="${fotos[1]}"]`).evaluate((li: HTMLElement) => li.scrollIntoView({ block: 'start' }));
    const de = await p.locator(`[data-foto-id="${fotos[2]}"] .foto-em-fila__foto`).boundingBox();
    const para = await p.locator(`[data-foto-id="${fotos[1]}"] .foto-em-fila__foto`).boundingBox();
    await p.mouse.move(de.x + de.width / 2, de.y + de.height / 2);
    await p.mouse.down();
    for (let i = 1; i <= 10; i++) await p.mouse.move(de.x + de.width / 2, de.y + de.height / 2 + ((para.y - de.y) * i) / 10);
    await p.mouse.up();
    expect(await ordemNaTela(p)).toEqual(fotos);
    expect(await p.locator('[data-arrastando]').count()).toBe(0);
  }, 120_000);
});
