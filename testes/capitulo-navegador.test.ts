// O capítulo no navegador (MEM-23, 1º/12/2026): o capítulo novo numa tela, a edição com um "Salvar" e o
// primeiro clique numa memória achada pela busca.
//
// Precisa do servidor local no ar, com o acervo de exemplo, e do Playwright instalado na máquina:
//   npm run dev -- --port 4400
//   FORMULARIOS_SERVIDOR=http://localhost:4400 NODE_PATH=$(npm root -g) npx vitest run testes/capitulo-navegador.test.ts
// Sem FORMULARIOS_SERVIDOR, o arquivo inteiro é pulado (o build do Cloudflare não tem servidor nem navegador).
// Os casos que gravam criam capítulos com o título começando por "Capítulo navegador".
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// O projeto não tem os tipos do Node: os módulos entram assim para o tsc não acusar o import (como em apoio/d1.ts)
const NODE_MODULE = 'node:module';

const B = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.FORMULARIOS_SERVIDOR;

/* eslint-disable @typescript-eslint/no-explicit-any */
type Pagina = any;

describe.skipIf(!B)('o capítulo no navegador (MEM-23)', () => {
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

  /** Uma aba como a pessoa, com mouse (computador) ou com toque (celular) */
  async function abrir(pessoa: string, caminho: string, jeito: 'mouse' | 'toque' | 'sem-script' = 'mouse'): Promise<Pagina> {
    const ctx = await navegador.newContext(jeito === 'toque' ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 900 }, javaScriptEnabled: jeito !== 'sem-script' });
    abertos.push(ctx);
    await ctx.addCookies([{ name: 'como', value: pessoa, url: B }]);
    const pagina = await ctx.newPage();
    await pagina.goto(B + caminho);
    return pagina;
  }

  /** Busca na lista de memórias e devolve a primeira linha achada que ainda não está marcada */
  async function acharPelaBusca(p: Pagina) {
    const busca = p.locator('[data-busca-de-memoria] input');
    await busca.click();
    await busca.pressSequentially('a', { delay: 30 });
    const achada = p.locator('#lista-de-memorias .marcar:not([hidden])').filter({ has: p.locator('input:not(:checked)') }).first();
    await expect.poll(() => achada.count()).toBe(1);
    // Presa pelo id da memória: depois de marcar, "a primeira não marcada" já seria outra linha
    const id = await achada.locator('input').getAttribute('value');
    return p.locator('#lista-de-memorias .marcar').filter({ has: p.locator(`input[value="${id}"]`) });
  }

  describe('o primeiro clique numa memória achada pela busca', () => {
    it('com mouse, o primeiro clique marca a caixa (o campo de busca que perde o foco não move a lista)', async () => {
      const p = await abrir('gui', '/capitulos/natais/editar');
      const linha = await acharPelaBusca(p);
      await linha.locator('input').click();
      expect(await linha.locator('input').isChecked()).toBe(true);
      // E o segundo clique desmarca, como sempre
      await linha.locator('input').click();
      expect(await linha.locator('input').isChecked()).toBe(false);
    }, 60_000);

    it('no toque, também marca no primeiro toque', async () => {
      const p = await abrir('gui', '/capitulos/natais/editar', 'toque');
      const linha = await acharPelaBusca(p);
      await linha.locator('input').tap();
      expect(await linha.locator('input').isChecked()).toBe(true);
    }, 60_000);

    it('pelo teclado, Tab da busca até a memória achada e espaço marca', async () => {
      const p = await abrir('gui', '/capitulos/natais/editar');
      const linha = await acharPelaBusca(p);
      // A achada sobe para logo abaixo da busca: o Tab seguinte (depois do recado da situação, que não recebe foco) é ela
      await p.keyboard.press('Tab');
      expect(await p.evaluate(() => (document.activeElement as HTMLInputElement | null)?.closest('.marcar')?.textContent)).toBe(await linha.textContent());
      await p.keyboard.press('Space');
      expect(await linha.locator('input').isChecked()).toBe(true);
    }, 60_000);
  });
  const valorDoRecolhido = (p: Pagina) => p.locator('[data-recolhido-valor]').textContent();
  const linhaDeEstado = (p: Pagina) => p.locator('[data-edicao-do-capitulo] [data-linha-de-estado]');

  describe('o capítulo novo numa tela', () => {
    it('sem trilha nem "Continuar": o título, "Como as memórias entram?", o recolhido com o valor de sempre e "Criar capítulo"', async () => {
      const p = await abrir('gui', '/capitulos/novo');
      expect(await p.locator('.etapas, [data-etapa-continuar]').count()).toBe(0);
      // A linha de estado fica sempre à vista e diz o que "Criar capítulo" faz (Gui, 8/12)
      expect(await p.locator('[data-linha-de-estado]').textContent()).toContain('Nada guardado ainda · vale quando tocar em “Criar capítulo”');
      expect(await valorDoRecolhido(p)).toBe('Solto · toda a família vê');
      expect(await p.locator('[data-recolhido]').getAttribute('open')).toBeNull();
      // O texto de abertura vazio fica recolhido
      expect(await p.locator('textarea[name="abertura"]').isVisible()).toBe(false);
      expect((await p.locator('form .acoes button[type="submit"]').textContent()).trim()).toBe('Criar capítulo');
      // "Mudar" abre as duas perguntas no lugar, e o valor acompanha a escolha
      await p.click('[data-recolhido] > summary');
      expect(await p.locator('legend', { hasText: 'Onde ele se encaixa?' }).isVisible()).toBe(true);
      await p.fill('input[name="temas"]', 'varanda, verão');
      await p.locator('input[name="visibilidade"][value="nucleos"]').check({ force: true });
      await p.locator('[data-recolhido] input[type="checkbox"][name="nucleos"]').first().check({ force: true });
      expect(await valorDoRecolhido(p)).toMatch(/^Solto · temas: varanda, verão · só \S.* vê$/);
    }, 60_000);

    it('o campo obrigatório dentro do recolhido fechado abre o recolhido quando o navegador segura o envio', async () => {
      const p = await abrir('gui', '/capitulos/novo');
      await p.fill('input[name="titulo"]', 'Capítulo navegador: segura');
      await p.click('[data-recolhido] > summary');
      await p.locator('input[name="visibilidade"][value="nucleos"]').check({ force: true });
      const caixa = p.locator('[data-recolhido] input[type="checkbox"][name="nucleos"]').first();
      await caixa.evaluate((el: HTMLInputElement) => el.setCustomValidity('Escolha uma família.'));
      await p.click('[data-recolhido] > summary');
      expect(await p.locator('[data-recolhido]').getAttribute('open')).toBeNull();
      await p.click('form .acoes button[type="submit"]');
      expect(await p.locator('[data-recolhido]').getAttribute('open')).not.toBeNull();
    }, 60_000);

    it('funciona sem script: cria o capítulo com o formulário comum', async () => {
      const p = await abrir('gui', '/capitulos/novo', 'sem-script');
      const titulo = `Capítulo navegador sem script ${Date.now() % 100000}`;
      await p.fill('input[name="titulo"]', titulo);
      await p.click('form .acoes button[type="submit"]');
      await p.waitForURL(/\/capitulos\/[^/]+\?ok=/);
      expect(await p.locator('h1').first().textContent()).toContain(titulo);
    }, 60_000);
  });

  describe('a edição com um "Salvar"', () => {
    it('quem pode editar: as memórias antes, "Sobre o capítulo" recolhido, a linha em repouso até mexer, e as duas partes num salvar', async () => {
      const p = await abrir('gui', '/capitulos/novo');
      const titulo = `Capítulo navegador ${Date.now() % 100000}`;
      await p.fill('input[name="titulo"]', titulo);
      await p.click('form .acoes button[type="submit"]');
      await p.waitForURL(/\/capitulos\/[^/]+\?ok=/);
      const id = new URL(p.url()).pathname.split('/').pop();
      await p.goto(`${B}/capitulos/${id}/editar`);
      const ordem = await p.locator('[data-edicao-do-capitulo] h2').allTextContents();
      expect(ordem).toEqual(['Memórias do capítulo', 'Sobre o capítulo']);
      expect(await p.locator('[data-sobre-o-capitulo] > summary .recolhido__valor').textContent()).toBe(`${titulo} · reunido`);
      expect(await p.locator('[data-edicao-do-capitulo] button[type="submit"]').allTextContents()).toEqual(['Salvar']);
      // A linha fica sempre à vista: em repouso, o que "Salvar" faz (Gui, 8/12)
      expect(await linhaDeEstado(p).textContent()).toContain('Nada mudou ainda · vale quando tocar em “Salvar”');
      // A busca não muda o capítulo
      const linha = await acharPelaBusca(p);
      expect(await linhaDeEstado(p).textContent()).toContain('Nada mudou ainda');
      await linha.locator('input').click();
      expect(await linhaDeEstado(p).textContent()).toContain('Você mudou este capítulo · falta salvar');
      // "Sobre o capítulo" abre no lugar, e a ficha vai no mesmo pedido
      await p.click('[data-sobre-o-capitulo] > summary');
      await p.fill('input[name="titulo"]', `${titulo} mudado`);
      await p.click('[data-edicao-do-capitulo] button[type="submit"]');
      await p.waitForURL(new RegExp(`/capitulos/${id}\\?ok=`));
      expect(new URL(p.url()).searchParams.get('ok')).toBe('Salvo.');
      expect(await p.locator('h1').first().textContent()).toContain(`${titulo} mudado`);
      await p.goto(`${B}/capitulos/${id}/editar`);
      expect(await p.locator('#lista-de-memorias input:checked').count()).toBe(1);
    }, 90_000);

    it('quem não criou e não é administrador: só as memórias, com o mesmo "Salvar" e a frase de hoje sobre a ficha', async () => {
      const p = await abrir('elizete', '/capitulos/natais/editar');
      expect(await p.locator('[data-edicao-do-capitulo] h2').allTextContents()).toEqual(['Memórias do capítulo']);
      expect(await p.locator('input[name="titulo"]').count()).toBe(0);
      expect(await p.locator('[data-edicao-do-capitulo] > .dica').textContent()).toBe('Só quem criou o capítulo e os administradores podem alterá-lo.');
      expect(await p.locator('[data-edicao-do-capitulo] button[type="submit"]').allTextContents()).toEqual(['Salvar']);
    }, 60_000);

    it('capítulo por período e época: só "Sobre o capítulo", aberto, sem memórias', async () => {
      const p = await abrir('gui', '/capitulos/os-anos-90/editar');
      expect(await p.locator('#lista-de-memorias, [data-sobre-o-capitulo]').count()).toBe(0);
      expect(await p.locator('input[name="titulo"]').isVisible()).toBe(true);
      expect(await p.locator('[data-edicao-do-capitulo] button[type="submit"]').allTextContents()).toEqual(['Salvar']);
    }, 60_000);

    it('o capítulo reunido que vira "Por período" desliga a lista das memórias, que não vai no pedido', async () => {
      const p = await abrir('gui', '/capitulos/natais/editar');
      await p.click('[data-sobre-o-capitulo] > summary');
      await p.locator('input[name="modo"][value="periodo"]').check({ force: true });
      expect(await p.locator('[data-memorias-do-capitulo]').evaluate((f: HTMLFieldSetElement) => f.disabled)).toBe(true);
      expect(await p.locator('[data-memorias-fora]').isVisible()).toBe(true);
      await p.locator('input[name="modo"][value="reunido"]').check({ force: true });
      expect(await p.locator('[data-memorias-do-capitulo]').evaluate((f: HTMLFieldSetElement) => f.disabled)).toBe(false);
    }, 60_000);
  });

  describe('o cartão aberto de um laço, na edição da pessoa', () => {
    it('a linha “Você mudou este laço · falta salvar” aparece ao mexer e some no “Cancelar”; o “Adicionar” não tem a linha', async () => {
      const p = await abrir('gui', '/pessoas/giovanna/editar', 'toque');
      expect(await p.locator('details[data-adicionar] [data-linha-de-estado]').count()).toBe(0);
      const cartao = p.locator('details[data-editar]').filter({ has: p.locator('[data-linha-de-estado]') }).first();
      await cartao.locator('> summary').tap();
      const form = cartao.locator('form:has([data-linha-de-estado])');
      const linha = form.locator('[data-linha-de-estado]');
      expect(await linha.isVisible()).toBe(false);
      await form.locator('label:has(input[type="radio"]:not(:checked))').first().tap();
      expect(await linha.textContent()).toContain('Você mudou este laço · falta salvar');
      // Junto do "Salvar" do cartão, logo depois da barra
      expect(await form.locator('.acoes + [data-linha-de-estado]').count()).toBe(1);
      await form.locator('[data-editar-cancelar]').tap();
      expect(await linha.isVisible()).toBe(false);
    }, 60_000);
  });
});
