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

      await pagina.context().addCookies([{ name: 'como', value: 'giovanna', url: base }]);
      await pagina.goto(new URL('/explorar?q=apartamento+novo', base).href);
      expect(await pagina.locator('main a[href="/memorias/2024-ceia-so-nossa"]').count()).toBeGreaterThan(0);
      expect(await pagina.locator('main a[href="/memorias/1992-chegada-do-gui"]').count()).toBe(0);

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

  async function abrirArvore() {
    const contexto = await navegador.newContext({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    });
    const pagina = await contexto.newPage();
    await contexto.addCookies([{ name: 'como', value: 'gui', url: base }]);
    const resposta = await pagina.goto(new URL('/arvore', base).href);
    expect(resposta?.status()).toBe(200);
    const cartao = pagina.locator('[data-mapa] a[data-id="gui"]');
    await cartao.waitFor({ state: 'visible' });
    const ficha = pagina.locator('[data-ficha-do-foco]');
    const abrir = () => cartao.tap();
    const fechar = ficha.getByRole('button', { name: 'Fechar', exact: true });
    return { contexto, pagina, cartao, ficha, abrir, fechar };
  }

  async function vazioDoMapa(pagina: any) {
    return pagina.locator('[data-mapa]').evaluate((mapa: HTMLElement) => {
      const caixa = mapa.getBoundingClientRect();
      for (let y = Math.max(20, caixa.top + 20); y < Math.min(innerHeight, caixa.bottom) - 70; y += 20) {
        for (let x = Math.max(20, caixa.left + 20); x < Math.min(innerWidth, caixa.right) - 65; x += 20) {
          const livre = [x, x + 55].every((ponto) => {
            const alvo = document.elementFromPoint(ponto, y);
            return alvo && mapa.contains(alvo) && !alvo.closest('a, button, .ramo, [data-sobre-o-mapa]');
          });
          if (livre) return { x, y };
        }
      }
      throw new Error('Não encontrei dois pontos vazios para o arrasto no mapa.');
    });
  }

  it('a árvore abre sem ficha e mostra a da pessoa tocada', async () => {
    const { contexto, ficha, abrir } = await abrirArvore();
    try {
      expect(await ficha.isVisible()).toBe(false);
      await abrir();
      await ficha.getByRole('link', { name: 'Ver a página', exact: true }).waitFor();
      expect(await ficha.getByRole('link', { name: 'Ver a página', exact: true }).getAttribute('href')).toBe('/pessoas/gui');
    } finally {
      await contexto.close();
    }
  });

  it('a ficha fecha pelo botão e por Esc, com o foco de volta ao cartão', async () => {
    const { contexto, pagina, cartao, ficha, abrir, fechar } = await abrirArvore();
    try {
      await abrir();
      await fechar.tap();
      expect(await ficha.isVisible()).toBe(false);
      await abrir();
      await fechar.focus();
      await pagina.keyboard.press('Escape');
      expect(await ficha.isVisible()).toBe(false);
      expect(await cartao.evaluate((no: HTMLElement) => no === document.activeElement)).toBe(true);
    } finally {
      await contexto.close();
    }
  });

  it('arrastar a árvore com o dedo move o mapa e o clique logo depois mantém a ficha', async () => {
    const { contexto, pagina, ficha, abrir } = await abrirArvore();
    try {
      await abrir();
      const camada = pagina.locator('[data-camada]');
      const posicao = () => camada.evaluate((no: HTMLElement) => getComputedStyle(no).transform);
      const antes = await posicao();
      const { x, y } = await vazioDoMapa(pagina);
      const toque = await contexto.newCDPSession(pagina);
      await toque.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await toque.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 55, y }] });
      await toque.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      // Simula o clique de compatibilidade que pode chegar depois do gesto.
      await pagina.locator('[data-mapa]').dispatchEvent('click', { bubbles: true });
      expect(await posicao()).not.toBe(antes);
      expect(await ficha.isVisible()).toBe(true);
      // Depois da janela do gesto, o clique no vazio volta a fechar. O clique vai direto ao mapa: um toque
      // pelo touchscreen sofre o ajuste de toque do Chromium em modo celular (cai no botão mais perto) e,
      // logo depois do arrasto pelo CDP, nem vira clique.
      await pagina.waitForTimeout(400);
      await pagina.locator('[data-mapa]').dispatchEvent('click', { bubbles: true });
      await ficha.waitFor({ state: 'hidden', timeout: 2000 });
    } finally {
      await contexto.close();
    }
  });

  it('o histórico mostra e restaura só as versões que a pessoa pode ver', async () => {
    const autora = await navegador.newContext();
    const citada = await navegador.newContext();
    const outra = await navegador.newContext();
    const url = (caminho: string) => new URL(caminho, base).href;
    const origem = { Origin: new URL(base!).origin };
    const rascunho = 'MEM-58: título privado do rascunho';
    const publicada = 'MEM-58: título publicado antes';
    const atual = 'MEM-58: título publicado agora';
    let id: string | undefined;
    try {
      for (const [contexto, pessoa] of [[autora, 'gui'], [citada, 'elizete'], [outra, 'lucas-magno']]) {
        await contexto.addCookies([{ name: 'como', value: pessoa, url: base }]);
      }
      const campos = { ano: 2021, tipo: 'causo', pessoas: ['gui', 'elizete'], fotosMostradas: [] };
      const salvar = (titulo: string, situacao: string) => autora.request.post(url('/api/memorias'), {
        headers: origem, data: { ...campos, id, titulo, situacao },
      });
      const primeira = await salvar(rascunho, 'rascunho');
      expect(primeira.status()).toBe(201);
      id = (await primeira.json()).id;
      const caminho = `/memorias/${id}`;
      const historico = caminho + '/historico';
      expect((await citada.request.get(url(historico))).status()).toBe(404);
      expect((await salvar(publicada, 'publicada')).status()).toBe(200);
      expect((await salvar(atual, 'publicada')).status()).toBe(200);

      const daAutora = await autora.newPage();
      const daCitada = await citada.newPage();
      await daAutora.goto(url(historico));
      await daCitada.goto(url(historico));
      const linha = (pagina: any, titulo: string) => pagina.getByRole('listitem').filter({ hasText: titulo });
      const versao = (pagina: any, titulo: string) => linha(pagina, titulo).locator('input[name="versao"]').inputValue();
      const versaoPrivada = await versao(daAutora, rascunho);
      const versaoPublica = await versao(daCitada, publicada);
      expect(await daAutora.getByText(rascunho, { exact: true }).isVisible()).toBe(true);
      expect(await daCitada.getByText(rascunho, { exact: true }).count()).toBe(0);
      expect(await daCitada.getByText(publicada, { exact: true }).isVisible()).toBe(true);
      const semEdicao = await outra.newPage();
      await semEdicao.goto(url(historico));
      expect(await semEdicao.getByRole('button', { name: 'Restaurar esta versão' }).count()).toBe(0);

      const restaurar = async (contexto: any, versao: string) => {
        const resposta = await contexto.request.post(url('/api/lixeira'), {
          headers: origem, form: { acao: 'restaurar-versao', memoria: id, versao }, maxRedirects: 0,
        });
        expect(resposta.status()).toBe(303);
        return new URL(resposta.headers().location, base);
      };
      expect((await restaurar(citada, versaoPrivada)).searchParams.get('erro')).toBe('Versão não encontrada.');
      expect((await restaurar(outra, versaoPublica)).searchParams.has('erro')).toBe(true);
      await daCitada.reload();
      expect(await daCitada.getByRole('link', { name: atual, exact: true }).isVisible()).toBe(true);
      const permitida = await restaurar(citada, versaoPublica);
      expect(permitida.pathname).toBe(caminho);
      expect(permitida.searchParams.has('ok')).toBe(true);
      await daCitada.goto(url(caminho));
      expect(await daCitada.getByRole('heading', { name: publicada, exact: true }).isVisible()).toBe(true);
    } finally {
      if (id) {
        for (const acao of ['excluir', 'apagar-de-vez']) {
          await autora.request.post(url('/api/lixeira'), {
            headers: origem, form: { acao, memoria: id }, maxRedirects: 0,
          });
        }
      }
      await Promise.all([autora.close(), citada.close(), outra.close()]);
    }
  }, 30_000);
});
