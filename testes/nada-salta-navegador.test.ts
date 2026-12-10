// Nada salta na abertura (regra "nada salta", docs/regras/telas.md; QA do Codex de 9/12/2026, achados F2.2, F4.1 e
// 6.2): o que o script mostra, esconde ou troca já nasce no lugar, e nada muda de posição quando ele carrega. A
// medida é a do navegador, pelas entradas de "layout-shift", na abertura de cada tela em 390, 1280 e 1920 px.
// Também confere, sem script, que o que nasce escondido volta a aparecer, e a barra do guiado na escolha do
// caminho e no fim (F2.1).
//
// Precisa do servidor local no ar, com o acervo de exemplo, e do Playwright instalado na máquina:
//   npm run dev -- --port 4400
//   FORMULARIOS_SERVIDOR=http://localhost:4400 NODE_PATH=$(npm root -g) npx vitest run testes/nada-salta-navegador.test.ts
// Sem FORMULARIOS_SERVIDOR, o arquivo inteiro é pulado. Grava uma pessoa por rodada, com o nome começando por
// "Nada salta".
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const NODE_MODULE = 'node:module';
const B = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.FORMULARIOS_SERVIDOR;

/* eslint-disable @typescript-eslint/no-explicit-any */
type Pagina = any;

const LARGURAS: [number, number][] = [
  [390, 844],
  [1280, 900],
  [1920, 1080],
];

/** Guarda as mudanças de posição desde o começo da página, com o elemento que se moveu */
function observarSaltos() {
  const w = window as unknown as { __saltos: { de: number; para: number; altura: number; quem: string; t: number }[]; __fontes: [number, number][] };
  w.__saltos = [];
  // A fonte que chega troca a medida do texto e puxa tudo o que está embaixo (no GitHub, com o servidor frio, a
  // fonte chega depois da primeira pintura; na máquina de quem escreve, antes). Esse salto é o da fonte, não o do
  // script: guardamos quando cada fonte carregou, e quem lê descarta o que cai nessa janela.
  w.__fontes = [];
  let comecou = 0;
  document.fonts.addEventListener('loading', () => (comecou = performance.now()));
  document.fonts.addEventListener('loadingdone', () => w.__fontes.push([comecou, performance.now()]));
  new PerformanceObserver((lista) => {
    for (const e of lista.getEntries() as any[]) {
      for (const f of e.sources ?? []) {
        const no = f.node as Node | null;
        // Texto que anda poucos pixels é a fonte que chega (a serifa itálica da frase), e não o script
        if (!no || no.nodeType !== 1) continue;
        const el = no as Element;
        w.__saltos.push({ de: f.previousRect.y, para: f.currentRect.y, altura: f.currentRect.height, quem: `${el.tagName.toLowerCase()}.${String(el.className).split(' ').join('.')}`, t: e.startTime });
      }
    }
  }).observe({ type: 'layout-shift', buffered: true });
}

describe.skipIf(!B)('nada salta na abertura (QA do Codex, 9/12)', () => {
  let navegador: any;
  const abertos: any[] = [];
  let pessoa = '';

  async function abrir(quem: string, caminho: string, [largura, altura]: [number, number] = [390, 844], comScript = true): Promise<Pagina> {
    const ctx = await navegador.newContext({ viewport: { width: largura, height: altura }, javaScriptEnabled: comScript });
    abertos.push(ctx);
    await ctx.addCookies([{ name: 'como', value: quem, url: B }]);
    if (comScript) await ctx.addInitScript(observarSaltos);
    const pagina = await ctx.newPage();
    await pagina.goto(B + caminho, { waitUntil: 'load' });
    return pagina;
  }

  /** Os elementos que mudaram de lugar na abertura, com o script já carregado */
  async function saltos(p: Pagina) {
    await p.waitForTimeout(800);
    const { todos: todos0, fontes } = (await p.evaluate(() => ({ todos: (window as any).__saltos, fontes: (window as any).__fontes }))) as {
      todos: { de: number; para: number; altura: number; quem: string; t: number }[];
      fontes: [number, number][];
    };
    // O salto da fonte que chegou (de pouco antes de ela começar a carregar até 250 ms depois) não é do script
    const todos = todos0.filter((s) => !fontes.some(([de, ate]) => s.t >= de - 100 && s.t <= ate + 250));
    // O que sai da janela (altura 0) ou anda mais que 2 px
    return todos.filter((s) => s.altura === 0 || Math.abs(s.para - s.de) > 2).map((s) => `${s.quem} ${Math.round(s.de)}→${Math.round(s.para)}`);
  }

  beforeAll(async () => {
    const { createRequire } = (await import(/* @vite-ignore */ NODE_MODULE)) as { createRequire(de: string): (modulo: string) => any };
    const { chromium } = createRequire(import.meta.url)('playwright');
    navegador = await chromium.launch();
    // Uma pessoa recém-cadastrada, para abrir as perguntas do guiado
    const p = await abrir('elizete', '/pessoas/nova', [1280, 900]);
    await p.fill('input[name="nome"]', `Nada salta ${Date.now() % 100000}`);
    await Promise.all([p.waitForURL(/\/pessoas\/[^/]+\/editar/), p.click('button[data-continuar]')]);
    pessoa = /\/pessoas\/([^/]+)\/editar/.exec(p.url())![1];
  }, 60_000);
  afterAll(async () => {
    for (const c of abertos) await c.close().catch(() => undefined);
    await navegador?.close();
  });

  const guiado = (passo: string, ramo = 'familia') => `/pessoas/${pessoa}/editar?novo=1&passo=${passo}&ramo=${ramo}`;

  describe.each(LARGURAS)('em %i px', (largura, altura) => {
    it('a edição do capítulo: a busca e a lista já nascem no lugar (F4.1)', async () => {
      expect(await saltos(await abrir('elizete', '/capitulos/natais/editar', [largura, altura]))).toEqual([]);
    });
    it('as perguntas de pais e de casal do guiado: os campos não sobem quando a busca fica pronta (F2.2)', async () => {
      expect(await saltos(await abrir('elizete', guiado('pais'), [largura, altura]))).toEqual([]);
      expect(await saltos(await abrir('elizete', guiado('casal'), [largura, altura]))).toEqual([]);
    });
    it('a pessoa nova: o aviso de nome repetido não ocupa lugar antes de o script decidir', async () => {
      expect(await saltos(await abrir('elizete', '/pessoas/nova', [largura, altura]))).toEqual([]);
    });
    it('a memória nova: o rótulo e o rodapé não saltam quando a primeira etapa entra (6.2)', async () => {
      expect(await saltos(await abrir('elizete', '/nova', [largura, altura]))).toEqual([]);
    });
  });

  describe('sem script, o que nasce escondido aparece', () => {
    it('a edição do capítulo mostra a lista inteira, sem a busca', async () => {
      const p = await abrir('elizete', '/capitulos/natais/editar', [1280, 900], false);
      const linhas = p.locator('#lista-de-memorias .marcar');
      expect(await linhas.count()).toBeGreaterThan(1);
      for (const linha of await linhas.all()) expect(await linha.isVisible()).toBe(true);
      expect(await p.locator('[data-busca-de-memoria]').isVisible()).toBe(false);
    });
    it('a pergunta dos pais mostra o campo do nome de quem não está no acervo', async () => {
      const p = await abrir('elizete', guiado('pais'), [1280, 900], false);
      expect(await p.locator('input[name="nomeNovo"]').isVisible()).toBe(true);
    });
    it('a pessoa nova mostra o aviso de nome repetido', async () => {
      const p = await abrir('elizete', '/pessoas/nova', [1280, 900], false);
      expect(await p.locator('[data-nome-repetido]').isVisible()).toBe(true);
    });
    it('a memória nova mostra o recado e o rodapé, sem o cartão do alto', async () => {
      const p = await abrir('elizete', '/nova', [390, 844], false);
      expect(await p.locator('[data-recado-sem-script]').isVisible()).toBe(true);
      expect(await p.locator('footer.rodape').evaluate((el: Element) => getComputedStyle(el).visibility)).toBe('visible');
      expect(await p.locator('.em-frase__alto').evaluate((el: Element) => getComputedStyle(el).paddingTop)).toBe('0px');
    });
  });

  describe('a barra na escolha do caminho e no fim do guiado (F2.1)', () => {
    it('a escolha do caminho tem “Voltar”, para a página da pessoa, e a linha de estado', async () => {
      const p = await abrir('elizete', guiado('inicio'), [390, 844]);
      const barra = p.locator('.barra-de-acoes');
      expect(await barra.locator('a', { hasText: 'Voltar' }).getAttribute('href')).toBe(`/pessoas/${pessoa}`);
      expect(await barra.locator('[data-linha-de-estado]').isVisible()).toBe(true);
    });
    it('o fim tem “Voltar”, para a última pergunta, e “Ver a página” como principal', async () => {
      const p = await abrir('elizete', guiado('fim'), [390, 844]);
      const barra = p.locator('.barra-de-acoes');
      expect(await barra.locator('a', { hasText: 'Voltar' }).getAttribute('href')).toBe(guiado('filhos'));
      expect(await barra.locator('.barra-de-acoes__principal a.botao').innerText()).toMatch(/^Ver a página de /);
    });
  });
});
